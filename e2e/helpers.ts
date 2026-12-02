import { expect, type Page } from "@playwright/test";

/**
 * E2's manual-entry toggle can disappear mid-click: a camera-error auto-expand
 * (no real camera in the test browser) can flip manualExpanded to true around
 * the same time a test clicks the toggle itself, detaching it. Poll instead
 * of a single check-then-click.
 */
export async function openManualEntry(page: Page) {
  await expect(
    page.getByText("Scan a scenario card or a lens card"),
  ).toBeVisible();
  const codeInput = page.getByLabel("Scenario code");
  const manualToggle = page.getByRole("button", {
    name: "Can't scan? Enter the code",
  });

  await expect(async () => {
    if (await codeInput.isVisible()) return;
    await manualToggle.click({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });

  await expect(codeInput).toBeVisible();
}
