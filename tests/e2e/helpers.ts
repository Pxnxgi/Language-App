import { expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

export const db = new PrismaClient({ datasources: { db: { url: "file:./e2e.db" } } });

export async function demoLogin(page: Page, label: "Learner" | "Admin" | "Mia (friend)" | "Under-13") {
  await page.goto("/signin");
  await page.getByRole("button", { name: label, exact: true }).click();
  await page.waitForURL(/\/(map|onboarding)/);
}

/** Sign up through the real magic-link flow (link shown on screen in dev mode). */
export async function magicLinkSignIn(page: Page, email: string) {
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await page.getByTestId("magic-link").click();
  await page.waitForURL(/\/(map|onboarding)/);
}

function parse(s: string | null): string[] {
  try {
    return JSON.parse(s ?? "[]");
  } catch {
    return [];
  }
}

function tokens(t: string): string[] {
  return t.replace(/[¿?¡!.,。、]/g, " ").split(/\s+/).filter(Boolean);
}

/**
 * Answer the exercise currently on screen. `correct=false` deliberately gives
 * a wrong answer (for typed exercises) so we can test failure paths.
 */
export async function answerCurrent(page: Page, opts: { correct?: boolean; freeText?: string } = {}) {
  const wrap = page.locator("[data-exercise-id]");
  await expect(wrap).toBeVisible();
  const id = (await wrap.getAttribute("data-exercise-id"))!;
  const e = await db.exercise.findUniqueOrThrow({ where: { id } });
  const answers = parse(e.answers);
  const good = opts.correct !== false;
  switch (e.type) {
    case "PICTURE_SELECT":
    case "LISTEN_TAP":
    case "MISSING_WORD": {
      const opts2 = await page.getByRole("radio").allTextContents();
      const pick = good ? answers[0] : opts2.find((o) => o.trim() !== answers[0])!;
      await page.getByRole("radio", { name: pick, exact: true }).click();
      break;
    }
    case "CHARACTER_DRILL": {
      if ((await page.getByRole("radio").count()) > 0) await page.getByRole("radio", { name: answers[0], exact: true }).click();
      else await page.getByTestId("answer-input").fill(good ? answers[0] : "zzz");
      break;
    }
    case "TAP_PAIRS": {
      for (const [a, b] of JSON.parse(e.pairs ?? "[]") as [string, string][]) {
        await page.locator(`[data-pair-left="${a}"]`).click();
        await page.locator(`[data-pair-right="${b}"]`).click();
      }
      break;
    }
    case "WORD_BANK": {
      const tiles = parse(e.distractors);
      // pick tiles matching the canonical answer's tokens (Japanese answers have no spaces → greedy match)
      let remaining = answers[0].replace(/[¿?¡!.,。、]/g, "");
      const seq: string[] = [];
      if (/\s/.test(answers[0])) seq.push(...tokens(answers[0]));
      else {
        while (remaining.length) {
          const t = tiles.filter((x) => remaining.startsWith(x)).sort((a, b) => b.length - a.length)[0];
          if (!t) break;
          seq.push(t);
          remaining = remaining.slice(t.length);
        }
      }
      if (!good) seq.reverse();
      for (const t of seq) await page.locator(`[aria-label="Word bank"] [data-tile="${t}"]:not([disabled])`).first().click();
      break;
    }
    case "TYPE_TRANSLATION":
    case "SPEAK":
      await page.getByTestId("answer-input").fill(good ? answers[0] : "definitely wrong");
      break;
    case "WRITE":
    case "SUMMARIZE":
      await page.getByTestId("free-text").fill(opts.freeText ?? "Hola, me llamo Ana. La manzana es roja.");
      break;
  }
  await page.getByTestId("check").click();
  await expect(page.getByTestId("verdict")).toBeVisible();
  return e;
}

export async function answerAll(page: Page, opts: { wrongFirst?: number } = {}) {
  let n = 0;
  for (;;) {
    await answerCurrent(page, { correct: n >= (opts.wrongFirst ?? 0) });
    n++;
    const btn = page.getByTestId("continue");
    const label = (await btn.textContent()) ?? "";
    await btn.click();
    if (/Finish|See results/.test(label)) break;
  }
}
