import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { parseJson } from "@/lib/db";
import { getTopicPage, topicStateFor } from "@/server/course";
import { TipCard } from "@/features/lesson/Md";
import { CosmeticIcon } from "@/features/avatar/Chibi";
import { startQuiz } from "@/features/mastery/actions";

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const topic = await getTopicPage(user.id, id);
  if (!topic) notFound();
  const state = await topicStateFor(user.id, id, user.placementLevel);
  if (state === "LOCKED") {
    return (
      <main className="page text-center">
        <p className="text-5xl">🔒</p>
        <h1 className="h1 mt-2">{topic.name} is locked</h1>
        <p className="mt-2 text-slate-600">Clear the previous topic on the map to unlock it.</p>
        <Link href="/map" className="btn-primary mt-4">
          Back to map
        </Link>
      </main>
    );
  }
  const mastery = topic.masteries[0];
  const lessonsDone = topic.lessons.filter((l) => l.progress[0]?.completedAt).length;
  return (
    <main className="page flex flex-col gap-4">
      <Link href="/map" className="btn-ghost self-start">
        ← Map
      </Link>
      <header className="flex items-center gap-3">
        <span className="text-5xl" aria-hidden>
          {topic.emoji}
        </span>
        <div>
          <h1 className="h1">{topic.name}</h1>
          <p className="text-sm text-slate-500">
            {topic.region.name} · CEFR {topic.cefr}
            {mastery && (
              <span className="ml-2 chip">{mastery.tier === "MASTERED" ? "👑 Mastered" : "🥉 Cleared"} · best {Math.round(mastery.bestAccuracy * 100)}%</span>
            )}
          </p>
        </div>
      </header>

      <section aria-labelledby="tips-h" className="flex flex-col gap-3">
        <h2 id="tips-h" className="h2">
          Learning Tips
        </h2>
        {topic.tips.map((t) => (
          <TipCard key={t.id} tip={{ id: t.id, title: t.title, body: t.body, table: parseJson(t.table, null) }} />
        ))}
        <details className="card">
          <summary className="cursor-pointer font-bold">🃏 Knowledge Cards ({topic.cards.length})</summary>
          <ul className="mt-2 flex flex-col gap-2">
            {topic.cards.map((c) => (
              <li key={c.id} className="rounded-2xl bg-slate-50 p-3">
                <p className="font-bold">{c.front}</p>
                <p>{c.back}</p>
                {c.example && <p className="text-sm text-slate-500 italic">{c.example}</p>}
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section aria-labelledby="lessons-h" className="flex flex-col gap-2">
        <h2 id="lessons-h" className="h2">
          Lessons ({lessonsDone}/{topic.lessons.length})
        </h2>
        {topic.lessons.map((l) => {
          const done = Boolean(l.progress[0]?.completedAt);
          return (
            <Link key={l.id} href={`/lesson/${l.id}`} className="option flex items-center justify-between" data-testid={`lesson-${l.id}`}>
              <span>
                {l.kind === "STORY" ? "📖" : "✏️"} {l.title}
                <span className="block text-sm font-normal text-slate-500">{l._count.exercises} exercises</span>
              </span>
              <span aria-label={done ? "completed" : "not completed"}>{done ? "✅" : "▶️"}</span>
            </Link>
          );
        })}
      </section>

      <section className="card flex flex-col items-center gap-2 bg-gradient-to-b from-amber-50 to-white text-center" aria-labelledby="mastery-h">
        <h2 id="mastery-h" className="h2">
          🏆 Mastery Quiz
        </h2>
        <p className="text-sm text-slate-600">
          15–20 harder exercises, no hints, 3 lives. 70% clears the topic; 90% masters it and unlocks:
        </p>
        {topic.cosmetic && (
          <div className="flex items-center gap-2">
            <CosmeticIcon c={topic.cosmetic} size={48} />
            <span className="font-bold">{topic.cosmetic.name}</span>
            <span className="chip">{topic.cosmetic.rarity.toLowerCase()}</span>
          </div>
        )}
        {topic.title && <p className="text-sm">+ title “{topic.title.text}”</p>}
        {lessonsDone < topic.lessons.length && (
          <p className="text-xs text-slate-500">Tip: finish the lessons first — the quiz is production-heavy.</p>
        )}
        <form action={startQuiz}>
          <input type="hidden" name="topicId" value={topic.id} />
          <button className="btn-primary" data-testid="start-mastery">
            Start Mastery Quiz
          </button>
        </form>
      </section>
    </main>
  );
}
