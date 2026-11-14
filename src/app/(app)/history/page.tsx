import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AnswerList } from "@/features/mastery/AnswerList";

export const metadata = { title: "Quiz history" };

/** Past wrong answers. Same default as the result screen: correct answer only; AI only on tap. */
export default async function HistoryPage() {
  const user = await requireUser();
  const wrong = await db.attemptAnswer.findMany({
    where: { attempt: { userId: user.id, submittedAt: { not: null } }, correct: false },
    include: { attempt: { include: { topic: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const attempts = await db.masteryAttempt.findMany({
    where: { userId: user.id, submittedAt: { not: null } },
    include: { topic: true },
    orderBy: { submittedAt: "desc" },
    take: 10,
  });
  return (
    <main className="page flex flex-col gap-4">
      <Link href="/training" className="btn-ghost self-start">
        ← Training Grounds
      </Link>
      <h1 className="h1">Quiz history</h1>
      {attempts.length === 0 ? (
        <p className="card text-center text-slate-500">No Mastery Quizzes yet. Take one from any topic on the map!</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {attempts.map((a) => (
            <li key={a.id}>
              <Link href={`/mastery/${a.id}/result`} className="option flex justify-between">
                <span>
                  {a.topic.emoji} {a.topic.name}
                </span>
                <span>
                  {a.tier === "MASTERED" ? "👑" : a.tier === "CLEARED" ? "🥉" : "—"} {Math.round((a.accuracy ?? 0) * 100)}%
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <h2 className="h2">Past mistakes</h2>
      {wrong.length === 0 ? <p className="text-slate-500">No mistakes recorded. 🎯</p> : <AnswerList rows={wrong} />}
    </main>
  );
}
