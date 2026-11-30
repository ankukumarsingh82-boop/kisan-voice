CREATE TABLE IF NOT EXISTS document_jobs (
 id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
 request_key TEXT NOT NULL, role TEXT NOT NULL, file_hash TEXT NOT NULL,
 provider_id TEXT, status TEXT NOT NULL, result TEXT, created_at INTEGER NOT NULL,
 UNIQUE(case_id, request_key)
);
CREATE TABLE IF NOT EXISTS voice_playbacks (
 id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
 prompt_id TEXT NOT NULL, revision INTEGER NOT NULL, earliest_end INTEGER NOT NULL,
 completed INTEGER NOT NULL DEFAULT 0, interrupted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS provider_usage (hour INTEGER PRIMARY KEY, calls INTEGER NOT NULL);
