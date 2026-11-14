import { expect, test } from "@playwright/test";
import { answerAll, db, demoLogin } from "./helpers";

test("failed quiz items show only the correct answer; no AI request until 'Explain this' is tapped", async ({ page }) => {
  test.setTimeout(180_000);
  const aiCalls: string[] = [];
  page.on("request", (r) => {
    if (/\/api\/(explain|feedback|tutor)/.test(r.url())) aiCalls.push(r.url());
  });

  await demoLogin(page, "Learner");
  await page.goto("/topic/es-colors");
  await page.getByTestId("start-mastery").click();
  await page.waitForURL(/\/mastery\/[^/]+$/);
  // first answer wrong, rest right
  await answerAll(page, { wrongFirst: 1 });
  await page.waitForURL(/\/result/);

  const wrong = page.locator('[data-testid="answer-row"][data-correct="false"]').first();
  await expect(wrong).toContainText("Correct answer:");
  await expect(page.getByTestId("explanation")).toHaveCount(0);
  expect(aiCalls).toEqual([]);

  // History screen: same default
  await page.goto("/history");
  const hist = page.locator('[data-testid="answer-row"][data-correct="false"]').first();
  await expect(hist).toContainText("Correct answer:");
  await expect(page.getByTestId("explanation")).toHaveCount(0);
  expect(aiCalls).toEqual([]);

  // Tap → exactly one explain request, explanation appears and is stored
  await hist.getByTestId("explain-btn").click();
  await expect(page.getByTestId("explanation")).toBeVisible();
  expect(aiCalls.filter((u) => u.includes("/api/explain"))).toHaveLength(1);
  const stored = await db.attemptAnswer.count({ where: { explanation: { not: null } } });
  expect(stored).toBeGreaterThan(0);
});

test("SUMMARIZE: Get feedback underlines a word-order and an agreement error, then shows in common mistakes", async ({ page }) => {
  test.setTimeout(120_000);
  await demoLogin(page, "Learner");
  await page.goto("/lesson/es-fruits-L3");
  await expect(page.locator('[data-type="SUMMARIZE"]')).toBeVisible();
  await expect(page.getByTestId("source-text")).toContainText("Sofía");
  await page.getByTestId("free-text").fill("Sofía compra fruta en el mercado. Las fresas son caro. Al final compra las verdes uvas.");
  await page.getByTestId("get-feedback").click();

  const panel = page.getByTestId("feedback-panel");
  await expect(panel).toBeVisible();
  const grammar = panel.locator('[data-category="GRAMMAR"][data-subcategory="agreement"]');
  const order = panel.locator('[data-category="SEQUENCING"][data-subcategory="adjective_placement"]');
  await expect(grammar).toHaveText("caro");
  await expect(order).toHaveText("verdes uvas");

  await grammar.click();
  await expect(page.getByTestId("issue-card")).toContainText("caras");
  await expect(page.getByTestId("learn-more")).toHaveAttribute("href", /\/topic\/es-fruits#tip-es-fruits-tip/);
  await order.click();
  await expect(page.getByTestId("learn-more")).toHaveAttribute("href", /\/topic\/es-colors#tip-es-colors-tip/);

  await page.getByRole("tab", { name: "Corrected" }).click();
  await expect(page.getByTestId("corrected-text")).toContainText("Las fresas son caras");
  await expect(page.getByTestId("corrected-text")).toContainText("las uvas verdes");

  await page.goto("/avatar");
  const mistakes = page.getByTestId("common-mistakes");
  await expect(mistakes.locator('[data-subcategory="agreement"]')).toBeVisible();
  await expect(mistakes.locator('[data-subcategory="adjective_placement"]')).toBeVisible();
});
