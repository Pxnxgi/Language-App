import { expect, test } from "@playwright/test";
import { magicLinkSignIn } from "./helpers";

test("header course flag: Learning menu, add a course, switch back; merged Tutor tab; Shop placeholder", async ({ page }) => {
  await magicLinkSignIn(page, `shell-${Date.now()}@linguaquest.test`);

  // No language-code text in the header: a round flag opens the Learning menu
  const toggle = page.getByTestId("course-menu-toggle");
  await expect(toggle).toHaveAccessibleName(/Learning Spanish/);
  await toggle.click();
  const menu = page.getByTestId("course-menu");
  await expect(menu).toContainText("Learning");
  await expect(menu.getByTestId("course-es")).toHaveAttribute("aria-current", "true");
  await expect(menu.getByTestId("course-ja")).toHaveCount(0);

  // Add course → catalog → add Japanese → its world map
  await menu.getByTestId("add-course").click();
  await page.waitForURL(/\/courses/);
  await expect(page.getByText("Coming soon")).toBeVisible();
  await page.getByTestId("add-ja").click();
  await page.waitForURL(/\/map/);
  await expect(page.getByTestId("course-menu-toggle")).toHaveAccessibleName(/Learning Japanese/);

  // Both courses now listed; switch back to Spanish
  await page.getByTestId("course-menu-toggle").click();
  await page.getByTestId("course-es").click();
  await expect(page.getByTestId("course-menu-toggle")).toHaveAccessibleName(/Learning Spanish/);

  // Coins sit in the header beside the streak
  await expect(page.getByTestId("coin-balance")).toHaveAccessibleName("0 coins");

  // Bottom nav, left to right: World, Tutor (covers Translate), Shop, Plaza, Profile
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText(["World", "Tutor", "Shop", "Plaza", "Profile"]);
  await expect(nav.getByRole("link", { name: "Profile" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Translate" })).toHaveCount(0);
  await nav.getByRole("link", { name: "Tutor" }).click();
  await page.getByTestId("assist-translate").click();
  await page.waitForURL(/\/translate/);
  await expect(nav.getByRole("link", { name: "Tutor" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Shop" }).click();
  await expect(page.getByTestId("shop-subscriptions")).toBeVisible();
  await expect(page.getByTestId("shop-passes")).toBeVisible();
  await expect(page.getByTestId("shop-currency")).toContainText("Coins");
  await expect(page.getByTestId("shop-balance")).toContainText("0");
});

test("clicking a selected map location again deselects it", async ({ page }) => {
  await magicLinkSignIn(page, `toggle-${Date.now()}@linguaquest.test`);
  const label = page.getByTestId("map-label-plaza");
  await expect(label).toBeVisible();
  await label.click();
  await expect(page.getByTestId("location-panel")).toBeVisible();
  await expect(label).toHaveAttribute("aria-pressed", "true");
  await label.click();
  await expect(page.getByTestId("location-panel")).toHaveCount(0);
  await expect(label).toHaveAttribute("aria-pressed", "false");
});

test("Chat: previous chats are kept per course and hidden in other languages", async ({ page }) => {
  await magicLinkSignIn(page, `chats-${Date.now()}@linguaquest.test`);
  await page.goto("/tutor");
  await expect(page.getByTestId("assist-tutor")).toHaveText("Chat");
  await expect(page.getByRole("heading", { name: /Tutor/ })).toHaveCount(0);

  // a Spanish chat
  await page.getByTestId("chat-input").fill("How do you say apple?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator('[data-role="assistant"]').last()).not.toHaveText("…");
  await page.getByTestId("chat-history-toggle").click();
  await expect(page.getByTestId("chat-history")).toContainText("How do you say apple?");

  // start another chat, then reopen the first from the list
  await page.getByTestId("new-chat").click();
  await page.waitForURL(/new=1/);
  await expect(page.locator('[data-role="user"]')).toHaveCount(0);
  await page.getByTestId("chat-history-toggle").click();
  await page.getByTestId("chat-history").getByText("How do you say apple?").click();
  await page.waitForURL(/thread=/);
  await expect(page.locator('[data-role="user"]').first()).toHaveText("How do you say apple?");

  // switch the course to Japanese: the Spanish chat is not listed or shown
  await page.goto("/courses");
  await page.getByTestId("add-ja").click();
  await page.waitForURL(/\/map/);
  await page.goto("/tutor");
  await expect(page.locator('[data-role="user"]')).toHaveCount(0);
  await page.getByTestId("chat-history-toggle").click();
  await expect(page.getByTestId("chat-history")).toContainText("No chats yet");
});

test("moving between sections slides in the direction of the tab", async ({ page }) => {
  await magicLinkSignIn(page, `slide-${Date.now()}@linguaquest.test`);
  await page.evaluate(() => {
    const w = window as unknown as { dirs: string[] };
    w.dirs = [];
    new MutationObserver(() => {
      const d = document.documentElement.dataset.navDir;
      if (d) w.dirs.push(d);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-nav-dir"] });
  });
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Shop" }).click();
  await page.waitForURL(/\/shop/);
  await nav.getByRole("link", { name: "Tutor" }).click();
  await page.waitForURL(/\/tutor/);
  await expect(page.getByTestId("chat-input")).toBeVisible();
  const dirs = await page.evaluate(() => (window as unknown as { dirs: string[] }).dirs);
  expect(dirs).toEqual(["forward", "back"]);
});
