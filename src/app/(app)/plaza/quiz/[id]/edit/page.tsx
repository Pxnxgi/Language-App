import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db, parseJson } from "@/lib/db";
import { QuizBuilder } from "@/features/plaza/QuizBuilder";

export const metadata = { title: "Quiz builder" };

export default async function EditQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const quiz = await db.plazaQuiz.findFirst({ where: { id, authorId: user.id }, include: { items: { orderBy: { order: "asc" } } } });
  if (!quiz) notFound();
  return (
    <main className="page flex flex-col gap-3">
      <Link href="/plaza" className="btn-ghost self-start">
        ← Plaza
      </Link>
      <h1 className="h1">Quiz builder</h1>
      <p className="text-sm text-slate-600">
        When you publish, an AI judge checks every answer and the community guidelines. Flagged questions show a note and a suggested fix.
      </p>
      <QuizBuilder
        quizId={quiz.id}
        status={quiz.status}
        title={quiz.title}
        description={quiz.description}
        level={quiz.level}
        languageId={quiz.languageId}
        contentRating={quiz.contentRating}
        tags={parseJson<string[]>(quiz.tags, [])}
        items={quiz.items.map((i) => {
          const distractors = parseJson<string[]>(i.distractors, []);
          return {
            id: i.id,
            type: i.type as "MULTIPLE_CHOICE",
            prompt: i.prompt,
            answers: parseJson<string[]>(i.answers, []),
            distractors: i.type === "MULTIPLE_CHOICE" ? [...distractors, "", ""].slice(0, Math.max(2, distractors.length)) : ["", ""],
            judgeStatus: i.judgeStatus,
            judgeNote: i.judgeNote,
            suggestedFix: i.suggestedFix,
          };
        })}
      />
    </main>
  );
}
