# 04 | Schemes, screening and knowledge base

## Purpose
Implement two structured, narrow scheme records, not an unrestricted government-scheme chatbot. Return a preliminary pathway, not a legal entitlement, loan recommendation or approval. Never ask the LLM to invent the rules. The sources in 11 are the evidence register; any production expansion requires review by a qualified scheme/banking specialist.

## Data representation
Each SchemeVersion has scheme_id, display name (Hindi/English), intent categories, purpose, version_id, source links/section references, reviewed_on, effective_from/to when stated, stale_after, rule conditions, supported routes, documentary checks, escalation contact categories, disclaimer and human verification requirement. Store explanation templates in Hindi and English. Unknown conditions are explicitly unknown.

Return one of:
- POTENTIAL_MATCH: preliminary rule fit, still subject to official assessment.
- NEEDS_INFO: missing information necessary to say more.
- NEEDS_HUMAN_REVIEW: mismatch, unverified local requirement, uncertain rule or nonstandard case.
- NOT_MATCHED_UNDER_KNOWN_RULES: known condition contradicts a rule.
- STALE_RULE: no verified rule can support definitive advice; offer human path.

Multiple scheme results can be presented in priority order by intent, with a short reason. Do not promise funds or pressure farmer to apply. Do not make payment/credit decisions.

## KCC (Kisan Credit Card)
**Purpose:** working capital for crop cultivation and other eligible agricultural needs. Sources S01, S01b; historical interest subsidy S04. Loan terms, rates, drawing limit, evidence and approval are bank-specific and depend on current rules.

| Intake condition | Preliminary handling |
|---|---|
| Genuine crop input financing need; owner-cultivator | POTENTIAL_MATCH, bank assessment |
| Genuine crop input financing need; tenant/oral lessee/sharecropper | POTENTIAL_MATCH for relevant KCC pathway; ask evidence of cultivation and possible SHG/JLG support; human review |
| Tenant without written lease or land title | Do not disqualify solely for that reason; record absence as unknown/unavailable and refer to authorised bank/CSC for acceptable evidence |
| SHG/JLG of cultivators | Explain group pathway in principle if appropriate; do not create or enroll a group |
| Existing KCC | Ask whether need is new credit, renewal or limit question; refer to bank rather than creating duplicate request |
| Land arrangement/crop/purpose unclear | NEEDS_INFO |
| Non-agricultural personal purpose only | NOT_MATCHED under this narrow crop-credit demo; human review if other eligible need exists |
| Prior rejection | Do not infer ineligibility; capture reported reason and prepare follow-up |
| Document mismatch | NEEDS_HUMAN_REVIEW for final submission, may prepare provisional draft |
| Bank-specific terms unverified | Explain that bank assesses; never quote a numerical limit/current interest rate |

**Important:** 2026 commercial bank KCC directions include owner cultivators, tenants/oral lessees, sharecroppers and relevant SHGs/JLGs in the crop-working-capital eligibility framework. Other bank categories may have separate directions. Eligibility category is not an automatic sanction. Do not force a title document onto a tenant path; do not invent a universal proof of tenancy.

**Demo checklist:** synthetic identity record, cultivation/land evidence if available and applicable, crop/area, bank account availability, contact preference, requested amount and stated purpose. Local bank/CSC to verify actual required originals and forms. Owner case may compare identity and landholder name. Tenant case uses declared cultivation and document-assistance path; a different landowner name is expected and is not an identity mismatch.

**Routes:** default for MVP = offline branch or assisted document review. Do not claim all KCC applications require offline visits; exact online route depends on the bank and authorised integration. No bank-specific current terms seeded.

**Rates:** the historical FY 2025–26 source described eligible short-term concessional lending at 7% with timely-repayment incentive potentially reducing effective rate to 4%, subject to terms. As at this spec's date it is historical; never speak it as today's offered rate. The app may show the dated context in an optional educational panel.

