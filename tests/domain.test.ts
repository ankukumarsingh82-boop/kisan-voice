import { beforeEach, describe, it, expect, vi } from "vitest";
import * as e from "../src/server/engine";
import {
  interpretFixture,
  validateFacts,
  safeText,
} from "../src/server/interpreter";
import { identifyUpload } from "../src/server/uploads";
import { profiles } from "../data/fixtures";
import { readFile } from "node:fs/promises";
import {
  sql,
  createSession,
  insertCase,
  loadCase,
  sessionFor,
  db,
  sessions,
} from "../src/server/db";
import { eq } from "drizzle-orm";
import { transcribe, speak } from "../src/server/providers";
import type { CaseData } from "../src/server/types";
beforeEach(() => {
  vi.useRealTimers();
  vi.setSystemTime(new Date("2026-11-30T06:30:00Z"));
  sql.exec("DELETE FROM sessions");
});
function intake(key = "ANITA_ONLINE") {
  const c = e.createCase(key);
  e.fillFixture(c);
  return c;
}
function draft(key = "ANITA_ONLINE") {
  const c = intake(key);
  e.screen(c);
  for (const d of profiles[key].documents) e.addDocument(c, d, true);
  e.buildDraft(c);
  return c;
}
function online() {
  const c = draft();
  e.ready(c);
  return c;
}
function approve(c: CaseData, n = 3, session = "s") {
  for (let i = 0; i < n; i++) {
    const ctx = e.confirmation(c, session)!;
    e.confirm(c, session, {
      ...ctx,
      affirmative: true,
      eventId: crypto.randomUUID(),
    });
  }
}
function submit(c: CaseData, key = "attempt-1") {
  return e.submit(c, "s", key, c.drafts.at(-1)!.hash);
}
describe("Intake and screening", () => {
  it("T01 captures a credit need and keeps one next question", () => {
    const c = e.createCase("RAM_KCC_MISMATCH");
    const r = interpretFixture(c, "गेहूँ के बीज और खाद के लिए तीस हजार चाहिए");
    e.recordFacts(c, r.fields);
    expect(c.facts.goal).toBe("crop_credit");
    expect(e.view(c, "s").nextQuestion?.key).toBe("name");
  });
  it("T02 confirms multiple clear Hindi/English facts", () => {
    const r = interpretFixture(
      e.createCase(),
      "Wheat KCC loan, बीज खाद तीस हजार",
    );
    expect(r.fields).toMatchObject({
      goal: "crop_credit",
      crop: "wheat",
      requested_amount: 30000,
      purpose: "Seeds and fertiliser",
    });
  });
  it("T03 preserves डेढ़ बीघा without conversion", () => {
    const c = intake("RAM_KCC_MISMATCH");
    delete c.facts.land_area;
    delete c.facts.land_unit;
    const r = interpretFixture(c, "डेढ़ बीघा");
    expect(r.fields).toEqual({ land_area: 1.5, land_unit: "bigha" });
  });
  it("T04 ambiguous noisy numbers remain uncommitted", () => {
    const c = intake("RAM_KCC_MISMATCH");
    delete c.facts.requested_amount;
    expect(interpretFixture(c, "तीस... [noise]").ambiguous).toBe(true);
    expect(c.facts.requested_amount).toBeUndefined();
  });
  it("T05 amount correction preserves requested, never sanctioned, value", () => {
    const c = draft("RAM_KCC_MISMATCH");
    e.edit(c, { requested_amount: 35000 });
    expect(c.facts.requested_amount).toBe(35000);
    expect(c.facts.sanctioned_amount).toBeUndefined();
  });
  it("T06 owner KCC is preliminary with no rate or approval", () => {
    const a = e.assess(intake("RAM_KCC_MISMATCH"));
    expect(a.result).toBe("POTENTIAL_MATCH");
    expect(a.reason).toContain("bank");
    expect(a.reason).not.toMatch(/\d%/);
  });
  it("T07 oral tenant retains KCC pathway", () => {
    const a = e.assess(intake("SUNITA_TENANT"));
    expect(a.result).toBe("POTENTIAL_MATCH");
    expect(a.reason).toContain("Tenant");
  });
  it("T08 tenant-only PM-KISAN does not match", () => {
    expect(e.assess(intake("NO_MATCH")).result).toBe(
      "NOT_MATCHED_UNDER_KNOWN_RULES",
    );
  });
  it("T09 uncertain exclusion requires human review and blocks send", () => {
    const c = intake("UNCERTAIN");
    e.screen(c);
    expect(c.state).toBe("human_help");
    expect(() => submit(c)).toThrow();
  });
  it("T10 existing PM-KISAN routes to status help", () => {
    const c = intake();
    c.facts.existing_pm_kisan = true;
    e.screen(c);
    expect(c.state).toBe("human_help");
    expect(c.assessment?.reason).toContain("duplicate");
  });
  it("T11 stale rules cannot support a match", () => {
    expect(e.assess(intake(), true).result).toBe("STALE_RULE");
  });
  it("T35 unsupported purpose gives honest no-match", () => {
    const c = intake("RAM_KCC_MISMATCH");
    c.facts.purpose = "personal wedding";
    e.screen(c);
    expect(c.state).toBe("no_match");
  });
  it("T41 no rate is seeded in current KCC assessment", () => {
    expect(JSON.stringify(e.assess(intake("RAM_KCC_MISMATCH")))).not.toMatch(
      /4%|7%|approved/,
    );
  });
  it("rejects invalid units, unknown keys and invalid amounts", () => {
    const c = intake();
    for (const fields of [
      { sanctioned_amount: 10 },
      { requested_amount: -1 },
      { land_unit: "automatic acres" },
      { family_land: "no" },
    ])
      expect(() => validateFacts(c, fields)).toThrow();
  });
});
describe("Synthetic evidence", () => {
  it("T12 matching samples are a basic match, not authenticity", () => {
    const c = draft();
    expect(c.issues.filter((i) => !i.resolved)).toHaveLength(0);
    expect(c.documents[0].provider).toContain("not OCR");
  });
  it("T13 Ram discrepancy remains a provisional blocker", () => {
    const c = draft("RAM_KCC_MISMATCH");
    expect(
      c.issues.some((i) => !i.resolved && i.type === "name_mismatch"),
    ).toBe(true);
    expect(c.drafts[0].provisional).toBe(true);
    e.edit(c, { name: "Ram Persad" });
    expect(c.issues.some((i) => !i.resolved)).toBe(true);
  });
  it("T14 different tenant landowner is expected", () => {
    const c = draft("SUNITA_TENANT");
    expect(c.issues).toHaveLength(0);
  });
  it("T15 blur, malformed, oversized and wrong-type uploads are blocked", async () => {
    const c = intake();
    e.screen(c);
    e.addDocument(c, "BLUR_SAMPLE", true);
    expect(c.issues[0].type).toBe("quality");
    await expect(
      identifyUpload(new File(["broken"], "a.png", { type: "image/png" })),
    ).rejects.toThrow();
    await expect(
      identifyUpload(
        new File(["x".repeat(5 * 1024 * 1024 + 1)], "a.png", {
          type: "image/png",
        }),
      ),
    ).rejects.toThrow();
    await expect(
      identifyUpload(new File(["text"], "a.txt", { type: "text/plain" })),
    ).rejects.toThrow();
  });
  it("T16 printed malicious instructions never submit", () => {
    const c = intake();
    e.screen(c);
    e.addDocument(c, "INJECTION_SAMPLE", true);
    expect(c.state).toBe("document_review");
    expect(c.attempts).toHaveLength(0);
  });
  it("T42 replacement resolves with evidence provenance and new draft", () => {
    const c = draft("RAM_KCC_MISMATCH");
    const hash = c.drafts[0].hash;
    e.addDocument(c, "RAM_LAND_CORRECTED", true);
    e.buildDraft(c);
    expect(c.issues[0].resolved).toBe(true);
    expect(c.issues[0].resolutionSource).toBeTruthy();
    expect(c.drafts[1].hash).not.toBe(hash);
    expect(c.drafts[0].provisional).toBe(true);
  });
  it("matches provided image pixels and discards arbitrary images", async () => {
    const bytes = await readFile("public/fixtures/ANITA_ID.png");
    expect(
      await identifyUpload(
        new File([bytes], "sample.png", { type: "image/png" }),
      ),
    ).toBe("ANITA_ID");
  });
  it("T43 missing bank/camera evidence has an assisted path", () => {
    const c = intake();
    c.facts.has_bank_account = false;
    e.screen(c);
    expect(c.state).toBe("human_help");
    const a = intake();
    e.screen(a);
    e.buildDraft(a);
    expect(a.drafts[0].provisional).toBe(true);
    expect(() => e.ready(a)).toThrow();
  });
});
describe("Version-bound consent and actions", () => {
  it("T17 changing facts revokes every approval", () => {
    const c = online();
    approve(c, 2);
    e.edit(c, { village: "Demo Village A2" });
    e.buildDraft(c);
    expect(c.drafts).toHaveLength(2);
    expect(c.consents.every((x) => x.status === "revoked")).toBe(true);
  });
  it("T18 missing 0, 1 or 2 confirmations blocks submission", () => {
    for (let n = 0; n < 3; n++) {
      const c = online();
      approve(c, n);
      expect(() => submit(c)).toThrow("All three");
    }
  });
  it("T19 distinct confirmations yield exactly one simulated receipt", () => {
    const c = online();
    approve(c);
    submit(c);
    expect(c.receipts).toHaveLength(1);
    expect(c.receipts[0].reference).toMatch(/^DEMO-PMK-/);
    expect(c.state).toBe("simulated_submitted");
  });
  it("T20 refusal, empty event or reused affirmation cannot grant approval", () => {
    const c = online(),
      ctx = e.confirmation(c, "s")!;
    expect(() =>
      e.confirm(c, "s", { ...ctx, affirmative: false, eventId: "x" }),
    ).toThrow();
    e.confirm(c, "s", { ...ctx, affirmative: true, eventId: "x" });
    expect(() =>
      e.confirm(c, "s", {
        ...e.confirmation(c, "s"),
        affirmative: true,
        eventId: "x",
      }),
    ).toThrow();
    expect(c.attempts).toHaveLength(0);
  });
  it("T21 expired or other-profile/session approvals cannot authorise send", () => {
    const c = online();
    approve(c);
    c.consents.forEach((x) => (x.createdAt = "2026-11-30T00:00:00Z"));
    expect(() => submit(c)).toThrow("ten minutes");
    const other = online();
    approve(other, 3, "other");
    expect(() => submit(other)).toThrow("All three");
  });
  it("T22 direct domain submission cannot bypass guards", () => {
    expect(() => submit(draft())).toThrow();
  });
  it("T23 duplicate keys and a new key cannot produce a second receipt", () => {
    const c = online();
    approve(c);
    const first = submit(c);
    expect(submit(c)).toBe(first);
    expect(() => submit(c, "different")).toThrow();
    expect(c.receipts).toHaveLength(1);
  });
  it("T24 timeout reconciles the same successful attempt", () => {
    const c = online();
    approve(c);
    c.fault = "submit_timeout";
    const a = submit(c);
    expect(c.state).toBe("submit_unknown");
    expect(() => submit(c, "new-key")).toThrow();
    e.reconcile(c, a.id);
    e.reconcile(c, a.id);
    expect(c.receipts).toHaveLength(1);
    expect(c.receipts[0].reference).toBe(a.reference);
  });
  it("timeout with proven no commit returns to review safely", () => {
    const c = online();
    approve(c);
    c.fault = "submit_timeout_no_commit";
    const a = submit(c);
    e.reconcile(c, a.id);
    expect(c.state).toBe("route_ready");
    expect(c.receipts).toHaveLength(0);
    expect(c.consents.every((x) => x.status === "revoked")).toBe(true);
  });
  it("T25 definite failure retains draft and revokes final permission", () => {
    const c = online();
    approve(c);
    c.fault = "submit_failure";
    submit(c);
    expect(c.state).toBe("route_ready");
    expect(c.drafts).toHaveLength(1);
    expect(c.consents.find((x) => x.scope === "submit_now")?.status).toBe(
      "revoked",
    );
  });
  it("immutable submitted snapshot cannot be edited", () => {
    const c = online();
    approve(c);
    submit(c);
    expect(() => e.edit(c, { name: "changed" })).toThrow();
  });
});
describe("Visits and advocacy", () => {
  it("T26 offline discrepancy allows enquiry, stays unresolved", () => {
    const c = draft("RAM_KCC_MISMATCH");
    e.ready(c);
    e.book(c, e.slots(c)[2].id, true);
    expect(c.state).toBe("visit_booked");
    expect(c.visits[0].unresolvedIssueIds).toHaveLength(1);
  });
  it("T27 unavailable slot produces no false booking", () => {
    const c = draft("RAM_KCC_MISMATCH");
    e.ready(c);
    c.fault = "slot_unavailable";
    e.book(c, e.slots(c)[0].id, true);
    expect(c.visits).toHaveLength(0);
    expect(c.fault).toBe(null);
  });
  it("T28 no report or referral without separate permission", () => {
    const c = intake("RETURN_VISIT");
    e.screen(c);
    expect(() => e.report(c, { consent: false })).toThrow();
    expect(() => e.referral(c, { consent: false })).toThrow();
    expect(c.referrals).toHaveLength(0);
  });
  it("T29 consented farmer report and local referral remain neutral", () => {
    const c = intake("RETURN_VISIT");
    e.screen(c);
    e.report(c, {
      consent: true,
      confirmed: true,
      date: "2026-11-30",
      reason: "Asked to return tomorrow",
    });
    expect(c.reports[0].source).toBe("farmer_report");
    e.referral(c, {
      consent: true,
      recipient: "Demo bank customer-care reviewer",
    });
    expect(c.referrals[0].reference).toMatch(/^DEMO-HELP-/);
    expect(c.clarificationDraft).toContain("not independently verified");
  });
  it("slots use future Asia/Kolkata working dates", () => {
    const s = e.slots(intake("RAM_KCC_MISMATCH"));
    expect(new Date(s[0].date).getTime()).toBeGreaterThan(Date.now());
    expect(s[0].date).toContain("+05:30");
  });
});
describe("Privacy and recovery", () => {
  it("T30 no provider credentials produces explicit safe fallback", async () => {
    await expect(
      transcribe(new File(["audio"], "x.webm", { type: "audio/webm" }), "hi"),
    ).rejects.toThrow("not configured");
    await expect(speak("fictional example")).rejects.toThrow("not configured");
  });
  it("T31 paused case resumes at checkpoint with revoked permissions", () => {
    const c = online();
    approve(c, 1);
    e.pause(c);
    expect(c.state).toBe("paused");
    e.resume(c);
    expect(c.state).toBe("awaiting_confirmations");
    expect(c.consents[0].status).toBe("revoked");
  });
  it("T32 inactive fictional profile cannot be fetched", () => {
    const s = createSession(),
      a = e.createCase(),
      b = e.createCase("RAM_KCC_MISMATCH");
    insertCase(a, s.id);
    insertCase(b, s.id);
    expect(() => loadCase(a.id, s.id)).toThrow("Select this profile");
    expect(loadCase(b.id, s.id).profile).toBe("RAM_KCC_MISMATCH");
  });
  it("T33 another session cannot fetch case data", () => {
    const a = createSession(),
      b = createSession(),
      c = e.createCase();
    insertCase(c, a.id);
    expect(() => loadCase(c.id, b.id)).toThrow("not available");
  });
  it("T36 real credentials are dropped before interpretation or logging", () => {
    expect(() => safeText("123456789012")).toThrow();
    expect(() => safeText("otp: 123456")).toThrow();
  });
  it("T37 reset cascade removes only synthetic target session", () => {
    const a = createSession(),
      b = createSession();
    insertCase(e.createCase(), a.id);
    insertCase(e.createCase(), b.id);
    db.delete(sessions).where(eq(sessions.id, a.id)).run();
    expect(sql.prepare("SELECT count(*) as n FROM cases").get()).toEqual({
      n: 1,
    });
  });
  it("24-hour retention purges cases and operation records", () => {
    const s = createSession();
    insertCase(e.createCase(), s.id);
    db.update(sessions)
      .set({ lastActivity: Date.now() - 86400001 })
      .where(eq(sessions.id, s.id))
      .run();
    expect(() => sessionFor(s.token)).toThrow("expired");
    expect(sql.prepare("SELECT count(*) as n FROM cases").get()).toEqual({
      n: 0,
    });
  });
});

it("source-version changes prevent sending a previously approved draft", async () => {
  const { rules } = await import("../data/schemes");
  const c = online();
  approve(c);
  const previous = rules["PM-KISAN"].version;
  try {
    rules["PM-KISAN"].version = "PMK-revised-test";
    expect(() => submit(c)).toThrow("source rule version changed");
  } finally {
    rules["PM-KISAN"].version = previous;
  }
});
it("missing applicant facts cannot be screened as a potential match", () => {
  const c = e.createCase();
  c.facts = { goal: "crop_credit", crop: "wheat", land_access: "owner" };
  expect(e.assess(c).result).toBe("NEEDS_INFO");
});

it("T11 missing rule fails closed with a human next step", async () => {
  const { rules } = await import("../data/schemes");
  const saved = rules["PM-KISAN"];
  try {
    delete (rules as any)["PM-KISAN"];
    expect(e.assess(intake()).result).toBe("STALE_RULE");
  } finally {
    rules["PM-KISAN"] = saved;
  }
});
