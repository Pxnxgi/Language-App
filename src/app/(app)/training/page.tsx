import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Training Grounds" };

export default async function TrainingPage() {
  const user = await requireUser();
  const lang = user.activeLangId ?? "es";
  const now = new Date();
  const [due, byState, weak, patterns, dojo] = await Promise.all([
    db.srsCard.count({ where: { userId: user.id, languageId: lang, dueAt: { lte: now } } }),
    db.srsCard.groupBy({ by: ["state"], where: { userId: user.id, languageId: lang }, _count: true }),
    db.srsCard.count({ where: { userId: user.id, languageId: lang, OR: [{ lapses: { gt: 0 } }, { source: "MISTAKE" }] } }),
    db.mistakePattern.findMany({ where: { userId: user.id, languageId: lang }, orderBy: { count: "desc" }, take: 3 }),
    db.topic.findFirst({ where: { kind: "SCRIPT_DOJO", region: { languageId: lang } } }),
  ]);
  const count = (s: string) => byState.find((b) => b.state === s)?._count ?? 0;
  const links = [
    { href: "/training/review", icon: "🔁", title: "Review due cards", sub: `${due} due today`, testid: "review-link" },
    { href: "/training/flashcards", icon: "🃏", title: "Flashcards", sub: "Every word and sentence you've learned" },
    { href: "/training/cards", icon: "📚", title: "Knowledge Cards", sub: "Grammar summaries from your topics" },
    { href: "/training/quiz", icon: "⏱️", title: "5-Min Quiz", sub: "Quick mixed practice" },
    { href: "/training/weak", icon: "🎯", title: "Weak words", sub: `${weak} words to strengthen` },
    { href: "/history", icon: "🗂️", title: "Quiz history", sub: "Look back at past mistakes" },
  ];
  return (
    <main className="page flex flex-col gap-4">
      <Link href="/map" className="btn-ghost self-start">
        ← Map
      </Link>
      <h1 className="h1">🏋️ Training Grounds</h1>
      <div className="grid grid-cols-4 gap-2 text-center text-xs">
        {[
          ["New", count("NEW"), "bg-slate-100"],
          ["Fading", count("FADING"), "bg-red-100"],
          ["Reinforcing", count("REINFORCING"), "bg-amber-100"],
          ["Mastered", count("MASTERED"), "bg-green-100"],
        ].map(([l, n, c]) => (
          <div key={l as string} className={`rounded-2xl p-2 ${c}`}>
            <p className="text-xl font-black">{n}</p>
            <p>{l}</p>
          </div>
        ))}
      </div>
      <ul className="flex flex-col gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="option flex items-center gap-3" data-testid={l.testid}>
              <span className="text-3xl" aria-hidden>
                {l.icon}
              </span>
              <span>
                {l.title}
                <span className="block text-sm font-normal text-slate-500">{l.sub}</span>
              </span>
            </Link>
          </li>
        ))}
        {dojo && (
          <li>
            <Link href={`/topic/${dojo.id}`} className="option flex items-center gap-3">
              <span className="text-3xl" aria-hidden>
                ⛩️
              </span>
              <span>
                Script Dojo
                <span className="block text-sm font-normal text-slate-500">Character drills</span>
              </span>
            </Link>
          </li>
        )}
      </ul>
      {patterns.length > 0 && (
        <section className="card">
          <h2 className="h2">Targeted drills from your common mistakes</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {patterns.map((p) => (
              <li key={p.id}>
                <Link href={`/training/drill/${p.subcategory}`} className="option text-base">
                  {p.subcategory.replace(/_/g, " ")} <span className="text-sm font-normal text-slate-500">· seen {p.count}×</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
