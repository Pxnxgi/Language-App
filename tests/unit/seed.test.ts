import { describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "../../prisma/seed/seed";

describe("seed", () => {
  it("creates the launch course, 30+ cosmetics, demo users and plaza quizzes", async () => {
    const db = new PrismaClient();
    const counts = await seedDatabase(db);
    expect(counts.languages).toBe(2);
    expect(counts.topics).toBeGreaterThanOrEqual(30);
    expect(counts.cosmetics).toBeGreaterThanOrEqual(30);
    expect(counts.users).toBeGreaterThanOrEqual(4);
    expect(counts.plazaQuizzes).toBeGreaterThanOrEqual(3);
    // every exercise records its content source
    expect(await db.exercise.count({ where: { contentSourceId: null } })).toBe(0);
    // each topic has exactly one exclusive cosmetic
    const topics = await db.topic.findMany({ include: { cosmetic: true } });
    expect(topics.every((t) => t.cosmetic)).toBe(true);
    await db.$disconnect();
  });
});
