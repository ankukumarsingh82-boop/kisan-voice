# Starting Codex

Unzip this package into the root of the project. Open it in Codex. Copy the prompt below.

---

I want you to build a working hackathon prototype of **Kisan Voice** using the specification files in this directory. Read README.md and all numbered Markdown files (01–11) first. Treat the requirements, state transitions, fixture scenarios, safety constraints and acceptance tests as the source of truth.

Start by inspecting the workspace and proposing a concise implementation plan: stack, repository structure, milestones, required environment variables, provider adapters, and what will run without API credentials. Do not require me to answer routine implementation choices. If a project already exists, reuse its structure where reasonable. Choose the smallest reliable implementation that can complete both demo journeys.

Build in this order:
1. Deterministic case/session state, scheme rules, demo fixtures, fake adapters and automated tests.
2. Mobile-first voice/conversation UI + actual microphone and speech provider adapter, with accessible fallback.
3. Synthetic document scanning, mismatch review, application drafts and version-bound consent.
4. Simulated online submission/receipt, offline appointment/handoff, post-visit advocacy.
5. Polish, error recovery, accessibility, end-to-end tests, demo reset and documentation.

Default to **demo mode**. No real government or bank submission, no real identity information, no real appointment, no banking credential handling, no secret in the frontend, no CAPTCHA/OTP bypass, no claiming affiliation. Provider keys may enable speech/LLM/OCR services only; output actions remain simulated. If external services are unavailable, clearly label the fallback and continue building the self-contained demo.

Use the recommended stack in 06_TECHNICAL_ARCHITECTURE.md unless existing code suggests a better option. Do not hardcode financial eligibility decisions in free-form prompts or make up scheme rules, rates, or legal entitlements. The scheme data has official references and verification dates; keep stale or incomplete facts out of definitive advice.

Prioritise an actual working end-to-end app with reproducible demo fixtures and two clearly marked journeys. Write tests for consent guards, tenant routing, mismatches, duplicate submission, no-eligibility, shared-device privacy, and recoverable failures. Make the interface genuinely voice-first: no mandatory typing after starting, except optional accessibility/debug controls, with audible guidance and read-back. Include a separate clearly labelled demo panel for choosing fixtures or injecting test failures.

First give me the plan and any genuine blockers. Then proceed with implementation milestone by milestone, running tests and updating a progress checklist. At the end provide exact local start instructions, environment configuration with placeholders, what is functional versus simulated, test results, a known-limitations list and a concise judge demo script. Do not call a simulated submission real.

---

## First decisions Codex should not reopen
- MVP: PM-KISAN online preparation and simulated submission; KCC preparation and simulated bank/CSC booking; tenant/handoff and stalled-visit branches.
- Web demo, not production telephony.
- Synthetic data only.
- Local mock adapters plus optional real speech/LLM providers.
- Stable state-machine transitions and server-side action authorization.
- No independent scraping or automated form submission on official websites.
