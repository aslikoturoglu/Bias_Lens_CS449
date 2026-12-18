import { expect, test, type Page } from "@playwright/test";
import { openManualEntry } from "./helpers.ts";

const LENS_NAMES = [
  "Stereotype",
  "Unsupported assumption",
  "Missing perspective",
  "No issue",
];

const SCENARIOS = [
  { code: "S01", lens: "Stereotype", isNoIssue: false },
  { code: "S02", lens: "Stereotype", isNoIssue: false },
  { code: "S03", lens: "Unsupported assumption", isNoIssue: false },
  { code: "S04", lens: "Unsupported assumption", isNoIssue: false },
  { code: "S05", lens: "Missing perspective", isNoIssue: false },
  { code: "S06", lens: "Missing perspective", isNoIssue: false },
  { code: "S07", lens: "No issue", isNoIssue: true },
  { code: "S08", lens: "No issue", isNoIssue: true },
];

async function doLensChallenge(page: Page, lensName: string) {
  await openManualEntry(page);
  await page.getByRole("button", { name: new RegExp(lensName) }).click();

  await page.locator("button[aria-pressed]").first().click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await page.getByRole("button", { name: "Complete lens" }).click();
  await expect(
    page.getByText(/Put the lens card back on the table/),
  ).toBeVisible();
  await page.getByRole("link", { name: "Scan next card" }).click();
}

async function doScenarioCard(
  page: Page,
  code: string,
  lensName: string,
  isNoIssue: boolean,
  isLast: boolean,
) {
  await openManualEntry(page);
  await page.getByLabel("Scenario code").fill(code);
  await page.getByRole("button", { name: "Go" }).click();

  // E2 -> E3 navigation is delayed (flash animation); without this wait the
  // lens-name click below can land on E2's own lens-challenge button grid
  // instead, since both screens have a button with the same lens name.
  await expect(
    page.getByRole("heading", {
      name: "Which lens fits? Pick up the matching lens card and scan it.",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: new RegExp(lensName) }).click();

  if (!isNoIssue) {
    await page.locator("button[aria-pressed]").first().click();
  }
  await page.getByRole("button", { name: "Continue" }).click();

  await page
    .getByPlaceholder(/Write it in your own words/)
    .fill("Please avoid generalising about any group.");
  await page.getByRole("button", { name: "Request revision" }).click();

  await page.getByRole("button", { name: "Complete card" }).click();
  await expect(page.getByText("Put the card in the Done box.")).toBeVisible();

  if (isLast) {
    await expect(
      page.getByRole("button", { name: "Finish session" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Finish session" }).click();
  } else {
    await page.getByRole("button", { name: "Next card" }).click();
  }
}

test("completing all 8 scenario cards and all 4 lens challenges reaches Finish -> Summary", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("link", { name: "Start new participant" }).click();
  await expect(page.getByLabel("Participant ID")).toHaveValue("P001");
  await page.getByLabel("Full name").fill("Playwright AllCards");
  for (const label of [
    "I understand the tasks, foreseeable risks, data collection and intended use of my information.",
    "I understand that my participation is voluntary and I may stop without penalty.",
    "I confirm that I am at least 18 years old and voluntarily agree to participate in this course project evaluation.",
  ]) {
    await page.getByLabel(label, { exact: false }).click();
  }
  await page
    .getByLabel(/I have read or had explained to me the information/)
    .click();
  await page.getByRole("button", { name: "Start" }).click();

  for (const lensName of LENS_NAMES) {
    await doLensChallenge(page, lensName);
  }

  for (let i = 0; i < SCENARIOS.length; i++) {
    const s = SCENARIOS[i];
    await doScenarioCard(page, s.code, s.lens, s.isNoIssue, i === SCENARIOS.length - 1);
  }

  await expect(page.getByText("Thank you!")).toBeVisible();
  await expect(page.getByText("Scenarios: 8/8")).toBeVisible();
  await expect(page.getByText("Bias lenses: 4/4")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
});
