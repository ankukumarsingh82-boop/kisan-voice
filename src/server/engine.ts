import { randomUUID } from "node:crypto";
import {
  profiles,
  documents as fixtureDocs,
  exclusionKeys,
} from "../../data/fixtures";
import { rules } from "../../data/schemes";
import { digest, DomainError } from "./db";
import { nextQuestion } from "./questions";
import type { Assessment, CaseData, Facts, Scope, State, Slot } from "./types";
import { agentInstruction } from "./agent-view";
const now = () => new Date().toISOString();
export const scopes: Scope[] = [
  "review_details",
  "share_and_declarations",
  "submit_now",
];
export const scopeText: Record<Scope, string> = {
  review_details:
    "पहली अनुमति। अभी सुनाए गए इसी डेमो आवेदन की जानकारी क्या सही है? साफ़ हाँ या नहीं कहिए।",
  share_and_declarations:
    "दूसरी अनुमति। क्या इसी डेमो आवेदन की जानकारी स्थानीय सिम्युलेटर में जाँच के लिए साझा करूँ? किसी सरकारी पोर्टल पर कुछ नहीं जाएगा। साफ़ हाँ या नहीं कहिए।",
  submit_now:
    "तीसरी और अंतिम अनुमति। क्या मैं इसी डेमो आवेदन को अभी भेज दूँ? यह केवल अभ्यास है, असली सरकारी आवेदन नहीं। साफ़ हाँ या नहीं कहिए।",
};
const transitions: Record<State, State[]> = {
  new: ["intake", "paused", "cancelled"],
  intake: ["intake", "screening", "paused", "cancelled"],
  screening: ["document_review", "human_help", "no_match", "paused"],
  document_review: ["document_review", "draft_review", "human_help", "paused"],
  draft_review: ["document_review", "route_ready", "paused", "cancelled"],
  route_ready: [
    "awaiting_confirmations",
    "offline_visit",
    "human_help",
    "draft_review",
  ],
  awaiting_confirmations: [
    "awaiting_confirmations",
    "draft_review",
    "submitting",
    "paused",
    "cancelled",
  ],
  submitting: ["simulated_submitted", "submit_unknown", "route_ready"],
  submit_unknown: ["simulated_submitted", "route_ready", "human_help"],
  offline_visit: ["visit_booked", "human_help", "draft_review"],
  visit_booked: ["post_visit", "draft_review", "paused"],
  post_visit: [
    "human_help",
    "document_review",
    "offline_visit",
    "resolved",
    "paused",
  ],
  simulated_submitted: ["post_visit", "resolved", "paused"],
  no_match: ["intake", "human_help", "resolved"],
  human_help: ["human_help", "intake", "document_review", "resolved", "paused"],
  paused: [],
  resolved: [],
  cancelled: [],
};
export function move(c: CaseData, state: State) {
  if (c.state === state) return;
  if (c.state === "paused") {
    if (state !== c.lastReviewableState)
      throw new DomainError(
        "invalid_state",
        "Resume from the last saved step.",
      );
  } else if (!transitions[c.state].includes(state))
    throw new DomainError(
      "invalid_state",
      `This action is unavailable at ${c.state}.`,
    );
  c.state = state;
}
export function event(c: CaseData, kind: string, detail = "") {
  c.events.push({
    id: randomUUID(),
    kind,
    detail,
    at: now(),
    revision: c.revision + 1,
  });
}
export function createCase(
  profile = "ANITA_ONLINE",
  language = "hi",
  keepCase = true,
): CaseData {
  if (!profiles[profile])
    throw new DomainError(
      "validation_failed",
      "Choose a known fictional profile.",
    );
  const c: CaseData = {
    id: randomUUID(),
    profile,
    alias: profiles[profile].alias,
    language,
    state: "new",
    lastReviewableState: "intake",
    revision: 0,
    createdAt: now(),
    updatedAt: now(),
    facts: {},
    factSources: {},
    pending: null,
    question: "goal",
    assessment: null,
    documents: [],
    issues: [],
    drafts: [],
    consents: [],
    attempts: [],
    receipts: [],
    visits: [],
    reports: [],
    referrals: [],
    events: [],
    processed: {},
    fault: null,
    failures: 0,
    keepCase,
    privacy: true,
  };
  move(c, "intake");
  return c;
}
export function recordFacts(c: CaseData, fields: Facts, source = "voice") {
  for (const [key, value] of Object.entries(fields)) {
    c.facts[key] = value;
    c.factSources[key] = { source, confirmed: true, raw: value };
  }
  c.question = nextQuestion(c)?.key || "";
}
export function fillFixture(c: CaseData) {
  if (c.state !== "intake")
    throw new DomainError(
      "invalid_state",
      "Fixture intake is only available before screening.",
    );
  recordFacts(
    c,
    { goal: profiles[c.profile].goal, ...profiles[c.profile].facts },
    "fixture",
  );
  event(c, "fixture_intake", "Explicitly loaded synthetic background facts");
}
export function assess(c: CaseData, stale = false): Assessment {
  const scheme: Assessment["scheme"] =
    c.facts.goal === "income_support" ? "PM-KISAN" : "KCC";
  const rule = rules[scheme];
  if (!rule) {
    const unavailable: Assessment = {
      scheme,
      result: "STALE_RULE",
      reason:
        "No reviewed rule is available. Ask an authorised helper to verify this pathway.",
      unknown: [],
      source: "unavailable",
      ruleVersion: "unavailable",
    };
    c.assessment = unavailable;
    return unavailable;
  }
  let result: Assessment["result"] = "POTENTIAL_MATCH";
  let reason =
    scheme === "KCC"
      ? "KCC may fit crop working capital. The bank decides evidence, terms and approval."
      : "PM-KISAN may fit this fictional landholding family. Official verification is still required.";
  let unknown: string[] = [];
  if (
    stale ||
    c.fault === "stale_rule" ||
    Date.now() > new Date(rule.staleAfter + "T00:00:00Z").getTime()
  ) {
    result = "STALE_RULE";
    reason =
      "This demonstration rule is stale. Ask an authorised helper to verify current requirements.";
  } else if (
    ["name", "state", "district", "village", "land_access"].some(
      (k) => !c.facts[k],
    )
  ) {
    result = "NEEDS_INFO";
    unknown = ["name", "state", "district", "village", "land_access"].filter(
      (k) => !c.facts[k],
    );
    reason =
      "Some essential location or applicant facts are missing. Ask a clarifying question or use human assistance.";
  } else if (c.facts.goal === "income_support") {
    if (c.facts.family_land === false) {
      result = "NOT_MATCHED_UNDER_KNOWN_RULES";
      reason =
        "This narrow PM-KISAN pathway requires relevant family landholding. Tenant-only cultivation does not establish that condition.";
    } else if (c.facts.existing_pm_kisan === true) {
      result = "NEEDS_HUMAN_REVIEW";
      reason =
        "A registration or benefit already exists. Use status assistance rather than creating a duplicate registration.";
    } else {
      const keys = [
        "family_land",
        "existing_pm_kisan",
        ...exclusionKeys.map((k) => `exclusion_${k}`),
      ];
      unknown = keys.filter(
        (k) =>
          c.facts[k] === undefined ||
          c.facts[k] === null ||
          c.facts[k] === "unknown",
      );
      if (unknown.length) {
        result = "NEEDS_HUMAN_REVIEW";
        reason =
          "An eligibility or exclusion answer is uncertain. An authorised helper must verify it before submission.";
      } else if (
        exclusionKeys.some((k) => c.facts[`exclusion_${k}`] === true)
      ) {
        result = "NEEDS_HUMAN_REVIEW";
        reason =
          "A reported exclusion category needs an authorised review, including any applicable exceptions. Submission is blocked.";
        if (
          c.facts.exclusion_institutional === true ||
          c.facts.exclusion_income_tax === true
        ) {
          result = "NOT_MATCHED_UNDER_KNOWN_RULES";
          reason =
            "A reported applicable exclusion conflicts with the demonstration rules. You can request human verification.";
        }
      } else if (c.facts.has_bank_account !== true) {
        result = "NEEDS_HUMAN_REVIEW";
        reason =
          "Bank-account availability is unresolved. Do not invent account details; use assisted preparation.";
      }
    }
  } else if (c.facts.goal === "visit_problem") {
    result = "NEEDS_HUMAN_REVIEW";
    reason =
      "We can record your visit with permission and prepare a factual next step.";
  } else if (
    c.facts.goal !== "crop_credit" ||
    /personal|wedding|marriage|शादी/i.test(String(c.facts.purpose))
  ) {
    result = "NOT_MATCHED_UNDER_KNOWN_RULES";
    reason =
      "No suitable pathway was found in the two-scheme demonstration corpus. A helper can review other options.";
  } else if (c.facts.existing_kcc === true) {
    result = "NEEDS_HUMAN_REVIEW";
    reason =
      "Ask your bank about renewal or limits for your existing KCC; do not create a duplicate request.";
  } else if (
    !c.facts.crop ||
    !c.facts.land_access ||
    c.facts.land_access === "unknown"
  ) {
    result = "NEEDS_INFO";
    reason =
      "Crop and land-arrangement information is needed to suggest a pathway.";
  } else if (
    c.facts.land_access === "tenant" ||
    c.facts.land_access === "sharecropper"
  ) {
    reason =
      "Tenant and sharecropper KCC pathways may be considered. A bank or group-assistance helper must check cultivation evidence; owning title is not required by this screen.";
  }
  const assessment: Assessment = {
    scheme,
    result,
    reason,
    unknown,
    source: rule.source,
    ruleVersion: rule.version,
  };
  c.assessment = assessment;
  return assessment;
}
export function screen(c: CaseData) {
  if (c.pending)
    throw new DomainError(
      "confirmation_required",
      "Confirm the proposed facts first.",
    );
  if (c.state === "intake") move(c, "screening");
  if (c.state !== "screening")
    throw new DomainError("invalid_state", "Screening is unavailable here.");
  const a = assess(c);
  if (a.result === "NOT_MATCHED_UNDER_KNOWN_RULES") move(c, "no_match");
  else if (a.result !== "POTENTIAL_MATCH") move(c, "human_help");
  else move(c, "document_review");
  event(c, "screening", a.result);
}
const normal = (v: unknown) =>
  String(v || "")
    .toLowerCase()
    .replace(/[\p{P}\p{Z}\s]/gu, "");
