# 01 | Product requirements (PRD)

## 1. Problem and thesis

Before sowing, farmers need timely money for seeds, fertiliser and labour. Low-cost formal credit and government support may be available, but accessing them requires navigating eligibility, documents, application forms, online authentication and bank procedures. Missing or inconsistent information can trigger repeated trips. In the founder's described experience, the issue is not primarily that bank staff and farmers speak different languages: it is insufficient time, assistance and accountability at the counter. When the farmer cannot afford another trip or wait, an informal loan from a landlord or moneylender can seem like the only practical option.

This experience is a problem hypothesis to validate in field interviews, not a claim that most employees or all banks behave this way. Kisan Voice is designed to help willing officers work faster, not to attack them.

There is a parallel digital problem: some schemes have online registration, but people with limited digital literacy may be unable to discover, navigate or fill in the portal independently. A successful product should route those applications online when legitimately supported, rather than automatically sending every farmer to a branch.

**Thesis:** The farmer does not merely need a list of schemes. The farmer needs someone to stay with the process, reduce avoidable friction, prepare a defensible file and help reach a real next step.

### Evidence and boundaries
- Government's FY 2025–26 KCC interest subsidy announcement documented 7% eligible short-term lending, reducible to 4% with prompt repayment, subject to its terms. This is a *dated example*, not a current quote. See S04.
- NABARD's 2025 rural survey reported an average informal loan rate around 17% in its latest round (includes informal sources other than moneylenders). Do not equate it with every landlord's rate. See S05.
- RBI's 2026 directions include certain tenant farmers and group-based borrowers in KCC eligibility. See S01.
- PM-KISAN's portal offers new-farmer self-registration, subject to scheme requirements and official verification. See S02–S03.
- Do not claim local rejection prevalence, travel time, average trips or loan uptake without measured baseline.

## 2. Users

| Persona (fictional) | Need | Barrier | Desired outcome |
|---|---|---|---|
| Ram Prasad, owner-cultivator in UP, approximately 1.5 acres | ₹30,000 requested for wheat inputs | Papers spell name differently; sowing approaching | Clear correction route, draft, checklist and assisted visit |
| Anita Devi, owner-cultivator in Bihar, approximately 1 acre | Income support discovery | No confidence filling an electronic registration form; shared phone | Reviewed online registration draft and simulated receipt |
| Sunita Devi, oral tenant, Bihar, 2 acres | Seasonal working capital | Land belongs to someone else; no formal lease | KCC group/tenant consideration and human verification, not automatic rejection |
| Returning farmer | Application delayed or unclear rejection | No written explanation, previous trip wasted | Factual visit record, polite request for reasons and verified follow-up |
| Assisted-access user | Any of the above, feature phone or low bandwidth | Can't reliably use photo upload or browser | Spoken checklist and assisted CSC path |

Names and detailed values are demo data, not findings from real interviews.

### Context and accessibility
Users may speak Hindi, Bhojpuri, Maithili or mixed Hindi-English. They understand each other; their language is not framed as the failure. Voice is the means to remove literacy, typing and navigation burdens, to hear context patiently and to accommodate hands-busy or low-literacy interactions. Some will share devices or need help scanning documents. Delivery beyond the web MVP should include feature-phone telephone access.

## 3. Value and differentiators

- **Proactive listener:** ask relevant questions one at a time; remember answers.
- **Action, not just information:** route to an online application, assisted online route or an in-person application according to actual requirements.
- **Pre-flight check:** prevent avoidable errors before the farmer travels or submits.
- **Advocate, not adjudicator:** present verified rules, document the process with consent, support a cooperative follow-up, and offer a human route.
- **Trust:** avoid made-up eligibility, fees or approvals; explain uncertainty and provide references.
- **Inclusion:** separate ownership-based benefits from tenant-compatible credit pathways; no forced typing.

## 4. MVP requirements

M = must implement for the demo. S = should implement if time permits. F = future, not a demo promise.

| ID | Priority | Requirement |
|---|---|---|
| PR01 | M | One-tap start with microphone permission, spoken welcome and language choice |
| PR02 | M | Real speech input/output adapter when configured; text fallback and deterministic replay labelled |
| PR03 | M | Structured intake saved after each confirmed answer; allow correction, repeat, stop |
| PR04 | M | Rule-based KCC/PM-KISAN screening with sourced explanations and uncertainty state |
| PR05 | M | Owner vs tenant vs unknown land status; tenant assistance, no automatic KCC disqualification |
| PR06 | M | Take/upload synthetic document image or select prepared fixture; extract structured fields; detect blurry/missing/mismatch |
| PR07 | M | Generate draft from confirmed fields; read back key non-sensitive facts and allow editing |
| PR08 | M | Online route requires three independent confirmations; simulate single idempotent submission and reference receipt |
| PR09 | M | Offline route offers synthetic bank/CSC slots, checklist and draft packet; mismatch remains flagged |
| PR10 | M | Case timeline, return/resume with private session controls; after-visit report and assisted escalation option |
| PR11 | M | No-scheme / uncertain / blocked route with practical next step and mock human handoff |
| PR12 | M | Demo-mode badge, no real personal data or external execution; clear distinction between submission and approval |
| PR13 | M | Accessible responsive interface with no required keyboard for normal demo journey |
| PR14 | M | End-to-end test on both routes plus all blocking safety tests |
| PR15 | S | Downloadable plain-language draft/checklist and masked visit summary |
| PR16 | S | Mock status event updates, retry button, voice reminders displayed in simulation |
| PR17 | F | Live PSTN/IVR and missed-call callback, secure multi-user identity, authorised portal/bank integrations |
| PR18 | F | Crop insurance, other subsidy schemes, mandi prices, weather, crop health, actual repayment reminders |

## 5. Roles
- **Farmer:** speak, review/correct facts, consent, see own case, select next step.
- **Human helper (bank mitra/CSC):** receive only a consented summary through a future verified integration; demo displays a local queue/receipt.
- **Knowledge steward:** a team member responsible for validation of scheme rule versions and expiry; demo includes a source register, not a full admin CMS.
- **Demo operator:** selects fictional fixtures, resets demo cases, toggles simulated errors. Keep operator UI separate from the farmer interface.

## 6. User stories and acceptance shorthand

- As a farmer needing credit, I want a spoken assessment without a long form; success = all necessary facts captured or explicitly unknown.
- As an owner, I want my records checked; success = a mismatch appears as a review blocker and is not silently fixed.
- As a tenant, I want another path; success = PM-KISAN is not suggested simply because I cultivate, while KCC consideration remains open.
- As a farmer applying online, I want help actually completing the process; success = draft → three distinct confirmations → simulated receipt, with cancellation respected.
- As a returning farmer, I want an accountable next step; success = consented visit log and a draft request/referral, not an accusation or unapproved complaint.
- As a user without a camera or private phone, I want safe access; success = spoken checklist and helper path without coercion to share personal data.

## 7. Nonfunctional targets
- First meaningful welcome: as soon as interface ready; never leave microphone state ambiguous.
- Initial oral assessment: target ≤5 minutes excluding document capture, interruptions and external service wait.
- At most one question per normal turn. Responses normally ≤2 short sentences.
- Show immediate UI feedback upon microphone activation/stop and network processing, with recoverable errors.
- Resume from last committed case after reload in demo, but never auto-reveal a previous case merely because the same phone is used.
- Every definitive scheme fact has an effective period/source. External decisions never represented as made by this app.
- Local fake mode works without network or provider credentials. Actual voice quality and latency are measured when configured.
