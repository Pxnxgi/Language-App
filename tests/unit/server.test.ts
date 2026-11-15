import { beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { seedDatabase, DEMO } from "../../prisma/seed/seed";
import { answerMastery, grantRewards, startMasteryQuiz, submitMasteryQuiz } from "@/server/mastery";
import { completeLesson, gradeExercise, submitReview } from "@/server/progress";
import { getWorldMap } from "@/server/course";
import { requestWritingFeedback } from "@/lib/feedback";
import { parseJson } from "@/lib/db";

const db = new PrismaClient();
let userId = "";

beforeAll(async () => {
  await seedDatabase(db);
  userId = (await db.user.findUniqueOrThrow({ where: { email: DEMO.learner } })).id;
});

describe("world map", () => {
  it("free roam: shows mastered / cleared / available, nothing locked", async () => {
    const map = await getWorldMap(userId, "es", "BEGINNER");
    const s = Object.fromEntries(map!.topics.map((t) => [t.id, t.state]));
    expect(s["es-greetings"]).toBe("CLEARED");
    expect(s["es-fruits"]).toBe("MASTERED");
    expect(s["es-colors"]).toBe("AVAILABLE");
    expect(s["es-family"]).toBe("AVAILABLE");
    expect(s["es-culture"]).toBe("AVAILABLE");
    expect(map!.topics.find((t) => t.id === "es-fruits")).toMatchObject({ slug: "fruits", level: "BEGINNER", bestAccuracy: 0.95 });
    expect(map!.dueCount).toBeGreaterThan(0);
  });
});

describe("lesson grading", () => {
  it("grades answers silently and records completion, XP and SRS cards", async () => {
    const ex = await db.exercise.findFirstOrThrow({ where: { lessonId: "es-colors-L1", type: "TYPE_TRANSLATION" } });
    const answers = parseJson<string[]>(ex.answers, []);
    expect((await gradeExercise(ex.id, answers[0])).correct).toBe(true);
    const wrong = await gradeExercise(ex.id, "zzzz");
    expect(wrong).toMatchObject({ correct: false, correctAnswer: answers[0] });
    expect(wrong).not.toHaveProperty("explanation");
    const r = await completeLesson(userId, "es-colors-L1", { correct: 9, total: 10, wrongExerciseIds: [ex.id] });
    expect(r.xp).toBeGreaterThan(0);
    expect(await db.srsCard.count({ where: { userId, itemKey: `mistake:${ex.id}` } })).toBe(1);
    expect(await db.srsCard.count({ where: { userId, itemKey: "es:word:rojo" } })).toBe(1);
  });
  it("updates SRS cards on review", async () => {
    const card = await db.srsCard.findFirstOrThrow({ where: { userId } });
    const next = await submitReview(userId, card.id, "good");
    expect(next.reps).toBe(card.reps + 1);
  });
});

describe("mastery quiz", () => {
  it("scores ≥90% as MASTERED and grants the cosmetic + title exactly once", async () => {
    const attempt = await startMasteryQuiz(userId, "es-colors");
    const ids = parseJson<string[]>(attempt.exerciseIds, []);
    expect(ids.length).toBeGreaterThanOrEqual(15);
    for (const id of ids) {
      const e = await db.exercise.findUniqueOrThrow({ where: { id } });
      await answerMastery(userId, attempt.id, id, parseJson<string[]>(e.answers, [])[0]);
    }
    const out = await submitMasteryQuiz(userId, attempt.id);
    expect(out.tier).toBe("MASTERED");
    expect(out.newCosmeticId).toBe("cos-es-colors");
    expect(out.newTitle).toBe("Mastered Beginner Colors");

    // a second pass grants nothing new
    const again = await grantRewards(userId, "es-colors", "MASTERED");
    expect(again).toEqual({ newCosmeticId: null, newTitle: null });
    expect(await db.userCosmetic.count({ where: { userId, cosmeticId: "cos-es-colors" } })).toBe(1);
    // submitting twice is a no-op
    expect((await submitMasteryQuiz(userId, attempt.id)).newCosmeticId).toBeNull();
  });

  it("a failing retake never lowers the best result; lives run out", async () => {
    const attempt = await startMasteryQuiz(userId, "es-colors");
    const ids = parseJson<string[]>(attempt.exerciseIds, []);
    let done = false;
    for (const id of ids) {
      const r = await answerMastery(userId, attempt.id, id, "wrong answer");
      done = r.done;
      if (done) break;
    }
    expect(done).toBe(true);
    const out = await submitMasteryQuiz(userId, attempt.id);
    expect(out.tier).toBe("NOT_PASSED");
    expect(out.bestTier).toBe("MASTERED");
    const m = await db.mastery.findUniqueOrThrow({ where: { userId_topicId: { userId, topicId: "es-colors" } } });
    expect(m.tier).toBe("MASTERED");
  });
});

describe("writing coach persistence", () => {
  it("stores issues, links tips and counts mistake patterns", async () => {
    const r = await requestWritingFeedback({
      userId,
      languageId: "es",
      context: "test",
      text: "Las fresas son caro. Compra las verdes uvas.",
      topicId: "es-fruits",
    });
    expect(r.issues.map((i) => i.subcategory).sort()).toEqual(["adjective_placement", "agreement"]);
    expect(r.issues.find((i) => i.subcategory === "agreement")!.tipId).toBe("es-fruits-tip");
    expect(r.issues.find((i) => i.subcategory === "adjective_placement")!.tipId).toBe("es-colors-tip");
    const pats = await db.mistakePattern.findMany({ where: { userId } });
    expect(pats.map((p) => p.subcategory).sort()).toEqual(["adjective_placement", "agreement"]);
    const none = await requestWritingFeedback({ userId, languageId: "es", context: "test", text: "La manzana es roja." });
    expect(none.noErrors).toBe(true);
    expect(none.issues).toEqual([]);
  });
});

describe("courses (Learning menu)", () => {
  it("lists the starting course, adds a new one idempotently and switches to it", async () => {
    const { enrollAndActivate, getEnrolledCourses } = await import("@/server/courses");
    expect((await getEnrolledCourses(userId, "es")).map((c) => c.id)).toEqual(["es"]);
    expect(await enrollAndActivate(userId, "ja")).toBe(true);
    expect(await enrollAndActivate(userId, "ja")).toBe(true);
    expect((await db.user.findUniqueOrThrow({ where: { id: userId } })).activeLangId).toBe("ja");
    expect((await getEnrolledCourses(userId, "ja")).map((c) => c.id)).toEqual(["es", "ja"]);
    expect(await enrollAndActivate(userId, "xx")).toBe(false);
    await enrollAndActivate(userId, "es");
  });

  it("includes the active course for accounts without enrolment rows", async () => {
    const { getEnrolledCourses } = await import("@/server/courses");
    const legacy = await db.user.create({ data: { email: "legacy@linguaquest.test", activeLangId: "ja" } });
    expect((await getEnrolledCourses(legacy.id, "ja")).map((c) => c.id)).toEqual(["ja"]);
  });
});
