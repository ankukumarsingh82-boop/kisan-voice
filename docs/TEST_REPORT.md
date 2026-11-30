# Acceptance report

Environment: macOS ARM64, Node 20.18.3, Next.js 16.4.6, Vitest 4.1.12, Playwright Chromium. Reference date: 30 November 2026. Automated rule tests freeze that date for reproducibility.

## Verification results

- `npm test`: **89 passed**, 4 files. Includes domain, route-handler integration, shared conversational controller, asynchronous OCR, and provider contract tests using mocked HTTP transport.
- `npm run typecheck`: **passed**.
- `npm run build`: **passed** (optimized production build).
- `npm audit`: **0 known vulnerabilities** in the resolved dependency tree at verification time.
- Production-mode browser suite: **36 passed**. Desktop and mobile cover both original journeys plus the voice home, conversational text fallback, camera refusal, upload offering, accessibility and private resume. Provider-dependent hardware quality is evaluated separately below.

## Specification 08 mapping

“Automated” describes the implemented scenario checks, not certification of live speech or current scheme law. Provider transport, browser speech and denied microphone permissions are mocked where explicitly named. No automated test calls a live portal or cloud provider.

| ID | Coverage | Result |
| --- | --- | --- |
| T01 | Credit intent and one next question | Passed: domain |
| T02 | Hindi/English multi-fact interpretation | Passed: domain |
| T03 | Original डेढ़ बीघा value/unit preserved | Passed: domain |
| T04 | Noisy amount remains uncommitted | Passed: domain |
| T05 | Confirmed 30k→35k correction and immutable older draft | Passed: domain, API; browser passed (desktop/mobile) |
| T06 | Owner KCC preliminary match, no current rate promise | Passed: domain |
| T07 | Tenant retains credit-assistance pathway | Passed: domain; browser passed (desktop/mobile) |
| T08 | Tenant-only PM-KISAN mismatch | Passed: domain |
| T09 | Uncertain exclusion blocks online submission | Passed: domain |
| T10 | Existing registration routes to status assistance | Passed: domain |
| T11 | Stale and missing rule fail closed | Passed: domain |
| T12 | Synthetic basic match, no authenticity claim | Passed: domain |
| T13 | Name discrepancy leaves draft provisional | Passed: domain; browser passed (desktop/mobile) |
| T14 | Tenant landowner differs without identity mismatch | Passed: domain |
| T15 | Blurred, corrupt, wrong-type and oversized uploads | Passed: domain/upload integration |
| T16 | Printed instructions treated as data | Passed: domain |
| T17 | Changed facts revoke permissions and create revised draft | Passed: domain, API |
| T18 | Zero/one/two permissions cannot submit | Passed: domain, API |
| T19 | Three distinct permissions produce one demo receipt | Passed: domain, API; browser passed (desktop/mobile) |
| T20 | Refusal, ambiguity, silence and reused events grant no permission | Passed: domain, API |
| T21 | Expiry or another session/profile blocks send | Passed: domain, API |
| T22 | Direct API, wrong revision, wrong method and forged context blocked | Passed: API |
| T23 | Concurrent/duplicate submit yields one reference | Passed: domain, API |
| T24 | Unknown result reconciles the same attempt, no second send | Passed: domain; browser passed (desktop/mobile) |
| T25 | Definite failure retains draft; new attempt requires fresh final permission | Passed: domain, API; browser passed (desktop/mobile) |
| T26 | Offline assistance booking preserves unresolved issue | Passed: domain, API; browser passed (desktop/mobile) |
| T27 | Slot contention yields no false booking | Passed: domain |
| T28 | No visit record or referral without its permission | Passed: domain |
| T29 | Consented local referral preserves neutral farmer-reported summary | Passed: domain; tenant browser referral included |
| T30 | Missing provider, mocked provider outage and denied microphone recover | Passed: domain/provider tests; browser passed (desktop/mobile) |
| T31 | Private reload/resume and checkpoint restore | Passed: domain, API; browser passed (desktop/mobile) |
| T32 | Inactive profile hidden and permissions revoked on switch | Passed: domain, API |
| T33 | Cross-session fetch reveals no case | Passed: domain, API |
| T34 | Stale turn cannot mutate; interrupted mocked browser speech is cancelled | Passed: API; browser passed (desktop/mobile) |
| T35 | Unsupported need/no match has honest human next step | Passed: domain; browser passed (desktop/mobile) |
| T36 | Actual identifier/credential-looking text rejected before storage | Passed: domain, API |
| T37 | Protected, explicitly confirmed targeted reset; cascade deletion | Passed: domain, API |
| T38 | Complete online journey | Passed: API; browser passed (desktop/mobile) |
| T39 | Complete offline discrepancy/visit journey | Passed: API; browser passed (desktop/mobile) |
| T40 | No-key journeys do not call external services | Passed: API network spy, fixture implementation |
| T41 | No current KCC rate fabricated | Passed: domain; backend rate question returns unverified |
| T42 | Replacement evidence has resolution provenance and new draft | Passed: domain |
| T43 | No bank/camera evidence gives assisted route, no fabricated details | Passed: domain; browser helper route included |

