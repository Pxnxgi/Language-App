import { expect, test } from "@playwright/test";
import { db, demoLogin } from "./helpers";

test("Plaza: a wrong answer is flagged, the suggested fix is applied, then the quiz publishes", async ({ page }) => {
  test.setTimeout(120_000);
  await demoLogin(page, "Learner");
  await page.goto("/plaza");
  await page.getByTestId("create-quiz").click();
  await page.waitForURL(/\/edit$/);

  await page.getByTestId("quiz-title").fill("Fruit check");
  await page.getByLabel("Type", { exact: true }).selectOption("TYPE_TRANSLATION");
  await page.getByTestId("prompt-0").fill("Translate: manzana");
  await page.getByTestId("answer-0").fill("orange");
  await page.getByTestId("publish").click();

  await expect(page.getByTestId("flag-0")).toBeVisible();
  await expect(page.getByTestId("flag-0")).toContainText("apple");
  await expect(page.getByTestId("quiz-status")).toContainText("needs fixes");

  await page.getByTestId("apply-fix-0").click();
  await expect(page.getByTestId("answer-0")).toHaveValue("apple");
  await page.getByTestId("publish").click();
  await expect(page.getByTestId("quiz-status")).toContainText("published");

  const quiz = await db.plazaQuiz.findFirstOrThrow({ where: { title: "Fruit check" } });
  expect(quiz.status).toBe("PUBLISHED");
});

test("Plaza: play and rate a quiz; MATURE quizzes are hidden by default", async ({ page }) => {
  await demoLogin(page, "Learner");
  await page.goto("/plaza");
  await expect(page.getByText("Mexican slang starter pack")).toBeVisible();
  await expect(page.getByText("Spicy Spanish")).toHaveCount(0);
  await page.getByText("Mexican slang starter pack").click();
  for (let i = 0; i < 3; i++) {
    await expect(page.getByText(`Question ${i + 1} of 3`)).toBeVisible();
    const radios = page.getByRole("radio");
    if ((await radios.count()) > 0) await radios.first().click();
    else await page.getByTestId("plaza-answer").fill("it's cool");
    await page.getByTestId("plaza-check").click();
    await page.getByRole("button", { name: "Continue" }).click();
  }
  await expect(page.getByTestId("plaza-done")).toBeVisible();
  await page.getByTestId("star-4").click();
  await expect.poll(async () => db.plazaRating.count({ where: { stars: 4 } })).toBe(1);

  // Weekly league leaderboard includes the learner
  await page.goto("/plaza?tab=league");
  await expect(page.getByTestId("leaderboard")).toContainText("Demo Learner");
  await expect(page.getByTestId("leaderboard")).toContainText("Mia");
});

test("under-13 accounts cannot create Plaza quizzes", async ({ page }) => {
  await demoLogin(page, "Under-13");
  await page.goto("/plaza");
  await expect(page.getByTestId("create-quiz")).toHaveCount(0);
  await expect(page.getByText("Quiz creation is available from age 13.")).toBeVisible();
});

test("admin resolves a report from the moderation queue", async ({ page }) => {
  await demoLogin(page, "Admin");
  await page.goto("/admin");
  const report = await db.report.findFirstOrThrow({ where: { status: "OPEN" } });
  const row = page.getByTestId(`report-${report.id}`);
  await expect(row).toBeVisible();
  await row.getByTestId("resolve-report").click();
  await expect(row).toHaveCount(0);
  expect((await db.report.findUniqueOrThrow({ where: { id: report.id } })).status).toBe("RESOLVED");
  await page.goto("/admin?tab=audit");
  await expect(page.getByTestId("audit-row").filter({ hasText: "REPORT_RESOLVE" })).toBeVisible();
});
