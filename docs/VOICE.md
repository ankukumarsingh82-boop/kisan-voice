# Voice-led journey

The default route is a Hindi conversation. One start gesture unlocks audio and requests microphone permission. Automatic voice activity detection segments answers, server-side Sarvam transcribes them, and the backend proposes facts or executes an allowed command. Spoken prompts and captions accompany each stage. `/details` preserves the earlier helper interface.

## Configuration

Copy `.env.example` to ignored `.env.local`, set `VOICE_PROVIDER=sarvam`, `LLM_PROVIDER=sarvam`, `OCR_PROVIDER=sarvam`, and add `SARVAM_API_KEY`. Never place keys in browser variables, chat, source, media, or Git. Azure uses App Service settings with the same names. Models and voice are configurable through the Sarvam environment variables in the example file.

Defaults are Saaras v4 recognition, Sarvam 105B Conversations structured interpretation, Bulbul v4 Flash / ritu_hi_customer_warm speech, and Sarvam Document AI. The key needs the relevant service access and credits. The capability endpoint indicates configured services, not a guarantee of availability or language accuracy. Unconfigured services and outages remain explicit.

`npm ci` copies the licensed VAD JavaScript, Silero v5 model, worklet and required ONNX WASM assets into `public/voice-assets`. They are served locally and included in Azure packaging; no third-party CDN is required. `npm run voice:assets` regenerates them. Generated assets are ignored by Git.

## Interaction

- Start: “बात शुरू करें”. Existing cases require the explicit private-resume gesture. Hindi is the reply language; Bhojpuri recognition is experimental and not a separately documented Sarvam language.
- Explain a problem naturally. Broad income difficulty prompts clarification. Known answers use contextual parsing; unfamiliar volunteered facts use schema-validated NLU. Unknowns remain unknown. Every proposed fact is read back before saving.
- Say “फिर से बताइए”, “धीरे बोलिए”, “मदद”, or a correction such as “तीस नहीं पैंतीस हजार”. Speak during playback to interrupt. “रुको” stops the conversation and devices; restart requires the single obvious button.
- At documents, give spoken permission and say “कैमरा खोलो”, “फोटो खींचो”, “फिर से लो”, “अपलोड”, or “नहीं है”. Camera permissions belong to the browser. File selection requires a large single tap because a voice callback cannot bypass OS file-picker restrictions.
- Say “हाँ” after the photo review to upload. Extraction results are proposed and read back. They become evidence only after a separate confirmation. Camera photos need not match supplied fixture pixels.
- Review the draft aloud, correct it, and continue. Online submission still needs three separate current permissions. Appointment selection uses “पहला”, “दूसरा”, “तीसरा”, “चौथा” or “समय बताओ”, followed by exact time/place/purpose confirmation.
- After booking, say “समय बदलो”, “रद्द”, or “मुलाकात की बात”. The latter collects a farmer-reported visit summary, asks permission to save it, then offers a separately consented mock referral.

Only clear affirmative variants grant permission. “ठीक है”, silence, background noise or reused events do not. TTS completion is tracked server-side against the exact agent prompt, case revision and playback ID. Interrupted or unplayed questions cannot receive spoken approvals. Direct touch/text alternatives remain deliberate user actions and retain the same draft/state guards.

## Documents and privacy

JPEG, PNG, WebP and PDF are accepted up to 5 MB; PDFs are limited to five unencrypted pages. Actual content is decoded, image metadata stripped, PDFs rebuilt without annotations and identifying metadata, and temporary bytes discarded. Raw audio is not stored. The public demo accepts only clearly synthetic documents, and OCR output with credential-looking values is rejected.

The extraction service returns a durable job ID. Its local record is case-scoped and idempotent. Raw provider responses are filtered to necessary fields and bounded confidence/page provenance. An extraction never verifies authenticity, infers missing evidence or resolves spelling/script differences by changing records. Low confidence and unreadable documents require another photo or human assistance. Provider-side retention follows the provider's policy; local byte disposal is not a claim about its retention.

Stopping, hiding the page or locking conceals the case, stops devices and revokes approvals. Activity from voice turns refreshes inactivity. Case retention remains 24 hours since activity. This is a synthetic prototype with session isolation, not production identity authentication.

## Interfaces

- `GET /api/capabilities`: configured service booleans, language limitations and simulation disclosure.
- `POST /api/cases/:id/agent-turns`: JSON text or bounded multipart PCM WAV, expected revision, request ID and prompt ID. Audio requires processing consent and synthetic-use acknowledgement. Responses include the case plus a typed `agentInstruction`.
- `POST /api/agent-speech`: synthesize only the current server prompt; returns audio and an opaque playback ID. `POST /api/agent-playback` marks completed/interrupted playback without advancing the case.
- `POST /api/cases/:id/document-jobs`: consented, validated file and request/revision guards; returns 202 plus the persisted job ID. `GET .../document-jobs/:jobId` polls the provider status. A subsequent guarded agent event proposes the result; a user confirmation adds evidence.

Original APIs remain available. Migration 0002 adds playback and document-job tables with case-delete cascades, plus a provider-usage counter. A persistent hourly cap defaults to 600 external requests (`SARVAM_REQUESTS_PER_HOUR`), in addition to session limits. Old aggregate records receive an agent instruction without destructive migration.

## Verification boundaries

Automated provider transport tests use disclosed mocks. Browser tests cover Hindi controls, text-driven conversational commands, camera refusal, uploads offered, accessibility, reflow, bookings and private resume. Live service checks use synthetic audio and documents. They are distinct from human microphone/device/dialect evaluation. Record actual results in `TEST_REPORT.md`; never present a prerecorded test utterance as a human live microphone test.

Official API references: [recognition](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/overview), [languages](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/specify-language-codes), [structured chat](https://docs.sarvam.ai/api/token-factory/chat-completions), [document extraction](https://docs.sarvam.ai/api-reference/doc-ai/job/extract).
