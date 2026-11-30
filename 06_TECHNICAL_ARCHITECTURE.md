# 06 | Recommended technical architecture and contracts

## 1. Reference stack (recommendation; no code in this package)
For a fast hackathon vertical slice:
- React/Next.js with TypeScript: responsive application and same-origin server/API routes. Use an existing project framework if already present.
- SQLite with a lightweight ORM and migrations for local persistence; if deploying on an ephemeral platform, switch to durable Postgres (e.g. Supabase) or explicitly label short-lived demo storage. No paid database needed for local demo.
- Input and playback: browser microphone/media capture and audio playback; use provider adapter server-side for STT/TTS. Browser speech may be fallback only if verified on the chosen browser, not assumed to support dialects.
- LLM adapter: configurable structured-output model/provider (OpenAI or Azure OpenAI if already available); use provider documentation at implementation time, no fixed model IDs in this brief. Server-only keys. Deterministic fixture interpreter and canned responses for no-key mode.
- OCR adapter: chosen local/provider OCR on clearly synthetic images; deterministic fixture extraction for repeatable tests. Clearly label which is active.
- Versioned JSON/database scheme seeds and rule engine with three-valued evaluation; no vector DB needed initially.
- Vitest or equivalent unit/integration; Playwright or equivalent end-to-end UI tests; add accessibility check and manual actual speech QA.

Prefer monolith + interfaces over multiple services, queues or an orchestration framework. Keep adapters replaceable for future telephony or official integrations.

## 2. Logical architecture

```mermaid
flowchart TD
  U["Farmer: voice or accessible fallback"] --> C["Mobile web client"]
  C --> A["Same-origin API / case controller"]
  A --> V["Voice & intent adapters"]
  A --> E["Deterministic case / eligibility engine"]
  E --> D["Persistent case store"]
  E --> O["Document extraction & validation"]
  E --> G["Consent and action guard"]
  G --> M["Simulated portal / visit / referral adapters"]
  M --> D
  E --> R["Reply, UI state, next question"]
  R --> C
```

Only server has authoritative case state or can perform actions. Client sends utterances, explicit user events and version references; it cannot forge state transitions. Never expose provider keys. Use same-origin requests and per-session case-scoped authorisation.

## 3. Suggested repository layout (prose)
- app / routes and components: welcome, conversation, review, receipts, progress/timeline, labelled demo operator panel.
- server / case controller and domain: state machine, rule evaluator, document validator, draft builder, consent guard, session policy.
- server / adapters: speech-to-text, TTS, language interpreter, OCR, local simulated portal/appointment/referral.
- data / scheme versions, source references, synthetic fixtures and glossary.
- db / schema, migrations and seed/reset.
- tests / unit, integration, browser end-to-end and voice QA checklist.
- docs / run instructions, architecture decisions, true/simulated matrix, demo script.

## 4. Persistent data contracts
All identifiers generated internally, use UUIDs or equivalent; times stored as UTC, display Asia/Kolkata. No true PII in prototype. "nullable" means unknown, not false.

| Entity | Required properties (conceptual, not final schema syntax) |
|---|---|
| DemoSession | id, session_token_hash, created_at, expires_at, active_profile_id nullable, preference, is_demo, last_activity |
| FarmerProfile | id, alias, preferred_language, state/district/village nullable, privacy_preference, owner_session_id, is_synthetic |
| Case | id, profile_id, goal enum, state enum (02), last_reviewable_state, revision, created_at, updated_at, selected_scheme_id nullable, selected_rule_version nullable, action_route nullable |
| Fact | case_id, field_key, raw_value, normalized_value nullable, unit nullable, source (voice/doc/fixture/manual), confirmation_status, confidence nullable, source_turn/document_id, updated_at |
| Turn | id, case_id, direction, language, safe_text optional, intent, state_before/after, request_id, latency_ms, created_at, recorder_consent; no raw audio retention |
| SchemeVersion | id, scheme_id, official_title, purpose, conditions, evidence_ids, effective_window, reviewed_on, stale_after, allowed_demo_routes, disclaimer |
| Assessment | id, case_id, input_revision, matched_scheme/version, result enum, reason_codes, unknown_fields, human_review_reason, created_at |
| Document | id, case_id, type, synthetic_flag, input_type, quality_status, extraction_version, parsed_fields, review_status, created_at, deletion_status |
| Issue | id, case_id, document_ids, type, severity, description, resolution_status, resolution_source nullable, created_at |
| Draft | id, case_id, scheme_version_id, version integer, content_snapshot, hash, route, readiness, created_at, supersedes_id nullable |
| Consent | id, case_id, draft_id, draft_version/hash, scope, prompt_hash/version, affirmative_event_id, actor/session/profile, status, created_at, expires_at, revocation_reason nullable |
| ActionAttempt | id, case_id, action_type, draft_id/version, idempotency_key unique, mode, status (pending/succeeded/failed/unknown), request_id, synthetic_external_reference nullable, timestamps |
| Receipt | id, attempt_id, case_id, demo_reference unique, outcome, date, not_approved_flag, next_steps |
| Visit | id, case_id, synthetic_location_id, slot_id, purpose, state, unresolved_issue_ids, confirmation_id, receipt_id |
| VisitReport | id, case_id, reported_date, branch_alias, reported_reason, requested_docs, acknowledgement_status, urgency, user_confirmed, source=farmer_report, consent_id |
| Referral | id, case_id, type, recipient_alias, scope, consent_id, simulated_ticket, status, created_at |
| Event | id, case_id, kind, actor, safe metadata, revision, time; append-only audit of transitions, edits, consent/revoke, action results |

