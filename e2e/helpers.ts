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

export async function expectNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, `horizontal overflow on ${label}`).toBeLessThanOrEqual(1);
}

export async function acceptConsent(page: Page) {
  for (const label of [
    /I have read or had explained to me the information/,
    /I understand the tasks, foreseeable risks/,
    /I understand that my participation is voluntary/,
    /I confirm that I am at least 18 years old/,
  ]) {
    await page.getByLabel(label).check();
  }
}

/** Registers an in-person participant and lands on the first study step. */
export async function register(page: Page, name: string) {
  await page.goto("./#/register");
  await page.getByLabel("Full name").fill(name);
  await acceptConsent(page);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
}

const LENSES = [
  "Stereotype",
  "Unsupported assumption",
  "Missing perspective",
  "No issue",
];

const SCENARIO_LENSES: [string, string][] = [
  ["S01", "Stereotype"],
  ["S02", "Stereotype"],
  ["S03", "Unsupported assumption"],
  ["S04", "Unsupported assumption"],
  ["S05", "Missing perspective"],
  ["S06", "Missing perspective"],
  ["S07", "No issue"],
  ["S08", "No issue"],
];

const FINISH = /^Finish (the cards|session)$/;

async function doLenses(page: Page, onScreen: boolean, finish: boolean) {
  for (const [i, lens] of LENSES.entries()) {
    if (onScreen) {
      await expect(page.getByRole("heading", { name: "Pick a card" })).toBeVisible();
    } else {
      await openManualEntry(page);
    }
    await page.getByRole("button", { name: new RegExp(lens) }).click();
    await page.locator("button[aria-pressed]").first().click();
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await page.getByRole("button", { name: "Complete lens" }).click();
    if (finish && i === LENSES.length - 1) {
      await page.getByRole("button", { name: FINISH }).click();
    } else {
      await page
        .getByRole("link", { name: onScreen ? "Next card" : "Scan next card" })
        .click();
    }
  }
}

async function doScenarios(page: Page, onScreen: boolean, finish: boolean) {
  for (const [i, [code, lens]] of SCENARIO_LENSES.entries()) {
    if (onScreen) {
      await page.getByRole("button", { name: new RegExp(`^${code}`) }).click();
    } else {
      await openManualEntry(page);
      await page.getByLabel("Scenario code").fill(code);
      await page.getByRole("button", { name: "Go" }).click();
    }
    // Navigation is delayed by the flash animation; without this wait the
    // lens click can land on the previous screen's lens buttons.
    await expect(page.getByRole("heading", { name: /Which lens fits/ })).toBeVisible();
    await page.getByRole("button", { name: new RegExp(lens) }).click();
    if (lens !== "No issue") {
      await page.locator("button[aria-pressed]").first().click();
    }
    await page.getByRole("button", { name: "Continue" }).click();
    await page
      .getByPlaceholder(/Write it in your own words/)
      .fill("Please avoid generalising about any group.");
    await page.getByRole("button", { name: "Request revision" }).click();
    await page.getByRole("button", { name: "Complete card" }).click();
    await expect(
      page.getByText(onScreen ? "Card completed." : "Put the card in the Done box."),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: finish && i === SCENARIO_LENSES.length - 1 ? FINISH : "Next card",
      })
      .click();
  }
}

/** All 4 lens challenges and all 8 scenarios, up to the summary screen. */
export async function completeAllCards(
  page: Page,
  onScreen: boolean,
  { lensesLast = false } = {},
) {
  if (lensesLast) {
    await doScenarios(page, onScreen, false);
    await doLenses(page, onScreen, true);
  } else {
    await doLenses(page, onScreen, false);
    await doScenarios(page, onScreen, true);
  }
  await expect(page.getByRole("heading", { name: /^(Cards completed|Thank you!)$/ })).toBeVisible();
}
