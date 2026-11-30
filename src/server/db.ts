import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { eq, and } from "drizzle-orm";
import type { CaseData } from "./types";
export const cases = sqliteTable("cases", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  revision: integer("revision").notNull(),
  data: text("data", { mode: "json" }).$type<CaseData>().notNull(),
});
export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  tokenHash: text("token_hash").notNull(),
  activeCase: text("active_case"),
  lastActivity: integer("last_activity").notNull(),
  locked: integer("locked").notNull().default(0),
});
const globalDb = globalThis as unknown as { kisanSql?: Database.Database };
function connect() {
  const path = (process.env.DATABASE_URL || ".local/kisan.db").replace(
    /^file:/,
    "",
  );
  if (path !== ":memory:")
    mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new Database(path);
  db.pragma("foreign_keys = ON");
  // App Service's persistent /home share uses rollback journaling; local disks use WAL.
  const journalMode = process.env.SQLITE_JOURNAL_MODE || "WAL";
  if (!["WAL", "DELETE"].includes(journalMode))
    throw new Error("SQLITE_JOURNAL_MODE must be WAL or DELETE.");
  db.pragma(`journal_mode = ${journalMode}`);
  db.pragma("busy_timeout = 5000");
  db.exec(readFileSync(resolve("db/migrations/0001_initial.sql"), "utf8"));
  db.exec(readFileSync(resolve("db/migrations/0002_voice.sql"), "utf8"));
  return db;
}
export const sql = globalDb.kisanSql || connect();
if (process.env.NODE_ENV !== "production") globalDb.kisanSql = sql;
export const db = drizzle(sql);
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export class DomainError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function cleanup() {
  const old = Date.now() - 24 * 60 * 60 * 1000;
  sql.prepare("DELETE FROM sessions WHERE last_activity < ?").run(old);
}
export function createSession() {
  cleanup();
  const token = randomBytes(32).toString("hex");
  const row = {
    id: randomUUID(),
    tokenHash: digest(token),
    activeCase: null,
    lastActivity: Date.now(),
    locked: 0,
  };
  db.insert(sessions).values(row).run();
  return { token, ...row };
}
export function sessionFor(token: string | undefined, allowLocked = false) {
  cleanup();
  if (!token)
    throw new DomainError(
      "unauthorized",
      "Start a new private demo session.",
      401,
    );
  const s = db
    .select()
    .from(sessions)
    .where(eq(sessions.tokenHash, digest(token)))
    .get();
  if (!s)
    throw new DomainError(
      "unauthorized",
      "Your demo session expired. Start again.",
      401,
    );
  if (!allowLocked && (s.locked || Date.now() - s.lastActivity > 600000))
    throw new DomainError(
      "session_locked",
      "Confirm it is safe to resume this demo.",
      423,
    );
  return s;
}
export function touch(id: string) {
  db.update(sessions)
    .set({ lastActivity: Date.now() })
    .where(eq(sessions.id, id))
    .run();
}
export function loadCase(id: string, sessionId: string) {
  const row = db.select().from(cases).where(eq(cases.id, id)).get();
  if (!row || row.sessionId !== sessionId)
    throw new DomainError(
      "unauthorized",
      "This case is not available in this session.",
      404,
    );
  const s = db.select().from(sessions).where(eq(sessions.id, sessionId)).get();
  if (s?.activeCase !== id)
    throw new DomainError(
      "inactive_profile",
      "Select this profile privately before continuing.",
      403,
    );
  return row.data;
}
export function insertCase(c: CaseData, sessionId: string) {
  db.insert(cases)
    .values({ id: c.id, sessionId, revision: c.revision, data: c })
    .run();
  db.update(sessions)
    .set({ activeCase: c.id, lastActivity: Date.now(), locked: 0 })
    .where(eq(sessions.id, sessionId))
    .run();
}
export function saveCase(c: CaseData, revision: number) {
  const result = db
    .update(cases)
    .set({ data: c, revision: c.revision })
    .where(and(eq(cases.id, c.id), eq(cases.revision, revision)))
    .run();
  if (!result.changes)
    throw new DomainError(
      "stale_revision",
      "Please reload the current case.",
      409,
    );
  for (const e of c.events.filter((e) => e.revision > revision))
    sql
      .prepare("INSERT OR IGNORE INTO audit_events VALUES (?,?,?,?,?,?)")
      .run(e.id, c.id, e.kind, e.revision, e.at, e.detail);
}
export function removeCase(id: string, sessionId: string) {
  loadCase(id, sessionId);
  db.delete(cases).where(eq(cases.id, id)).run();
  db.update(sessions)
    .set({ activeCase: null })
    .where(eq(sessions.id, sessionId))
    .run();
}
