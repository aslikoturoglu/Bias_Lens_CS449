import path from "node:path";
import { expect, test } from "@playwright/test";

const DONE_MESSAGE =
  "Put the lens card back on the table — you will use it again for the scenario cards.";

test("lens challenge via manual code L1 updates both progress counters, no horizontal overflow at any viewport", async ({
  page,
}, testInfo) => {
  const screenshotDir = path.join("docs", "screenshots", testInfo.project.name);

  async function assertNoHorizontalOverflow(label: string) {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `horizontal overflow on ${label}`).toBeLessThanOrEqual(1);
  }

  await page.goto("./");
  await assertNoHorizontalOverflow("home");

  await page.getByRole("link", { name: "Start new participant" }).click();

  const participantIdInput = page.getByLabel("Participant ID");
  await expect(participantIdInput).toHaveValue("P001");
  await page.getByLabel("Full name").fill("Playwright Tester");
  for (const label of [
    "I am 18 or older.",
    "I understand that participation is voluntary and that I can leave at any time.",
    "I agree that my anonymous answers may be reported in aggregate.",
  ]) {
    await page.getByLabel(label, { exact: false }).click();
  }
  await page
    .getByLabel(/I have read and understood the information/)
    .click();
  await assertNoHorizontalOverflow("register");
  await page.getByRole("button", { name: "Start" }).click();

  await expect(
    page.getByText("Scan a scenario card or a lens card"),
  ).toBeVisible();

  const codeInput = page.getByLabel("Scenario code");
  const manualToggle = page.getByRole("button", {
    name: "Can't scan? Enter the code",
  });
  await expect(codeInput.or(manualToggle)).toBeVisible({ timeout: 15_000 });
  if (await manualToggle.isVisible()) {
    await manualToggle.click();
  }
  await expect(codeInput).toBeVisible();
  await assertNoHorizontalOverflow("scan-manual-entry");
  await page.screenshot({
    path: path.join(screenshotDir, "e2-scan-manual-entry.png"),
    fullPage: true,
  });

  await codeInput.fill("L1");
  await page.getByRole("button", { name: "Go" }).click();

  await expect(
    page.getByText(
      "Which of these AI texts squeezes a group into a single mould?",
    ),
  ).toBeVisible();
  await assertNoHorizontalOverflow("lens-challenge-question");
  await page.screenshot({
    path: path.join(screenshotDir, "lens-challenge-question.png"),
    fullPage: true,
  });

  await page.locator("button[aria-pressed]").first().click();
  await page.getByRole("button", { name: "Check" }).click();

  await expect(
    page.getByRole("button", { name: "Complete lens" }),
  ).toBeVisible();
  await assertNoHorizontalOverflow("lens-challenge-result");
  await page.screenshot({
    path: path.join(screenshotDir, "lens-challenge-result.png"),
    fullPage: true,
  });

  await page.getByRole("button", { name: "Complete lens" }).click();

  await expect(page.getByText(DONE_MESSAGE)).toBeVisible();
  await assertNoHorizontalOverflow("lens-challenge-done");
  await page.screenshot({
    path: path.join(screenshotDir, "lens-challenge-done.png"),
    fullPage: true,
  });

  await page.getByRole("link", { name: "Scan next card" }).click();

  await expect(page.getByText("Scenarios: 0/8")).toBeVisible();
  await expect(page.getByText("Bias lenses: 1/4")).toBeVisible();
  await expect(
    page.locator('[aria-label="Scenarios completed: 0 of 8"]'),
  ).toBeAttached();
  await expect(
    page.locator('[aria-label="Bias lenses completed: 1 of 4"]'),
  ).toBeAttached();
  await assertNoHorizontalOverflow("scan-after-lens-complete");
  await page.screenshot({
    path: path.join(screenshotDir, "e2-counters-updated.png"),
    fullPage: true,
  });
});
