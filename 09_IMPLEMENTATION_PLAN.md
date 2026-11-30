# 09 | Implementation plan and handoff

## 1. Approach
Ship one complete, deterministic vertical slice first, then attach voice and documents, then polish. Don't start with autonomous browsing or seven separate integrations. The critical demo is the user hearing help, speaking facts, seeing a prevented mistake, confirming an application and receiving an unambiguous next step.

Suggested hackathon time-box: 10–14 hours for a small team or a capable coding agent with testing; adapt honestly. If time is shorter, preserve both core routes, server-side consent and demo safety before optional polish. The user has asked for a specification package only; Codex implements and creates the repository.

| Phase | Work | Definition of done |
|---|---|---|
| 0. Bootstrap (0.5–1h) | Inspect repo, choose stack, initialize app/db/tests, env example, seed fixtures | App launches, reset seeded session, tests run, no credentials required |
| 1. Domain vertical slice (2–3h) | State machine, facts, rule engine, draft, source version, consent and simulation adapters | Both paths pass via deterministic flow, T06–T25 core logic |
| 2. Farmer UI and voice (2–3h) | Main screens, mic, turn state, adapter(s), TTS, correction and fallback | Real audio when configured; one-question turns, microphone errors, demo replay labelled |
| 3. Documents and routes (2h) | Synthetic images and OCR fixture adapter, real OCR if feasible, mismatch, draft version, 3 confirmations, receipt/visit | Both online and offline journeys run in UI; no action with blocker |
| 4. Advocacy and recovery (1–1.5h) | Tenant/human help, visit report, mock referral, resume, uncertain submit | T07–T09, T24–T35 pass |
| 5. Reliability and demo (2h) | Full integration tests, accessibility, failure injection, responsive polish, runbook | Acceptance suite + manual voice QA, reset and judge script |
| 6. Stretch | Real OCR provider, downloadable packet, status event preview | Only if core tests green; no live external actions |

## 2. Suggested parallel work for human team
- Developer A: domain/state/repository/security, rule seeds, fixtures and mock actions.
- Developer B: UI, audio adapter, interaction/visual QA.
- Agree API contracts and state names before implementation. Use mock schema first; don't duplicate case-state logic in client.
- One person owns scheme/wording verification, one owns live voice demonstration; both can be same person.

## 3. Implementation choices and quality gates
1. Add typed domain models and seed source IDs from 11.
2. Implement fixture interpreter, mock portal/booking/referral, persistence and deterministic tests before relying on LLM.
3. Add avatar-free audio interface and actual provider adapter behind the same interface. Configure existing credentials if user chooses; never request secrets in chat or store in repo.
4. Validate LLM structured output, enforce backend current-case/route/confirmation guard, implement unique idempotency token and unknown outcome handling.
5. Implement synthetic documents with actual image inputs. If OCR not ready, explicitly fixture-labelled extraction; mark actual OCR not delivered. Never fake a provider result.
6. Test every action guard direct from server and end-to-end, including stale draft and duplicate submit.
7. Check no real external service endpoint is present in portal/visit/referral adapters. Provider network calls allowed only for synthetic STT/TTS/LLM/OCR.
8. Add fixture reset + rehearsal path. Maintain visible Demo badge and known limitations.

## 4. True vs simulated capability matrix (required final build handoff)

| Capability | Intended demo implementation | Production work |
|---|---|---|
| Speech input / output | Actual mic and speech providers when configured; otherwise labelled fallback/replay | Native dialect evaluation, noisy calls, actual PSTN/IVR |
| Conversational interpretation | Provider or deterministic test interpreter; structured context | Field-tested language support |
| Scheme screening | Real deterministic local rules from verified small corpus | Ongoing updates, full scheme/state/bank coverage |
| Documents | Real image input + real OCR if implemented; clearly labelled fixture extraction otherwise | Secure document capture, official verification services |
| Mismatch detection | Real deterministic comparison | More document types, expert review |
| Application draft | Real local structured draft/optional download | Official schema mapping and mandated fields |
| Online application | Mock adapter, simulated receipt only | Authorised integration and applicant auth |
| Bank/CSC appointment | Mock directory/slot/receipt | Partner availability and confirmed integration |
| Visit logging | Real local consented synthetic case record | Secure retention and privacy controls |
| Human handoff | Mock referral ticket / draft | Verified helper partner and communication channel |
| Application approval/disbursement | Not implemented | Only authorised institutions decide |
| Tracking / reminders | Local demo status only, optional | Official data/feed and user-safe notification consent |

Codex must update matrix with actual status and limitations after testing, particularly whether real voice and OCR ran.

## 5. Recommended runbook
Final implementation README should specify prerequisites, package manager, installation, db migration/seed, environment placeholders, dev launch command and test commands. Include:
- No-key demo: reset fixture, follow 08, labelled replay/accessibility path.
- Live speech demo: set server-only provider environment, confirm provider/browser permissions, check real microphone and audio on device. Do not expose secrets.
- Fault injection: simulate uncertain portal timeout, noisy/ambiguous transcript, missing docs, provider outage.
- Test report: test IDs passed/failed/skipped with reasons, no pretending skipped tests pass.
- Demo reset process, local-only operator controls and recovery if internet drops.
- Short judge narration: problem (effort + digital friction) → live intake → online assisted submission mock → mismatch and bank file → tenant path/advocacy → real vs simulated + impact.

## 6. Definition of ready for presentation
- Reproducible startup and demo reset; both journeys work from a clean seed.
- No real ID, documents, portal action, appointments, payments or complaints.
- Actual audible exchange demonstrated if available; failures and fallback transparent.
- Online flow cannot submit without all current confirmations; no duplicated receipt.
- Offline mismatches remain flagged. Tenant path not blocked solely on ownership.
- Correct scheme type (PM-KISAN support vs KCC credit); explain approval remains with authorities.
- Screen has accessible controls, clear state and plain-language next step.
- QA results, source register, known limits included.

## 7. Explicit future roadmap
1. Field interviews and baseline collection; partner with an authorised CSC/FPO/bank and scheme expert.
2. Improve Hindi/Bhojpuri/Maithili performance with native review and consented research samples; no unnecessary data collection.
3. Reach feature phones via authorised IVR/callback and safe shared-phone identity.
4. Add real online integrations only after permissions, terms, authentication, data protection and reliability are solved. Start with one scheme/provider.
5. Integrate verified branch/CSC assistance, status events, and user-controlled reminders.
6. Extend schemes (crop insurance etc.) and agronomy/market/weather information after core access impact proven.
