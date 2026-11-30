# Run Kisan Voice

This is a local, synthetic demonstration. It cannot send a government application, bank appointment, payment, complaint, email or SMS. Original requirements in the project root remain unchanged.

## Start locally

Requires Node.js 20.9+ (tested on 20.18.3), npm and a modern browser. Chrome is the reference browser. SQLite is embedded; no database account is required.

```sh
npm ci
npm run db:seed
npm run dev
```

Open http://127.0.0.1:3000. Synthetic PNG fixtures are included. Regenerate them with `npm run fixtures` if needed. `db:seed` creates/migrates the local database; profiles and rules are versioned source data and instantiate per private session. Neither startup nor fixture mode needs network access after dependencies are installed.

For a production-mode local rehearsal, stop the development server first:

```sh
npm run build
npm start
```

Use `npm run typecheck` and `npm test` for backend verification. For browser verification:

```sh
npx playwright install chromium
npm run test:e2e
```

If Chrome is already installed, `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e` uses its isolated headless test profile. Tests launch/reuse a local server. They create only fictional cases in the local demo database; unit/API tests use a separate in-memory database. Do not use this demo with real personal information.

## No-key demonstration

1. Start a conversation. Choose answers, use explicitly labelled fictional sample answers, or type fictional responses. Each proposed spoken/text fact is confirmed before it is saved. Direct option buttons are deliberate selections.
2. For an accelerated demonstration, open **Demo controls** (inside the menu on mobile).
3. Enter the local operator token. Without configuration the loopback-only default is `local-demo-only`. Choose a scenario, then **Open seeded scenario**. This explicitly loads synthetic background facts; it is not speech recognition.
4. Find a possible pathway, permit synthetic document processing, select each relevant sample, then prepare and review the draft.
5. Online: approve each of the three scopes separately. Offline: select and confirm a fictional appointment. Every outcome is labelled simulated.

The microphone does not transcribe in fixture mode. Captions and text/sample controls remain functional. Sound output uses browser Hindi speech only when available, audio processing is permitted, and the user enables sound; absence of a Hindi voice is explicitly reported. Replay is never described as live speech.

## Optional environment

Copy `.env.example` to `.env.local`. Keep keys server-side; do not put them in chat, Git, browser code or `NEXT_PUBLIC_*` variables. Restart after changing configuration.

| Setting | Default / purpose |
| --- | --- |
| `APP_MODE` | `demo`; any other value fails closed. No live action implementation exists. |
| `DATABASE_URL` | `.local/kisan.db` (`file:` prefix also accepted). Must be writable local durable storage. |
| `VOICE_PROVIDER` | `fixture` or `openai` |
| `LLM_PROVIDER` | `fixture` or `openai` |
| `OCR_PROVIDER` | `fixture` only; arbitrary-photo OCR is not implemented. |
| `DEMO_SEED` | Demonstration seed label; fixture facts are deterministic and versioned. IDs are random to isolate cases. |
| `DEMO_OPERATOR_TOKEN` | Replace the local default if desired. Operator endpoints additionally require a loopback host. |
| `OPENAI_API_KEY` | Optional server-only key |
| `OPENAI_STT_MODEL` | An available transcription model for `/v1/audio/transcriptions` |
| `OPENAI_TTS_MODEL` | An available speech-generation model for `/v1/audio/speech` |
| `OPENAI_TEXT_MODEL` | A model supporting Responses structured output |
| `OPENAI_TTS_VOICE` | `coral`, or a voice supported by the configured speech model |

