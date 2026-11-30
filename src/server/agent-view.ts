import { digest } from "./db";
import { nextQuestion, questions } from "./questions";
import type {
  AgentInstruction,
  CaseData,
  DocumentRole,
  Facts,
  Slot,
} from "./types";

export const roleLabels: Record<DocumentRole, string> = {
  DEMO_ID_CARD: "पहचान का काल्पनिक कागज",
  DEMO_LAND_RECORD: "जमीन का काल्पनिक कागज",
  DEMO_BANK_REFERENCE: "बैंक खाते का काल्पनिक संदर्भ, असली खाता नंबर नहीं",
  DEMO_CULTIVATION_NOTE: "खेती का काल्पनिक प्रमाण",
};
const values: Record<string, string> = {
  income_support: "घर के खर्च के लिए सहायता",
  crop_credit: "खेती के लिए कर्ज",
  visit_problem: "पिछले आवेदन या बैंक जाने में परेशानी",
  other: "दूसरी मदद",
  owner: "अपनी जमीन",
  joint_owner: "साझी जमीन",
  tenant: "दूसरे की जमीन पर खेती",
  sharecropper: "बटाई पर खेती",
  bigha: "बीघा",
  acre: "एकड़",
  hectare: "हेक्टेयर",
  wheat: "गेहूँ",
  paddy: "धान",
  rabi: "रबी",
  kharif: "खरीफ",
  unknown: "पता नहीं",
};
const labels: Record<string, string> = {
  goal: "मदद",
  name: "नाम",
  state: "राज्य",
  district: "जिला",
  village: "गाँव",
  land_access: "जमीन",
  crop: "फसल",
  season: "मौसम",
  land_area: "क्षेत्रफल",
  land_unit: "इकाई",
  requested_amount: "रुपये",
  purpose: "पैसे का काम",
  family_land: "परिवार के नाम जमीन",
  existing_pm_kisan: "पहले से पंजीकरण या भुगतान",
  has_bank_account: "खाता उपलब्ध",
  existing_kcc: "पहले से किसान क्रेडिट कार्ड",
  proof_available: "खेती का प्रमाण",
  exclusion_institutional: "संस्था के नाम जमीन",
  exclusion_public_office: "संवैधानिक या राजनीतिक पद",
  exclusion_public_service: "सरकारी नौकरी",
  exclusion_pension: "पेंशन की बताई श्रेणी",
  exclusion_income_tax: "आयकर भुगतान",
  exclusion_professional: "पंजीकृत पेशा",
};
export function spokenValue(v: Facts[string]) {
  return v === null
    ? "पता नहीं"
    : v === true
      ? "हाँ"
      : v === false
        ? "नहीं"
        : values[String(v)] || String(v);
}
export function factsReadback(f: Facts) {
  return Object.entries(f)
    .map(([k, v]) => `${labels[k] || k}: ${spokenValue(v)}`)
    .join("। ");
}
export function neededRole(c: CaseData): DocumentRole | undefined {
  const roles: DocumentRole[] =
    c.facts.land_access === "tenant" || c.facts.land_access === "sharecropper"
      ? ["DEMO_ID_CARD", "DEMO_CULTIVATION_NOTE"]
      : c.assessment?.scheme === "PM-KISAN"
        ? ["DEMO_ID_CARD", "DEMO_LAND_RECORD", "DEMO_BANK_REFERENCE"]
        : ["DEMO_ID_CARD", "DEMO_LAND_RECORD"];
  return roles.find(
    (role) =>
      !c.documents.some((d) => d.type === role && d.quality === "clear") &&
      !c.agent?.skipped?.includes(role),
  );
}
export function slotReadback(s: Slot) {
  const date = new Intl.DateTimeFormat("hi-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(s.date));
  return `${date}, ${s.service === "Document assistance" ? "कागज सुधार में मदद के लिए गाँव का डेमो सहायता केंद्र" : "खेती के कर्ज की पूछताछ के लिए डेमो बैंक"}, ${s.location}`;
}
export const reportQuestions = [
  ["date", "कब गए थे? आज, कल, या तारीख बताइए।"],
  ["branch", "किस बैंक या केंद्र में गए थे?"],
  ["reason", "वहाँ क्या हुआ? अपने शब्दों में बताइए।"],
  ["documents", "कौन से कागज माँगे गए थे? नहीं पता तो वैसा कहिए।"],
  ["acknowledgement", "क्या आपको कोई रसीद या लिखित जवाब मिला?"],
  ["urgency", "क्या कोई जरूरी अंतिम तारीख है? नहीं है तो नहीं कहिए।"],
] as const;
export function agentInstruction(
  c: CaseData,
  confirmation: { prompt: string } | null,
): AgentInstruction {
  const a = c.agent || {};
  let s = "",
    awaiting = "answer",
    critical = false;
  const commands = ["repeat", "slower", "help", "pause", "correct"];
  if (c.pending) {
    s = `आपने बताया: ${factsReadback(c.pending)}। क्या यह सही है? साफ़ हाँ या नहीं कहिए।`;
    awaiting = "facts_confirmation";
    critical = true;
  } else if (a.correctionField) {
    s = "सही नाम क्या रखें? अपने शब्दों में बताइए।";
  } else if (c.state === "awaiting_confirmations" && confirmation) {
    s = confirmation.prompt;
    awaiting = "submission_permission";
    critical = true;
  } else if (a.stage === "delete_confirm") {
    s =
      "क्या इस डेमो की सारी जानकारी मिटा दूँ? इसे वापस नहीं ला सकेंगे। साफ़ हाँ या नहीं कहिए।";
    critical = true;
  } else if (c.state === "paused")
    s =
      "बात रोक दी है। माइक्रोफोन और कैमरा बंद हैं। फिर शुरू करने के लिए बड़ा बटन दबाइए।";
  else if (a.stage === "visit_change") {
    s =
      "क्या इस डेमो मुलाकात को रद्द करूँ? दूसरा समय चाहें तो इसके बाद चुन सकेंगे। साफ़ हाँ या नहीं कहिए।";
    critical = true;
  } else if (a.stage === "slot_confirm") {
    s = `चुना समय: ${a.notice || "डेमो सहायता केंद्र"}। यह असली बुकिंग नहीं है। पुराने कागज की कमी भी साथ रहेगी। क्या यह डेमो समय तय करूँ?`;
    critical = true;
    awaiting = "booking_permission";
  } else if (a.stage === "report") s = reportQuestions[a.reportIndex || 0][1];
  else if (a.stage === "report_confirm") {
    s = `आपके बताए अनुसार: ${Object.entries(a.report || {})
      .map(
        ([k, v]) => `${reportQuestions.find((q) => q[0] === k)?.[1] || k} ${v}`,
      )
      .join(
        "। ",
      )}। यह आपकी बताई बात है, स्वतंत्र जाँच नहीं। क्या इसे सहेजकर स्पष्टीकरण का मसौदा बनाऊँ?`;
    critical = true;
  } else if (a.stage === "referral_confirm") {
    s =
      "क्या आपका तथ्यात्मक सार स्थानीय डेमो सहायक के लिए तैयार करूँ? यह नकली रेफरल होगा, कोई संदेश नहीं भेजा जाएगा। इसके लिए अलग अनुमति चाहिए। साफ़ हाँ या नहीं कहिए।";
    critical = true;
  } else if (c.state === "intake") {
    const q = nextQuestion(c);
    s = q?.hindi || "जानकारी मिल गई है। क्या संभावित रास्ता देखूँ?";
    if (q?.key === "goal")
      s =
        "नमस्ते। मैं आपकी खेती से जुड़ी मदद करूँगी। यह काल्पनिक जानकारी का डेमो है। बताइए, आपको क्या परेशानी है?";
    if (q?.key === "exclusion_public_service")
      s =
        "क्या परिवार में कोई सरकारी नौकरी में है? नियम में कुछ छूट भी होती हैं, पता नहीं हो तो कहिए।";
    if (q?.key === "exclusion_pension")
      s =
        "क्या परिवार में किसी को हर महीने दस हजार रुपये या ज्यादा सरकारी पेंशन मिलती है? छूट की जाँच सहायक करेगा।";
  } else if (c.state === "document_review") {
    const role = a.documentRole || neededRole(c);
    commands.push(
      "camera",
      "upload",
      "missing_document",
      "prepare_draft",
      "capture",
      "retake",
      "close_camera",
    );
    if (a.stage === "camera_ready")
      s =
        "कागज के चारों कोने कैमरे में रखिए। तैयार हों तो कहिए, फोटो खींचो। PDF भेजना चाहें तो अपलोड कहिए।";
    else if (a.stage === "upload_ready")
      s =
        "PDF या फोटो चुनने के लिए सामने बड़ा अपलोड बटन एक बार दबाइए। फोन की फाइलें अपने आप नहीं खोल सकती।";
    else if (a.stage === "photo_review") {
      s =
        "तस्वीर या चुना कागज तैयार है। क्या इसे सरवम सेवा पर जाँच के लिए भेज दूँ? दोबारा लेना हो तो फिर से लो कहिए।";
      critical = true;
    } else if (a.stage === "processing")
      s =
        "कागज की जाँच चल रही है। थोड़ा समय लग सकता है। रुकना चाहें तो रुकिए कहिए।";
    else if (a.stage === "evidence_review") {
      s = `कागज पर यह पढ़ा है: ${a.notice || "जानकारी स्पष्ट नहीं है"}। यह पहचान की प्रामाणिकता की जाँच नहीं है। क्या पढ़ी जानकारी सही है?`;
      critical = true;
    } else if (role) {
      s = `अब ${roleLabels[role]} चाहिए। सिर्फ काल्पनिक कागज इस्तेमाल कीजिए। क्या फोटो लेकर या PDF भेजकर सरवम से इसकी जाँच करने की अनुमति है? हाँ, नहीं है, या अपलोड कह सकते हैं।`;
      critical = true;
      awaiting = "document_permission";
    } else
      s =
        "कागज की जानकारी मिल गई है। क्या अब आवेदन का मसौदा तैयार करके सुनाऊँ?";
  } else if (c.state === "draft_review") {
    const d = c.drafts.at(-1)!;
    s = `आवेदन का मसौदा ${d.version} तैयार है। ${factsReadback(d.content)}। ${d.provisional ? "यह अभी अधूरा या समीक्षा वाला मसौदा है। " : ""}${c.issues.some((i) => !i.resolved) ? "कागजों में अंतर या कमी अभी सुलझी नहीं है। " : ""}यह सरकारी मंजूरी नहीं है। जानकारी सुधारनी हो तो बताइए। ${d.route === "offline" ? "क्या सहायता के लिए डेमो मुलाकात का समय देखें?" : d.provisional ? "कागज बदलना चाहें तो नया कागज कहिए, या सहायक की मदद लें।" : "क्या अब भेजने की तीन अलग अनुमतियाँ पूछूँ?"}`;
    commands.push("continue", "replace_document");
  } else if (c.state === "offline_visit") {
    s =
      "डेमो समय चुनने के लिए पहला, दूसरा, तीसरा या चौथा समय कहिए। कागज सुधार के लिए तीसरा या चौथा सहायता केंद्र है। समय सुनने के लिए समय बताओ कहिए।";
    commands.push("slots", "slot_1", "slot_2", "slot_3", "slot_4");
  } else if (c.state === "submit_unknown") {
    s =
      "पिछले भेजने का नतीजा साफ़ नहीं है। दोबारा नहीं भेजूँगी। क्या उसी कोशिश की स्थिति जाँचूँ?";
    commands.push("reconcile");
  } else if (c.state === "route_ready") {
    s = "पिछली कोशिश सफल नहीं हुई। क्या अंतिम अनुमति फिर से पूछूँ?";
    commands.push("retry");
  } else if (
    ["simulated_submitted", "visit_booked", "post_visit"].includes(c.state)
  ) {
    const visit = c.visits.filter((v) => v.status === "booked").at(-1);
    s =
      c.state === "simulated_submitted"
        ? "डेमो आवेदन की रसीद बन गई है। कोई असली आवेदन नहीं भेजा, कोई पैसा नहीं आया।"
        : c.state === "post_visit"
          ? "आपकी बताई मुलाकात का सार और स्पष्टीकरण का मसौदा तैयार है।"
          : `डेमो मुलाकात का समय तय है: ${visit ? slotReadback(visit.slot) : "डेमो केंद्र"}। यह असली बुकिंग नहीं है।`;
    s +=
      " पिछली मुलाकात की परेशानी बताने के लिए मुलाकात की बात कहिए। समय बदलना, रद्द करना, सहायक, या बात बंद करना भी कह सकते हैं।";
    commands.push("report", "reschedule", "cancel_visit", "referral", "delete");
  } else if (["human_help", "no_match"].includes(c.state)) {
    s = c.referrals.length
      ? "डेमो सहायक का संदर्भ तैयार है। कोई असली संदेश या शिकायत नहीं भेजी गई। बात बंद करनी हो तो रुकिए कहिए।"
      : "इस मामले में अधिकृत सहायक की जाँच जरूरी है। यह मंजूरी या लाभ का वादा नहीं है। किराये या बटाई की खेती में भी मदद का रास्ता रहता है। क्या स्थानीय डेमो सहायक के लिए सार तैयार करने की अलग अनुमति पूछूँ?";
    commands.push("referral", "report");
  } else s = "यह डेमो बातचीत पूरी हुई। कोई असली आवेदन या भुगतान नहीं किया गया।";
  if (a.notice && !["slot_confirm", "evidence_review"].includes(a.stage || ""))
    s = c.state === "intake" && !c.pending ? a.notice : `${a.notice} ${s}`;
  const promptId = digest(JSON.stringify([c.id, c.revision, s]));
  return {
    promptId,
    spokenText: s.slice(0, 2000),
    language: "hi-IN",
    awaiting,
    commands,
    critical,
    ...(a.uiAction
      ? {
          uiAction: {
            id: `${c.id}:${c.revision}:${a.uiAction}`,
            type: a.uiAction,
          },
        }
      : {}),
  };
}
