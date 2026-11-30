# What works and what is simulated

| Capability | Delivered behavior |
| --- | --- |
| Intake and screening | Deterministic local rules and confirmed structured facts; uncertainty and stale-rule handling |
| Speech input | Automatic locally hosted VAD + Sarvam transcription in the conversation home; explicit text fallback without credentials |
| Speech output | Prompt-bound Sarvam Hindi audio, interruption and tracked playback; local recorded recovery messages; captions always available |
| Natural language | Contextual answer parsing and schema-validated Sarvam interpretation; backend owns decisions and scoped actions |
| Documents | Voice-guided camera, JPEG/PNG/WebP/PDF validation and Sarvam extraction jobs for new synthetic images/PDFs; fixture lookup remains in no-key mode |
| Discrepancies | Real local comparison, unresolved blockers and replacement-evidence provenance |
| Draft | Immutable version/hash, original units and printable provisional packet |
| Online application | Local simulator only; distinct current approvals and one idempotent DEMO receipt |
| Appointment | Fictional directory/slots, explicit confirmation, failure/cancellation and simulated receipt |
| Advocacy | Consented factual local report, clarification draft, separate mock referral permission |
| Private resume | Session/profile scope, explicit privacy gate, inactivity lock and retention cleanup; not production authentication |
| Government/bank approval or money | Not implemented |
| Notifications, messages, carrier calls, complaints | Not sent |
| Live OCR | Sarvam extraction of a new processed synthetic photo checked; extraction is not document authenticity verification |
| Dialect accuracy | Human Bhojpuri and mobile-device quality not validated; Hindi replies, experimental Bhojpuri recognition |

Live speech provider QA is conditional on credentials and a microphone. It must be reported as not run when unavailable, rather than inferred from automated text or fixture tests.
