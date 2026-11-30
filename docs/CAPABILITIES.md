# What works and what is simulated

| Capability | Delivered behavior |
| --- | --- |
| Intake and screening | Deterministic local rules and confirmed structured facts; uncertainty and stale-rule handling |
| Speech input | Genuine browser microphone + optional server transcription; labelled sample/text fallback without credentials |
| Speech output | Optional provider audio; supported browser Hindi voice fallback; captions always available |
| Natural language | Local demonstration interpreter; optional structured-output provider; backend validates fields |
| Documents | Real provided PNGs and validated image upload; explicitly labelled fixture extraction, not arbitrary-photo OCR |
| Discrepancies | Real local comparison, unresolved blockers and replacement-evidence provenance |
| Draft | Immutable version/hash, original units and printable provisional packet |
| Online application | Local simulator only; distinct current approvals and one idempotent DEMO receipt |
| Appointment | Fictional directory/slots, explicit confirmation, failure/cancellation and simulated receipt |
| Advocacy | Consented factual local report, clarification draft, separate mock referral permission |
| Private resume | Session/profile scope, explicit privacy gate, inactivity lock and retention cleanup; not production authentication |
| Government/bank approval or money | Not implemented |
| Notifications, messages, carrier calls, complaints | Not sent |
| Real OCR and dialect accuracy | Not validated; no quality claim |

Live speech provider QA is conditional on credentials and a microphone. It must be reported as not run when unavailable, rather than inferred from automated text or fixture tests.
