import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  digest,
  DomainError,
  loadCase,
  removeCase,
  saveCase,
  sql,
  touch,
} from "./db";
import * as engine from "./engine";
import { agentInstruction, neededRole } from "./agent-view";
import {
  dispatchAgent,
  extractionProposal,
  getJob,
  needsInterpretation,
  affirmative,
  negative,
  type Job,
} from "./agent";
import { nextQuestion } from "./questions";
import { interpretFixture, interpretContext } from "./interpreter";
import {
  capabilities,
  extractionStatus,
  sarvamInterpret,
  sarvamSpeak,
  sarvamTranscribe,
  startExtraction,
} from "./sarvam";
import { prepareDocument } from "./uploads";

const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const common = z.object({
  requestId: z.string().min(1).max(100),
  expectedRevision: z.number().int().nonnegative(),
});
const budgets = new Map<string, { at: number; n: number }>();
function budget(id: string, kind: string, limit: number) {
  const key = `${id}:${kind}`,
    now = Date.now();
  if (budgets.size > 3000)
    for (const [k, v] of budgets) if (now - v.at > 60000) budgets.delete(k);
  let b = budgets.get(key);
  if (!b || now - b.at > 60000) {
    b = { at: now, n: 0 };
    budgets.set(key, b);
  }
  if (++b.n > limit)
    throw new DomainError("rate_limited", "थोड़ा रुककर फिर कोशिश करें।", 429);
}
function current(id: string, sessionId: string, revision: number) {
  const c = loadCase(id, sessionId);
  if (c.revision !== revision)
    throw new DomainError(
      "stale_revision",
      "आपकी जानकारी बदल गई। पिछला जवाब लागू नहीं किया गया।",
      409,
    );
  return c;
}
function cached(id: string, key: string) {
  const row = sql
    .prepare("SELECT result FROM operations WHERE case_id=? AND request_key=?")
    .get(id, key) as { result: string } | undefined;
  return row ? JSON.parse(row.result) : null;
}
function save(c: ReturnType<typeof loadCase>, sessionId: string, key?: string) {
  c.revision++;
  c.updatedAt = new Date().toISOString();
  saveCase(c, c.revision - 1);
  touch(sessionId);
  const result = engine.view(c, sessionId);
  if (key)
    sql
      .prepare("INSERT INTO operations VALUES (?,?,?,?)")
      .run(randomUUID(), c.id, key, JSON.stringify(result));
  return result;
}
function playbackComplete(
  c: ReturnType<typeof loadCase>,
  promptId: string,
  playbackId: unknown,
) {
  const row = sql
    .prepare(
      "SELECT * FROM voice_playbacks WHERE id=? AND case_id=? AND prompt_id=? AND revision=? AND completed=1 AND interrupted=0",
    )
    .get(String(playbackId || ""), c.id, promptId, c.revision);
  if (!row)
    throw new DomainError(
      "prompt_not_heard",
      "अनुमति देने से पहले पूरा सवाल सुनिए। फिर से बताइए कह सकते हैं।",
      409,
    );
}
export async function voiceEndpoint(
  req: NextRequest,
  path: string[],
  session: { id: string },
): Promise<NextResponse | null> {
  if (path[0] === "agent-speech" && req.method === "POST") {
    budget(session.id, "speech", 60);
    const b = z
      .object({
        caseId: z.string(),
        promptId: z.string(),
        consent: z.literal(true),
      })
      .parse(await req.json());
    const c = loadCase(b.caseId, session.id);
    const prompt = agentInstruction(c, engine.confirmation(c, session.id));
    if (prompt.promptId !== b.promptId)
      throw new DomainError("stale_revision", "यह सवाल बदल गया है।", 409);
    const speech = await sarvamSpeak(
      prompt.spokenText,
      !!c.agent?.slow,
      req.signal,
    );
    current(c.id, session.id, c.revision);
    const id = randomUUID();
    sql
      .prepare(
        "INSERT INTO voice_playbacks (id,case_id,prompt_id,revision,earliest_end) VALUES (?,?,?,?,?)",
      )
      .run(
        id,
        c.id,
        prompt.promptId,
        c.revision,
        Date.now() + Math.max(0, speech.durationMs - 150),
      );
    return new NextResponse(new Uint8Array(speech.audio), {
      headers: {
        "Content-Type": speech.contentType,
        "Cache-Control": "no-store",
        "X-Playback-Id": id,
      },
    });
  }
  if (path[0] === "agent-playback" && req.method === "POST") {
    const b = z
      .object({
        caseId: z.string(),
        playbackId: z.string(),
        phase: z.enum(["completed", "interrupted"]),
      })
      .parse(await req.json());
    const c = loadCase(b.caseId, session.id);
    const row = sql
      .prepare("SELECT * FROM voice_playbacks WHERE id=? AND case_id=?")
      .get(b.playbackId, c.id) as
      | { earliest_end: number; revision: number }
      | undefined;
    if (!row || row.revision !== c.revision)
      throw new DomainError(
        "stale_revision",
        "यह आवाज़ पुराने सवाल की थी।",
        409,
      );
    if (b.phase === "completed") {
      if (Date.now() < row.earliest_end)
        throw new DomainError("prompt_not_heard", "पूरा सवाल सुनिए।", 409);
      sql
        .prepare(
          "UPDATE voice_playbacks SET completed=1 WHERE id=? AND interrupted=0",
        )
        .run(b.playbackId);
    } else
      sql
        .prepare(
          "UPDATE voice_playbacks SET interrupted=1,completed=0 WHERE id=?",
        )
        .run(b.playbackId);
    touch(session.id);
    return json({ recorded: true });
  }
  if (
    path[0] !== "cases" ||
    !["agent-turns", "document-jobs"].includes(path[2])
  )
    return null;
  const id = path[1];
  let c = loadCase(id, session.id);
  if (path[2] === "agent-turns" && req.method === "POST") {
    let body: Record<string, unknown>, audio: File | undefined;
    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const f = await req.formData();
      body = Object.fromEntries(f);
      body.expectedRevision = Number(f.get("expectedRevision"));
      if (f.get("consent") !== "true" || f.get("synthetic") !== "true")
        throw new DomainError(
          "consent_required",
          "केवल काल्पनिक बात की आवाज़ जाँचने की अनुमति चाहिए।",
        );
      if (!(f.get("audio") instanceof File))
        throw new DomainError("validation_failed", "आवाज़ नहीं मिली।");
      audio = f.get("audio") as File;
      body.source = "voice";
    } else body = await req.json();
    const b = common
      .extend({
        promptId: z.string(),
        source: z.enum(["voice", "text", "event"]).default("text"),
        text: z.string().max(2000).optional(),
        playbackId: z.string().optional(),
        event: z.enum(["file_selected", "document_ready"]).optional(),
      })
      .parse(body);
    const prior = cached(id, b.requestId);
    if (prior) return json(prior);
    c = current(id, session.id, b.expectedRevision);
    const prompt = agentInstruction(c, engine.confirmation(c, session.id));
    if (prompt.promptId !== b.promptId)
      throw new DomainError(
        "stale_revision",
        "मौजूदा सवाल का जवाब दीजिए।",
        409,
      );
    budget(session.id, "turn", 60);
    touch(session.id);
    if (b.source === "voice" && !audio)
      throw new DomainError(
        "validation_failed",
        "आवाज़ वाले जवाब के लिए रिकॉर्डिंग चाहिए।",
      );
    const text = audio
      ? (await sarvamTranscribe(audio, c.language, req.signal)).text
      : b.text || "";
    if (b.source === "voice" && prompt.critical && affirmative(text))
      playbackComplete(c, prompt.promptId, b.playbackId);
    if (b.source === "event" && !b.event)
      throw new DomainError("validation_failed", "घटना नहीं मिली।");
    const question =
      c.state === "intake" && !c.pending ? nextQuestion(c) : null;
    const booleanAnswer =
      question?.choices?.some((choice) => typeof choice.value === "boolean") &&
      (affirmative(text) ||
        negative(text) ||
        /^(पता नहीं|मालूम नहीं|नहीं है|नही है|हाँ है|हां है)[।.!]?$/i.test(
          text.trim(),
        ));
    const explicitGoal =
      question?.key === "goal" &&
      /pm.?kisan|किसान सम्मान|सम्मान निधि|घर.{0,12}खर्च|income support|बीज|खाद|बुवाई|crop credit/i.test(
        text,
      );
    const interpretation = booleanAnswer
      ? {
          fields: {
            [question!.key]: /पता नहीं|मालूम नहीं/.test(text)
              ? null
              : affirmative(text) || /हाँ है|हां है/.test(text),
          },
          command: "none",
          ambiguous: false,
        }
      : explicitGoal
        ? {
            ...interpretFixture(c, text),
            ...(/pm.?kisan|किसान सम्मान|सम्मान निधि|घर.{0,12}खर्च|income support/i.test(
              text,
            )
              ? { fields: { goal: "income_support" } }
              : {}),
            command: "none",
          }
        : interpretContext(c, text) ||
          (needsInterpretation(c, text)
            ? process.env.LLM_PROVIDER === "sarvam"
              ? await sarvamInterpret(c, text, [], req.signal)
              : { ...interpretFixture(c, text), command: "none" }
            : undefined);
    const result = sql.transaction(() => {
      if (req.signal.aborted)
        throw new DomainError("interrupted", "पिछला जवाब रोक दिया गया।", 409);
      const previous = cached(id, b.requestId);
      if (previous) return previous;
      c = current(id, session.id, b.expectedRevision);
      for (const con of c.consents)
        if (Date.now() - Date.parse(con.createdAt) > 600000)
          con.status = "revoked";
      if (c.agent?.stage === "delete_confirm" && affirmative(text)) {
        removeCase(id, session.id);
        return { deleted: true };
      }
      const hadPending = !!c.pending;
      dispatchAgent(
        c,
        session.id,
        text,
        interpretation,
        b.source === "event" ? b.event : undefined,
      );
      if (c.pending && !hadPending)
        c.pendingSource = b.source === "voice" ? "voice" : "text";
      return save(c, session.id, b.requestId);
    })();
    return json(result);
  }
  if (
    path[2] === "document-jobs" &&
    req.method === "POST" &&
    path.length === 3
  ) {
    budget(session.id, "documents", 12);
    const form = await req.formData();
    const b = common.parse({
      requestId: form.get("requestId"),
      expectedRevision: Number(form.get("expectedRevision")),
    });
    const existing = sql
      .prepare("SELECT * FROM document_jobs WHERE case_id=? AND request_key=?")
      .get(id, b.requestId) as Job | undefined;
    if (existing && existing.provider_id)
      return json(
        {
          jobId: existing.id,
          status: existing.status,
          view: engine.view(c, session.id),
        },
        202,
      );
    c = current(id, session.id, b.expectedRevision);
    if (
      c.state !== "document_review" ||
      c.agent?.stage !== "photo_review" ||
      !c.agent.documentConsent ||
      c.agent.uiAction !== "upload_document" ||
      form.get("synthetic") !== "true"
    )
      throw new DomainError(
        "consent_required",
        "पहले इसी काल्पनिक कागज को भेजने की अनुमति दीजिए।",
      );
    const file = form.get("file");
    if (!(file instanceof File))
      throw new DomainError("validation_failed", "फोटो या PDF चुनिए।");
    const clean = await prepareDocument(file);
    const hash = digest(
      Buffer.from(await clean.arrayBuffer()).toString("base64"),
    );
    if (existing && existing.file_hash !== hash)
      throw new DomainError(
        "validation_failed",
        "इस अनुरोध में कागज बदल गया। फिर से अनुमति दीजिए।",
        409,
      );
    current(id, session.id, b.expectedRevision);
    const jobId = existing?.id || randomUUID();
    const role = c.agent.documentRole || neededRole(c)!;
    if (!existing)
      sql
        .prepare("INSERT INTO document_jobs VALUES (?,?,?,?,?,?,?,NULL,?)")
        .run(jobId, id, b.requestId, role, hash, null, "pending", Date.now());
    try {
      const providerId = await startExtraction(clean, role, jobId, req.signal);
      sql
        .prepare(
          "UPDATE document_jobs SET provider_id=?,status='pending' WHERE id=?",
        )
        .run(providerId, jobId);
      sql.transaction(() => {
        c = current(id, session.id, b.expectedRevision);
        c.agent!.jobId = jobId;
        c.agent!.stage = "processing";
        c.agent!.uiAction = "close_camera";
        save(c, session.id);
      })();
      return json(
        { jobId, status: "pending", view: engine.view(c, session.id) },
        202,
      );
    } catch (e) {
      if (!getJob(id, jobId).provider_id)
        sql
          .prepare("UPDATE document_jobs SET status='failed' WHERE id=?")
          .run(jobId);
      throw e;
    }
  }
  if (
    path[2] === "document-jobs" &&
    req.method === "GET" &&
    path.length === 4
  ) {
    let job = getJob(id, path[3]);
    if (job.status === "pending" && job.provider_id) {
      const result = await extractionStatus(job.provider_id, req.signal);
      loadCase(id, session.id);
      if (result.status === "completed") {
        try {
          const proposal = extractionProposal(result.result, job.role);
          sql
            .prepare(
              "UPDATE document_jobs SET status='completed',result=? WHERE id=?",
            )
            .run(JSON.stringify(proposal), job.id);
        } catch {
          sql
            .prepare("UPDATE document_jobs SET status='failed' WHERE id=?")
            .run(job.id);
        }
      } else if (
        ["failed", "rejected", "partially_completed"].includes(result.status)
      )
        sql
          .prepare("UPDATE document_jobs SET status='failed' WHERE id=?")
          .run(job.id);
      job = getJob(id, job.id);
    }
    touch(session.id);
    return json({ jobId: job.id, status: job.status });
  }
  throw new DomainError("invalid_method", "यह तरीका उपलब्ध नहीं है।", 405);
}
