import { it, expect, vi, afterEach } from "vitest";
import { transcribe, speak, interpret } from "../src/server/providers";
import { createCase } from "../src/server/engine";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
function configured() {
  vi.stubEnv("OPENAI_API_KEY", "synthetic-test-key");
  vi.stubEnv("VOICE_PROVIDER", "openai");
  vi.stubEnv("OPENAI_STT_MODEL", "gpt-transcribe");
  vi.stubEnv("OPENAI_TTS_MODEL", "test-speech-model");
  vi.stubEnv("OPENAI_TEXT_MODEL", "test-structured-model");
}
it("configured transcription sends bounded multipart audio and actual language hints (mock transport)", async () => {
  configured();
  const mock = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json({ text: "गेहूँ के लिए तीस हजार रुपये" }));
  const result = await transcribe(
    new File(["synthetic audio bytes"], "turn.webm", { type: "audio/webm" }),
    "hi",
  );
  expect(result.confidence).toBe(null);
  expect(result.provider).toBe("OpenAI transcription");
  const [url, options] = mock.mock.calls[0];
  expect(url).toBe("https://api.openai.com/v1/audio/transcriptions");
  expect((options!.body as FormData).getAll("languages[]")).toEqual([
    "hi",
    "en",
  ]);
});
it("configured synthesis returns audio and never receives actual identifiers (mock transport)", async () => {
  configured();
  const mock = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { "content-type": "audio/mpeg" },
      }),
    );
  expect((await speak("यह केवल डेमो है।")).byteLength).toBe(3);
  expect(mock).toHaveBeenCalledTimes(1);
  await expect(speak("123456789012")).rejects.toThrow();
  expect(mock).toHaveBeenCalledTimes(1);
});
it("structured interpretation extracts validated proposals, never executes returned actions (mock transport)", async () => {
  configured();
  const mock = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(
      Response.json({
        output: [
          {
            content: [
              {
                text: JSON.stringify({
                  fields: [{ key: "goal", value: "crop_credit" }],
                  ambiguous: false,
                }),
              },
            ],
          },
        ],
      }),
    );
  expect((await interpret(createCase(), "Crop credit")).fields).toEqual({
    goal: "crop_credit",
  });
  mock.mockResolvedValue(
    Response.json({
      output: [
        {
          content: [
            {
              text: JSON.stringify({
                fields: [{ key: "execute_submission", value: true }],
                ambiguous: false,
              }),
            },
          ],
        },
      ],
    }),
  );
  await expect(interpret(createCase(), "Submit")).rejects.toThrow("not usable");
});
it("provider outage returns a recoverable safe error (mock transport)", async () => {
  configured();
  vi.spyOn(globalThis, "fetch").mockRejectedValue(
    new Error("provider failure with internal details"),
  );
  await expect(speak("fictional")).rejects.toThrow("provider is unavailable");
});
