import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db, parseJson } from "@/lib/db";
import { AnswerList } from "@/features/mastery/AnswerList";
import { UnlockOverlay } from "@/features/mastery/UnlockOverlay";
import { getWorn } from "@/server/avatar";
import { WritingCoach } from "@/features/exercises/WritingCoach";

export const metadata = { title: "Quiz results" };

export default async function ResultPage({ params, searchParams }: { params: Promise<{ attemptId: string }>; searchParams: Promise<{ unlocked?: string }> }) {
  const { attemptId } = await params;
  const { unlocked } = await searchParams;
  const user = await requireUser();
  const attempt = await db.masteryAttempt.findFirst({
    where: { id: attemptId, userId: user.id },
    include: { answers: { orderBy: { createdAt: "asc" } }, topic: { include: { region: true, cosmetic: true } } },
  });
  if (!attempt) notFound();
  if (!attempt.submittedAt) redirect(`/mastery/${attempt.id}`);
  const total = parseJson<string[]>(attempt.exerciseIds, []).length;
  const correct = attempt.answers.filter((a) => a.correct).length;
  const pct = Math.round((attempt.accuracy ?? 0) * 100);
  const tier = attempt.tier ?? "NOT_PASSED";
  const unlockedCos =
    unlocked && attempt.topic.cosmetic?.id === unlocked && (await db.userCosmetic.findUnique({ where: { userId_cosmeticId: { userId: user.id, cosmeticId: unlocked } } }))
      ? attempt.topic.cosmetic
      : null;
  const { loadout, worn } = await getWorn(user.id);
  const exercises = await db.exercise.findMany({ where: { id: { in: attempt.answers.map((a) => a.exerciseId) } } });
  const lang = attempt.topic.region.languageId;
  const typedWrong = attempt.answers.filter((a) => {
    const e = exercises.find((x) => x.id === a.exerciseId);
    return !a.correct && a.rawAnswer.trim() && e?.type === "TYPE_TRANSLATION" && e.promptLang === "en";
  });

  return (
    <main className="page flex flex-col gap-4">
      {unlockedCos && <UnlockOverlay cosmetic={unlockedCos} loadout={loadout ?? {}} worn={worn} />}
      <section className="card flex flex-col items-center gap-2 text-center" data-testid="quiz-result" data-tier={tier}>
        <p className="text-6xl">{tier === "MASTERED" ? "👑" : tier === "CLEARED" ? "🥉" : "💪"}</p>
        <h1 className="h1">{tier === "MASTERED" ? "Mastered!" : tier === "CLEARED" ? "Cleared!" : "Not passed yet"}</h1>
        <p className="text-3xl font-black">{pct}%</p>
        <p className="text-slate-500">
          {correct} of {total} correct · {attempt.topic.name}
        </p>
        {tier === "NOT_PASSED" && <p className="text-sm">You need 70% to clear and 90% to master. Retakes are free — your best score counts.</p>}
        {tier === "CLEARED" && <p className="text-sm">Reach 90% to master it and unlock {attempt.topic.cosmetic?.name}.</p>}
        <div className="flex w-full gap-2">
          <Link href={`/topic/${attempt.topicId}`} className="btn-secondary flex-1">
            Topic
          </Link>
          <Link href="/map" className="btn-primary flex-1">
            Map
          </Link>
        </div>
      </section>

      <section aria-labelledby="answers-h" className="flex flex-col gap-2">
        <h2 id="answers-h" className="h2">
          Your answers
        </h2>
        <AnswerList rows={attempt.answers} />
      </section>

      {typedWrong.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="coach-h">
          <h2 id="coach-h" className="h2">
            Writing Coach (unlocked after submitting)
          </h2>
          {typedWrong.slice(0, 3).map((a) => (
            <div key={a.id} className="card">
              <p className="text-sm text-slate-500">{a.prompt}</p>
              <p className="font-semibold">{a.rawAnswer}</p>
              <WritingCoach text={a.rawAnswer} context={`mastery:${a.id}`} languageId={lang} />
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
