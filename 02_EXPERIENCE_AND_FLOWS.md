# 02 | Experience, screens and end-to-end flows

## Experience principles
A farmer should be able to speak, hear, confirm and continue without learning a new workflow. One primary action per screen. Optional text reinforces speech, never replaces it. Repeated controls stay in fixed positions. Use everyday Hindi and familiar regional terms; avoid jargon, patronising tone and long monologues. No flags suggesting government endorsement.

## Information architecture

| Screen | Farmer sees | Farmer hears / can do |
|---|---|---|
| Welcome | Kisan Voice name; Demo badge; large mic; small Hindi/Bhojpuri/Maithili selector; Help | Welcome and privacy notice; choose language or say it; say start |
| Conversation | Voice waveform/state; short transcript; mic; repeat, stop; progress labels | One question, spoken response; interrupt, correct, repeat, continue |
| Scheme result | One recommended pathway plus reason and uncertainty; source/detail expansion | What it could help with, what is not yet known, ask permission to prepare |
| Document check | Checklist, camera/upload or demo fixture; issue card with masked text | Ask consent, announce each missing item or mismatch, explain fix options |
| Draft review | Summarised editable application; purpose, land, crop, amount only where relevant | Read back key facts; say what to correct |
| Route decision | Online registration / offline visit / human help and reason | Explain why path chosen and how it works |
| Confirm submission | Three numbered confirmations with separate yes/no buttons, progress | Read actual scope, declarations, then explicit final permission |
| Receipt / next step | Demo receipt or appointment detail; reference; not approval | Speak generic outcome and next step; don't read full sensitive IDs |
| Returning farmer | Private resume/new-case choice; timeline after appropriate verification | Ask if safe to continue; log visit; offer polite follow-up or helper |
| Demo operator | Fixture menu, reset, provider status, inject failure, replay | Not part of farmer journey |

### Visual system
Use warm off-white background, deep green primary, dark text, muted yellow/orange warning, red only for explicit blocked/error. Icon with label and real accessible name, never colour-only. Suggested colours: #F7F6EE, #175C38, #15251A, #F5D27A, #A82424. Keep text contrast WCAG AA; body around 18px or larger, tap targets >=48px, fixed bottom mic controls, text scaling/reflow. Design at 360px mobile and test desktop presentation. Avoid tiny links, long dense tables and icons with unknown meaning. Use Devanagari-supporting fonts, prefer device fonts if unavailable. No official logo, seals or imitations.

### Call-like control behavior
- Start gesture both requests microphone permission and unlocks audio; give understandable permission failure route.
- Use push-to-talk/tap to start and tap to finish for MVP; optional silence-based auto-stop with a visible state. Don't demand continuous open mic.
- Farmer can interrupt while assistant speaks: stop playback immediately, begin listening. No simultaneous echo/transcription of the assistant.
- Play one response at a time; state labels Ready, Listening, Thinking, Speaking, Paused, Error.
- Repeat last prompt without repeating a completed action. Stop pauses the current case. New case requires confirmation before leaving an in-progress case accessible only in its own session.
- Show captions for deaf/hard-of-hearing users; input controls can also be operated with keyboard. Voice-first does not mean text is prohibited.

## Flow A — income support online (PM-KISAN)
Use owner-cultivator fixture Anita (08). The exact real scheme portal is not embedded or automated.

1. Start; speak privacy/demonstration notice. Ask preferred language; session may default Hindi.
2. Anita says she heard about a government payment and has not registered. Record goal as income_support. Ask village/district/state, whether cultivable land is recorded in family ownership and whether already receiving benefit. Ask principal exclusion screen in small groups (one question at a time; see 04).
3. Rule engine returns potentially suitable, with state/official verification required. Explain annual benefit only from current verified seed record if not stale; otherwise generic description. No promise.
4. Ask if she wants assistance preparing registration. Ask consent for synthetic document check. Demo fixture loads matching records. Read back relevant non-sensitive values. If missing or unclear, stop before submission and route assistance.
5. Create draft version 1 using known fields; show remaining unknowns and block if demo-required items absent.
6. Route online because PM-KISAN has a public self-registration feature. Explain: "इस डेमो में ऑनलाइन आवेदन का अभ्यास होगा, असली आवेदन नहीं भेजा जाएगा।"
7. Obtain three separate explicit confirmations tied to the current draft. See 05.
8. On successful simulated submit, display one receipt reference, timestamp, "Demo submission — pending verification"; speak next step. Do not claim registration benefit approved.
9. User can say "क्या हो गया?" and assistant explains that a simulated registration was received, not approved.

