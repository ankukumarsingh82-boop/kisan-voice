import { NextRequest, NextResponse } from "next/server";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { eq } from "drizzle-orm";
import {
  db,
  sql,
  sessions,
  cases,
  sessionFor,
  createSession,
  loadCase,
  insertCase,
  saveCase,
  removeCase,
  touch,
  DomainError,
} from "@/server/db";
import * as engine from "@/server/engine";
import {
  interpretFixture,
  interpretCorrection,
  safeText,
  validateFacts,
} from "@/server/interpreter";
import { interpret, transcribe, speak } from "@/server/providers";
import { identifyUpload } from "@/server/uploads";
import { nextQuestion } from "@/server/questions";
import { profiles } from "../../../../data/fixtures";
import type { CaseData, Facts } from "@/server/types";
import { voiceEndpoint } from "@/server/voice-api";
import { capabilities } from "@/server/sarvam";
export const runtime = "nodejs";
const rates = new Map<string, { at: number; count: number }>();
function rate(id: string) {
  const now = Date.now();
  if (rates.size > 2000)
    for (const [k, v] of rates) if (now - v.at > 60000) rates.delete(k);
  const prev = rates.get(id);
  if (!prev || now - prev.at > 60000) rates.set(id, { at: now, count: 1 });
  else if (++prev.count > 180)
    throw new DomainError(
      "rate_limited",
      "Please pause briefly before continuing.",
      429,
    );
}
function operator(req: NextRequest) {
  if (process.env.DEMO_OPERATOR_ENABLED === "false")
    throw new DomainError(
      "unauthorized",
      "Operator controls are disabled on this hosted demo.",
      403,
    );
  if (!["localhost", "127.0.0.1", "[::1]"].includes(req.nextUrl.hostname))
    throw new DomainError(
      "unauthorized",
      "Operator actions are local only.",
      403,
    );
  const configured = process.env.DEMO_OPERATOR_TOKEN || "local-demo-only";
  const supplied = req.headers.get("x-demo-token") || "";
  if (
    supplied.length !== configured.length ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(configured))
  )
    throw new DomainError(
      "unauthorized",
      "Enter the local operator token from your environment.",
      403,
    );
}
function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
const bodySchema = z
  .object({
    requestId: z.string().min(1).max(100),
    expectedRevision: z.number().int().nonnegative(),
  })
  .passthrough();
