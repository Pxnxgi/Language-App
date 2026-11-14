import { expect, test } from "@playwright/test";
import { db, demoLogin, magicLinkSignIn } from "./helpers";

test("SRS review session clears due cards", async ({ page }) => {
  await demoLogin(page, "Learner");
  await page.goto("/training");
  await page.getByTestId("review-link").click();
  await expect(page.getByTestId("flashcard")).toBeVisible();
  const total = Number((await page.getByText(/Card 1 of \d+/).textContent())!.match(/of (\d+)/)![1]);
  for (let i = 0; i < total; i++) {
    await expect(page.getByText(`Card ${i + 1} of ${total}`)).toBeVisible();
    await page.getByTestId("flashcard").click();
    await expect(page.getByTestId("flashcard-back")).toBeVisible();
    await page.getByTestId("grade-good").click();
  }
  await expect(page.getByTestId("review-done")).toContainText("Review complete");
  const user = await db.user.findUniqueOrThrow({ where: { email: "demo@linguaquest.test" } });
  expect(await db.srsCard.count({ where: { userId: user.id, dueAt: { lte: new Date() } } })).toBe(0);
});

test("Tutor replies (offline provider) and Translate saves a flashcard", async ({ page }) => {
  await demoLogin(page, "Learner");
  await page.goto("/tutor?new=1");
  await page.getByTestId("chat-input").fill("How do you say apple?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator('[data-role="assistant"]').last()).toContainText("manzana");

  await page.goto("/translate");
  await page.getByTestId("translate-input").fill("the apple");
  await page.getByTestId("translate-btn").click();
  await expect(page.getByTestId("translation")).toContainText("la manzana");
  await page.getByTestId("save-flashcard").click();
  await expect(page.getByTestId("save-flashcard")).toContainText("Saved");
});

test("profile: export data and delete account", async ({ page }) => {
  const email = `bye-${Date.now()}@linguaquest.test`;
  await magicLinkSignIn(page, email);
  await page.getByRole("button", { name: /Japanese/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /Start from zero/ }).click();
  await page.getByLabel("Display name").fill("Leaver");
  await page.getByLabel(/Birth year/).fill("1995");
  await page.getByRole("button", { name: "Start exploring" }).click();
  await page.waitForURL(/\/map/);

  await page.goto("/profile");
  const res = await page.request.get("/api/export");
  expect(res.ok()).toBe(true);
  const json = await res.json();
  expect(json.user.email).toBe(email);
  expect(json.user.profile.displayName).toBe("Leaver");

  await page.getByLabel(/Type/).fill("DELETE");
  await page.getByTestId("delete-account").click();
  await page.waitForURL((u) => u.pathname === "/");
  expect(await db.user.findUnique({ where: { email } })).toBeNull();
});

test("a missing page shows the friendly not-found state", async ({ page }) => {
  await page.goto("/this-does-not-exist");
  await expect(page.getByRole("heading", { name: /isn.t on the map/ })).toBeVisible();
});
