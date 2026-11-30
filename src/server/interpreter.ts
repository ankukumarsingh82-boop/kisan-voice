import { z } from "zod";
import type { CaseData, Facts } from "./types";
import { nextQuestion, questions } from "./questions";
import { DomainError } from "./db";
export const sensitive = (text: string) =>
  /\b\d[\d -]{7,}\d\b|\b(?:otp|password|pin)\s*[:=]\s*\S+/i.test(text);
export function safeText(text: string) {
  if (sensitive(text))
    throw new DomainError(
      "sensitive_data",
      "Do not share actual identity, bank, OTP or password details. Use fictional samples only.",
    );
  return text;
}
const booleans = new Set([
  "family_land",
  "existing_pm_kisan",
  "existing_kcc",
  "has_bank_account",
  "proof_available",
  "exclusion_institutional",
  "exclusion_public_office",
  "exclusion_public_service",
  "exclusion_pension",
  "exclusion_income_tax",
  "exclusion_professional",
]);
const enums: Record<string, string[]> = {
  goal: ["income_support", "crop_credit", "visit_problem", "other"],
  land_access: ["owner", "joint_owner", "tenant", "sharecropper", "unknown"],
  land_unit: ["acre", "bigha", "hectare"],
};
export function validateFacts(c: CaseData, raw: unknown): Facts {
  const obj = z
    .record(
      z.string(),
      z.union([
        z.string().max(160),
        z.number().finite(),
        z.boolean(),
        z.null(),
      ]),
    )
    .parse(raw);
  const allowed = new Set([
    ...questions(c).map((q) => q.key),
    "crop",
    "season",
    "requested_amount",
    "purpose",
    "land_area",
    "land_unit",
    "family_land",
    "existing_pm_kisan",
    "existing_kcc",
    "has_bank_account",
    "proof_available",
    ...booleans,
  ]);
  for (const [k, v] of Object.entries(obj)) {
    if (!allowed.has(k))
      throw new DomainError(
        "validation_failed",
        "An unsupported field was proposed.",
      );
    if (typeof v === "string") safeText(v);
    if (v === null) continue;
    if (booleans.has(k) && typeof v !== "boolean")
      throw new DomainError("validation_failed", "Answer yes, no or unsure.");
    if (enums[k] && !enums[k].includes(String(v)))
      throw new DomainError(
        "validation_failed",
        "Choose one of the offered options.",
      );
    if (
      ["requested_amount", "land_area"].includes(k) &&
      (typeof v !== "number" ||
        v <= 0 ||
        v > (k === "requested_amount" ? 10000000 : 100000) ||
        (k === "requested_amount" && !Number.isInteger(v)))
    )
      throw new DomainError(
        "validation_failed",
        "Please confirm a positive amount or area in the original unit.",
      );
  }
  return obj;
}
export function parseNumber(text: string) {
  const t = text.toLowerCase().replaceAll(",", "");
  const terms: Record<string, number> = {
    डेढ़: 1.5,
    dedh: 1.5,
    डेढ: 1.5,
    तीस: 30,
    thirty: 30,
    पैंतीस: 35,
    पच्चीस: 25,
    बीस: 20,
    दस: 10,
    दो: 2,
    एक: 1,
    पंद्रह: 15,
    पचास: 50,
  };
  const arabic = t.match(/\d+(?:\.\d+)?/);
  let n = arabic
    ? Number(arabic[0])
    : Object.entries(terms)
        .sort(([a], [b]) => b.length - a.length)
        .find(([key]) => t.includes(key))?.[1];
  if (n !== undefined) {
    if (/हजार|hazar|thousand|\d\s*k\b/.test(t)) n *= 1000;
    if (/लाख|lakh/.test(t)) n *= 100000;
  }
  return n;
}
export function interpretFixture(
  c: CaseData,
  text: string,
): { fields: Facts; ambiguous: boolean } {
  const t = text.trim().toLowerCase();
  safeText(t);
  if (/\[noise\]|unclear|शोर|तीस.*\.\.\./.test(t))
    return { fields: {}, ambiguous: true };
  const q = nextQuestion(c);
  if (!q) return { fields: {}, ambiguous: true };
  let value: Facts[string] = text.trim();
  if (/^(unknown|unsure|पता नहीं|मालूम नहीं|not sure)$/i.test(t)) value = null;
  else if (booleans.has(q.key)) {
    if (/^(yes|हाँ|हां|जी हाँ|नहीं है.*नहीं)$/i.test(t)) value = true;
    else if (/^(no|नहीं|ना|नही)$/i.test(t)) value = false;
    else return { fields: {}, ambiguous: true };
  } else if (q.key === "goal") {
    value = /kcc|loan|credit|बीज|खाद|पैस|कर्ज|ऋण|बुवाई/i.test(t)
      ? "crop_credit"
      : /pm.?kisan|support|सम्मान|निधि|सहायता|भुगतान/i.test(t)
        ? "income_support"
        : /visit|बैंक|कल आना/i.test(t)
          ? "visit_problem"
          : "other";
  } else if (q.key === "land_access") {
    value = /tenant|lease|बटाई|दूसरे|मालिक की/i.test(t)
      ? "tenant"
      : /joint|साझ/i.test(t)
        ? "joint_owner"
        : /owner|own|मेरी|अपनी|खुद/i.test(t)
          ? "owner"
          : null;
  } else if (q.key === "crop") {
    value = /wheat|गेहूँ|गेहूं/i.test(t)
      ? "wheat"
      : /paddy|rice|धान/i.test(t)
        ? "paddy"
        : text.trim();
  } else if (q.key === "land_unit") {
    value = /bigha|बीघा|बिघा/i.test(t)
      ? "bigha"
      : /hectare|हेक्टेयर/i.test(t)
        ? "hectare"
        : /acre|एकड़/i.test(t)
          ? "acre"
          : null;
  } else if (["land_area", "requested_amount"].includes(q.key)) {
    const n = parseNumber(t);
    if (n === undefined) return { fields: {}, ambiguous: true };
    value = n;
  }
  const fields: Facts = { [q.key]: value };
  if (q.key === "goal" && value === "crop_credit") {
    const crop = /wheat|गेहूँ|गेहूं/i.test(t)
      ? "wheat"
      : /paddy|धान/i.test(t)
        ? "paddy"
        : undefined;
    if (crop) fields.crop = crop;
    const amount = parseNumber(t);
    if (
      amount !== undefined &&
      /हजार|thousand|hazar|rupee|रुप|\d\s*k\b/i.test(t)
    )
      fields.requested_amount = amount;
    if (/बीज|खाद|seed|fertili/i.test(t))
      fields.purpose = "Seeds and fertiliser";
  }
  if (q.key === "land_area") {
    if (/bigha|बीघा|बिघा/i.test(t)) fields.land_unit = "bigha";
    else if (/acre|एकड़/i.test(t)) fields.land_unit = "acre";
  }
  return { fields: validateFacts(c, fields), ambiguous: false };
}