Additional checks cover CSRF, retention cleanup, temporary-case deletion, original sample pixels, immutable submitted data, synthetic provenance, source-version changes, future local-time slots, and structured-output validation. Browser checks include WCAG 2 AA automated rules, horizontal reflow, actual DOM workflows and saved screenshots. Source files: `tests/domain.test.ts`, `tests/api.test.ts`, `tests/providers.test.ts`, `tests/e2e/journeys.spec.ts`.

## Manual and external checks

- **Passed:** local in-app browser smoke check of the mobile UI, sample answer, explicit confirmation, and next question.
- **Passed live service checks:** Sarvam speech synthesis, structured chat access, Document AI capabilities and extraction of a processed synthetic photo (name and village read back by the actual application). These checks use synthetic data and recorded test input.
- **Not run:** human microphone speech, Android/iPhone physical camera QA, Hindi/Bhojpuri/Maithili intelligibility and wind/traffic recognition. Mocked browser speech and synthetic recordings are not evidence of human dialect quality.
- **Not implemented:** document authenticity verification; no OCR accuracy benchmark claim.
- **Not independently verified:** current scheme applicability and official source contents. Dated supplied seeds are visibly demonstration guidance.
- Automated axe checks supplement manual focus, labels and readability review; they do not establish complete accessibility compliance.

No result above implies a real application, booking, complaint, benefit approval or payment.

## Voice-led upgrade

The default page is a conversation; the existing helper UI moved to `/details`. Added tests cover voice-bound permission playback, early/interrupted completion refusal, request replay, stale live transcription, new-photo/PDF preparation, asynchronous extraction and user confirmation, case isolation, voice-directed camera commands, tenant referrals, provisional appointments and rescheduling. The 26 original browser regressions remain; 10 new desktop/mobile checks exercise the default conversation page. Automated suites require no provider keys or external calls.

Self-hosted VAD was separately started in Chromium with a granted test microphone stream; the app synthesized its actual prompt and returned to listening without another click. This is a browser/service integration check, not human microphone QA. Live speech and media results are recorded separately from the automated test counts.

## Azure deployment changes

Added three API regressions for HTTPS proxy origin validation/Secure cookies, hosted operator disablement, and unauthenticated database health. All 73 backend/API/provider tests and the standalone build pass locally. The GitHub workflow repeats the full checks on Linux/Node 22 before deploying. Deployment verification is recorded in `docs/AZURE_DEPLOYMENT.md`.

Azure verification completed: the GitHub Actions Linux pipeline passed all 73 backend/API/provider tests and 26 browser tests. Both remote synthetic journeys, duplicate-send protection, discrepancy retention, Secure cookies, the health endpoint and disabled hosted operator access passed. See `docs/AZURE_DEPLOYMENT.md` for the deployment/run link.
