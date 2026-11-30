# Implementation notes

One Next.js monolith runs the farmer interface and same-origin route handlers. The server owns state transitions and screening. Client requests contain a request ID and expected revision; interpreter output remains a proposal until deliberately confirmed.

SQLite uses Drizzle for sessions and case aggregate persistence. Related facts, documents, immutable draft snapshots, consents, attempts, receipts, visits and referrals are typed members of the case aggregate stored as JSON. Separate audit and idempotent-operation tables have foreign-key cascades. Keeping the aggregate together makes synthetic action + receipt + state changes transactional without introducing services. This intentionally avoids normalising every child entity into separate tables in the prototype.

The domain engine implements specification 02's canonical states. It distinguishes preliminary assessment from document readiness and from action permission. Applicant facts and document evidence remain distinct. Unknown values are null. Original area units are preserved. Tenant cultivation notes do not require the applicant to match the landowner.

Draft content, route, source version and issue snapshot participate in a SHA-256 hash. Each submission approval records its own scope, exact prompt hash/ID, draft ID/version/hash, affirmative event, profile, session and timestamp. Submission rechecks screening, evidence, blockers, current draft and all three scopes inside the database transaction. Changes invalidate permissions. Unknown attempts must reconcile before another attempt. Receipt references always begin with DEMO.

The local portal, directory, booking and referral implementations have no network execution path. Only explicitly configured speech/interpretation uses a fixed external OpenAI API origin. Fixture mode never calls external services. No vector database, autonomous browser, protected portal automation, scheduler or message service is involved.

Temporary image bytes are decoded, stripped of metadata, compared with known synthetic pixels, and discarded. Raw audio is never persisted. Full conversation transcripts are not retained; confirmed facts may include a bounded original utterance for numeric/unit provenance. Safe event summaries are retained. Unsafe numeric identifiers and credential-looking text are rejected before interpretation/storage. Detection is incomplete by nature, so synthetic material is the only permitted input.

The original specification files are preserved. `docs/RUNBOOK.md` is the application's start guide; it supplements the package README instead of replacing it.
