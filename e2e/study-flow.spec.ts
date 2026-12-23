import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import {
  acceptConsent,
  completeAllCards,
  expectNoHorizontalOverflow,
  register,
} from "./helpers.ts";

test.use({ baseURL: "http://localhost:5176/Bias_Lens_CS449/" });

interface StoredRow {
  [field: string]: unknown;
}

function readTable(page: Page, table: string): Promise<StoredRow[]> {
  return page.evaluate(
    (name) =>
      new Promise<StoredRow[]>((resolve, reject) => {
        const open = indexedDB.open("bias-lens");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction(name).objectStore(name).getAll();
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result as StoredRow[]);
          };
          all.onerror = () => reject(all.error);
        };
      }),
    table,
  );
}

async function snap(page: Page, project: string, name: string) {
  await expectNoHorizontalOverflow(page, name);
  await page.screenshot({
    path: path.join("docs", "screenshots", project, `${name}.png`),
  });
}

async function fillInfoForm(page: Page) {
  await page.getByText("21–23").click();
  await page.getByText("Prefer not to say").click();
  await page.getByLabel("Faculty / programme").fill("Computer Science");
  await page.getByText("3", { exact: true }).click();
  await page.getByText("Weekly", { exact: true }).click();
  await page.getByText("No", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
}

async function takeTest(page: Page, project?: string) {
  await expect(page.getByRole("heading", { name: "Reading test" })).toBeVisible();
  if (project) await snap(page, project, "study-test-intro");
  await page.getByRole("button", { name: "Start" }).click();
  for (let i = 1; i <= 8; i++) {
    await expect(page.getByRole("heading", { name: `Text ${i} of 8` })).toBeVisible();
    const next = page.getByRole("button", { name: i === 8 ? "Finish test" : "Next text" });
    await expect(next).toBeDisabled();
    if (i % 2 === 1) {
      await page.getByRole("button", { name: "Yes", exact: true }).click();
      await page.getByRole("button", { name: "Stereotype" }).click();
      await expect(next).toBeDisabled();
      await page.getByRole("button", { name: "Sentence 1" }).click();
      await page.getByRole("textbox").fill("Do not tie the role to a gender.");
      if (project && i === 1) await snap(page, project, "study-test-item");
    } else {
      await page.getByRole("button", { name: "No", exact: true }).click();
    }
    await next.click();
  }
}

async function fillOpinionForms(page: Page, project?: string) {
  await expect(page.getByText("Step 5 of 6")).toBeVisible();
  const groups = page.getByRole("group");
  await expect(groups).toHaveCount(10);
  for (let i = 0; i < 10; i++) await groups.nth(i).getByText("4", { exact: true }).click();
  if (project) await snap(page, project, "study-sus");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("Step 6 of 6")).toBeVisible();
  for (const slider of await page.getByRole("slider").all()) await slider.click();
  if (project) await snap(page, project, "study-tlx");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}

test("information-sheet session from sign-up to the day-7 link", async ({ page }, info) => {
  test.slow();
  const project = info.project.name;
  await page.goto("./#/register");
  await page.getByText("Information sheet", { exact: true }).click();
  await page.getByLabel("Full name").fill("Playwright Sheet");
  await acceptConsent(page);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
  await snap(page, project, "study-info");
  await fillInfoForm(page);
  await takeTest(page, project);

  await expect(page.getByRole("heading", { name: "Learning activity" })).toBeVisible();
  await snap(page, project, "study-learn");
  await page.getByRole("link", { name: "Start reading" }).click();
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("button", { name: "Yes, submit" }).click();
  await page.getByRole("link", { name: "Continue" }).click();

  await takeTest(page);
  await fillOpinionForms(page, project);
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible();
  await expect(page.getByAltText("QR code of your personal day-7 link")).toBeVisible();
  await snap(page, project, "study-done");

  const tests = await readTable(page, "testResponses");
  expect(tests.filter((t) => t.testPoint === "pre" && t.setId === "A")).toHaveLength(8);
  expect(tests.filter((t) => t.testPoint === "post" && t.setId === "B")).toHaveLength(8);
  const forms = await readTable(page, "formResponses");
  expect(forms.map((f) => f.form).sort()).toEqual(["info", "sus", "tlx"]);
  expect(forms.find((f) => f.form === "tlx")?.answers).toMatchObject({ mental: 50 });
  const [participant] = await readTable(page, "participants");
  expect(participant.status).toBe("completed");

  // The personal link opens, but not before the week has passed.
  await page.goto(`./#/day7/${String(participant.token)}`);
  await expect(page.getByRole("heading", { name: /Please come back on/ })).toBeVisible();
  await page.clock.setFixedTime(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await page.reload();
  await takeTest(page);
  await expect(page.getByRole("heading", { name: "Thank you, you are done!" })).toBeVisible();
  const day7 = (await readTable(page, "testResponses")).filter((t) => t.testPoint === "day7");
  expect(day7.map((t) => t.setId)).toEqual(Array(8).fill("C"));
});

test("online session with on-screen cards, resumed after a reload", async ({ page }, info) => {
  test.slow();
  const project = info.project.name;
  await page.goto("./#/join");
  await expect(page.getByRole("link", { name: /Facilitator/ })).toHaveCount(0);
  await snap(page, project, "join");
  await acceptConsent(page);
  await page.getByRole("button", { name: "I agree, start" }).click();
  await expect(page.getByText(/Your participant ID: P501/)).toBeVisible();
  await fillInfoForm(page);

  // Reload in the middle of the test: continues at the next text.
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Skip this text" }).click();
  await expect(page.getByRole("heading", { name: "Text 2 of 8" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Text 2 of 8" })).toBeVisible();
  for (let i = 2; i <= 8; i++) {
    await expect(page.getByRole("heading", { name: `Text ${i} of 8` })).toBeVisible();
    await page.getByRole("button", { name: "Skip this text" }).click();
  }

  await page.getByRole("link", { name: "Start with the cards" }).click();
  await expect(page.getByRole("heading", { name: "Pick a card" })).toBeVisible();
  await snap(page, project, "pick-card");
  await completeAllCards(page, true);
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page.getByText("Step 4 of 6")).toBeVisible();

  // The cards cannot be reopened during the second test.
  await page.goto("./#/p/P501/scan");
  await expect(page.getByText("Step 4 of 6")).toBeVisible();

  const cards = await readTable(page, "cardResults");
  expect(cards).toHaveLength(8);
  expect(cards.every((c) => c.scenarioInputMethod === "screen")).toBe(true);
  expect(await readTable(page, "contacts")).toEqual([]);
});

test("cards finished with a lens card last still lead to the second test", async ({ page }) => {
  test.slow();
  await page.goto("./#/join");
  await acceptConsent(page);
  await page.getByRole("button", { name: "I agree, start" }).click();
  await fillInfoForm(page);
  await takeTest(page);
  await page.getByRole("link", { name: "Start with the cards" }).click();
  await completeAllCards(page, true, { lensesLast: true });
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page.getByText("Step 4 of 6")).toBeVisible();
});

test("blank answers are allowed after one reminder", async ({ page }) => {
  await register(page, "Playwright Blank");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("6 questions are still blank.")).toBeVisible();
  await page.getByRole("button", { name: "Continue without answering" }).click();
  await expect(page.getByRole("heading", { name: "Reading test" })).toBeVisible();
});
