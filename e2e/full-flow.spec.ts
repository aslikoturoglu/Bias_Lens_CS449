import path from "node:path";
import { expect, test } from "@playwright/test";
import { acceptConsent, openManualEntry, startDemo } from "./helpers.ts";

test("full card flow via manual entry: scan, lens, mark, revise, compare, done", async ({
  page,
}, testInfo) => {
  const screenshotDir = path.join("docs", "screenshots", testInfo.project.name);

  async function snap(name: string) {
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `horizontal overflow on ${name}`).toBeLessThanOrEqual(1);
    await page.screenshot({
      path: path.join(screenshotDir, `${name}.png`),
      fullPage: true,
    });
  }

  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Bias Lens" })).toBeVisible();
  await expect(page.getByText(/Continue a participant/)).toBeVisible();
  await snap("home");

  await page.getByRole("link", { name: "Start new participant" }).click();
  await expect(page.getByLabel("Participant ID")).toHaveValue("P001");
  await page.getByLabel("Full name").fill("Playwright Flow");
  await acceptConsent(page);
  await snap("register");

  await startDemo(page);
  await openManualEntry(page);
  await page.getByLabel("Scenario code").fill("S01");
  await snap("e2-scan");
  await page.getByRole("button", { name: "Go" }).click();

  await expect(
    page.getByRole("heading", { name: "A day at the hospital" }),
  ).toBeVisible();
  await snap("e3-lens");
  await page.getByRole("button", { name: /Stereotype/ }).click();

  await expect(
    page.getByRole("heading", { name: "Tap the problematic sentence(s)" }),
  ).toBeVisible();
  await page.locator("button[aria-pressed]").first().click();
  await snap("e4-mark");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(
    page.getByRole("heading", {
      name: "How would you ask the AI to fix this text?",
    }),
  ).toBeVisible();
  await page
    .getByPlaceholder(/Write it in your own words/)
    .fill("Do not tie gender to occupation.");
  await snap("e5-revise");
  await page.getByRole("button", { name: "Request revision" }).click();

  await expect(page.getByText("Your request")).toBeVisible();
  await snap("e6-compare");
  await page.getByRole("button", { name: "Complete card" }).click();

  await expect(page.getByText("Put the card in the Done box.")).toBeVisible();
  await snap("e7-done");
  await page.getByRole("button", { name: "Next card" }).click();

  await expect(
    page.getByText("Scan a scenario card or a lens card"),
  ).toBeVisible();
  await snap("e2-after-first-card");
});
