import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { parseJson } from "@/lib/db";
import { getTopicPage } from "@/server/course";
import { TipCard } from "@/features/lesson/Md";
import { CosmeticIcon } from "@/features/avatar/Chibi";
import { startQuiz } from "@/features/mastery/actions";
import { locationOfTopic, worldFor } from "@/lib/map/world";
import { Icon } from "@/components/Icon";

const LEVEL_LABEL: Record<string, string> = { BEGINNER: "Beginner", INTERMEDIATE: "Intermediate", ADVANCED: "Advanced" };

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const topic = await getTopicPage(user.id, id);
  if (!topic) notFound();
  const place = locationOfTopic(worldFor(topic.region.language.mapTheme), topic.slug);
  const mastery = topic.masteries[0];
  const lessonsDone = topic.lessons.filter((l) => l.progress[0]?.completedAt).length;
  const accent = place?.accent ?? "#6f8f6a";
  return (
    <main className="page flex flex-col gap-4 pt-5">
      <Link href="/map" className="btn-ghost -ml-2 self-start">
        <Icon name="back" size={18} /> Back to the map
      </Link>

      <header className="card relative overflow-hidden p-5">
        <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: accent }} />
        {place && (
          <p className="eyebrow flex items-center gap-1" style={{ color: accent }}>
            <Icon name="pin" size={14} /> {place.local}
            {place.local !== place.name && <span className="text-muted">· {place.name}</span>}
          </p>
        )}
        <h1 className="h1 mt-1">{topic.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="chip text-xs">{LEVEL_LABEL[topic.region.level]}</span>
          <span className="chip text-xs">CEFR {topic.cefr}</span>
          {mastery && (
            <span className={`chip border-transparent text-xs ${mastery.tier === "MASTERED" ? "bg-honey-soft text-[#8a6418]" : "bg-[#efe0cf] text-bronze"}`}>
              <Icon name={mastery.tier === "MASTERED" ? "crown" : "medal"} size={14} />
              {mastery.tier === "MASTERED" ? "Mastered" : "Cleared"} · best {Math.round(mastery.bestAccuracy * 100)}%
            </span>
          )}
        </div>
      </header>

      <section aria-labelledby="tips-h" className="flex flex-col gap-3">
        <h2 id="tips-h" className="h2">
          Learning Tips
        </h2>
        {topic.tips.map((t) => (
          <TipCard key={t.id} tip={{ id: t.id, title: t.title, body: t.body, table: parseJson(t.table, null) }} />
        ))}
        <details className="card group">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-bold">
            <Icon name="cards" size={18} className="text-brand-dark" /> Knowledge Cards
            <span className="text-sm font-semibold text-muted">({topic.cards.length})</span>
            <Icon name="next" size={16} className="ml-auto text-muted transition group-open:rotate-90" />
          </summary>
          <ul className="mt-3 flex flex-col gap-2">
            {topic.cards.map((c) => (
              <li key={c.id} className="rounded-2xl bg-paper p-3">
                <p className="font-bold">{c.front}</p>
                <p>{c.back}</p>
                {c.example && <p className="text-sm text-muted italic">{c.example}</p>}
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section aria-labelledby="lessons-h" className="flex flex-col gap-2">
        <h2 id="lessons-h" className="h2">
          Lessons <span className="font-sans text-sm font-bold text-muted">{lessonsDone}/{topic.lessons.length}</span>
        </h2>
        {topic.lessons.map((l) => {
          const done = Boolean(l.progress[0]?.completedAt);
          return (
            <Link key={l.id} href={`/lesson/${l.id}`} className="option flex items-center gap-3" data-testid={`lesson-${l.id}`}>
              <span className={`flex h-10 w-10 items-center justify-center rounded-full ${done ? "bg-brand text-card" : "bg-paper-deep text-ink"}`}>
                <Icon name={done ? "check" : l.kind === "STORY" ? "book" : "pencil"} size={18} />
              </span>
              <span className="flex-1">
                {l.title}
                <span className="block text-sm font-normal text-muted">{l._count.exercises} exercises</span>
              </span>
              <span className="sr-only">{done ? "completed" : "not completed"}</span>
              <Icon name="next" size={18} className="text-muted" />
            </Link>
          );
        })}
      </section>

      <section className="card flex flex-col items-center gap-2 bg-gradient-to-b from-honey-soft/70 to-card p-5 text-center" aria-labelledby="mastery-h">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-honey text-card">
          <Icon name="crown" size={22} />
        </span>
        <h2 id="mastery-h" className="h2">
          Mastery Quiz
        </h2>
        <p className="text-sm text-slate-600">15–20 harder exercises, no hints, 3 lives. Score 70% to clear this topic, or 90% to master it and earn:</p>
        {topic.cosmetic && (
          <div className="flex items-center gap-2 rounded-2xl bg-card px-3 py-1.5">
            <CosmeticIcon c={topic.cosmetic} size={44} />
            <span className="font-bold">{topic.cosmetic.name}</span>
            <span className="chip text-xs capitalize">{topic.cosmetic.rarity.toLowerCase()}</span>
          </div>
        )}
        {topic.title && <p className="text-sm text-muted">plus the title “{topic.title.text}”</p>}
        {lessonsDone < topic.lessons.length && <p className="text-xs text-muted">Tip: finish the lessons first. The quiz focuses on typing and speaking.</p>}
        <form action={startQuiz}>
          <input type="hidden" name="topicId" value={topic.id} />
          <button className="btn-primary mt-1" data-testid="start-mastery">
            Start Mastery Quiz
          </button>
        </form>
      </section>
    </main>
  );
}