export function interpretCorrection(c: CaseData, text: string): Facts | null {
  if (!/correct|change|बदल|गलत|नहीं.*(?:हजार|thousand|रुप)/i.test(text))
    return null;
  const tail = text
    .split(/नहीं|not\b/i)
    .at(-1)!
    .trim();
  if (
    c.facts.goal === "crop_credit" &&
    /amount|राशि|हजार|thousand|रुप|rupee/i.test(text)
  ) {
    const n = parseNumber(tail);
    return n === undefined ? null : validateFacts(c, { requested_amount: n });
  }
  if (/crop|फसल/i.test(text)) {
    const crop = /wheat|गेहूँ|गेहूं/i.test(tail)
      ? "wheat"
      : /paddy|धान/i.test(tail)
        ? "paddy"
        : null;
    return crop ? { crop } : null;
  }
  if (
    /area|जमीन|रकबा/i.test(text) &&
    /बीघा|bigha|acre|एकड़|hectare/i.test(text)
  ) {
    const n = parseNumber(tail);
    return n === undefined
      ? null
      : validateFacts(c, {
          land_area: n,
          land_unit: /बीघा|bigha/i.test(tail)
            ? "bigha"
            : /hectare/i.test(tail)
              ? "hectare"
              : "acre",
        });
  }
  return null;
}

// Contextual answers do not need a model to guess facts. Preserve the actual
// spoken script; unfamiliar multi-fact sentences still go to structured NLU.
export function interpretContext(c: CaseData, text: string) {
  const q = nextQuestion(c);
  if (c.state !== "intake" || c.pending || !q) return undefined;
  const t = text
    .trim()
    .replace(/[।.!?]+$/g, "")
    .trim();
  if (/^(पता नहीं|मालूम नहीं|नहीं पता|unknown|unsure)$/i.test(t))
    return { fields: { [q.key]: null }, ambiguous: false };
  if (
    [
      "land_access",
      "crop",
      "land_unit",
      "land_area",
      "requested_amount",
    ].includes(q.key)
  ) {
    if (/या|\bor\b|शायद|लगभग|\.\.\./i.test(t))
      return { fields: {}, ambiguous: true };
    const p = interpretFixture(c, t);
    if (!p.ambiguous && p.fields[q.key] !== null) return p;
  }
  if (q.key === "state") {
    if (/बिहार|bihar/i.test(t))
      return { fields: { state: "Bihar" }, ambiguous: false };
    if (/उत्तर प्रदेश|uttar pradesh/i.test(t))
      return { fields: { state: "Uttar Pradesh" }, ambiguous: false };
  }
  if (
    ["name", "district", "village", "season", "purpose"].includes(q.key) &&
    t.length <= 160 &&
    !/\?|क्या|कौन|\band\b| और |शायद|नहीं पता/.test(t)
  ) {
    const clean = t
      .replace(
        /^(?:मेरा नाम|हमार नाम|हमारा नाम|मेरा जिला|हमारा जिला|मेरे जिले का नाम|मेरा गाँव|मेरा गांव|हमारा गाँव|हमारा गांव|गाँव का नाम|गांव का नाम|जिले का नाम|जिला|गाँव|गांव|my name is|i am|i'm)\s*/i,
        "",
      )
      .replace(/\s+(?:है|हूँ|हूं|बा|बानी)$/i, "")
      .trim();
    if (clean && clean.split(/\s+/).length <= 8)
      return { fields: { [q.key]: clean }, ambiguous: false };
  }
  return undefined;
}
