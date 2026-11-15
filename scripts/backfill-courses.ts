/**
 * One-off: create UserCourse rows for databases created before the "Learning"
 * menu existed. Enrols each user in their active course and in every course
 * they have lesson progress or mastery in. Safe to re-run.
 */
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const users = await db.user.findMany({ select: { id: true, activeLangId: true } });
  let added = 0;
  for (const u of users) {
    const [lessons, masteries] = await Promise.all([
      db.lessonProgress.findMany({ where: { userId: u.id }, select: { lesson: { select: { topic: { select: { region: { select: { languageId: true } } } } } } } }),
      db.mastery.findMany({ where: { userId: u.id }, select: { topic: { select: { region: { select: { languageId: true } } } } } }),
    ]);
    const ids = new Set<string>([
      ...(u.activeLangId ? [u.activeLangId] : []),
      ...lessons.map((l) => l.lesson.topic.region.languageId),
      ...masteries.map((m) => m.topic.region.languageId),
    ]);
    for (const languageId of ids) {
      const r = await db.userCourse.upsert({ where: { userId_languageId: { userId: u.id, languageId } }, create: { userId: u.id, languageId }, update: {} });
      if (r) added++;
    }
  }
  console.log(`ensured ${added} enrolments for ${users.length} users`);
}

main().finally(() => db.$disconnect());
