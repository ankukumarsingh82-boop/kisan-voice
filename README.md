# Kisan Voice — working prototype

A Hindi-first farmer assistance app built with Next.js, TypeScript and SQLite. The conversation home supports hands-free Sarvam speech, voice-guided camera capture, new-photo/PDF extraction, spoken draft review and scoped permissions. PM-KISAN submissions, KCC appointments and referrals remain simulated.

- **Azure demo:** [Open Kisan Voice](https://kisan-voice-anku82.azurewebsites.net)
- **Local setup and demo script:** [Runbook](docs/RUNBOOK.md)
- **GitHub → Azure deployment:** [Deployment guide](docs/AZURE_DEPLOYMENT.md)
- **Verification and limitations:** [Test report](docs/TEST_REPORT.md) · [Capability matrix](docs/CAPABILITIES.md)
- **Submission materials:** [Checklist, demo transcript and pitch deck](output/submission/SUBMISSION_README.md)

```sh
npm ci
npm run db:seed
npm run dev
```

The home page is the voice-led experience; `/details` retains the detailed/helper interface. Without provider keys, explicitly labelled text and fixture workflows still run locally. Set `VOICE_PROVIDER`, `LLM_PROVIDER`, and `OCR_PROVIDER` to `sarvam`, and configure `SARVAM_API_KEY` on the server for live services. See [voice setup and verification](docs/VOICE.md).

All applications, appointments, receipts and referrals are simulated. Never upload real identity or bank documents. Real-device speech quality and Bhojpuri comprehension need separate human validation.

---

The original specification package follows unchanged below.

# Kisan Voice | Codex prototype specification
**Version:** 1.0 · 29 November 2026 · Specification only, no application code
**Owner:** Prakhar Agarwal / hackathon team

## What this package is
A build-ready, implementation-neutral product specification, with a recommended technical stack. Unzip into an empty project directory, open that directory in Codex, and paste the prompt from [START_HERE.md](START_HERE.md). Codex should first inspect the workspace, propose a milestone plan and then build the prototype against these files. The documents jointly define the expected behavior; they are not a finished app.

## Product in one sentence
Kisan Voice is a voice-first advocate for a farmer who needs government support: understand their need, identify a credible scheme pathway, prepare and check the paperwork, help submit online when permitted, or prepare a bank/CSC visit and follow up on obstacles.

## The two non-negotiable demo journeys
1. **Online — PM-KISAN:** a fictional owner-cultivator finds the income-support scheme, answers eligibility questions, reviews a draft, approves three separate confirmations, and receives a **simulated** receipt without visiting an office.
2. **Offline — Kisan Credit Card (KCC):** a farmer seeks sowing credit, a name mismatch is found between synthetic documents, a draft and checklist are prepared, and the farmer gets a **simulated** visit slot or document-assistance referral. A separate test shows a tenant farmer without title getting a JLG/SHG or bank verification path, rather than being incorrectly rejected.

A third, short advocacy branch shows a farmer returning after a discouraging bank visit and receiving a factual, consent-based next step. These paths share the same voice agent, case store and deterministic rules.

## Read these documents in order

| File | What it defines |
|---|---|
| [START_HERE.md](START_HERE.md) | Exact prompt to initiate Codex and rules for using this brief |
| [01_PRODUCT_REQUIREMENTS.md](01_PRODUCT_REQUIREMENTS.md) | Problem, users, proposition, scope, user stories and success criteria |
| [02_EXPERIENCE_AND_FLOWS.md](02_EXPERIENCE_AND_FLOWS.md) | Screen-by-screen UX, end-to-end flows, interaction design |
| [03_VOICE_AGENT_SPEC.md](03_VOICE_AGENT_SPEC.md) | Conversation policy, spoken scripts, state control, noise/accent handling |
| [04_SCHEMES_AND_ELIGIBILITY.md](04_SCHEMES_AND_ELIGIBILITY.md) | Versioned rule sheets, eligibility, online/offline routing, knowledge governance |
| [05_DOCUMENTS_SUBMISSION_ADVOCACY.md](05_DOCUMENTS_SUBMISSION_ADVOCACY.md) | OCR, discrepancies, drafts, confirmations, receipt, visit and escalation |
| [06_TECHNICAL_ARCHITECTURE.md](06_TECHNICAL_ARCHITECTURE.md) | Recommended stack, module boundaries, persistent data and API contracts |
| [07_SAFETY_PRIVACY_RELIABILITY.md](07_SAFETY_PRIVACY_RELIABILITY.md) | Consent, shared phones, access control, accuracy and fail-closed policy |
| [08_DEMO_FIXTURES_AND_TESTS.md](08_DEMO_FIXTURES_AND_TESTS.md) | Fictional profiles, data fixtures, demo script, acceptance tests |
| [09_IMPLEMENTATION_PLAN.md](09_IMPLEMENTATION_PLAN.md) | Build order, milestones, integration strategy and runbook |
| [10_IMPACT_AND_FIELD_PILOT.md](10_IMPACT_AND_FIELD_PILOT.md) | Measurement, baseline, field-validation assumptions and risks |
| [11_OFFICIAL_SOURCE_REGISTER.md](11_OFFICIAL_SOURCE_REGISTER.md) | Official reference links, dates, claims and update requirements |

## Decisions made to remove ambiguity
- Web/PWA first, with a phone-call-like interface. Actual carrier telephony is future integration; missed-call callback is a shown concept only, unless the team explicitly adds an authorised provider.
- Hindi-first speech recognition with support for code-switching and a dialect vocabulary; native Bhojpuri/Maithili audio quality must be evaluated honestly, not claimed.
- The application uses a genuine microphone and audible response when a speech provider is configured. An explicitly labelled typed/demo replay fallback is provided when microphone permission or credentials are unavailable.
- The scheme corpus is curated and structured; the LLM handles conversational understanding, not independent regulation or financial decisions.
- Bank, CSC, government portal submission and grievance actions are local simulators in the default build. There are no real transfers, appointments or official filings.
- Use synthetic documents and identifiers. No genuine Aadhaar, bank account, OTP, password or sensitive documents should enter the demo.
- No real loan approval, creditworthiness prediction, investment advice, cash disbursement or approval guarantee.
- Prefer one working vertical slice over a large collection of incomplete integrations.

## Priority and precedence
Safety and the no-live-submission boundary override all other requirements. Then follow the explicit scenario/acceptance criteria and state machine. Technical choices are recommendations and may be adjusted by Codex if it records the reason and preserves the behavior and interfaces. Where a real bank or scheme detail is unknown, surface uncertainty and hand off rather than inventing it.
