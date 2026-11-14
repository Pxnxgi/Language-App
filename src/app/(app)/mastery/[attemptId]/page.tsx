import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db, parseJson } from "@/lib/db";
import { toDTO } from "@/server/course";
import { Player } from "@/features/exercises/Player";
import { COURSES } from "../../../../../data/content";

export const metadata = { title: "Mastery Quiz" };

export default async function MasteryPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const user = await requireUser();
  const attempt = await db.masteryAttempt.findFirst({
    where: { id: attemptId, userId: user.id },
    include: { answers: true, topic: { include: { region: { include: { language: true } } } } },
  });
  if (!attempt) notFound();
  if (attempt.submittedAt) redirect(`/mastery/${attempt.id}/result`);
  const ids = parseJson<string[]>(attempt.exerciseIds, []);
  const answered = new Set(attempt.answers.map((a) => a.exerciseId));
  const rows = await db.exercise.findMany({ where: { id: { in: ids } } });
  const remaining = ids.filter((i) => !answered.has(i)).map((i) => rows.find((r) => r.id === i)!).filter(Boolean);
  const lang = attempt.topic.region.language;
  return (
    <main className="page">
      <h1 className="sr-only">Mastery Quiz: {attempt.topic.name}</h1>
      <Player
        mode="mastery"
        title={`Mastery Quiz: ${attempt.topic.name}`}
        attemptId={attempt.id}
        initialLives={attempt.livesLeft}
        exercises={remaining.map((e) => toDTO(e, lang.id, "mastery"))}
        locale={lang.ttsLocale}
        spaceless={COURSES.find((c) => c.id === lang.id)?.spaceless ?? false}
        languageId={lang.id}
        exitHref={`/topic/${attempt.topicId}`}
      />
    </main>
  );
}
