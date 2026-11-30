import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
async function openControls(page: Page) {
  const control = page.getByRole("button", {
    name: "Demo controls",
    exact: true,
  });
  if (!(await control.isVisible()))
    await page.getByRole("button", { name: "Open navigation" }).click();
  await control.click();
}
async function scenario(page: Page, key = "ANITA_ONLINE") {
  await page.goto("/details");
  await expect(
    page.getByRole("button", { name: "Start a conversation" }),
  ).toBeEnabled();
  await openControls(page);
  await page.getByLabel("Operator token").fill("local-demo-only");
  await page.getByRole("button", { name: "Unlock local controls" }).click();
  await page.getByLabel("Fictional scenario").selectOption(key);
  await page.getByRole("button", { name: "Open seeded scenario" }).click();
  await expect(
    page.getByRole("button", { name: "Find a possible pathway" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Find a possible pathway" }).click();
}
async function onlineDraft(page: Page) {
  await scenario(page);
  await page.getByLabel("I permit checking these synthetic documents.").check();
  for (const name of ["id card", "land record", "bank reference"])
    await page
      .getByRole("button", {
        name: new RegExp(`${name} Select synthetic sample`),
      })
      .click();
  await page
    .getByRole("button", { name: "Prepare draft", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Review submission permissions" })
    .click();
}
async function approve(page: Page) {
  await page.getByRole("button", { name: "Yes, I confirm this step" }).click();
  await page.getByRole("button", { name: "Yes, I confirm this step" }).click();
  await page.getByRole("button", { name: "Yes, send this demo" }).click();
}
test("T38 online PM-KISAN journey with three distinct permissions", async ({
  page,
}) => {
  await onlineDraft(page);
  await approve(page);
  await expect(page.getByText(/^DEMO-PMK-/)).toBeVisible();
  await expect(
    page.getByText(
      "No real registration or approval occurred. No money has been sent.",
    ),
  ).toBeVisible();
  await expect(page.locator(".receipt")).toHaveCount(1);
  await page.screenshot({
    path: `.local/receipt-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("T39 offline KCC discrepancy stays in the booked assistance packet", async ({
  page,
}) => {
  await scenario(page, "RAM_KCC_MISMATCH");
  await page.getByLabel("I permit checking these synthetic documents.").check();
  await page
    .getByRole("button", { name: /id card Select synthetic sample/ })
    .click();
  await page
    .getByRole("button", { name: /land record Select synthetic sample/ })
    .click();
  await expect(page.getByText(/Possible spelling discrepancy:/)).toBeVisible();
  await page.getByRole("button", { name: "Prepare provisional draft" }).click();
  await page.getByRole("button", { name: "Plan an assisted visit" }).click();
  await page
    .getByRole("button", { name: /Village B Assistance Centre/ })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Confirm simulated appointment" })
    .click();
  await expect(page.getByText(/^DEMO-VISIT-/)).toBeVisible();
  await expect(
    page.getByText("Unresolved discrepancy stays in the packet."),
  ).toBeVisible();
});
test("T07 tenant assistance does not demand title", async ({ page }) => {
  await scenario(page, "SUNITA_TENANT");
  await expect(
    page.getByText(/Tenant and sharecropper KCC pathways may be considered/),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "No camera or papers? Get help" })
    .click();
  await expect(
    page.getByRole("button", { name: "Prepare mock helper request" }),
  ).toBeDisabled();
  await page
    .getByLabel(
      "Share only this case’s relevant summary with this local demo recipient.",
    )
    .check();
  await page
    .getByRole("button", { name: "Prepare mock helper request" })
    .click();
  await expect(page.getByText(/^DEMO-HELP-/)).toBeVisible();
});
test("T24 timeout reconciles one receipt without a second send", async ({
  page,
}) => {
  await onlineDraft(page);
  await openControls(page);
  await page
    .getByRole("button", { name: "submit timeout", exact: true })
    .click();
  await page.getByRole("button", { name: "Close demo controls" }).click();
  await approve(page);
  await expect(
    page.getByRole("button", { name: "Check this attempt" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Check this attempt" }).click();
  await expect(page.getByText(/^DEMO-PMK-/)).toBeVisible();
  await expect(page.locator(".receipt")).toHaveCount(1);
});
test("T30 missing speech is explicit and the text path survives", async ({
  page,
}) => {
  await page.goto("/details");
  await page.getByRole("button", { name: "Start a conversation" }).click();
  await page.getByLabel(/Permit audio processing/).check();
  await page.getByRole("button", { name: "Start microphone" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Live transcription" }),
  ).toContainText("Live transcription is not configured");
  await page
    .getByRole("textbox", { name: "Type your response" })
    .fill("KCC crop credit");
  await page.getByRole("button", { name: "Send response" }).click();
  await expect(
    page.getByRole("button", { name: "Yes, that’s correct" }),
  ).toBeVisible();
});
test("T31 reload hides details until private resume", async ({ page }) => {
  await scenario(page, "RAM_KCC_MISMATCH");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Resume privately" }),
  ).toBeVisible();
  await expect(
    page.getByText("Fictional profile · Private demo case"),
  ).not.toBeVisible();
  await page
    .getByLabel("Fictional profile to resume")
    .selectOption("RAM_KCC_MISMATCH");
  await page.getByRole("button", { name: "Resume privately" }).click();
  await expect(
    page.getByText("Fictional profile · Private demo case"),
  ).toBeVisible();
});
test("T35 no matching scheme has a practical helper option", async ({
  page,
}) => {
  await scenario(page, "NO_MATCH");
  await expect(
    page.getByText(/requires relevant family landholding/),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Prepare mock helper request" }),
  ).toBeVisible();
});
test("welcome and farmer document screen meet WCAG 2 AA automated checks", async ({
  page,
}) => {
  await page.goto("/details");
  await expect(
    page.getByRole("button", { name: "Start a conversation" }),
  ).toBeEnabled();
  let a = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(a.violations).toEqual([]);
  await scenario(page);
  a = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(a.violations).toEqual([]);
});
test("layout reflows without horizontal scrolling", async ({ page }) => {
  await page.goto("/details");
  await expect(
    page.getByRole("button", { name: "Start a conversation" }),
  ).toBeEnabled();
  await page.screenshot({
    path: `.local/welcome-${test.info().project.name}.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await scenario(page, "RAM_KCC_MISMATCH");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("T30 microphone denial preserves the case (mocked permission)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        throw new DOMException("Denied", "NotAllowedError");
      },
    });
  });
  await page.route("**/api/cases", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.provider.voice = "openai";
    await route.fulfill({ response, json: data });
  });
  await page.goto("/details");
  await page.getByRole("button", { name: "Start a conversation" }).click();
  await page.getByLabel(/Permit audio processing/).check();
  await page.getByRole("button", { name: "Start microphone" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Microphone access" }),
  ).toContainText("Microphone access is unavailable");
  await expect(
    page.getByRole("button", { name: "Crop credit", exact: true }),
  ).toBeVisible();
});
test("T34 interrupting stops spoken playback (mocked browser speech)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const audit = { cancel: 0, speak: 0 };
    (window as any).__speechAudit = audit;
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        cancel: () => audit.cancel++,
        getVoices: () => [{ lang: "hi-IN" }],
        speak: () => audit.speak++,
      },
      configurable: true,
    });
    (window as any).SpeechSynthesisUtterance = class {
      constructor(public text: string) {}
    };
  });
  await page.goto("/details");
  await page.getByRole("button", { name: "Start a conversation" }).click();
  await page.getByLabel(/Permit audio processing/).check();
  await page.getByRole("button", { name: "Enable spoken responses" }).click();
  await page.getByRole("button", { name: "Crop credit", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => (window as any).__speechAudit.speak))
    .toBeGreaterThan(0);
  const before = await page.evaluate(
    () => (window as any).__speechAudit.cancel,
  );
  await page.getByRole("button", { name: "Start microphone" }).click();
  expect(
    await page.evaluate(() => (window as any).__speechAudit.cancel),
  ).toBeGreaterThan(before);
});

test("T05 voice-text correction is read back before changing a draft", async ({
  page,
}) => {
  await scenario(page, "RAM_KCC_MISMATCH");
  await page
    .getByRole("button", { name: "Prepare draft", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Type your response" })
    .fill("नहीं, तीस नहीं पैंतीस हजार");
  await page.getByRole("button", { name: "Send response" }).click();
  await expect(page.getByText("35000", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Yes, save this correction" }).click();
  await page
    .getByRole("button", { name: "Prepare draft", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Review draft 2", exact: true }),
  ).toBeVisible();
});

test("T25 definite failure recovers with a new explicit final permission", async ({
  page,
}) => {
  await onlineDraft(page);
  await openControls(page);
  await page
    .getByRole("button", { name: "submit failure", exact: true })
    .click();
  await page.getByRole("button", { name: "Close demo controls" }).click();
  await approve(page);
  await expect(
    page.getByRole("button", { name: "Review retry permission" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Review retry permission" }).click();
  await expect(
    page.getByRole("heading", { name: "Permission 3 of 3" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Yes, send this demo" }).click();
  await expect(page.getByText(/^DEMO-PMK-/)).toBeVisible();
  await expect(page.locator(".receipt")).toHaveCount(1);
});
