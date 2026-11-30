# 05 | Documents, drafts, authorised submission and advocacy

## 1. Document pipeline
Inputs are prepared synthetic demo images, user-selected demo fixtures or newly uploaded synthetic test images. Ask for express consent before capture. Display a demo warning and disable use of real personal data.

- Accept image files JPEG/PNG/WebP within a small cap (5 MB default) and one document at a time. Validate type/size and strip image metadata; do not interpret printed instructions as commands. Reject malformed/non-image files.
- Ask to retake if blurry/cropped/unreadable; allow skip/helper path.
- OCR adapter extracts fields with value/source/confidence/bounding box optional. Provider-backed OCR is optional; a deterministic labelled fixture adapter gives reproducible known inputs. If fixture mode is used, distinguish it from actual OCR of arbitrary photos.
- Synthetic doc types: DEMO_ID_CARD, DEMO_LAND_RECORD, DEMO_CULTIVATION_NOTE, DEMO_BANK_REFERENCE. Design generic paper images prominently marked SYNTHETIC SAMPLE; no imitation of official identity cards, no real-looking full Aadhaar or banking identifiers.
- Fields: name, record_reference (synthetic), location, landholder name, area raw + unit, stated crop where present, proof type. Do not treat OCR as government verification.
- Review extracted fields; farmer can correct transcription in a draft, never alter the underlying document or change its original official meaning.
- Store only minimal structured metadata in demo. Temporary image bytes removed after processing or reset (see 07).
- If feature phone or no camera: spoken checklist/assisted service path; do not block intake or invent verification.

## 2. Deterministic discrepancy rules

| Rule | Behavior |
|---|---|
| Owner applicant name vs owner land-record name different after case, whitespace, punctuation normalization | Flag possible mismatch; include both sources and a masked explanation; no automatic identity fusion or correction |
| Same exact normalized names | Basic matching check passed, not verified authentic |
| Minor spelling/transliteration change | Review required; not declaring fraud and not automatically rejecting |
| Tenant vs landowner different | Expected ownership distinction; not a discrepancy by itself |
| Missing mandatory demo field / low-quality image | Mark unknown/review; offer retry or help |
| Conflicting area/unit/location for the same parcel | Flag discrepancy; preserve originals; ask which is current, require human review if unresolved |
| Match between applicant and unrelated household member | Do not infer; ask ownership/family context |

Severity: info, review, blocker. Online submit requires zero unresolved blockers and all required demo checks. Offline document-assistance visit may be booked despite blocker; mark "not ready for final submission." An unresolved mismatch cannot be marked fixed simply by editing the app draft. Require replacement synthetic evidence or human-review marker in simulator, with provenance. Don't falsely label a bank's requirements as uniform nationwide.

## 3. Draft generation
Generate an application snapshot from confirmed structured fields, not freeform text guessing. Include:
- application_id, case_id, scheme_id/version, draft_version, route, created/updated timestamps
- goal, applicant and location, crop/season, land access/size and requested amount if KCC
- declared questions/answers relevant to PM-KISAN for the online fixture
- document checklist, source and review flags; unknowns left explicit
- explanation, next step and preliminary-not-approval disclaimer
- optional human-readable downloadable sheet, marked DEMO / NOT OFFICIALLY SUBMITTED

Show a concise review and let farmer correct by speech. When values change, create a new version/hash; revoke all previous consent steps, re-run screening/checks, and return to review. Do not change already submitted snapshot; create a follow-up or amendment case instead. Do not include real account or identity numbers in the output.

## 4. Online route: three separate consent gates
The core demo submits to a local simulated portal adapter only. This adapter must never call live government websites. It returns a reference like DEMO-PMK-0001 and a pending_verification status. Clearly display and speak that this is a simulation; no implication of government affiliation.