function isYes(s: string) {
  return /^(yes|yes please|हाँ|हां|जी हाँ|जी हां|हाँ भेजें|confirm)$/i.test(
    s.trim(),
  );
}
async function api(req: NextRequest) {
  if (process.env.APP_MODE && process.env.APP_MODE !== "demo")
    throw new DomainError(
      "demo_only",
      "This prototype only supports demonstration mode.",
      503,
    );
  const path = req.nextUrl.pathname.slice(5).split("/").filter(Boolean);
  if (path.length === 1 && path[0] === "capabilities" && req.method === "GET")
    return reply(capabilities());
  if (path.length === 1 && path[0] === "health" && req.method === "GET") {
    sql.prepare("SELECT 1").get();
    return reply({ status: "ok", mode: "demo" });
  }
  const mutating = req.method === "POST" || req.method === "DELETE";
  if (mutating) {
    const origin = req.headers.get("origin");
    if (
      origin &&
      origin !==
        (process.env.APP_ORIGIN ||
          `${req.nextUrl.protocol}//${req.headers.get("host") || req.nextUrl.host}`)
    )
      throw new DomainError(
        "unauthorized",
        "Use the same-origin application.",
        403,
      );
    if (Number(req.headers.get("content-length") || 0) > 9 * 1024 * 1024)
      throw new DomainError("validation_failed", "Request is too large.", 413);
  }
  if (path[0] === "session" && path.length === 1 && req.method === "POST") {
    let existing;
    try {
      existing = sessionFor(req.cookies.get("kv_session")?.value, true);
    } catch {}
    if (existing)
      return reply({ session: true, hasCase: !!existing.activeCase });
    const s = createSession(),
      r = reply({ session: true, hasCase: false });
    r.cookies.set("kv_session", s.token, {
      httpOnly: true,
      sameSite: "strict",
      secure: (process.env.APP_ORIGIN || req.nextUrl.origin).startsWith(
        "https:",
      ),
      maxAge: 86400,
      path: "/",
    });
    return r;
  }
  const session = sessionFor(
    req.cookies.get("kv_session")?.value,
    path[0] === "session",
  );
  rate(session.id);
  if (path[0] === "session" && path[1] === "resume" && req.method === "POST") {
    const b = z
      .object({ private: z.literal(true), profile: z.string().optional() })
      .parse(await req.json());
    if (!session.activeCase)
      throw new DomainError(
        "missing_required_field",
        "There is no saved case in this session.",
      );
    const row = db
      .select()
      .from(cases)
      .where(eq(cases.id, session.activeCase))
      .get();
    if (
      !row ||
      row.sessionId !== session.id ||
      (b.profile !== undefined && row.data.profile !== b.profile)
    )
      throw new DomainError(
        "unauthorized",
        "That fictional profile has no active case in this session.",
        404,
      );
    if (!row.data.keepCase)
      throw new DomainError(
        "unauthorized",
        "This temporary case cannot be resumed. Clear it and start again.",
        404,
      );
    const c = row.data;
    engine.resume(c);
    c.revision++;
    c.updatedAt = new Date().toISOString();
    sql.transaction(() => {
      saveCase(c, c.revision - 1);
      db.update(sessions)
        .set({ locked: 0, lastActivity: Date.now() })
        .where(eq(sessions.id, session.id))
        .run();
    })();
    return reply(engine.view(c, session.id));
  }
  if (path[0] === "session" && path[1] === "lock" && req.method === "POST") {
    sql.transaction(() => {
      if (session.activeCase) {
        const c = loadCase(session.activeCase, session.id);
        if (!c.keepCase) removeCase(c.id, session.id);
        else {
          engine.invalidate(c);
          c.revision++;
          saveCase(c, c.revision - 1);
        }
      }
      db.update(sessions)
        .set({ locked: 1 })
        .where(eq(sessions.id, session.id))
        .run();
    })();
    return reply({ locked: true });
  }
  if (path[0] === "session" && path[1] === "clear" && req.method === "POST") {
    db.delete(sessions).where(eq(sessions.id, session.id)).run();
    const r = reply({ cleared: true });
    r.cookies.delete("kv_session");
    return r;
  }
  if (path[0] === "session" && req.method === "GET")
    return reply({ session: true, hasCase: !!session.activeCase });
  if (path[0] === "demo" && path[1] === "unlock") {
    operator(req);
    return reply({ operator: true });
  }
  const voiceResponse = await voiceEndpoint(req, path, session);
  if (voiceResponse) return voiceResponse;
  if (
    req.method === "GET" &&
    path[2] !== "visits" &&
    path[2] !== "attempts" &&
    path.length > 2
  )
    throw new DomainError(
      "invalid_method",
      "Use POST for this operation.",
      405,
    );
  if (path[0] === "cases" && path.length === 1 && req.method === "POST") {
    const b = z
      .object({
        profile: z.string().default("ANITA_ONLINE"),
        language: z.enum(["hi", "bho", "mai"]).default("hi"),
        consent: z.literal(true),
        keepCase: z.boolean().default(true),
        replace: z.boolean().default(false),
        fixture: z.boolean().default(false),
      })
      .parse(await req.json());
    if (session.activeCase && !b.replace)
      throw new DomainError(
        "confirmation_required",
        "Confirm before replacing your current demo.",
        409,
      );
    if (b.fixture) operator(req);
    const c = engine.createCase(b.profile, b.language, b.keepCase);
    if (b.fixture) engine.fillFixture(c);
    sql.transaction(() => {
      if (session.activeCase) {
        const old = loadCase(session.activeCase, session.id);
        engine.invalidate(old);
        old.revision++;
        saveCase(old, old.revision - 1);
        if (!old.keepCase) removeCase(old.id, session.id);
      }
      insertCase(c, session.id);
    })();
    return reply(engine.view(c, session.id), 201);
  }
  if (["transcribe", "speak"].includes(path[0])) {
    if (req.method !== "POST")
      throw new DomainError("invalid_method", "Use POST.", 405);
    if (path[0] === "transcribe") {
      const form = await req.formData();
      if (form.get("consent") !== "true" || form.get("synthetic") !== "true")
        throw new DomainError(
          "consent_required",
          "Permit audio processing using only fictional examples.",
        );
      loadCase(String(form.get("caseId")), session.id);
      const file = form.get("audio");
      if (!(file instanceof File))
        throw new DomainError(
          "validation_failed",
          "Attach a short audio recording.",
        );
      return reply(
        await transcribe(file, String(form.get("language") || "hi")),
      );
    }
    const b = z
      .object({
        caseId: z.string(),
        text: z.string().max(2000),
        consent: z.literal(true),
      })
      .parse(await req.json());
    loadCase(b.caseId, session.id);
    const audio = await speak(b.text);
    return new NextResponse(audio, {
      headers: {
        "Content-Type":
          process.env.VOICE_PROVIDER === "sarvam" ? "audio/wav" : "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  }
  if (path[0] !== "cases" || !path[1])
    throw new DomainError("not_found", "Operation not found.", 404);
  const id = path[1];
  let c = loadCase(id, session.id);
  if (req.method === "GET" && path.length === 2)
    return reply(engine.view(c, session.id));
  if (req.method === "GET" && path[2] === "visits" && path[3] === "options")
    return reply({ slots: engine.slots(c) });
  if (req.method === "GET" && path[2] === "attempts") {
    const a = c.attempts.find((a) => a.id === path[3]);
    if (!a) throw new DomainError("not_found", "Attempt not found.", 404);
    return reply(a);
  }
  if (req.method !== "POST")
    throw new DomainError(
      "invalid_method",
      "Use POST for this operation.",
      405,
    );
  let b: Record<string, unknown>;
  if (req.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await req.formData();
    b = {
      requestId: String(form.get("requestId")),
      expectedRevision: Number(form.get("expectedRevision")),
      consent: form.get("consent") === "true",
    };
    if (form.get("synthetic") !== "true")
      throw new DomainError(
        "sensitive_data",
        "Actual personal documents are not accepted.",
      );
    if (!b.consent)
      throw new DomainError(
        "consent_required",
        "Permit synthetic document processing.",
      );
    const file = form.get("file");
    if (!(file instanceof File))
      throw new DomainError(
        "validation_failed",
        "Choose a synthetic sample image.",
      );
    b.fixture = await identifyUpload(file);
  } else b = await req.json();
  const input = bodySchema.parse(b);
  if (
    path[2] === "turns" &&
    typeof b.text === "string" &&
    !interpretCorrection(c, b.text) &&
    b.sample !== true &&
    ["openai", "sarvam"].includes(process.env.LLM_PROVIDER || "") &&
    c.state === "intake" &&
    !c.pending &&
    !/^(stop|pause|repeat|help|cancel|रुको|दोहराओ|मदद)$/i.test(b.text.trim())
  ) {
    b.interpreted = await interpret(c, b.text);
  }
  const result = sql.transaction(() => {
    c = loadCase(id, session.id);
    const cached = sql
      .prepare(
        "SELECT result FROM operations WHERE case_id=? AND request_key=?",
      )
      .get(id, input.requestId) as { result: string } | undefined;
    if (cached) return JSON.parse(cached.result);
    // Replayed submission keys return the original attempt even if the revision has advanced.
    if (
      path[2] === "submit" &&
      typeof b.idempotencyKey === "string" &&
      c.attempts.some((a) => a.key === b.idempotencyKey)
    )
      return engine.view(c, session.id);
    if (input.expectedRevision !== c.revision)
      throw new DomainError(
        "stale_revision",
        "Your case changed. Refresh before continuing.",
        409,
      );
    if (path[2] === "delete" && req.method === "POST") {
      if (b.confirmed !== true)
        throw new DomainError("confirmation_required", "Confirm deletion.");
      removeCase(id, session.id);
      return { deleted: true };
    }
    for (const con of c.consents)
      if (Date.now() - new Date(con.createdAt).getTime() > 600000)
        con.status = "revoked";
    let message = "";
    switch (path[2]) {
      case "turns": {
        const text = safeText(z.string().max(2000).parse(b.text)),
          t = text.trim();
        if (/^(repeat|दोहराओ|फिर से)$/i.test(t)) {
          message = nextQuestion(c)?.hindi || "Please review the current step.";
          break;
        }
        if (/^(stop|pause|रुको|अभी नहीं)$/i.test(t)) {
          engine.pause(c);
          message = "Paused. Your microphone is off.";
          break;
        }
        if (/^(cancel|रद्द)$/i.test(t)) {
          engine.invalidate(c);
          engine.move(c, "cancelled");
          message = "Cancelled. No application was sent.";
          break;
        }
        if (/^(help|मदद)$/i.test(t)) {
          message =
            "You can repeat, correct a fact, pause, or choose a sample response. No real OTP or bank number is needed.";
          break;
        }
        if (/rate|interest|ब्याज/i.test(t)) {
          message =
            "Current bank-specific KCC rates are not verified in this demo. Ask the bank for applicable terms.";
          break;
        }
        if (/otp|password|real submission|असली आवेदन/i.test(t)) {
          message =
            "Do not share OTPs or passwords. This app cannot send real applications; use an authorised official route.";
          break;
        }
        const correction = interpretCorrection(c, text);
        if (
          correction &&
          ![
            "submitting",
            "submit_unknown",
            "simulated_submitted",
            "resolved",
            "cancelled",
            "paused",
          ].includes(c.state)
        ) {
          engine.invalidate(c);
          if (c.state === "awaiting_confirmations")
            engine.move(c, "draft_review");
          c.pending = correction;
          c.pendingCorrection = true;
          c.pendingSource = b.source === "voice" ? "voice" : "text";
          c.pendingRaw = text;
          message =
            "Please confirm the corrected facts. Earlier submission permissions have been revoked.";
          break;
        }
        if (c.pending) {
          if (isYes(t)) {
            if (c.pendingCorrection) engine.edit(c, c.pending);
            else commitPending(c);
            c.pending = null;
            c.pendingCorrection = false;
            message = "Confirmed.";
          } else if (/^(no|नहीं|ना)$/i.test(t)) {
            c.pending = null;
            c.pendingCorrection = false;
            message = "Please say the correct answer.";
          } else
            message =
              "Please confirm these proposed facts, or decline and give the correct answer.";
          break;
        }
        if (c.state === "awaiting_confirmations") {
          if (
            !isYes(t) ||
            (b.confidence !== undefined &&
              typeof b.confidence === "number" &&
              b.confidence < 0.75)
          ) {
            message =
              "No permission recorded. Please clearly answer the current confirmation.";
            if (/^(no|नहीं|ना)$/i.test(t)) {
              engine.invalidate(c);
              engine.move(c, "draft_review");
            }
            break;
          }
          const ctx = z.record(z.string(), z.unknown()).parse(b.context);
          engine.confirm(c, session.id, {
            ...ctx,
            affirmative: true,
            eventId: input.requestId,
          });
          if (ctx.scope === "submit_now") {
            const d = c.drafts.at(-1)!;
            engine.submit(
              c,
              session.id,
              `${d.id}-send-${c.attempts.length}`,
              d.hash,
            );
          }
          message =
            "This confirmation was recorded for the current draft only.";
          break;
        }
        if (c.state !== "intake")
          throw new DomainError(
            "invalid_state",
            "Use the current review controls. You can pause or repeat.",
          );
        const interpreted = (b.interpreted || engineInterpret(c, text, b)) as {
          fields: Facts;
          ambiguous: boolean;
        };
        if (
          interpreted.ambiguous ||
          (b.confidence !== undefined &&
            typeof b.confidence === "number" &&
            b.confidence < 0.75)
        ) {
          c.failures++;
          message =
            c.failures >= 2
              ? "That is still unclear. Choose an option or ask for human assistance."
              : "I could not clearly understand that. Please repeat the answer.";
          break;
        }
        c.failures = 0;
        c.pending = validateFacts(c, interpreted.fields);
        c.pendingSource =
          b.sample === true
            ? "fixture"
            : b.source === "voice"
              ? "voice"
              : "text";
        c.pendingRaw = b.sample === true ? "Explicit synthetic sample" : text;
        message = "Please confirm the proposed information before we save it.";
        break;
      }
      case "preferences":
        engine.invalidate(c);
        c.language = z.enum(["hi", "bho", "mai"]).parse(b.language);
        engine.event(c, "language_preference", c.language);
        break;
      case "facts": {
        const fields = validateFacts(c, b.fields);
        if (c.state === "intake")
          engine.recordFacts(c, fields, "deliberate selection");
        else if (b.confirmed === true) engine.edit(c, fields);
        else
          throw new DomainError(
            "confirmation_required",
            "Confirm this correction.",
          );
        engine.event(c, "facts_confirmed");
        break;
      }
      case "pending": {
        if (!c.pending)
          throw new DomainError(
            "validation_failed",
            "No answer awaits confirmation.",
          );
        if (b.confirmed === true) {
          if (c.pendingCorrection) engine.edit(c, c.pending);
          else commitPending(c);
        }
        c.pending = null;
        c.pendingCorrection = false;
        break;
      }
      case "assess":
        engine.screen(c);
        break;
      case "documents":
        engine.addDocument(c, z.string().parse(b.fixture), b.consent === true);
        break;
      case "drafts":
        engine.buildDraft(c);
        break;
      case "route":
        engine.ready(c);
        break;
      case "confirmations":
        engine.confirm(c, session.id, b);
        break;
      case "submit":
        engine.submit(
          c,
          session.id,
          z.string().min(8).max(100).parse(b.idempotencyKey),
          z.string().parse(b.hash),
        );
        break;
      case "attempts":
        engine.reconcile(c, path[3]);
        break;
      case "visits":
        if (path[3] === "cancel") {
          const visit = c.visits.find((v) => v.id === b.visitId);
          if (!visit || b.consent !== true)
            throw new DomainError(
              "consent_required",
              "Confirm cancellation of this demo appointment.",
            );
          visit.status = "cancelled";
          engine.move(c, "draft_review");
          engine.event(c, "visit_cancelled");
        } else engine.book(c, z.string().parse(b.slotId), b.consent === true);
        break;
      case "visit-reports":
        engine.report(c, b);
        break;
      case "referrals":
        engine.referral(c, b);
        break;
      case "pause":
        engine.pause(c);
        break;
      case "resume":
        engine.resume(c);
        break;
      case "help":
        if (
          ["resolved", "cancelled", "submitting", "submit_unknown"].includes(
            c.state,
          )
        )
          throw new DomainError(
            "invalid_state",
            "Finish or reconcile the current case first.",
          );
        if (c.state === "intake") engine.move(c, "screening");
        if (c.state === "draft_review") engine.move(c, "route_ready");
        engine.move(c, "human_help");
        engine.invalidate(c);
        engine.event(c, "human_help_requested");
        break;
      case "retry":
        if (c.state !== "route_ready")
          throw new DomainError(
            "invalid_state",
            "No failed submission to retry.",
          );
        engine.move(c, "awaiting_confirmations");
        break;
      case "demo":
        operator(req);
        if (b.operation === "fill") engine.fillFixture(c);
        else if (b.operation === "reset") {
          if (b.confirmed !== true)
            throw new DomainError("confirmation_required", "Confirm reset.");
          const fresh = engine.createCase(c.profile, c.language, c.keepCase);
          fresh.id = c.id;
          fresh.revision = c.revision;
          Object.assign(c, fresh);
          sql.prepare("DELETE FROM operations WHERE case_id=?").run(c.id);
          sql.prepare("DELETE FROM audit_events WHERE case_id=?").run(c.id);
          sql.prepare("DELETE FROM document_jobs WHERE case_id=?").run(c.id);
          sql.prepare("DELETE FROM voice_playbacks WHERE case_id=?").run(c.id);
        } else if (b.operation === "fault") {
          c.fault = z
            .enum([
              "submit_timeout",
              "submit_timeout_no_commit",
              "submit_failure",
              "slot_unavailable",
              "stale_rule",
              "provider_outage",
            ])
            .parse(b.fault);
          engine.event(c, "demo_fault", c.fault);
        } else
          throw new DomainError(
            "validation_failed",
            "Unknown operator operation.",
          );
        break;
      default:
        throw new DomainError("not_found", "Operation not found.", 404);
    }
    c.revision++;
    c.updatedAt = new Date().toISOString();
    saveCase(c, c.revision - 1);
    touch(session.id);
    const response = { ...engine.view(c, session.id), message };
    sql
      .prepare("INSERT INTO operations VALUES (?,?,?,?)")
      .run(randomUUID(), id, input.requestId, JSON.stringify(response));
    return response;
  })();
  return reply(result);
}
function commitPending(c: CaseData) {
  engine.recordFacts(c, c.pending!, c.pendingSource || "text");
  for (const key of Object.keys(c.pending!))
    if (c.pendingRaw) c.factSources[key].raw = c.pendingRaw.slice(0, 160);
  c.pendingRaw = undefined;
}
function engineInterpret(
  c: CaseData,
  text: string,
  b: Record<string, unknown>,
) {
  if (c.fault === "provider_outage" && b.sample !== true)
    throw new DomainError(
      "provider_unavailable",
      "Simulated provider outage. Use a sample answer; your case is saved.",
      503,
    );
  if (b.sample === true) {
    const q = nextQuestion(c);
    return q
      ? {
          fields: { [q.key]: q.sample === "unknown" ? null : q.sample },
          ambiguous: false,
        }
      : { fields: {}, ambiguous: true };
  }
  return interpretFixture(c, text);
}
async function handler(req: NextRequest) {
  try {
    return await api(req);
  } catch (error) {
    if (error instanceof DomainError)
      return reply({ error: error.code, message: error.message }, error.status);
    if (error instanceof z.ZodError)
      return reply(
        {
          error: "validation_failed",
          message: "Please check the requested fields and try again.",
        },
        400,
      );
    return reply(
      {
        error: "internal_error",
        message:
          "The step could not be completed. Your last saved case is safe.",
      },
      500,
    );
  }
}
export const GET = handler;
export const POST = handler;
export const DELETE = handler;