Choose model IDs supported by your account using the official [transcription](https://developers.openai.com/api/docs/guides/speech-to-text), [speech](https://developers.openai.com/api/docs/guides/text-to-speech), and [structured-output](https://developers.openai.com/api/docs/guides/structured-outputs) guides. There is no SDK dependency: bounded HTTPS calls use native server `fetch`. There are no user-controlled external base URLs.

To rehearse speech: configure providers and model names. On welcome, opt into fictional audio processing and spoken guidance; Start requests microphone permission when live speech is configured. In the conversation, sound and processing permission remain independently controllable, and tapping the microphone starts a bounded recording. Tap again to finish; recordings stop at 60 seconds. Speech generation is AI-generated. Hindi is the primary language; Bhojpuri/Maithili preferences currently use Hindi replies. Microphone capture needs localhost or HTTPS. Audio is held transiently, not written to the database. Provider retention is separate from local deletion. Never use real farmer recordings or documents.

## Fault injection and reset

From the unlocked operator panel, inject the fault before the relevant operation:

- **submit timeout:** simulator outcome is unknown until the same attempt is reconciled. It resolves to one receipt.
- **submit timeout no commit:** reconciliation proves no submission, returns to review and revokes permissions.
- **submit failure:** draft retained; final send permission must be renewed.
- **slot unavailable:** no appointment is created; select another option.
- **stale rule:** screening routes to human help.
- **provider outage:** normal interpretation fails safely; sample/option controls remain available.

**Reset current case** requires explicit confirmation and only resets the active synthetic case. **Delete case** removes its associated content, events and operation cache. **Clear session** removes all cases owned by this browser session. `npm run db:reset` is a deliberate local developer reset of all synthetic sessions in the selected database; never run it against unrelated storage.

## Judge script: 4–6 minutes

1. Explain the goal: help a farmer prepare for a concrete next step, reducing avoidable paperwork friction. Describe the problem as a hypothesis, not a measured finding.
2. Show a short actual spoken exchange if configured. Otherwise say “This is labelled sample/text mode.”
3. Open **Anita**. Show income-support screening, matching synthetic samples and the reviewed draft. Approve each scope separately. Show one `DEMO-PMK` receipt and explain it is neither real registration nor approval.
4. Open **Ram**. Show Ram Prasad versus Ram Persad. Prepare the provisional file, select a fictional document-assistance slot, and show the unresolved issue in the packet. Optionally use the replacement sample to demonstrate evidence-based resolution.
5. Show **Sunita**: oral tenancy is not automatically rejected from KCC consideration. Explain that cultivation evidence and bank assessment still need human review.
6. Show **Returning farmer**: permit a factual visit record, then separately permit or decline a mock helper referral. No complaint or message is sent.
7. Close with current limits, sources, and the real/simulated matrix. Pilot targets in specification 10 are hypotheses, not achieved results.

## Known limits

- Local laptop demo plus single-instance Azure App Service deployment (see `docs/AZURE_DEPLOYMENT.md`). Production identity, real telephony, authorised government/bank integrations, notifications and payments remain outside scope.
- Scheme seeds reflect the supplied 29 November 2026 specification, not a new independent source review. Seed expiry is 1 January 2027. Expired rules produce `STALE_RULE`; updating the reviewed corpus requires manual review, a new version, and renewed draft permissions.
- Generic image upload processing validates/decodes/strips metadata, recognises exact provided sample pixels, and discards other uploads. It is not real OCR or authenticity verification. Camera use can upload provided synthetic samples only; no camera-specific scanner or arbitrary-photo extraction is promised.
- Deterministic interpretation covers the demonstration glossary, amounts and questions; it is not unrestricted language understanding. Optional model interpretation is validated and cannot decide eligibility or perform actions.
- No verified native Bhojpuri/Maithili voice quality. Live speech, noise quality and latency require device/provider/native-speaker QA and are not counted as passing based on replay.
- Shared-device profile selection is explicitly a demo privacy gate, not real authentication. Session tokens are hashed in SQLite; case contents are synthetic and the database is not encrypted at rest.
- Retention cleanup runs on session requests (lazy deletion after 24 hours of inactivity), not a background daemon. Browser cookies expire after 24 hours. Avoid public exposure; operator safeguards and in-memory rate limits are for one local process.
- Print uses the browser's print/save workflow; it is not an official application form. The app does not promise approval, a current KCC rate, or a benefit payment.