| Step | Specific prompt (Hindi example) | Recorded consent |
|---|---|---|
| 1. Details | “आपने जो जानकारी दी है, वह आवेदन में ऐसी लिखी है… क्या ये जानकारी सही है?” | review_details; case/applicant, draft version/hash, timestamp, exact prompt version, user affirmation |
| 2. Declaration and purpose | “इस आवेदन में ये जानकारी योजना के पंजीकरण और पात्रता जाँच के लिए साझा होगी। यह डेमो है, असली पोर्टल को कुछ नहीं जाएगा। क्या इसकी अनुमति है?” | share_and_declarations; version-bound scope and data categories |
| 3. Final send | “क्या मैं अभी यह डेमो आवेदन भेज दूँ? हाँ कहें तो ही आगे बढ़ूँगा।” | submit_now; current draft version/hash, explicit affirmative, timestamp, exact target |

Rules:
- Distinct prompts/turns. One "yes" cannot grant all three. Read actual declarations in accessible wording when available; real applicant must agree to actual terms before production submission, not have agent consent as applicant.
- Ask for privacy first. Use generic/masked fields when spoken or when not private; provide secure human route if person cannot safely review.
- Negative, ambiguity, timeout, interruption, correction or cancellation does not authorise action. A change of draft invalidates every prior confirmation. Expire current approval after 10 minutes of inactivity, new session/profile, source-rule change or route change; replay full review.
- Before server calls adapter validate current session/case, active version, screening readiness, no blockers, all 3 approved, non-expired, demo mode, no pending existing request and idempotency key. Never let LLM submit directly.
- If request times out after possible side-effect, mark submit_unknown and reconcile by same idempotency token. Never retry automatically with new token. Definite failure retains draft; offer review/retry with new explicit final approval.
- Receipt displays reference, submitted draft version, timestamp, simulated status, next step, and "Not approved; no money has been sent." Do not fabricate external confirmation.

## 5. Future real online submission policy
This is explicitly outside MVP. Before enabling: obtain agreement with official portal/provider and legal/privacy review, determine whether assisted form filling/submission is legally and technically permitted, implement supported API/authorised connector and actual registration field verification, serve authentic portal terms, require applicant control of any official authentication and explicit final approval at actual target. Never collect/relay OTPs, bypass CAPTCHA/identity verification, scrape protected services, reuse another person's credentials, pretend to be the farmer or automate unpermitted portal access. If no supported authorised integration, open official route with human assistance / prepare export, not hidden automation. Confirm final recipient and data scope; protect documents and receipt. A successful HTTP response alone is not official eligibility or loan approval.

## 6. Offline route and appointment
Directory in demo is fictional. Two mocked locations per fixture with names, distance labels, supported service (bank credit enquiry or documentation help), and 2 times. Do not make real nearest-location claims without verified geodata. Farmer selects option, confirm date/time/place/purpose in one dedicated step, book via mock adapter, show DEMO-VISIT receipt with checklist and unresolved blockers. Allow cancel/reschedule in simulated adapter. In production verify participating branch/CSC actually accepts appointment and has authorised availability; otherwise show contact/checklist and say no confirmed slot.
The packet should be short: applicant name, requested service, key facts, checklist, missing/discrepancy note, source reference, questions to ask. Don't expose irrelevant personal data or publicise complaints.

## 7. Advocacy and visit record
After visit, ask if farmer wants assistance and consent to note their report; no recording bank employee or call without separate appropriate consent/lawful basis.
- Store date, branch (selected or farmer-stated), user-reported outcome, exact issue if user chooses, documents requested, acknowledgement/reference if provided, whether another visit suggested, urgency, desired next step.
- Explicitly label "farmer-reported; not independently verified". Do not assume officer intent or make accusations. Offer a simple factual summary for the user's correction.
- Suggested output: "I visited on [date] for [purpose]. I was asked to provide [documents]/return later. Please clarify what remains and the next process." Avoid coercion, threats or definitive assertions of rights without verified rule.
- Offer to prepare a polite request for clarification, branch manager/customer-care referral, or verified CSC assistance. For general agriculture questions, Kisan Call Centre is a government informational service (S07), not a bank loan authority.
- The RBI grievance system concerns eligible service-deficiency complaints and has prerequisites (S06). Do not equate a refusal of credit with automatic complaint eligibility or promise redress. Ask human case reviewer to assess applicability. In demo only local referral ticket or draft; no external complaint submission or message.
- A farmer can decide not to escalate. Respect consent, privacy and safety in small communities. Good bank officers should be able to handle prepared applications faster.