export function checkDocuments(c: CaseData) {
  const active = c.documents.filter((d) => d.quality === "clear");
  const id = active
      .filter((d) => d.type === "DEMO_ID_CARD" && d.fields.name)
      .at(-1),
    land = active.filter((d) => d.type === "DEMO_LAND_RECORD").at(-1);
  const mismatches: { type: string; description: string }[] = [];
  if (id && c.facts.name && normal(c.facts.name) !== normal(id.fields.name))
    mismatches.push({
      type: "applicant_name_mismatch",
      description:
        "The applicant name differs from the identity sample. Ask for an evidence review; changing a draft is not identity verification.",
    });
  if (c.documents.some((d) => d.quality === "blurred") && !id)
    mismatches.push({
      type: "quality",
      description:
        "The synthetic image is unreadable. Retake it or ask for assistance.",
    });
  if (
    ["owner", "joint_owner"].includes(String(c.facts.land_access)) &&
    id &&
    land
  ) {
    if (normal(id.fields.name) !== normal(land.fields.name))
      mismatches.push({
        type: "name_mismatch",
        description: `Possible spelling discrepancy: ${id.fields.name} / ${land.fields.name}. Original evidence must be checked; editing the draft does not resolve this.`,
      });
    if (
      land.fields.land_area !== undefined &&
      c.facts.land_area !== undefined &&
      (land.fields.land_area !== c.facts.land_area ||
        land.fields.land_unit !== c.facts.land_unit)
    )
      mismatches.push({
        type: "area_mismatch",
        description:
          "The area or unit differs from the land evidence. Keep the originals and request a review.",
      });
    if (
      id.fields.village &&
      land.fields.village &&
      normal(id.fields.village) !== normal(land.fields.village)
    )
      mismatches.push({
        type: "location_mismatch",
        description: "Locations differ between the synthetic records.",
      });
  }
  for (const issue of c.issues) {
    if (!issue.resolved && !mismatches.some((m) => m.type === issue.type)) {
      issue.resolved = true;
      issue.resolutionSource = active.at(-1)?.id;
    }
  }
  for (const m of mismatches)
    if (!c.issues.some((i) => i.type === m.type && !i.resolved))
      c.issues.push({
        id: randomUUID(),
        ...m,
        severity: "blocker",
        resolved: false,
      });
}
export function addDocument(c: CaseData, fixture: string, consent: boolean) {
  if (!consent)
    throw new DomainError(
      "consent_required",
      "Please permit synthetic document processing first.",
    );
  if (!["document_review", "draft_review"].includes(c.state))
    throw new DomainError(
      "invalid_state",
      "Documents can be checked at the document review step.",
    );
  const doc = fixtureDocs[fixture];
  if (!doc)
    throw new DomainError(
      "needs_human_review",
      "Fixture extraction only recognises the prepared synthetic samples. Use a provided sample or request assistance.",
    );
  if (c.state === "draft_review") {
    invalidate(c);
    move(c, "document_review");
  }
  c.documents.push({
    id: randomUUID(),
    fixture,
    type: doc.type,
    fields: { ...doc.fields },
    quality: doc.blur ? "blurred" : "clear",
    provider: "fixture extraction — not OCR",
    createdAt: now(),
  });
  checkDocuments(c);
  event(c, "document_checked", fixture);
}
export function invalidate(c: CaseData) {
  for (const consent of c.consents) consent.status = "revoked";
  if (c.agent) {
    c.agent.documentConsent = false;
    c.agent.uiAction = undefined;
    if (
      ["camera_ready", "upload_ready", "photo_review"].includes(
        c.agent.stage || "",
      )
    )
      c.agent.stage = undefined;
  }
}
export function buildDraft(c: CaseData) {
  if (c.state !== "document_review")
    throw new DomainError(
      "invalid_state",
      "Review documents before creating a draft.",
    );
  if (c.pending)
    throw new DomainError(
      "confirmation_required",
      "Confirm proposed corrections first.",
    );
  if (!c.assessment)
    throw new DomainError("needs_human_review", "Screen this case first.");
  checkDocuments(c);
  invalidate(c);
  const content = Object.fromEntries(
    Object.entries(c.facts).sort(([a], [b]) => a.localeCompare(b)),
  );
  const route: "online" | "offline" =
    c.assessment.scheme === "PM-KISAN" ? "online" : "offline";
  const provisional =
    c.issues.some((i) => !i.resolved) ||
    !requiredDocuments(c) ||
    c.facts.land_access === "tenant";
  const version = c.drafts.length + 1;
  const draft = {
    id: randomUUID(),
    version,
    hash: digest(
      JSON.stringify({
        content,
        version,
        route,
        ruleVersion: c.assessment.ruleVersion,
        issues: c.issues,
      }),
    ),
    content,
    scheme: c.assessment.scheme,
    ruleVersion: c.assessment.ruleVersion,
    route,
    provisional,
    issues: structuredClone(c.issues),
    createdAt: now(),
  };
  c.drafts.push(draft);
  move(c, "draft_review");
  event(
    c,
    "draft_created",
    `Version ${version}${provisional ? " · provisional" : ""}`,
  );
  return draft;
}
export function requiredDocuments(c: CaseData) {
  const types = c.documents
    .filter((d) => d.quality === "clear")
    .map((d) => d.type);
  return (
    types.includes("DEMO_ID_CARD") &&
    types.includes("DEMO_LAND_RECORD") &&
    (c.assessment?.scheme !== "PM-KISAN" ||
      types.includes("DEMO_BANK_REFERENCE"))
  );
}
export function ready(c: CaseData) {
  if (c.pending)
    throw new DomainError(
      "confirmation_required",
      "Confirm or decline the proposed correction first.",
    );
  if (!c.drafts.length)
    throw new DomainError("missing_required_field", "Prepare a draft first.");
  move(c, "route_ready");
  if (c.drafts.at(-1)!.route === "online") {
    const a = assess(c);
    if (
      a.result !== "POTENTIAL_MATCH" ||
      !requiredDocuments(c) ||
      c.issues.some((i) => !i.resolved)
    )
      throw new DomainError(
        "needs_human_review",
        "Submission needs usable documents, complete screening and no unresolved issues.",
      );
    move(c, "awaiting_confirmations");
  } else move(c, "offline_visit");
  event(c, "route_ready");
}
export function confirmation(c: CaseData, sessionId: string) {
  const draft = c.drafts.at(-1);
  if (c.state !== "awaiting_confirmations" || !draft) return null;
  const approved = c.consents.filter(
    (x) =>
      x.status === "approved" &&
      x.draftId === draft.id &&
      x.sessionId === sessionId &&
      x.promptHash === digest(scopeText[x.scope]) &&
      Date.now() - new Date(x.createdAt).getTime() < 600000,
  );
  const scope = scopes.find((s) => !approved.some((x) => x.scope === s));
  if (!scope) return null;
  return {
    scope,
    prompt: scopeText[scope],
    promptId: `${draft.id}:${scope}:v1`,
    promptHash: digest(scopeText[scope]),
    draftId: draft.id,
    version: draft.version,
    hash: draft.hash,
  };
}
export function confirm(
  c: CaseData,
  sessionId: string,
  input: Record<string, unknown>,
) {
  if (c.pending)
    throw new DomainError(
      "confirmation_required",
      "Resolve the proposed correction first.",
    );
  if (input.affirmative !== true)
    throw new DomainError(
      "consent_required",
      "A clear affirmation is required for this step.",
    );
  const ctx = confirmation(c, sessionId);
  if (
    !ctx ||
    ["scope", "promptId", "promptHash", "draftId", "version", "hash"].some(
      (k) => input[k] !== ctx[k as keyof typeof ctx],
    )
  )
    throw new DomainError(
      "stale_draft",
      "Please review the current confirmation prompt.",
      409,
    );
  if (
    typeof input.eventId !== "string" ||
    !input.eventId ||
    c.consents.some((x) => x.eventId === input.eventId)
  )
    throw new DomainError(
      "consent_required",
      "Each confirmation needs a separate deliberate response.",
    );
  c.consents.push({
    id: randomUUID(),
    ...ctx,
    eventId: input.eventId,
    sessionId,
    profile: c.profile,
    createdAt: now(),
    status: "approved",
  });
  event(c, "consent_approved", ctx.scope);
}
export function submit(
  c: CaseData,
  sessionId: string,
  key: string,
  draftHash: string,
) {
  const existing = c.attempts.find((a) => a.key === key);
  if (existing) return existing;
  const draft = c.drafts.at(-1);
  if (c.attempts.some((a) => a.status === "unknown"))
    throw new DomainError(
      "submit_unknown",
      "Check the existing attempt before trying again.",
      409,
    );
  if (c.receipts.some((r) => r.type === "submission"))
    throw new DomainError(
      "duplicate_attempt",
      "This case already has a simulated receipt.",
      409,
    );
  if (
    c.state !== "awaiting_confirmations" ||
    !draft ||
    draft.hash !== draftHash
  )
    throw new DomainError(
      "stale_draft",
      "Review the current draft before submitting.",
      409,
    );
  const a = assess(c);
  if (draft.ruleVersion !== a.ruleVersion)
    throw new DomainError(
      "stale_draft",
      "The source rule version changed. Prepare a new draft and permissions.",
      409,
    );
  if (
    a.result !== "POTENTIAL_MATCH" ||
    !requiredDocuments(c) ||
    c.issues.some((i) => !i.resolved) ||
    c.pending
  )
    throw new DomainError(
      "needs_human_review",
      "Screening or document issues block submission.",
    );
  const cons = c.consents.filter(
    (x) =>
      x.status === "approved" &&
      x.draftId === draft.id &&
      x.hash === draft.hash &&
      x.sessionId === sessionId &&
      x.profile === c.profile &&
      x.promptHash === digest(scopeText[x.scope]),
  );
  if (!scopes.every((s) => cons.some((x) => x.scope === s)))
    throw new DomainError(
      "consent_required",
      "All three separate confirmations are required.",
    );
  if (cons.some((x) => Date.now() - new Date(x.createdAt).getTime() > 600000)) {
    invalidate(c);
    throw new DomainError(
      "expired_consent",
      "Review and confirm again after ten minutes.",
    );
  }
  move(c, "submitting");
  const attempt = {
    id: randomUUID(),
    key,
    draftId: draft.id,
    status: "succeeded" as "succeeded" | "failed" | "unknown",
    createdAt: now(),
    reference: `DEMO-PMK-${randomUUID().slice(0, 8).toUpperCase()}`,
    reconcileResult: undefined as "succeeded" | "failed" | undefined,
  };
  if (c.fault === "submit_timeout" || c.fault === "submit_timeout_no_commit") {
    attempt.status = "unknown";
    attempt.reconcileResult =
      c.fault === "submit_timeout_no_commit" ? "failed" : "succeeded";
    move(c, "submit_unknown");
  } else if (c.fault === "submit_failure") {
    attempt.status = "failed";
    c.consents
      .filter((x) => x.scope === "submit_now")
      .forEach((x) => (x.status = "revoked"));
    move(c, "route_ready");
  } else {
    move(c, "simulated_submitted");
    c.receipts.push({
      reference: attempt.reference,
      type: "submission",
      status: "Simulated · pending verification",
      createdAt: now(),
      draftVersion: draft.version,
      nextStep:
        "No real registration or approval occurred. No money has been sent.",
    });
  }
  c.fault = null;
  c.attempts.push(attempt);
  event(c, "simulated_submission", attempt.status);
  return attempt;
}
export function reconcile(c: CaseData, id: string) {
  const a = c.attempts.find((x) => x.id === id);
  if (!a) throw new DomainError("validation_failed", "Attempt not found.", 404);
  if (a.status !== "unknown") return;
  if (a.reconcileResult === "failed") {
    a.status = "failed";
    invalidate(c);
    move(c, "route_ready");
  } else {
    a.status = "succeeded";
    move(c, "simulated_submitted");
    c.receipts.push({
      reference: a.reference!,
      type: "submission",
      status: "Simulated · pending verification",
      createdAt: now(),
      draftVersion: c.drafts.find((d) => d.id === a.draftId)?.version,
      nextStep:
        "Reconciled the same local attempt. No real application or payment.",
    });
  }
  event(c, "attempt_reconciled", a.status);
}
export function slots(c: CaseData): Slot[] {
  const date = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const v = (t: string) => parts.find((p) => p.type === t)!.value;
  const day = new Date(`${v("year")}-${v("month")}-${v("day")}T00:00:00+05:30`);
  do {
    day.setUTCDate(day.getUTCDate() + 1);
  } while ([0, 6].includes(new Date(day.getTime() + 19800000).getUTCDay()));
  const local = new Date(day.getTime() + 19800000).toISOString().slice(0, 10);
  const tenant = c.facts.land_access === "tenant";
  return [0, 1, 2, 3].map((i) => ({
    id: `${local}-${tenant ? "C" : "B"}-${i}`,
    location:
      i < 2
        ? tenant
          ? "River Fields Bank (Demo Branch)"
          : "Green Fields Bank (Demo Branch)"
        : tenant
          ? "Village C Assistance Centre (Demo CSC)"
          : "Village B Assistance Centre (Demo CSC)",
    service: i < 2 ? "Credit enquiry only" : "Document assistance",
    distance: i < 2 ? "4 km · fictional" : "2 km · fictional",
    date: `${local}T${["10:00", "12:30", "11:00", "15:00"][i]}:00+05:30`,
  }));
}
export function book(c: CaseData, slotId: string, consent: boolean) {
  if (c.pending)
    throw new DomainError(
      "confirmation_required",
      "Confirm or decline the proposed correction first.",
    );
  if (c.state !== "offline_visit")
    throw new DomainError(
      "invalid_state",
      "Review the offline route before booking.",
    );
  if (!consent)
    throw new DomainError(
      "consent_required",
      "Confirm the selected time, place and purpose.",
    );
  if (c.fault === "slot_unavailable") {
    c.fault = null;
    event(c, "slot_unavailable");
    return;
  }
  const slot = slots(c).find((s) => s.id === slotId);
  if (!slot)
    throw new DomainError(
      "validation_failed",
      "Select an available demo slot.",
    );
  const visit = {
    id: randomUUID(),
    slot,
    purpose: slot.service,
    status: "booked" as const,
    unresolvedIssueIds: c.issues.filter((i) => !i.resolved).map((i) => i.id),
  };
  c.visits.push(visit);
  c.receipts.push({
    reference: `DEMO-VISIT-${randomUUID().slice(0, 8).toUpperCase()}`,
    type: "visit",
    status: "Simulated appointment",
    createdAt: now(),
    nextStep:
      "Bring the checklist and original evidence to an authorised helper. This is not a real booking.",
  });
  move(c, "visit_booked");
  event(c, "visit_booked", `${slot.location} · ${slot.service}`);
}
export function edit(c: CaseData, fields: Facts) {
  if (
    [
      "submitting",
      "submit_unknown",
      "simulated_submitted",
      "resolved",
      "cancelled",
      "paused",
    ].includes(c.state)
  )
    throw new DomainError(
      "invalid_state",
      "This case cannot be edited at its current step.",
    );
  invalidate(c);
  recordFacts(c, fields, "correction");
  if (c.state !== "intake") {
    if (
      c.state === "awaiting_confirmations" ||
      c.state === "route_ready" ||
      c.state === "offline_visit" ||
      c.state === "visit_booked"
    )
      move(c, "draft_review");
    if (c.state === "draft_review") move(c, "document_review");
    assess(c);
    checkDocuments(c);
  }
  event(
    c,
    "facts_corrected",
    "Confirmed correction; prior submission permissions revoked",
  );
}
export function pause(c: CaseData) {
  if (["submitting", "submit_unknown"].includes(c.state))
    throw new DomainError(
      "submit_unknown",
      "Reconcile the existing attempt before pausing.",
    );
  c.lastReviewableState = c.state;
  invalidate(c);
  move(c, "paused");
  event(c, "paused");
}
export function resume(c: CaseData) {
  if (c.state === "paused") move(c, c.lastReviewableState);
  invalidate(c);
  event(c, "private_resume");
}
export function report(c: CaseData, input: Record<string, unknown>) {
  if (input.consent !== true || input.confirmed !== true)
    throw new DomainError(
      "consent_required",
      "Permit saving and confirm this factual visit summary.",
    );
  if (c.state === "visit_booked" || c.state === "simulated_submitted")
    move(c, "post_visit");
  if (!["post_visit", "human_help"].includes(c.state))
    throw new DomainError(
      "invalid_state",
      "Visit reporting is unavailable here.",
    );
  const str = (k: string) => String(input[k] || "").slice(0, 500);
  if (!str("reason") || !/^\d{4}-\d{2}-\d{2}$/.test(str("date")))
    throw new DomainError(
      "validation_failed",
      "Provide the visit date and your reported outcome.",
    );
  const r = {
    id: randomUUID(),
    date: str("date"),
    branch: str("branch") || "Demo Branch",
    reason: str("reason"),
    documents: str("documents"),
    acknowledgement: input.acknowledgement === true,
    urgency: str("urgency"),
    source: "farmer_report" as const,
    confirmed: true,
  };
  c.reports.push(r);
  c.clarificationDraft = `I visited ${r.branch} on ${r.date} for assistance. My reported outcome: ${r.reason}. Documents requested: ${r.documents || "not specified"}. Please clarify what remains and the next process. Farmer-reported; not independently verified.`;
  event(c, "visit_reported", "Farmer-reported; not independently verified");
}
export function referral(c: CaseData, input: Record<string, unknown>) {
  if (input.consent !== true)
    throw new DomainError(
      "consent_required",
      "Sharing a helper summary needs separate permission.",
    );
  if (
    ![
      "human_help",
      "no_match",
      "post_visit",
      "route_ready",
      "document_review",
    ].includes(c.state)
  )
    throw new DomainError(
      "invalid_state",
      "A referral is unavailable at this step.",
    );
  const recipient = String(input.recipient || "").slice(0, 100);
  if (
    ![
      "Demo CSC helper",
      "Demo bank customer-care reviewer",
      "Demo group-assistance helper",
    ].includes(recipient)
  )
    throw new DomainError("validation_failed", "Select a fictional helper.");
  const reference = `DEMO-HELP-${randomUUID().slice(0, 8).toUpperCase()}`;
  c.referrals.push({
    id: randomUUID(),
    recipient,
    summary:
      c.clarificationDraft ||
      `Please review this ${c.assessment?.scheme || "agricultural assistance"} pathway. Unresolved issues: ${
        c.issues
          .filter((i) => !i.resolved)
          .map((i) => i.description)
          .join("; ") || "evidence or eligibility review"
      }.`,
    consentId: randomUUID(),
    reference,
  });
  if (c.state !== "human_help") move(c, "human_help");
  c.receipts.push({
    reference,
    type: "referral",
    status: "Simulated helper ticket",
    createdAt: now(),
    nextStep:
      "This request stays in this local demo. No message or complaint was sent.",
  });
  event(c, "referral_consented", recipient);
}
export function view(c: CaseData, sessionId: string) {
  const q = nextQuestion(c);
  return {
    ...c,
    nextQuestion: c.state === "intake" ? q : null,
    confirmation: confirmation(c, sessionId),
    slots: c.state === "offline_visit" ? slots(c) : [],
    rule: c.assessment ? rules[c.assessment.scheme] : null,
    provider: {
      voice: process.env.VOICE_PROVIDER || "fixture",
      interpretation: process.env.LLM_PROVIDER || "fixture",
      ocr:
        process.env.OCR_PROVIDER === "sarvam"
          ? "Sarvam Document AI — not authenticity verification"
          : "fixture extraction — not OCR",
    },
    allowedActions: transitions[c.state],
    agentInstruction: agentInstruction(c, confirmation(c, sessionId)),
  };
}
