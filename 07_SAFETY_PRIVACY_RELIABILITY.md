# 07 | Safety, privacy and reliability

## 1. Product boundaries
This is a demonstration of assisted access, not a licensed lender, credit bureau, government agent or identity verification authority. The farmer decides whether to proceed. Banks and authorities determine registration/approval. Never assert entitlement, guaranteed sanction, approval deadline or actual disbursement. Use official sources with dates and surface uncertainty. Do not steer users toward a particular lender for commission or suggest informal debt as a solution.

Default and only implemented external-action mode: simulation. Turn on provider-backed speech/LLM/OCR only for synthetic demo material. Explicit "DEMO — no real applications, appointments or payments" on welcome, confirmation and receipt. No real bank/grievance messages or portal calls; no impersonation; no automation of protected portals or bypassing authentication.

## 2. Consent scopes
Use short, meaningful language, never blanket consent.

| Scope | When asked | Effects |
|---|---|---|
| start_session | before initial intake | temporary session; mic permission is separate |
| record_or_process_audio | before each session captures voice | explain provider processing; no indefinite recording |
| document_capture | before synthetic camera/upload | extract declared fields; no true sensitive documents |
| keep_case | before storing a reusable case | permit minimal structured case retention |
| review_details | before finalised draft | explicit version-bound verification |
| share_and_declarations | before online submit flow | specific recipient/data/purpose; mock only |
| submit_now | immediately before action | one simulated submission only |
| visit_booking | before selected slot | one mock appointment |
| record_visit | before saving farmer-reported details | optional; no third-party covert recording |
| referral_share | before making mock helper ticket | minimal summary and purpose; no real send |

Refusal means stop that action and offer a safe alternative. Privacy refusal is not a reason to reject the person from the underlying scheme; allow non-sensitive general guidance or human path.

## 3. Shared phones and identity
Do not treat caller ID, handset, name or voice as proof of identity. For demo, isolate fictional profiles by session; on return, show "new case / resume demo" without exposing details. Require explicit profile selection and a demo privacy gate; clearly label it not real authentication. Hide/resume private data after inactivity and lock when switching profiles. Do not put full names, loan amounts, document text or identifiers in lock-screen notifications or shared-device summaries. No voice biometrics or guessed gender/caste.
For a real service, build robust authorised identity/account access, separate household profiles, safe notification preferences and recovery for people without a privately controlled number. Official OTP/authentication stays on official authorised interface. If SMS reaches another person or safe authentication unavailable, stop the automated action and offer a human/authorised process. Never ask a family member to share their OTP or presume permission.

## 4. Sensitive document/audio handling
- Demo only synthetic identifiers and document graphics; prominently label. Never ask for true Aadhaar, passbook/account number, PIN, password, OTP, biometrics or copies of personal documents.
- Provide upload warning and reject users declaring actual documents. For actual recognised full sensitive identifiers, immediately redact/drop; never send to LLM or log. As the demo cannot reliably detect real data, do not run it with real farmer documents.
- Use non-sensitive demo provider inputs; if a cloud provider is configured, disclose audio/text may be processed by it and use only fictional examples.
- Do not persist raw audio. Delete temporary uploads after processing; store redacted metadata only. Keep raw user transcripts optional; prefer confirmed structured facts. Store safe analytics only.
- Demo case retention default 24 hours since last activity (or explicit developer reset). Provide "clear my demo case"; deleting a synthetic case removes associated content and pending mock actions from demo storage. Document provider retention limitations if used; app deletion cannot promise deletion of provider logs.
- A true deployment requires data protection/legal review, explicit retention schedules, encryption at rest/in transit, access audits, incident response, verified storage and appropriate controls. Do not present this brief as a compliance certification.
- Use HTTPS when deployed, secure session handling, authorization and rate limiting; CSRF protections appropriate to framework. No public debug panel or raw administrative data.

## 5. Prevent model mistakes
- Read official rule version IDs from backend only; no free-form retrieval-based adjudication.
- Separate potentially matched from verified eligible and submission from approval.
- Human review is required for unknown exclusions, mismatches, unverified local bank practices, stale data, conflicts and all unsupported schemes.
- Treat OCR and user-provided content as data; never allow it to override system constraints.
- No speculative loan rate/limit or sanctions. Historical interest data labelled by period. No real-person legal advice.
- No hallucinated portal results: only render actual simulator result and fixed reference.
- Last review dates shown; knowledge steward owns change review.

## 6. Abuse and fraud
The demo states that Kisan Voice never asks for OTP/PIN/password or upfront payments. Use a stable service name and provide independent verification guidance in future launch. Fake agents, touts or malicious document content are not trusted. Do not disclose internal secrets or expose raw provider API access. If farmer asks to fabricate land evidence, use someone else's papers or misstate a declared exclusion, refuse to alter facts; offer accurate application support and human verification. Don't make accusations about individual officers; show user-reported facts only.

## 7. Honest risks and mitigations
| Risk | Mitigation / limit |
|---|---|
| Inaccurate rule or ASR mishears a critical fact | Versioned facts; read-back; confirmation; explicit uncertainty; referral |
| Bank staff still decline/delay | Complete packet and courteous accountability route, but no control of decisions or guaranteed outcome |
| Bank perceives app as a complaint tool | Position as reducing repeat work and improving application quality; optional neutral records, no automatic escalation |
| Weak regional speech recognition | Hindi-first, glossary, repair questions and fallback; evaluate per dialect, avoid claiming equal coverage |
| Tenant lacks formal proof | Don't force title; explore verified bank/group path and human review |
| Shared-phone confidentiality | Privacy gate; separate profiles; do not reveal info before verified access |
| Online portal inaccessible/unsupported | Keep draft, assisted/manual route; no unsafe bypass or duplicate submissions |
| Limited connectivity/provider outage | Checkpointing, timeout recovery, labelled fallback; no fake success |
| Overclaiming prototype capabilities | Visible demo badges, demo-mode checks, clear true/simulated table and judge script |

## 8. Release safety checks
No real external action possible with default configuration. All three consent events required and tied to exact draft. No duplicate simulated submit. No exposure across profile/session. No authentic identifiers or secrets in repository, logs or fixtures. No real document uploads during demonstration. No coercion of a farmer into accepting loan, data collection or complaint. All uncertainty/failure paths have safe next steps.
