import { beforeEach, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST, GET } from "../src/app/api/[...path]/route";
import { sql, db, cases, sessions } from "../src/server/db";
import { eq } from "drizzle-orm";
let cookie = "";
async function request(
  path: string,
  body?: unknown,
  token = "",
  cookieOverride = cookie,
) {
  const req = new NextRequest(`http://localhost:3000/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      cookie: cookieOverride,
      "content-type": "application/json",
      ...(token ? { "x-demo-token": token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const r = await (body === undefined ? GET(req) : POST(req));
  const data = await r.json();
  return { r, data };
}
async function create(profile = "ANITA_ONLINE", fixture = true) {
  return (
    await request(
      "cases",
      { consent: true, profile, fixture },
      "local-demo-only",
    )
  ).data;
}
async function action(
  c: any,
  path: string,
  body: Record<string, unknown> = {},
) {
  return request(
    `cases/${c.id}/${path}`,
    { requestId: crypto.randomUUID(), expectedRevision: c.revision, ...body },
    "local-demo-only",
  );
}
async function online() {
  let c = await create();
  c = (await action(c, "assess")).data;
  for (const fixture of ["ANITA_ID", "ANITA_LAND", "ANITA_BANK"])
    c = (await action(c, "documents", { fixture, consent: true })).data;
  c = (await action(c, "drafts")).data;
  c = (await action(c, "route")).data;
  return c;
}
beforeEach(async () => {
  vi.useRealTimers();
  vi.setSystemTime(new Date("2026-11-30T06:30:00Z"));
  sql.exec("DELETE FROM sessions");
  const { r } = await request("session", {}, "", "");
  cookie = r.headers.get("set-cookie")!.split(";")[0];
});
it("T22 direct API calls enforce ownership, consent, method and revision", async () => {
  let c = await online();
  expect(
    (
      await action(c, "submit", {
        hash: c.drafts[0].hash,
        idempotencyKey: "attempt-1",
      })
    ).data.error,
  ).toBe("consent_required");
  expect((await request(`cases/${c.id}/pause`)).r.status).toBe(405);
  expect((await action(c, "pause", { expectedRevision: 999 })).data.error).toBe(
    "stale_revision",
  );
  expect((await request(`cases/${c.id}`, undefined, "", "")).r.status).toBe(
    401,
  );
});
it("T34 late turns cannot overwrite a newer fact, repeated turns are idempotent", async () => {
  const c = await create("RAM_KCC_MISMATCH", false),
    id = crypto.randomUUID();
  const body = {
    requestId: id,
    expectedRevision: c.revision,
    fields: { goal: "crop_credit" },
  };
  const first = await request(`cases/${c.id}/facts`, body);
  const duplicate = await request(`cases/${c.id}/facts`, body);
  expect(duplicate.data.revision).toBe(first.data.revision);
  expect(
    (await action(c, "facts", { fields: { name: "Late response" } })).data
      .error,
  ).toBe("stale_revision");
});
it("T38 API online journey gives one receipt under simultaneous duplicate requests", async () => {
  let c = await online();
  for (let n = 0; n < 3; n++)
    c = (
      await action(c, "confirmations", {
        ...c.confirmation,
        affirmative: true,
        eventId: crypto.randomUUID(),
      })
    ).data;
  const body = {
    requestId: crypto.randomUUID(),
    expectedRevision: c.revision,
    hash: c.drafts[0].hash,
    idempotencyKey: "same-send-key",
  };
  const results = await Promise.all([
    request(`cases/${c.id}/submit`, body),
    request(`cases/${c.id}/submit`, {
      ...body,
      requestId: crypto.randomUUID(),
    }),
  ]);
  expect(results.every((x) => x.r.status === 200)).toBe(true);
  expect(results[0].data.receipts[0].reference).toBe(
    results[1].data.receipts[0].reference,
  );
  expect(sql.prepare("SELECT count(*) as n FROM cases").get()).toEqual({
    n: 1,
  });
});
it("T39 API offline mismatch retains issue in mocked appointment", async () => {
  let c = await create("RAM_KCC_MISMATCH");
  c = (await action(c, "assess")).data;
  for (const fixture of ["RAM_ID", "RAM_LAND_MISMATCH"])
    c = (await action(c, "documents", { fixture, consent: true })).data;
  c = (await action(c, "drafts")).data;
  c = (await action(c, "route")).data;
  c = (await action(c, "visits", { slotId: c.slots[2].id, consent: true }))
    .data;
  expect(c.state).toBe("visit_booked");
  expect(c.visits[0].unresolvedIssueIds).toHaveLength(1);
});
it("T40 fixture API journeys make no provider network calls", async () => {
  const spy = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(new Error("network prohibited"));
  try {
    const c = await online();
    expect(c.state).toBe("awaiting_confirmations");
    expect(spy).not.toHaveBeenCalled();
  } finally {
    spy.mockRestore();
  }
});
it("T21/T32 profile switch revokes permissions; cross-session fetch returns no case", async () => {
  const c = await online();
  await action(c, "confirmations", {
    ...c.confirmation,
    affirmative: true,
    eventId: crypto.randomUUID(),
  });
  await request("cases", {
    consent: true,
    profile: "RAM_KCC_MISMATCH",
    replace: true,
  });
  expect((await request(`cases/${c.id}`)).data.error).toBe("inactive_profile");
  const saved = db.select().from(cases).where(eq(cases.id, c.id)).get()!.data;
  expect(saved.consents.every((x) => x.status === "revoked")).toBe(true);
  const other = await request("session", {}, "", "");
  const otherCookie = other.r.headers.get("set-cookie")!.split(";")[0];
  expect(
    (await request(`cases/${c.id}`, undefined, "", otherCookie)).r.status,
  ).toBe(404);
});
it("T31 private resume never reveals case before profile gate; lock enforces privacy", async () => {
  const c = await create();
  await request("session/lock", {});
  expect((await request(`cases/${c.id}`)).r.status).toBe(423);
  expect((await request("session")).data).toEqual({
    session: true,
    hasCase: true,
  });
  expect(
    (await request("session/resume", { private: true, profile: "SUNiTA" })).r
      .status,
  ).toBe(404);
  const resumed = await request("session/resume", {
    private: true,
    profile: c.profile,
  });
  expect(resumed.data.id).toBe(c.id);
});
it("T37 operator reset requires token and confirmation; resets one case", async () => {
  const c = await create();
  expect(
    (
      await request(`cases/${c.id}/demo`, {
        requestId: "reset-1",
        expectedRevision: 0,
        operation: "reset",
        confirmed: true,
      })
    ).r.status,
  ).toBe(403);
  expect(
    (await action(c, "demo", { operation: "reset", confirmed: false })).r
      .status,
  ).toBe(400);
  const reset = await action(c, "demo", {
    operation: "reset",
    confirmed: true,
  });
  expect(reset.data.facts).toEqual({});
});
it("requires exact draft prompt context and a fresh event per approval", async () => {
  const c = await online();
  expect(
    (
      await action(c, "confirmations", {
        ...c.confirmation,
        hash: "forged",
        affirmative: true,
        eventId: "x",
      })
    ).data.error,
  ).toBe("stale_draft");
});
it("CSRF rejects cross-origin writes", async () => {
  const req = new NextRequest("http://localhost:3000/api/session", {
    method: "POST",
    headers: { origin: "http://evil.example" },
  });
  expect((await POST(req)).status).toBe(403);
});
it("T36 refusal of actual credentials is a safe API error", async () => {
  const c = await create("ANITA_ONLINE", false);
  const res = await action(c, "turns", { text: "123456789012" });
  expect(res.data.error).toBe("sensitive_data");
  expect(JSON.stringify(res.data)).not.toContain("123456789012");
});
it("inactivity locks sessions before a state change", async () => {
  const c = await create();
  sql.prepare("UPDATE sessions SET last_activity=?").run(Date.now() - 600001);
  expect((await action(c, "facts", { fields: { name: "New" } })).r.status).toBe(
    423,
  );
});
it("voice consent is prompt-bound, final clear affirmation runs guarded simulator", async () => {
  let c = await online();
  for (let n = 0; n < 3; n++)
    c = (await action(c, "turns", { text: "हाँ", context: c.confirmation }))
      .data;
  expect(c.state).toBe("simulated_submitted");
  expect(c.receipts).toHaveLength(1);
});
it("unclear consent and silence do not send", async () => {
  let c = await online();
  c = (await action(c, "turns", { text: "ठीक है", context: c.confirmation }))
    .data;
  expect(c.consents).toHaveLength(0);
  expect(c.receipts).toHaveLength(0);
});

it("temporary case is deleted on lock rather than exposed on resume", async () => {
  const c = (await request("cases", { consent: true, keepCase: false })).data;
  await request("session/lock", {});
  expect(
    db.select().from(cases).where(eq(cases.id, c.id)).get(),
  ).toBeUndefined();
  expect(
    (await request("session/resume", { private: true, profile: c.profile })).r
      .status,
  ).toBe(400);
});
it("sample answer provenance remains explicitly a fixture", async () => {
  let c = await create("ANITA_ONLINE", false);
  c = (await action(c, "turns", { text: "Sample answer", sample: true })).data;
  c = (await action(c, "pending", { confirmed: true })).data;
  expect(c.factSources.goal.source).toBe("fixture");
});

it("T05/T17 spoken correction waits for confirmation and preserves draft evidence", async () => {
  let c = await create("RAM_KCC_MISMATCH");
  c = (await action(c, "assess")).data;
  for (const fixture of ["RAM_ID", "RAM_LAND_MISMATCH"])
    c = (await action(c, "documents", { fixture, consent: true })).data;
  c = (await action(c, "drafts")).data;
  c = (
    await action(c, "turns", {
      text: "नहीं, तीस नहीं पैंतीस हजार",
      source: "voice",
    })
  ).data;
  expect(c.facts.requested_amount).toBe(30000);
  expect(c.pending.requested_amount).toBe(35000);
  expect((await action(c, "route")).data.error).toBe("confirmation_required");
  c = (await action(c, "turns", { text: "हाँ" })).data;
  expect(c.facts.requested_amount).toBe(35000);
  expect(c.issues.some((i: any) => !i.resolved)).toBe(true);
  c = (await action(c, "drafts")).data;
  expect(c.drafts).toHaveLength(2);
  expect(c.drafts[0].content.requested_amount).toBe(30000);
});

it("T25 a definite failure can retry only after renewed final permission", async () => {
  let c = await online();
  c = (await action(c, "demo", { operation: "fault", fault: "submit_failure" }))
    .data;
  for (let i = 0; i < 3; i++)
    c = (await action(c, "turns", { text: "हाँ", context: c.confirmation }))
      .data;
  expect(c.state).toBe("route_ready");
  expect(c.receipts).toHaveLength(0);
  c = (await action(c, "retry")).data;
  expect(c.confirmation.scope).toBe("submit_now");
  c = (await action(c, "turns", { text: "हाँ", context: c.confirmation })).data;
  expect(c.state).toBe("simulated_submitted");
  expect(c.attempts).toHaveLength(2);
  expect(c.attempts[0].key).not.toBe(c.attempts[1].key);
  expect(c.receipts).toHaveLength(1);
});

it("hosted HTTPS origin works behind the Azure HTTP proxy and issues Secure cookies", async () => {
  vi.stubEnv("APP_ORIGIN", "https://kisan-demo.azurewebsites.net");
  try {
    const req = new NextRequest("http://localhost:8080/api/session", {
      method: "POST",
      headers: {
        origin: "https://kisan-demo.azurewebsites.net",
        host: "localhost:8080",
        "content-type": "application/json",
      },
      body: "{}",
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toContain("Secure");
  } finally {
    vi.unstubAllEnvs();
  }
});
it("hosted operator endpoints stay disabled even when the proxy hostname is localhost", async () => {
  const c = await create("ANITA_ONLINE", false);
  vi.stubEnv("DEMO_OPERATOR_ENABLED", "false");
  try {
    expect((await action(c, "demo", { operation: "fill" })).r.status).toBe(403);
  } finally {
    vi.unstubAllEnvs();
  }
});
it("health endpoint verifies database access without revealing a session", async () => {
  const health = await request("health", undefined, "", "");
  expect(health.data).toEqual({ status: "ok", mode: "demo" });
  expect(health.r.headers.get("set-cookie")).toBeNull();
});
