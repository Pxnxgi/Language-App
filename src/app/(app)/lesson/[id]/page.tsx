import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { toDTO, topicStateFor } from "@/server/course";
import { Player } from "@/features/exercises/Player";
import { COURSES } from "../../../../../data/content";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const lesson = await db.lesson.findUnique({
    where: { id },
    include: { exercises: { orderBy: { order: "asc" } }, topic: { include: { region: { include: { language: true } } } } },
  });
  if (!lesson) notFound();
  if ((await topicStateFor(user.id, lesson.topicId, user.placementLevel)) === "LOCKED") redirect(`/topic/${lesson.topicId}`);
  const lang = lesson.topic.region.language;
  const spaceless = COURSES.find((c) => c.id === lang.id)?.spaceless ?? false;
  return (
    <main className="page">
      <Player
        mode="lesson"
        title={lesson.title}
        lessonId={lesson.id}
        exercises={lesson.exercises.map((e) => toDTO(e, lang.id, "lesson"))}
        locale={lang.ttsLocale}
        spaceless={spaceless}
        languageId={lang.id}
        exitHref={`/topic/${lesson.topicId}`}
      />
    </main>
  );
}
