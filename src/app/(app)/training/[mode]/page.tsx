import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dueQueue } from "@/lib/srs";
import { seededShuffle } from "@/lib/content/generator";
import { toDTO } from "@/server/course";
import { ReviewSession } from "@/features/review/ReviewSession";
import { Player } from "@/features/exercises/Player";
import { COURSES } from "../../../../../data/content";

const TITLES: Record<string, string> = {
  review: "Review due cards",
  flashcards: "Flashcards",
  cards: "Knowledge Cards",
  quiz: "5-Min Quiz",
  weak: "Weak words",
};

export default async function TrainingMode({ params }: { params: Promise<{ mode: string }> }) {
  const { mode } = await params;
  if (!TITLES[mode]) notFound();
  const user = await requireUser();
  const lang = await db.language.findUniqueOrThrow({ where: { id: user.activeLangId ?? "es" } });
  const spaceless = COURSES.find((c) => c.id === lang.id)?.spaceless ?? false;
  const back = (
    <Link href="/training" className="btn-ghost self-start">
      ← Training Grounds
    </Link>
  );

  if (mode === "review" || mode === "weak" || mode === "flashcards") {
    const all = await db.srsCard.findMany({ where: { userId: user.id, languageId: lang.id }, orderBy: { dueAt: "asc" } });
    const cards =
      mode === "review"
        ? dueQueue(all)
        : mode === "weak"
          ? all.filter((c) => c.lapses > 0 || c.source === "MISTAKE" || c.state === "FADING").slice(0, 20)
          : all;
    return (
      <main className="page flex flex-col gap-4">
        {back}
        <h1 className="h1">{TITLES[mode]}</h1>
        <ReviewSession cards={cards.map((c) => ({ id: c.id, front: c.front, back: c.back, state: c.state }))} locale={lang.ttsLocale} schedule={mode !== "flashcards"} />
      </main>
    );
  }

  if (mode === "cards") {
    const topicIds = (
      await db.lessonProgress.findMany({ where: { userId: user.id, completedAt: { not: null }, lesson: { topic: { region: { languageId: lang.id } } } }, select: { lesson: { select: { topicId: true } } } })
    ).map((p) => p.lesson.topicId);
    const cards = await db.knowledgeCard.findMany({ where: { topicId: { in: [...new Set(topicIds)] } }, include: { topic: true } });
    return (
      <main className="page flex flex-col gap-4">
        {back}
        <h1 className="h1">{TITLES[mode]}</h1>
        {cards.length === 0 ? (
          <p className="card text-center text-slate-500">Complete a lesson to collect Knowledge Cards.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {cards.map((c) => (
              <li key={c.id} className="card">
                <p className="text-xs text-slate-500">
                  {c.topic.emoji} {c.topic.name}
                </p>
                <p className="font-bold">{c.front}</p>
                <p>{c.back}</p>
                {c.example && <p className="text-sm text-slate-500 italic">{c.example}</p>}
              </li>
            ))}
          </ul>
        )}
      </main>
    );
  }

  // 5-Min Quiz: 10 quick recognition items from lessons the learner has completed.
  const done = await db.lessonProgress.findMany({ where: { userId: user.id, completedAt: { not: null }, lesson: { topic: { region: { languageId: lang.id } } } }, select: { lessonId: true } });
  const pool = await db.exercise.findMany({
    where: { lessonId: { in: done.map((d) => d.lessonId) }, type: { in: ["PICTURE_SELECT", "LISTEN_TAP", "MISSING_WORD", "WORD_BANK", "TYPE_TRANSLATION", "CHARACTER_DRILL"] } },
  });
  const picks = seededShuffle(pool, `${user.id}-${new Date().toISOString().slice(0, 13)}`).slice(0, 10);
  return (
    <main className="page">
      <h1 className="sr-only">5-Min Quiz</h1>
      {picks.length === 0 ? (
        <div className="flex flex-col gap-4">
          {back}
          <p className="card text-center text-slate-500">Complete a lesson first to unlock quick quizzes.</p>
        </div>
      ) : (
        <Player mode="practice" title="5-Min Quiz" exercises={picks.map((e) => toDTO(e, lang.id, "lesson"))} locale={lang.ttsLocale} spaceless={spaceless} languageId={lang.id} exitHref="/training" />
      )}
    </main>
  );
}
