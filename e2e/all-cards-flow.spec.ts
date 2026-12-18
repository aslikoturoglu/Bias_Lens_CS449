import { expect, test } from "@playwright/test";
import { completeAllCards, expectNoHorizontalOverflow, startDemo } from "./helpers.ts";

test("completing all 8 scenario cards and all 4 lens challenges reaches the summary", async ({
  page,
}) => {
  test.slow();
  await startDemo(page);
  await completeAllCards(page, false);
  await expect(page.getByText("Scenarios: 8/8")).toBeVisible();
  await expect(page.getByText("Bias lenses: 4/4")).toBeVisible();
  await expectNoHorizontalOverflow(page, "summary");
});
