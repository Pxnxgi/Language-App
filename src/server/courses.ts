import "server-only";
import { db } from "@/lib/db";

export interface EnrolledCourse {
  id: string;
  name: string;
}

/**
 * Courses in the learner's "Learning" menu: everything they added, plus the
 * active course (older accounts predate enrolment rows). Oldest first.
 */
export async function getEnrolledCourses(userId: string, activeLangId: string | null): Promise<EnrolledCourse[]> {
  const rows = await db.userCourse.findMany({
    where: { userId },
    orderBy: { addedAt: "asc" },
    select: { language: { select: { id: true, name: true } } },
  });
  const list = rows.map((r) => r.language);
  if (activeLangId && !list.some((l) => l.id === activeLangId)) {
    const active = await db.language.findUnique({ where: { id: activeLangId }, select: { id: true, name: true } });
    if (active) list.unshift(active);
  }
  return list;
}

/** Add a course (idempotent) and make it the active one. Returns false for unknown languages. */
export async function enrollAndActivate(userId: string, languageId: string): Promise<boolean> {
  if (!(await db.language.findUnique({ where: { id: languageId } }))) return false;
  await db.$transaction([
    db.userCourse.upsert({
      where: { userId_languageId: { userId, languageId } },
      create: { userId, languageId },
      update: {},
    }),
    db.user.update({ where: { id: userId }, data: { activeLangId: languageId } }),
  ]);
  return true;
}
