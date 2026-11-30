import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
async function seed(page: Page, profile = "ANITA_ONLINE") {
  await page.goto("/");
  await page.request.post("/api/session", { data: {} });
  await page.request.post("/api/cases", {
    data: { profile, fixture: true, consent: true },
    headers: { "x-demo-token": "local-demo-only" },
  });
  await page.reload();
  await page
    .getByRole("button", { name: "बोलने में दिक्कत? लिखकर बात करें" })
    .click();
  await expect(page.getByLabel("अपना जवाब लिखें")).toBeVisible();
}
async function say(page: Page, text: string) {
  await page.getByLabel("अपना जवाब लिखें").fill(text);
  const r = page.waitForResponse((x) => x.url().endsWith("/agent-turns"));
  await page.getByRole("button", { name: "जवाब भेजें" }).click();
  await r;
}
test("voice home has Hindi controls, no reflow, keyboard access and axe coverage", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "बात शुरू करें", exact: true }),
  ).toBeEnabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze())
      .violations,
  ).toEqual([]);
  const targets = await page
    .locator(".voice-home button:visible,.voice-home a:visible")
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().height));
  expect(targets.every((h) => h >= 48)).toBe(true);
  await page.screenshot({
    path: `.local/voice-home-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("unconfigured speech is explicit and the labelled text fallback progresses by conversation", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "बात शुरू करें", exact: true })
    .click();
  await expect(page.locator(".vh-error")).toContainText("लाइव आवाज़ की सेवा");
  await page
    .getByRole("button", { name: "बोलने में दिक्कत? लिखकर बात करें" })
    .click();
  await say(page, "PM KISAN support");
  await expect(page.locator(".vh-caption")).toContainText("क्या यह सही है");
  await say(page, "हाँ");
  await expect(page.locator(".vh-caption")).toContainText("नाम");
});
test("camera refusal offers an upload path without losing the case", async ({
  page,
}) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("denied", "NotAllowedError");
    };
  });
  await seed(page);
  await say(page, "आगे चलो");
  await say(page, "हाँ");
  await expect(page.locator(".vh-error")).toContainText("कैमरे की अनुमति");
  await say(page, "अपलोड");
  await expect(
    page.getByRole("button", { name: /फोटो या PDF चुनें/ }),
  ).toBeVisible();
  await expect(page.locator(".vh-caption")).toContainText("एक बार");
});
test("spoken controller books a provisional visit; pause privately gates reload", async ({
  page,
}) => {
  await seed(page, "RAM_KCC_MISMATCH");
  await say(page, "आगे चलो");
  for (const word of ["नहीं है", "नहीं है", "हाँ", "हाँ", "तीसरा", "हाँ"])
    await say(page, word);
  await expect(page.locator(".vh-receipt")).toContainText("DEMO-VISIT-");
  await page.getByRole("button", { name: "बात रोकें" }).click();
  await page.reload();
  await expect(page.locator(".vh-caption")).not.toContainText("Ram");
  await expect(
    page.getByRole("button", { name: "निजी जगह में बात जारी करें" }),
  ).toBeVisible();
});
test("self-hosted VAD retains a short recorded Hindi affirmation", async ({
  page,
}) => {
  await page.goto("/");
  await page.addScriptTag({ url: "/voice-assets/ort.wasm.min.js" });
  await page.addScriptTag({ url: "/voice-assets/bundle.min.js" });
  const base64 = readFileSync("tests/fixtures/short-hindi-yes.wav").toString(
    "base64",
  );
  const segments = await page.evaluate(async (data) => {
    const scope = window as unknown as {
      vad: {
        MicVAD: {
          new: (
            options: unknown,
          ) => Promise<{
            start: () => Promise<void>;
            processFrame: (frame: Float32Array) => Promise<void>;
            destroy: () => Promise<void>;
          }>;
        };
      };
    };
    const context = new AudioContext();
    const dest = context.createMediaStreamDestination();
    let count = 0;
    const vad = await scope.vad.MicVAD.new({
      model: "v5",
      baseAssetPath: "/voice-assets/",
      onnxWASMBasePath: "/voice-assets/",
      startOnLoad: false,
      audioContext: context,
      getStream: async () => dest.stream,
      minSpeechMs: 64,
      redemptionMs: 1000,
      preSpeechPadMs: 400,
      onSpeechEnd: () => {
        count++;
      },
    });
    await vad.start();
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const samples = new DataView(bytes.buffer);
    const audio = new Float32Array(16000 + (bytes.length - 44) / 2 + 16000);
    for (let i = 44; i < bytes.length; i += 2)
      audio[16000 + (i - 44) / 2] = samples.getInt16(i, true) / 32768;
    for (let i = 0; i + 512 <= audio.length; i += 512)
      await vad.processFrame(audio.slice(i, i + 512));
    await vad.destroy();
    await context.close();
    return count;
  }, base64);
  expect(segments).toBe(1);
});
