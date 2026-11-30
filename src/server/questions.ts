import { exclusionKeys, profiles } from "../../data/fixtures";
import type { CaseData, Question } from "./types";
const yn = [
  { label: "Yes · हाँ", value: true },
  { label: "No · नहीं", value: false },
  { label: "Unsure · पता नहीं", value: "unknown" },
];
export function questions(c: CaseData): Question[] {
  const f = profiles[c.profile]?.facts || {};
  const q = (
    key: string,
    title: string,
    hindi: string,
    choices?: Question["choices"],
  ): Question => ({
    key,
    title,
    hindi,
    choices,
    sample: (f[key] ?? "unknown") as string | number | boolean,
  });
  const base = [
    q("goal", "What would you like help with?", "आपको किस तरह की मदद चाहिए?", [
      { label: "Income support", value: "income_support" },
      { label: "Crop credit", value: "crop_credit" },
      { label: "A bank visit", value: "visit_problem" },
      { label: "Something else", value: "other" },
    ]),
    q(
      "name",
      "What name should we use for this fictional case?",
      "इस डेमो में आपका नाम क्या रखें?",
    ),
    q(
      "state",
      "Which state do you farm in?",
      "आप किस राज्य में खेती करते हैं?",
      [
        { label: "Bihar", value: "Bihar" },
        { label: "Uttar Pradesh", value: "Uttar Pradesh" },
      ],
    ),
    q("district", "Which district?", "आपका जिला कौन सा है?"),
    q("village", "Which village?", "आपका गाँव कौन सा है?"),
    q(
      "land_access",
      "How do you access your farmland?",
      "जमीन आपकी है या दूसरे की?",
      [
        { label: "Owned", value: "owner" },
        { label: "Jointly owned", value: "joint_owner" },
        { label: "Tenant / sharecropper", value: "tenant" },
        { label: "Unsure", value: "unknown" },
      ],
    ),
  ];
  base[0].sample = profiles[c.profile]?.goal || "income_support";
  if (c.facts.goal === "income_support")
    base.push(
      q(
        "family_land",
        "Does your family own cultivable land in the records?",
        "क्या परिवार के नाम खेती की जमीन दर्ज है?",
        yn,
      ),
      q(
        "existing_pm_kisan",
        "Already receiving PM-KISAN or waiting on a registration?",
        "क्या पंजीकरण पहले से है या भुगतान मिल रहा है?",
        yn,
      ),
      ...exclusionKeys.map((key, i) =>
        q(
          `exclusion_${key}`,
          [
            "Is this an institutional landholding?",
            "Any relevant family member in a specified constitutional or political office?",
            "Any relevant government/public-service employment? Exceptions require review.",
            "Any relevant pension category? Exceptions require review.",
            "Any applicable income-tax payer in the family?",
            "Any specified registered practising professional in the family?",
          ][i],
          [
            "क्या यह संस्थागत जमीन है?",
            "क्या परिवार में कोई बताए गए सरकारी या राजनीतिक पद पर है?",
            "क्या परिवार में कोई सरकारी नौकरी करता है? छूट की जाँच जरूरी है।",
            "क्या परिवार में कोई पेंशन पाता है? छूट की जाँच जरूरी है।",
            "क्या परिवार में कोई आयकर देता है?",
            "क्या परिवार में कोई पंजीकृत पेशेवर काम करता है?",
          ][i],
          yn,
        ),
      ),
      q(
        "has_bank_account",
        "Is a bank account available? Use no actual account details.",
        "क्या बैंक खाता उपलब्ध है? नंबर मत बताइए।",
        yn,
      ),
    );
  if (c.facts.goal === "crop_credit")
    base.push(
      q("crop", "Which crop are you growing?", "आप कौन सी फसल बो रहे हैं?", [
        { label: "Wheat · गेहूँ", value: "wheat" },
        { label: "Paddy · धान", value: "paddy" },
      ]),
      q("season", "Which growing season?", "कौन सा मौसम है?", [
        { label: "Rabi", value: "Rabi" },
        { label: "Kharif", value: "Kharif" },
      ]),
      q(
        "land_area",
        "What is the area? We will ask its unit separately.",
        "कितनी जमीन है? माप की इकाई अलग से पूछेंगे।",
      ),
      q(
        "land_unit",
        "Which unit was that area in?",
        "जमीन का माप बीघा है या एकड़?",
        [
          { label: "Acres", value: "acre" },
          { label: "Bigha", value: "bigha" },
          { label: "Hectares", value: "hectare" },
        ],
      ),
      q(
        "requested_amount",
        "How many rupees are you requesting?",
        "आपको कितने रुपये चाहिए?",
      ),
      q(
        "purpose",
        "What would you use the credit for?",
        "पैसे किस खेती के काम के लिए चाहिए?",
      ),
      q(
        "has_bank_account",
        "Is a bank account available? Do not share the number.",
        "क्या बैंक खाता उपलब्ध है? नंबर मत बताइए।",
        yn,
      ),
      q(
        "existing_kcc",
        "Do you already have a KCC?",
        "क्या आपके पास पहले से KCC है?",
        yn,
      ),
      ...(c.facts.land_access === "tenant"
        ? [
            q(
              "proof_available",
              "Do you have any cultivation evidence? No title is required for this question.",
              "क्या खेती का कोई प्रमाण है? अपनी जमीन के कागज जरूरी नहीं।",
              yn,
            ),
          ]
        : []),
    );
  return base;
}
export function nextQuestion(c: CaseData) {
  return questions(c).find((q) => !(q.key in c.facts));
}