## Flow B — seasonal credit offline (KCC)
Use owner-cultivator fixture Ram (08).

1. Farmer: "गेहूँ के बीज और खाद के लिए तीस हजार चाहिए।" Goal crop_credit, capture amount as requested_amount_inr = 30000, not sanctioned amount.
2. Gather ownership, location, crop, area and banking access. Don't treat 1.5 bigha as 1.5 acres. Store original unit.
3. Rule engine suggests KCC consideration and states bank assessment required.
4. Farmer consents to synthetic document scan; identity name Ram Prasad, land record Ram Persad. OCR warning "possible name discrepancy." Do not assert invalid identity or fix spelling.
5. Explain practical next step: show originals and ask authorised land-record/help desk or branch how to correct/verify; the app cannot correct official records. Generate provisional KCC draft, flagged unresolved.
6. Offer document-assistance appointment (CSC/verified land assistance concept) or bank visit for enquiry after clearly stating file not ready for final submission. Use a synthetic list, no claim of real appointment.
7. Farmer chooses slot by speech; confirm time, location and purpose before simulating booking. Produce draft packet checklist including unresolved issue.
8. If farmer later returns with corrected synthetic fixture, re-run check and create revised draft version; no silent overwrite. Offer bank visit. Actual branch submission is future/manual.

## Flow C — tenant without own land papers
Sunita requests crop credit and reports oral lease. Ask who owns the land and if any proof of cultivation/lease, crop details or group membership is available. Capture unknown if not. KCC is possible in principle for tenants (commercial bank RBI direction), but local branch evidence and assessment matter. Do not demand ownership document as the only route. Offer verified bank/CSC assistance for tenancy proof or group-based lending, with a mocked referral. PM-KISAN income support is not a default tenant benefit absent the relevant family landholding eligibility.

## Flow D — bank visit went poorly
Returning farmer: "बैंक वाले बोले कल आना।" Ask permission to note visit and what happened. Capture visit date/branch, reported reason, whether any acknowledgement/document request was provided, what is urgent. Record as user report, not verified accusation. Ask if they want practical help. Offer a polite written request/checklist for clarification, or a consented referral to a verified branch manager/bank customer-care route. Do not automatically file a complaint or promise loan. Extend to other formal grievance routes only after source/rule verification; default mock escalation.

## Flow E — no matching scheme / blocked / user declines
Say no confidently applicable pathway was found with current information; explain why without blaming. Offer to ask one clarifying question, prepare a general question list for a human or stop. Save a case only with appropriate permission. Do not spam the farmer with irrelevant schemes or push high-cost financing. If user declines submission or sharing, leave draft in review state, no external action.

## State progression (canonical)
The backend owns progress, not the visual step bar or LLM.

| Current state | Valid next state(s) |
|---|---|
| new | intake, paused, cancelled |
| intake | intake, screening, paused, cancelled |
| screening | document_review, human_help, no_match, paused |
| document_review | document_review, draft_review, human_help, paused |
| draft_review | document_review, route_ready, paused, cancelled |
| route_ready | awaiting_confirmations, offline_visit, human_help, draft_review |
| awaiting_confirmations | awaiting_confirmations, draft_review, submitting, paused, cancelled |
| submitting | simulated_submitted, submit_unknown, route_ready (definite failure only) |
| submit_unknown | simulated_submitted, route_ready (after reconciliation proves no submission), human_help |
| offline_visit | visit_booked, human_help, draft_review |
| visit_booked | post_visit, draft_review, paused |
| post_visit | human_help, document_review, offline_visit, resolved, paused |
| simulated_submitted | post_visit, resolved, paused |
| no_match | intake, human_help, resolved |
| human_help | human_help, intake, document_review, resolved, paused |
| paused | last reviewable state after safe resume |
| resolved / cancelled | new case only (retain permitted record, no automatic reopen) |

Any changed draft field invalidates prior submission confirmations, increments version, and re-evaluates blockers. A pending submission must be reconciled, not edited or re-submitted. A human referral is a mock record, not confirmation contact has responded.
