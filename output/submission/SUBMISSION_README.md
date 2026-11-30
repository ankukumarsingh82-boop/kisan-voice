# Kisan Voice — submission pack

Prepared for Anku Kumar (solo entry), 30 November 2026.

## What to submit

| Submission item | Ready material | Status |
| --- | --- | --- |
| Public GitHub code | https://github.com/ankukumarsingh82-boop/kisan-voice | Public; credential scan completed. Fixture mode runs without runtime API keys. |
| YouTube demonstration | Upload [Kisan_Voice_Demo.mp4](Kisan_Voice_Demo.mp4), then paste its actual YouTube watch URL | MP4 ready, approximately 2:16. **YouTube upload/link pending.** |
| Pitch deck PDF | [Kisan_Voice_Pitch_Deck.pdf](../pdf/Kisan_Voice_Pitch_Deck.pdf) | 11 slides; includes problem, users, dependencies and proposed launch plan. |
| Optional live link | https://kisan-voice-anku82.azurewebsites.net | HTTPS health check passed; demo mode. |

Theme: **Public infrastructure and civic services**. The product also supports livelihoods, but select one primary theme if the form requires it.

The supplied screenshot shows “Round 2 closed” and “No build submitted,” alongside a 30 November, 11:59 pm deadline. Confirm whether the portal is accepting your submission. This package has not been submitted to the portal and cannot override its deadline.

## Upload the demo

Use the local `Kisan_Voice_Demo.mp4` in this folder. Upload to your YouTube channel and choose **Unlisted** or **Public**, as required by the screenshot. Set the channel/audience settings accurately, wait for processing, then check that the watch link opens while signed out. Paste that real link in the submission form. Do not use a local path or an invented URL.

Copy the suggested title and description from [youtube-title-and-description.txt](youtube-title-and-description.txt). A transcript is in [demo-transcript.txt](demo-transcript.txt). The MP4 already has visible captions; `demo-captions.srt` is an optional sidecar, so avoid displaying duplicate caption layers during review.

The edited video is also included in this repository for download. The local submission ZIP contains the MP4 and PDF.

## What the demonstration proves

The video records the actual local application at normal speed, with seeded fictional profiles to shorten intake. Anita reaches a simulated PM-KISAN receipt after three separate confirmations. Ram's document discrepancy stays unresolved while he prepares a provisional KCC packet and books a simulated assistance visit. A tenant assistance pathway is shown briefly.

All data and documents are synthetic. Document extraction is fixture lookup, not arbitrary-photo OCR. Submission, appointments and referrals are local simulators. Nothing is filed with government, and no money is transferred. Live Sarvam services are configured on Azure, but the end-to-end voice flow is still under validation and needs further polishing. **This video demonstrates the labelled sample-input workflow; it does not establish the hackathon's live voice-first requirement.** Optional speech adapters exist, but their live language/device quality has not been validated.

The voiceover was generated with HeyGen Voice (Aman — Crisp & Methodical). It is explanatory narration, not audio produced by the application. Captions use the provider's returned word alignment; all 346 spoken tokens match the approved script. Audible quality has not been checked by listening; preview the final MP4 before upload.

## Verification

- MP4: 1920×1080, H.264 video, AAC audio, 25 fps, approximately 136.2 seconds; original narration speed 1×.
- PDF: 11 pages, all pages rendered and visually checked; embedded fonts and clickable repo/demo links.
- App verification: 73 backend/API/provider tests and 26 browser checks passed; production build and type checking passed. Details and unrun live-speech QA: [test report](../../docs/TEST_REPORT.md).
- GitHub was made public only after scanning tracked files and history for common credentials and private environment/runtime files.
- Azure `/api/health` returned `status: ok`, `mode: demo` when checked.

## Other files

- `project-description.txt`: short and longer project descriptions, dependencies and proposed launch plan.
- `demo-cues.json`: timing and chapter source.
- `demo-manifest.json`: media format, disclosure and review notes.
- `submission-checklist.txt`: final manual submission checks.
- [Media source scripts](../../scripts/submission): capture real app states, record app actions, build the PDF and assemble the demo.

The media scripts were run on macOS using Arial/Georgia fonts, ReportLab, Pillow and imageio-ffmpeg. Capture/record scripts use the project's Playwright installation and the running local demo. Raw narration and word timestamps are local production inputs under `.local/submission` and are excluded from Git; generating a new voiceover is a separate provider operation, not a no-key app requirement.
