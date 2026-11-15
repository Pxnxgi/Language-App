import { expect, test } from "@playwright/test";
import { answerAll, db, magicLinkSignIn } from "./helpers";

test("home page loads and protected pages redirect to sign-in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "LinguaQuest" })).toBeVisible();
  await page.goto("/map");
  await expect(page).toHaveURL(/\/signin/);
});

test("sign up → map → lesson → mastery ≥90% → cosmetic in wardrobe and on player card", async ({ page }) => {
  test.setTimeout(240_000);
  const email = `new-${Date.now()}@linguaquest.test`;
  await magicLinkSignIn(page, email);
  await expect(page).toHaveURL(/\/map/);

  // No onboarding: the 3D world opens straight away; the directory finds any topic
  await page.getByTestId("directory-toggle").click();
  await page.getByTestId("directory-search").fill("greet");
  await expect(page.getByTestId("dir-topic-es-greetings")).toHaveAttribute("data-state", "AVAILABLE");
  // free roam: advanced topics are open too
  await page.getByTestId("directory-search").fill("");
  await expect(page.getByTestId("dir-topic-es-culture")).toHaveAttribute("data-state", "AVAILABLE");
  await page.getByTestId("dir-location-plaza").click();
  await expect(page.getByTestId("location-panel")).toContainText("Plaza Mayor");
  await page.getByTestId("open-topic-es-greetings").click();
  await page.waitForURL(/\/topic\/es-greetings/);

  // Topic → first lesson
  await expect(page.getByRole("heading", { name: "Learning Tips" })).toBeVisible();
  await page.getByTestId("lesson-es-greetings-L1").click();
  await answerAll(page);
  await expect(page.getByTestId("lesson-complete")).toBeVisible();
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page.getByTestId("lesson-es-greetings-L1").locator(".sr-only")).toHaveText("completed");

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

  // Map directory shows the topic as mastered
  await page.goto("/map");
  await page.getByTestId("directory-toggle").click();
  await expect(page.getByTestId("dir-topic-es-greetings")).toHaveAttribute("data-state", "MASTERED");

  // Plaza player card (seen by another user)
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  await page.goto(`/player/${user.id}`);
  await expect(page.getByTestId("card-cosmetic-cos-es-greetings")).toBeVisible();
  await page.goto("/plaza?tab=players");
  await expect(page.getByTestId(`player-${user.id}`)).toBeVisible();
});
