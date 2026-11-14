import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canViewQuiz } from "@/lib/auth/rules";
import { db, parseJson } from "@/lib/db";
import { PlazaPlayer } from "@/features/plaza/PlazaPlayer";

export default async function PlazaQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const quiz = await db.plazaQuiz.findUnique({
    where: { id },
    include: { items: { orderBy: { order: "asc" } }, author: { include: { profile: true } }, ratings: { where: { userId: user.id } } },
  });
  if (!quiz || !canViewQuiz(user, quiz, Boolean(user.profile?.showMature))) notFound();
  return (
    <main className="page flex flex-col gap-3">
      <Link href="/plaza" className="btn-ghost self-start">
        ← Plaza
      </Link>
      <h1 className="h1">{quiz.title}</h1>
      <p className="text-sm text-slate-500">
        by <Link href={`/player/${quiz.authorId}`}>{quiz.author.profile?.displayName}</Link> · {quiz.level.toLowerCase()}
        {quiz.contentRating === "MATURE" && <span className="chip ml-1 bg-red-100 text-xs">MATURE</span>}
      </p>
      {quiz.description && <p>{quiz.description}</p>}
      <PlazaPlayer
        quizId={quiz.id}
        myRating={quiz.ratings[0]?.stars ?? null}
        items={quiz.items.map((it) => ({
          id: it.id,
          type: it.type,
          prompt: it.prompt,
          options: it.type === "MULTIPLE_CHOICE" ? [parseJson<string[]>(it.answers, [])[0], ...parseJson<string[]>(it.distractors, [])].filter(Boolean) : [],
        }))}
      />
    </main>
  );
}