Do not store full Aadhaar numbers, account numbers, OTPs or real contact details. Synthetic references like DEMO-ID-A1 are safe. Session/profile access control is mandatory even with fixtures. In demo, session resume may use a local demo-only selector and explicit privacy/review gate; production needs strong authorised authentication and real account recovery, not voice biometrics/caller ID alone.

### Core fact keys
Common: intent, preferred_language, state, district, village, land_access (owner/joint_owner/tenant/sharecropper/unknown), family_landholding_status, land_area_value, land_area_unit, crop, season, requested_amount_inr, purpose, has_bank_account, existing_kcc, existing_pm_kisan, pm_kisan_exclusion_responses, consent_privacy_status, proof_available, document_review_status. Use integers for requested rupees; leave unknown amounts null; don't silently convert. Only collect relevant facts per route.

## 5. API and event contract
Names are suggested; preserve semantics and server guards even if implementation uses server actions rather than REST.

| Operation | Request | Response / guard |
|---|---|---|
| POST /api/session | language preference, demo flag | session cookie/token; no profile data auto-revealed |
| POST /api/cases | active synthetic profile, start intent | case id, revision, next prompt, state |
| GET /api/cases/:id | authorised session | masked case view, state, revision, allowed actions; 404/403 for others |
| POST /api/cases/:id/turns | turn_id/request_id, expected revision, text or processed transcript, language | validated proposed facts, committed revision, reply, next prompt, allowed actions; reject duplicate/stale update |
| POST /api/transcribe | bounded audio, case/session reference | transcript, language, confidence nullable, provider label; no case mutation |
| POST /api/speak | safe reply text/language | audio or accessible fallback; not an action endpoint |
| POST /api/cases/:id/documents | consent scope + bounded synthetic file or fixture ID | extracted fields, quality, provider label, issues; pending review |
| POST /api/cases/:id/assess | revision | structured result with source/version, reason codes/unknowns |
| POST /api/cases/:id/drafts | expected revision | immutable snapshot/version/hash and readiness |
| POST /api/cases/:id/confirmations | draft id/version/hash, scope, exact confirmation context, user event | accepted/rejected; prior invalidation reflected |
| POST /api/cases/:id/submit | draft version, idempotency key | guarded simulated result, or blocker/failure/unknown; no live call |
| GET /api/cases/:id/attempts/:id | same session | status/reconciled receipt for same attempt only |
| GET /api/cases/:id/visits/options | case + service type | synthetic options labelled demo |
| POST /api/cases/:id/visits | choice, explicit confirmation, idempotency | simulated appointment, purpose/checklist |
| POST /api/cases/:id/visit-reports | consent + confirmed factual report | saved report, possible next steps |
| POST /api/cases/:id/referrals | scope/recipient + confirmation + idempotency | mock referral ticket; no message sent |
| POST /api/cases/:id/pause | expected revision | persisted checkpoint and safe resume |
| POST /api/demo/reset | operator-only local protected action, explicit confirmation | reset targeted synthetic cases, never public/global destructive endpoint |

Each case mutation must check access, expected revision, demo flag and state. Provide safe errors: unauthorized, validation_failed, stale_revision, missing_required_field, needs_human_review, consent_required, stale_draft, expired_consent, duplicate_attempt, submit_unknown, provider_unavailable, rate_limited. Client should display spoken next step, not raw stack traces.

## 6. Critical concurrency/reliability
- Persist turn request_id and make retry idempotent. Expected revision prevents duplicate mutations from out-of-order audio.
- Version/hash draft content in stable serialization. Any eligibility-relevant edit or changed route revokes old confirmations transactionally.
- Verify and record explicit consent server-side before action transaction. Lock/check current revision and attempt uniqueness. Repeated requests with same idempotency key return same outcome/receipt.
- For simulation, action + attempt/receipt/state transition can be atomic. If a mock timeout injects an uncertain outcome, reconcile by stable ID; never double-send.
- Stop playback on barge-in; use AbortController / turn cancellation concept and compare active turn id before updating UI. Late replies cannot complete a state transition without current revision.
- Pause/resume after reload from last confirmed checkpoint, not arbitrary replay of audio or submission.
- Escape user/OCR text in HTML, validate structured outputs, no dynamic execution from transcripts, SSRF or arbitrary URL fetching. Limit request size, time, frequency.
- Log safe technical errors with request identifiers, not raw confidential utterances/document bytes.

## 7. Configuration
Document selected stack and environment variables in actual build; suggested:
- APP_MODE=demo (hard default; production actions not implemented)
- VOICE_PROVIDER=fixture or configured provider
- LLM_PROVIDER=fixture or configured provider
- OCR_PROVIDER=fixture/local/configured provider
- DATABASE_URL (local SQLite default)
- provider-specific API key/base URL/deployment names on server only
- DEMO_SEED, optional dev-only operator access
Never commit real secrets, use placeholder environment example. If voice provider absent, show "speech not configured" or optional supported browser speech, scripted replay and text fallback. If adapter fails, preserve case and offer retry/assisted route. Do not make network calls in automated tests.

## 8. Deployment options
Local laptop demo is first priority. For shareable deployment, choose an environment compatible with speech provider server requests and secure server-side secrets; use persistent database rather than writable ephemeral file. HTTPS is important for browser microphone outside localhost; verify actual platform. Do not open an anonymous service accepting real documents or unbounded provider spend. Require synthetic mode, rate limiting and access restriction for a public demo. Production infrastructure, integrations and compliance remain outside scope.