## PM-KISAN (income support, not a loan)
**Purpose:** income support for eligible landholding farmer families, subject to exclusions and official identification. Sources S02–S03. Portal provides new farmer self-registration; this does not mean Kisan Voice has permission to operate the real portal.

Screen minimum demo facts in a conversational way:
1. Applicant's location (state/district/village) and whether the relevant family owns cultivable land recorded in the applicable records, with ownership evidence status.
2. Is the family already getting PM-KISAN or is an existing registration pending? If yes, route to status/help, not duplicate registration.
3. Exclusion check: has any relevant family member or institutional owner fallen in categories from the current official rules: institutional holding, specified constitutional/political offices, specified government/public-service appointments with exceptions, specified pension category with exceptions, income-tax payer in applicable assessment year, specified practising registered professional. Ask in plain language, one group at a time. If the farmer is uncertain, do not force a definitive no — human verification. Do not falsely simplify exceptions.
4. Check if identity/land/bank documentation is available and whether registration can be completed through an authorised route. Actual state-specific verification, e-KYC, record matching or additional conditions may apply. Never collect actual Aadhaar/OTP or bank details in this demo.

| Facts | Result / route |
|---|---|
| Family landholding confirmed, no known exclusions, not registered, evidence usable | POTENTIAL_MATCH, simulated online draft + review + consent |
| Tenant only, family does not own relevant cultivable land | NOT_MATCHED under landholding rule, offer KCC assessment if credit needed; not an automatic rejection from all schemes |
| Own land but family/registration/exclusion condition unclear | NEEDS_INFO or NEEDS_HUMAN_REVIEW; no simulated submission until resolved |
| Exclusion clearly reported and applicable | NOT_MATCHED_UNDER_KNOWN_RULES; explain rule, human confirmation available |
| Already registered or benefitting | Show status-help pathway; no duplicate registration |
| Document mismatch / missing mandatory demo item | NEEDS_HUMAN_REVIEW; draft may be incomplete; submit blocked |
| Rule source stale or unavailable | STALE_RULE, do not assert entitlement |

The official portal states the benefit is ₹6,000 per year in three instalments for eligible landholding farmer families, subject to exclusions. Treat this as sourced information with the last-reviewed date; it is not a guarantee, a loan or an instant transfer.

**Demo-required fields:** applicant name (synthetic), village/district/state, family land status, existing registration status, exclusion screening result, synthetic identity/land verification status, account availability and masked demonstration account reference, and consent. Not a literal clone of the real form; actual registration fields and authentication must be separately verified before any real integration.

**Routes:** simulated online self-registration because official portal has a self-registration option. If user cannot upload documents or authenticate through authorised real process in a future pilot, use human-assisted route.

## Evaluation order
1. Select scheme candidates from declared goal. If broad/unknown, ask clarification.
2. Reject stale/unverified condition decision; don't invent.
3. Evaluate each condition three-valued TRUE/FALSE/UNKNOWN, then produce reasons and missing fields.
4. Return preliminary result. Document and action guards separately determine submission readiness.
5. Explain one main result and offer next step. If no match explain why; let farmer return to intake or human help.
6. Persist source version IDs with assessment and draft. Re-screen if inputs/rules change.

### Freshness policy
- In demo, pin the curated rule versions and show "reviewed 29 Nov 2026 — demonstration guidance". Historical figures must retain effective dates.
- In production, named knowledge steward checks official notices weekly and before releases, tracks change log, sets expiry per notice/period, and disables stale assertions. Different institution/state rules are separate versions.
- No arbitrary web search snippets treated as truth; no live RAG necessary for the prototype. Later retrieval should cite authoritative evidence, not overwrite rules.
- No automatic deployment of unreviewed changes. If official pages conflict or unavailable, use the latest verified applicable rule, mark uncertainty and refer human.
- No exact bank deadlines, written-rejection entitlements, interest rates or limits spoken unless verified for actual context.

## Not in rule corpus yet
PMFBY, state subsidy, other loans, farm-advice, weather and mandi data are future. If asked, respond "I haven't verified that scheme in this prototype" and offer a verified human help option rather than inventing conditions.
