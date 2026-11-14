import { expect, test } from "@playwright/test";
import { answerAll, db, magicLinkSignIn } from "./helpers";

test("home page loads and protected pages redirect to sign-in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "LinguaQuest" })).toBeVisible();
  await page.goto("/map");
  await expect(page).toHaveURL(/\/signin/);
});

test("sign up → onboarding → lesson → mastery ≥90% → cosmetic in wardrobe and on player card", async ({ page }) => {
  test.setTimeout(240_000);
  const email = `new-${Date.now()}@linguaquest.test`;
  await magicLinkSignIn(page, email);
  await expect(page).toHaveURL(/\/onboarding/);

  // Onboarding: language → start from zero → chibi
  await page.getByRole("button", { name: /Spanish/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /Start from zero/ }).click();
  await page.getByRole("button", { name: "Hair bob" }).click();
  await page.getByLabel("Display name").fill("Quester");
  await page.getByLabel(/Birth year/).fill("2000");
  await page.getByRole("button", { name: "Start exploring" }).click();
  await page.waitForURL(/\/map/);
  await expect(page.getByTestId("node-es-greetings")).toBeVisible();

  // Topic → first lesson
  await page.goto("/topic/es-greetings");
  await expect(page.getByRole("heading", { name: "Learning Tips" })).toBeVisible();
  await page.getByTestId("lesson-es-greetings-L1").click();
  await answerAll(page);
  await expect(page.getByTestId("lesson-complete")).toBeVisible();
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page.getByTestId("lesson-es-greetings-L1")).toContainText("✅");

  // Mastery Quiz, all correct
  await page.getByTestId("start-mastery").click();
  await page.waitForURL(/\/mastery\/[^/]+$/);
  await expect(page.getByTestId("lives")).toBeVisible();
  await answerAll(page);
  await page.waitForURL(/\/result/);
  await expect(page.getByTestId("quiz-result")).toHaveAttribute("data-tier", "MASTERED");

  // Cosmetic unlock animation → equip
  await expect(page.getByTestId("unlock-overlay")).toBeVisible();
  await expect(page.getByTestId("unlock-overlay")).toContainText("Sunrise Headband");
  await page.getByTestId("equip-now").click();
  await expect(page.getByTestId("equip-now")).toHaveText(/Equipped/);

  // Wardrobe
  await page.goto("/avatar");
  const item = page.getByTestId("cosmetic-cos-es-greetings");
  await expect(item).toHaveAttribute("data-owned", "true");
  await expect(item.getByRole("button", { name: "Equipped" })).toBeVisible();

  // Map shows the node as mastered and the next topic unlocked
  await page.goto("/map");
  await expect(page.getByTestId("node-es-greetings")).toHaveAttribute("data-state", "MASTERED");
  await expect(page.getByTestId("node-es-fruits")).toHaveAttribute("data-state", "AVAILABLE");

  // Plaza player card (seen by another user)
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  await page.goto(`/player/${user.id}`);
  await expect(page.getByTestId("card-cosmetic-cos-es-greetings")).toBeVisible();
  await page.goto("/plaza?tab=players");
  await expect(page.getByTestId(`player-${user.id}`)).toBeVisible();
});
