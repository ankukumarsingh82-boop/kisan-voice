import { z } from "zod";
import * as engine from "./engine";
import { DomainError, sql } from "./db";
import {
  factsReadback,
  neededRole,
  reportQuestions,
  slotReadback,
} from "./agent-view";
import { interpretCorrection, safeText, validateFacts } from "./interpreter";
import { nextQuestion } from "./questions";
import type { CaseData, Facts, DocumentRole } from "./types";

export const normalizeSpeech = (s: string) =>
  s
    .trim()
    .replace(/[।.!?,，]/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
export const affirmative = (s: string) =>
  /^(yes|yes please|हाँ|हां|जी हाँ|जी हां|हाँ जी|हां जी|हाँ भेज दो|हां भेज दो|हाँ भेज दीजिए|हां भेज दीजिए|जी हाँ कर दीजिए|जी हां कर दीजिए|हाँ मैं सहमत हूँ|हां मैं सहमत हूं|हाँ सही है|हां सही है)$/.test(
    normalizeSpeech(s),
  );
export const negative = (s: string) =>
  /^(no|नहीं|ना|नही|जी नहीं|नहीं चाहिए|मत भेजो|मत करो)$/.test(
    normalizeSpeech(s),
  );
export function localCommand(text: string) {
  const t = normalizeSpeech(text);
  if (/^(repeat|दोहराओ|दोहराइए|फिर से बताओ|फिर से बताइए|फिर बोलिए)$/.test(t))
    return "repeat";
  if (/धीरे|slower/.test(t)) return "slower";
  if (/^(stop|pause|रुको|रुकिए|बात बंद करो|बंद करो|बात रोक दो)$/.test(t))
    return "pause";
  if (/^(help|मदद|सहायक|सहायक चाहिए|मदद चाहिए)$/.test(t)) return "help";
  if (/^(camera|कैमरा|कैमरा खोलो|कैमरा खोलिए|फोटो लेना है)$/.test(t))
    return "camera";
  if (/^(upload|अपलोड|पीडीएफ|pdf|फाइल भेजनी है)$/.test(t)) return "upload";
  if (/^(capture|फोटो खींचो|फोटो खींचिए|तस्वीर लो|फोटो लो)$/.test(t))
    return "capture";
  if (/^(retake|फिर से लो|दोबारा लो|तस्वीर गलत है)$/.test(t)) return "retake";
  if (/^(close camera|कैमरा बंद करो)$/.test(t)) return "close_camera";
  if (/नहीं है|कागज नहीं|कागज़ नहीं|no document/.test(t))
    return "missing_document";
  if (/^(next|आगे|आगे चलो|मसौदा बनाओ|मसौदा बनाइए|तैयार करो|आगे बढ़ो)$/.test(t))
    return "continue";
  if (/नया कागज|कागज बदलो/.test(t)) return "replace_document";
  if (/समय बताओ|समय बताइए|slots/.test(t)) return "slots";
  for (const [i, r] of [
    [1, /^(पहला|पहला समय|पहले वाला|first|1)$/],
    [2, /^(दूसरा|दूसरा समय|second|2)$/],
    [3, /^(तीसरा|तीसरा समय|third|3)$/],
    [4, /^(चौथा|चौथा समय|fourth|4)$/],
  ] as const)
    if (r.test(t)) return `slot_${i}`;
  if (/समय बदल|reschedule/.test(t)) return "reschedule";
  if (/रद्द|cancel visit/.test(t)) return "cancel_visit";
  if (/मुलाकात की बात|बैंक गया था|बैंक गई थी|report/.test(t)) return "report";
  if (/रेफरल|referral/.test(t)) return "referral";
  if (/जानकारी मिटा|delete/.test(t)) return "delete";
  return "none";
}
export type Interpretation = {
  fields: Facts;
  command?: string;
  ambiguous: boolean;
};
export function needsInterpretation(c: CaseData, text: string) {
  return (
    !c.pending &&
    !c.agent?.stage &&
    (c.state === "intake" ||
      /correct|change|सुधार|गलत|बदल|नाम.*नहीं/.test(text)) &&
    ![
      "paused",
      "simulated_submitted",
      "submit_unknown",
      "cancelled",
      "resolved",
    ].includes(c.state) &&
    localCommand(text) === "none" &&
    !affirmative(text) &&
    !negative(text) &&
    !interpretCorrection(c, text)
  );
}
function helper(c: CaseData) {
  if (c.state === "awaiting_confirmations") engine.move(c, "draft_review");
  if (c.state === "intake") engine.move(c, "screening");
  if (c.state === "draft_review") engine.move(c, "route_ready");
  if (c.state !== "human_help") engine.move(c, "human_help");
  engine.invalidate(c);
  c.agent = {};
  engine.event(c, "human_help_requested");
}
export function acceptExtracted(c: CaseData, job: Job) {
  const result = JSON.parse(job.result || "{}");
  if (!result.fields || result.readable !== true)
    throw new DomainError(
      "needs_human_review",
      "कागज साफ़ नहीं पढ़ पाया। दोबारा फोटो लें या सहायक की मदद लें।",
    );
  engine.invalidate(c);
  c.documents.push({
    id: crypto.randomUUID(),
    fixture: "",
    type: job.role,
    fields: result.fields,
    quality: "clear",
    provider: "Sarvam Document AI — extraction, not authenticity verification",
    createdAt: new Date().toISOString(),
    provenance: { jobId: job.id, annotations: result.annotations },
  });
  engine.checkDocuments(c);
  engine.event(
    c,
    "document_checked",
    "Live synthetic document extraction, farmer confirmed",
  );
  c.agent = { skipped: c.agent?.skipped, slow: c.agent?.slow };
}
export type Job = {
  id: string;
  case_id: string;
  request_key: string;
  role: DocumentRole;
  file_hash: string;
  provider_id: string | null;
  status: string;
  result: string | null;
  created_at: number;
};
export function getJob(caseId: string, id: string) {
  const j = sql
    .prepare("SELECT * FROM document_jobs WHERE case_id=? AND id=?")
    .get(caseId, id) as Job | undefined;
  if (!j)
    throw new DomainError(
      "not_found",
      "यह कागज जाँच इस डेमो में नहीं है।",
      404,
    );
  return j;
}
export function extractionProposal(raw: unknown, role: DocumentRole) {
  const envelope = z
    .object({
      result: z.record(z.string(), z.unknown()),
      annotations: z.record(z.string(), z.unknown()).optional(),
    })
    .parse(raw);
  const r = envelope.result;
  if (r.synthetic_marker !== true)
    throw new DomainError(
      "sensitive_data",
      "केवल स्पष्ट रूप से डेमो या काल्पनिक लिखे कागज स्वीकार हैं। असली दस्तावेज़ न भेजिए।",
    );
  if (r.document_type !== role)
    throw new DomainError(
      "needs_human_review",
      "यह माँगा हुआ कागज नहीं लगता। सही काल्पनिक कागज की फोटो लें।",
    );
  const fields: Facts = {};
  const annotations: Record<string, unknown> = {};
  let readable = r.readable === true;
  for (const key of ["name", "village", "land_area", "land_unit"]) {
    const v = r[key];
    if (v === undefined || v === null || v === "" || v === 0) continue;
    if (key === "land_area") {
      if (typeof v !== "number" || v <= 0 || v > 100000)
        throw new DomainError(
          "needs_human_review",
          "क्षेत्रफल स्पष्ट नहीं है।",
        );
    } else {
      if (typeof v !== "string" || v.length > 160)
        throw new DomainError(
          "validation_failed",
          "कागज की जानकारी समझ नहीं आई।",
        );
      safeText(v);
      if (key === "land_unit" && !["bigha", "acre", "hectare"].includes(v))
        readable = false;
    }
    fields[key] = v as Facts[string];
    const a = envelope.annotations?.[key] as
      | { confidence?: number; sources?: unknown[] }
      | undefined;
    if (a && typeof a.confidence === "number") {
      annotations[key] = {
        confidence: a.confidence,
        sources: Array.isArray(a.sources)
          ? a.sources.slice(0, 10).map((source) => {
              const s = source as Record<string, unknown>;
              return {
                page:
                  typeof s.page === "number"
                    ? s.page
                    : typeof s.page_index === "number"
                      ? s.page_index
                      : undefined,
                bounds: Array.isArray(s.bbox)
                  ? s.bbox.filter((v) => typeof v === "number").slice(0, 8)
                  : undefined,
              };
            })
          : [],
      };
      if (a.confidence < 0.75) readable = false;
    }
  }
  if (!fields.name) readable = false;
  return { fields, annotations, readable };
}
export function dispatchAgent(
  c: CaseData,
  sessionId: string,
  text: string,
  interpretation?: Interpretation,
  event?: string,
) {
  if (c.state === "paused")
    throw new DomainError(
      "invalid_state",
      "पहले निजी जगह में बात फिर शुरू करें।",
    );
  safeText(text);
  const t = normalizeSpeech(text);
  const yes = affirmative(t),
    no = negative(t);
  c.agent ||= {};
  const a = c.agent;
  a.uiAction = undefined;
  if (a.stage !== "evidence_review" && a.stage !== "slot_confirm")
    a.notice = undefined;
  const command =
    localCommand(t) !== "none"
      ? localCommand(t)
      : interpretation?.command || "none";
  if (/भोजपुरी|मैथिली|हिंदी/.test(t) && /भाषा|बात|बोल/.test(t)) {
    engine.invalidate(c);
    c.language = /मैथिली/.test(t) ? "mai" : /भोजपुरी/.test(t) ? "bho" : "hi";
    a.notice =
      c.language === "hi"
        ? "हिंदी में बात करेंगे।"
        : c.language === "bho"
          ? "आप भोजपुरी में बोल सकते हैं। इसकी समझ का परीक्षण बाकी है। अभी मैं हिंदी में जवाब दूँगी।"
          : "आप मैथिली में बोल सकते हैं। अभी जवाब हिंदी में मिलेंगे।";
    return;
  }
  if (
    event === "file_selected" &&
    ["upload_ready", "camera_ready"].includes(a.stage || "")
  ) {
    a.stage = "photo_review";
    return;
  }
  if (event === "document_ready" && a.stage === "processing" && a.jobId) {
    const job = getJob(c.id, a.jobId);
    if (job.status === "completed") {
      const result = JSON.parse(job.result!);
      if (result.readable) {
        a.stage = "evidence_review";
        a.notice = factsReadback(result.fields);
      } else {
        a.stage = undefined;
        a.notice = "कागज साफ़ नहीं पढ़ा। दोबारा लें या सहायक कहिए।";
      }
    } else if (job.status === "failed") {
      a.stage = undefined;
      a.notice =
        "कागज जाँच पूरी नहीं हुई। फोटो या PDF फिर भेजें, या सहायक कहिए।";
    }
    return;
  }
  if (command === "repeat") return;
  if (command === "slower") {
    a.slow = true;
    return;
  }
  if (command === "pause") {
    engine.pause(c);
    a.uiAction = "close_camera";
    return;
  }
  if (command === "delete") {
    a.stage = "delete_confirm";
    return;
  }
  if (a.stage === "delete_confirm") {
    if (no) a.stage = undefined;
    else
      a.notice =
        "जानकारी मिटाने के लिए साफ़ हाँ, या वापस जाने के लिए नहीं कहिए।";
    return;
  }
  if (command === "help") {
    if (
      [
        "document_review",
        "intake",
        "draft_review",
        "awaiting_confirmations",
        "offline_visit",
        "no_match",
      ].includes(c.state)
    )
      helper(c);
    c.agent!.stage = "referral_confirm";
    return;
  }
  if (/ब्याज|interest|\brate\b/.test(t)) {
    a.notice =
      "मौजूदा ब्याज दर की पुष्टि इस डेमो में नहीं है। बैंक से लागू शर्तें पूछिए।";
    return;
  }
  if (
    command === "report" &&
    [
      "visit_booked",
      "simulated_submitted",
      "post_visit",
      "human_help",
    ].includes(c.state)
  ) {
    a.stage = "report";
    a.report = {};
    a.reportIndex = 0;
    return;
  }
  if (a.stage === "report") {
    const key = reportQuestions[a.reportIndex || 0][0];
    let value: string | boolean = text.slice(0, 500);
    if (key === "date") {
      const day = new Date();
      if (/कल|yesterday/.test(t)) day.setUTCDate(day.getUTCDate() - 1);
      if (/आज|कल|today|yesterday/.test(t))
        value = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(day);
      else if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) {
        a.notice = "आज, कल, या साल-महीना-दिन में तारीख बताइए।";
        return;
      }
    }
    if (key === "acknowledgement") {
      if (!yes && !no) {
        a.notice = "रसीद मिली थी तो हाँ, नहीं मिली तो नहीं कहिए।";
        return;
      }
      value = yes;
    }
    a.report ||= {};
    a.report[key] = value;
    a.reportIndex = (a.reportIndex || 0) + 1;
    if (a.reportIndex >= reportQuestions.length) a.stage = "report_confirm";
    return;
  }
  if (a.stage === "report_confirm") {
    if (yes) {
      engine.report(c, { ...a.report, consent: true, confirmed: true });
      a.stage = undefined;
    } else if (no) {
      a.stage = "report";
      a.report = {};
      a.reportIndex = 0;
    }
    return;
  }
  if (a.stage === "referral_confirm") {
    if (yes) {
      engine.referral(c, {
        recipient:
          c.facts.land_access === "tenant"
            ? "Demo group-assistance helper"
            : "Demo CSC helper",
        consent: true,
      });
      c.agent = {
        notice: "डेमो सहायक का संदर्भ बन गया। कोई असली संदेश नहीं भेजा गया।",
      };
    } else if (no) a.stage = undefined;
    return;
  }
  if (command === "referral") {
    a.stage = "referral_confirm";
    return;
  }
  if (
    ["cancel_visit", "reschedule"].includes(command) &&
    c.state === "visit_booked"
  ) {
    a.stage = "visit_change";
    return;
  }
  if (a.stage === "visit_change") {
    if (yes) {
      const visit = c.visits.filter((v) => v.status === "booked").at(-1);
      if (visit) visit.status = "cancelled";
      engine.move(c, "draft_review");
      engine.ready(c);
      c.agent = { notice: "पुराना डेमो समय रद्द हुआ। नया समय चुनिए।" };
      engine.event(c, "visit_cancelled");
    } else if (no) a.stage = undefined;
    return;
  }
  if (a.correctionField && !c.pending) {
    const name = text
      .replace(/^(?:मेरा नाम|नाम)\s*/, "")
      .replace(/\s*है[।.!]?$/, "")
      .trim();
    engine.invalidate(c);
    c.pending = validateFacts(c, { name });
    c.pendingCorrection = true;
    a.correctionField = undefined;
    return;
  }
  if (
    /नाम.*(?:गलत|सुधार|बदल)|(?:गलत|सुधार).*नाम/.test(t) &&
    ![
      "simulated_submitted",
      "submit_unknown",
      "resolved",
      "cancelled",
    ].includes(c.state)
  ) {
    engine.invalidate(c);
    a.correctionField = "name";
    return;
  }
  const correction = interpretCorrection(c, text);
  if (correction) {
    engine.invalidate(c);
    if (c.state === "awaiting_confirmations") engine.move(c, "draft_review");
    c.pending = correction;
    c.pendingCorrection = true;
    c.pendingSource = "voice";
    c.pendingRaw = text.slice(0, 160);
    return;
  }
  if (
    interpretation &&
    !interpretation.ambiguous &&
    Object.keys(interpretation.fields).length &&
    c.state !== "intake" &&
    !c.pending
  ) {
    engine.invalidate(c);
    if (c.state === "awaiting_confirmations") engine.move(c, "draft_review");
    c.pending = validateFacts(c, interpretation.fields);
    c.pendingCorrection = true;
    c.pendingSource = "voice";
    return;
  }
  if (c.pending) {
    if (yes) {
      if (c.pendingCorrection) engine.edit(c, c.pending);
      else engine.recordFacts(c, c.pending, c.pendingSource || "voice");
      c.pending = null;
      c.pendingCorrection = false;
      if (c.state === "intake" && !nextQuestion(c)) engine.screen(c);
    } else if (no) {
      c.pending = null;
      c.pendingCorrection = false;
    } else a.notice = "जानकारी की पुष्टि के लिए साफ़ हाँ या नहीं कहिए।";
    return;
  }
  if (c.state === "awaiting_confirmations") {
    if (yes) {
      const context = engine.confirmation(c, sessionId)!;
      engine.confirm(c, sessionId, {
        ...context,
        affirmative: true,
        eventId: crypto.randomUUID(),
      });
      if (context.scope === "submit_now") {
        const d = c.drafts.at(-1)!;
        engine.submit(
          c,
          sessionId,
          `${d.id}-send-${c.attempts.length}`,
          d.hash,
        );
      }
    } else if (no) {
      engine.invalidate(c);
      engine.move(c, "draft_review");
    } else
      a.notice =
        "कोई अनुमति दर्ज नहीं हुई। इसी सवाल का साफ़ हाँ या नहीं में जवाब दीजिए।";
    return;
  }
  if (c.state === "intake") {
    if (!nextQuestion(c)) {
      engine.screen(c);
      return;
    }
    if (
      interpretation?.ambiguous ||
      !interpretation ||
      !Object.keys(interpretation.fields).length
    ) {
      a.notice =
        nextQuestion(c)?.key === "goal"
          ? "समझ गई। क्या घर के खर्च की मदद चाहिए, अगली फसल के लिए कर्ज, या पहले से रुके भुगतान की जानकारी?"
          : "जवाब साफ़ नहीं समझा। अपने शब्दों में फिर बताइए, या पता नहीं कहिए।";
      return;
    }
    c.pending = validateFacts(c, interpretation.fields);
    c.pendingSource = "voice";
    c.pendingRaw = text.slice(0, 160);
    return;
  }
  if (c.state === "document_review") {
    a.documentRole ||= neededRole(c);
    if (command === "missing_document" || (no && !a.stage)) {
      a.skipped ||= [];
      if (a.documentRole) a.skipped.push(a.documentRole);
      a.documentRole = undefined;
      a.documentConsent = false;
      a.stage = undefined;
      return;
    }
    if (a.stage === "evidence_review") {
      if (yes) acceptExtracted(c, getJob(c.id, a.jobId!));
      else if (no) {
        a.stage = undefined;
        a.notice = "फोटो फिर लें। कागज की जानकारी अपने आप नहीं बदली जाएगी।";
      }
      return;
    }
    if (command === "close_camera") {
      a.stage = undefined;
      a.uiAction = "close_camera";
      return;
    }
    if (command === "upload") {
      a.method = "upload";
      if (a.documentConsent) {
        a.stage = "upload_ready";
        a.uiAction = "open_upload";
      }
      return;
    }
    if (a.stage === "photo_review" && yes) {
      a.uiAction = "upload_document";
      return;
    }
    if (command === "retake" && a.documentConsent) {
      a.stage = "camera_ready";
      a.uiAction = "open_camera";
      return;
    }
    if (command === "capture" && a.stage === "camera_ready") {
      a.stage = "photo_review";
      a.uiAction = "capture";
      return;
    }
    if ((yes || command === "camera") && a.documentRole && !a.stage) {
      if (!yes && !a.documentConsent) {
        a.notice = "पहले कागज की जाँच की अनुमति के लिए साफ़ हाँ कहिए।";
        return;
      }
      a.documentConsent = true;
      a.stage = a.method === "upload" ? "upload_ready" : "camera_ready";
      a.uiAction = a.method === "upload" ? "open_upload" : "open_camera";
      return;
    }
    if ((yes || command === "continue") && !neededRole(c) && !a.stage) {
      engine.buildDraft(c);
      c.agent = {};
      return;
    }
    if (command === "continue" && !a.stage) {
      if (c.assessment?.scheme === "KCC") {
        engine.buildDraft(c);
        c.agent = {};
      } else a.notice = "पहले जरूरी कागज दें या सहायक की मदद लें।";
    }
    return;
  }
  if (c.state === "draft_review") {
    if (command === "replace_document") {
      engine.invalidate(c);
      engine.move(c, "document_review");
      c.agent = {
        documentRole: /जमीन|land/.test(t)
          ? "DEMO_LAND_RECORD"
          : /बैंक|bank/.test(t)
            ? "DEMO_BANK_REFERENCE"
            : "DEMO_ID_CARD",
      };
      return;
    }
    if (yes || command === "continue") {
      if (c.drafts.at(-1)?.route === "online" && c.drafts.at(-1)?.provisional) {
        helper(c);
        return;
      }
      engine.ready(c);
      c.agent = {};
    }
    return;
  }
  if (c.state === "offline_visit") {
    if (a.stage === "slot_confirm") {
      if (yes) {
        engine.book(c, a.selectedSlotId!, true);
        c.agent = {};
      } else if (no) {
        a.stage = undefined;
        a.selectedSlotId = undefined;
        a.notice = undefined;
      }
      return;
    }
    const options = engine.slots(c);
    if (command === "slots") {
      a.notice = options
        .map(
          (s, i) =>
            `${["पहला", "दूसरा", "तीसरा", "चौथा"][i]}: ${slotReadback(s)}`,
        )
        .join("। ");
      return;
    }
    if (/^slot_[1-4]$/.test(command)) {
      const slot = options[Number(command.at(-1)) - 1];
      a.selectedSlotId = slot.id;
      a.stage = "slot_confirm";
      a.notice = slotReadback(slot);
    }
    return;
  }
  if (c.state === "submit_unknown" && (yes || command === "reconcile")) {
    engine.reconcile(c, c.attempts.find((x) => x.status === "unknown")!.id);
    return;
  }
  if (c.state === "route_ready" && (yes || command === "retry")) {
    engine.move(c, "awaiting_confirmations");
    return;
  }
  if (
    ["human_help", "no_match"].includes(c.state) &&
    yes &&
    !c.referrals.length
  ) {
    a.stage = "referral_confirm";
    return;
  }
  a.notice =
    "कृपया वर्तमान सवाल का जवाब दें, दोहराने के लिए फिर से बताइए कहिए।";
}
