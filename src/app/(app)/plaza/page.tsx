import { Flag } from "@/components/Flag";
import { languageName } from "@/lib/courses";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { canPublishPlaza, canSeeMature, isUnder13 } from "@/lib/auth/rules";
import { db, parseJson } from "@/lib/db";
import { weekKey } from "@/lib/time";
import { createQuiz } from "@/features/plaza/actions";
import { Chibi } from "@/features/avatar/Chibi";

export const metadata = { title: "Plaza" };

const TABS = [
  ["quizzes", "Quizzes"],
  ["players", "Players"],
  ["league", "League"],
] as const;

export default async function PlazaPage({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string; q?: string }> }) {
  const user = await requireUser();
  const { tab = "quizzes", error, q } = await searchParams;
  const lang = user.activeLangId ?? "es";
  const showMature = canSeeMature(user) && Boolean(user.profile?.showMature);

  return (
    <main className="page flex flex-col gap-4">
      <h1 className="h1">🏛️ Plaza</h1>
      <nav aria-label="Plaza sections" className="flex gap-2">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/plaza?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`chip ${tab === k ? "bg-brand text-white" : ""}`}>
            {label}
          </Link>
        ))}
      </nav>
      {error === "age" && (
        <p role="alert" className="rounded-2xl bg-amber-50 p-3 text-sm">
          Publishing quizzes isn’t available for accounts under 13.
        </p>
      )}
      {tab === "quizzes" && <Quizzes userId={user.id} lang={lang} showMature={showMature} canCreate={canPublishPlaza(user)} q={q} />}
      {tab === "players" && <Players lang={lang} />}
      {tab === "league" && <League userId={user.id} />}
    </main>
  );
}

async function Quizzes({ userId, lang, showMature, canCreate, q }: { userId: string; lang: string; showMature: boolean; canCreate: boolean; q?: string }) {
  const quizzes = await db.plazaQuiz.findMany({
    where: {
      languageId: lang,
      status: "PUBLISHED",
      ...(showMature ? {} : { contentRating: "GENERAL" }),
      ...(q ? { OR: [{ title: { contains: q } }, { tags: { contains: q } }] } : {}),
    },
    include: { author: { include: { profile: true } }, ratings: true, _count: { select: { items: true, plays: true } } },
    orderBy: { publishedAt: "desc" },
    take: 30,
  });
  const mine = await db.plazaQuiz.findMany({ where: { authorId: userId }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <form className="flex gap-2" role="search">
        <input type="hidden" name="tab" value="quizzes" />
        <label htmlFor="q" className="sr-only">
          Search quizzes
        </label>
        <input id="q" name="q" defaultValue={q} className="input py-2 text-base" placeholder="Search slang, fandom, regions…" />
        <button className="btn-secondary px-3">🔎</button>
      </form>
      {canCreate ? (
        <form action={createQuiz}>
          <button className="btn-primary w-full" data-testid="create-quiz">
            ➕ Create a quiz
          </button>
        </form>
      ) : (
        <p className="text-sm text-slate-500">Quiz creation is available from age 13.</p>
      )}
      {mine.length > 0 && (
        <section>
          <h2 className="h2">My quizzes</h2>
          <ul className="mt-1 flex flex-col gap-1">
            {mine.map((m) => (
              <li key={m.id}>
                <Link href={`/plaza/quiz/${m.id}/edit`} className="option flex justify-between text-base">
                  {m.title} <span className="chip text-xs">{m.status.replace("_", " ").toLowerCase()}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="community-h">
        <h2 id="community-h" className="h2">
          Community quizzes
        </h2>
        {quizzes.length === 0 ? (
          <p className="card mt-1 text-center text-slate-500">No quizzes yet for this language. Be the first!</p>
        ) : (
          <ul className="mt-1 flex flex-col gap-2">
            {quizzes.map((z) => {
              const avg = z.ratings.length ? z.ratings.reduce((s, r) => s + r.stars, 0) / z.ratings.length : null;
              return (
                <li key={z.id}>
                  <Link href={`/plaza/quiz/${z.id}`} className="card block hover:bg-slate-50" data-testid={`quiz-${z.id}`}>
                    <p className="font-bold">
                      {z.title} {z.contentRating === "MATURE" && <span className="chip bg-red-100 text-xs">MATURE</span>}
                    </p>
                    <p className="text-sm text-slate-500">
                      by {z.author.profile?.displayName ?? "someone"} · {z.level.toLowerCase()} · {z._count.items} questions · {z._count.plays} plays
                      {avg && ` · ★ ${avg.toFixed(1)}`}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-1">
                      {parseJson<string[]>(z.tags, []).map((t) => (
                        <span key={t} className="chip text-xs">
                          #{t}
                        </span>
                      ))}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

async function Players({ lang }: { lang: string }) {
  const users = await db.user.findMany({
    where: { profile: { isPublic: true }, onboardedAt: { not: null }, suspended: false },
    include: { profile: true, avatar: true, _count: { select: { masteries: true, cosmetics: true } } },
    take: 30,
  });
  const visible = users.filter((u) => !isUnder13(u));
  const cosmeticIds = visible.flatMap((u) => Object.values(parseJson<Record<string, string>>(u.avatar?.equipped, {})));
  const cos = await db.cosmetic.findMany({ where: { id: { in: cosmeticIds } } });
  return (
    <ul className="grid grid-cols-2 gap-2">
      {visible.map((u) => {
        const worn = Object.values(parseJson<Record<string, string>>(u.avatar?.equipped, {}))
          .map((id) => cos.find((c) => c.id === id))
          .filter((c): c is NonNullable<typeof c> => Boolean(c));
        return (
          <li key={u.id}>
            <Link href={`/player/${u.id}`} className="card flex flex-col items-center gap-1 text-center hover:bg-slate-50" data-testid={`player-${u.id}`}>
              <Chibi loadout={u.avatar ?? {}} cosmetics={worn} size={90} />
              <p className="font-bold">{u.profile?.displayName}</p>
              {u.profile?.equippedTitle && <p className="text-xs text-amber-700">{u.profile.equippedTitle}</p>}
              <p className="text-xs text-slate-500">
                👑 {u._count.masteries} · 🎩 {u._count.cosmetics}{" "}
                {u.activeLangId && u.activeLangId !== lang && (
                  <>
                    · learning <Flag lang={u.activeLangId} round size={14} label={languageName(u.activeLangId)} className="-mt-0.5 align-middle" />
                  </>
                )}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

async function League({ userId }: { userId: string }) {
  const wk = weekKey();
  const league = await db.league.findFirst({ where: { weekKey: wk, members: { some: { userId } } }, include: { members: { include: { user: { include: { profile: true } } } } } });
  if (!league) return <p className="card text-center text-slate-500">Earn XP this week to join a league!</p>;
  const xp = await db.xpEvent.groupBy({ by: ["userId"], where: { weekKey: wk, userId: { in: league.members.map((m) => m.userId) } }, _sum: { amount: true } });
  const rows = league.members
    .map((m) => ({ id: m.userId, name: m.user.profile?.displayName ?? "Learner", xp: xp.find((x) => x.userId === m.userId)?._sum.amount ?? 0 }))
    .sort((a, b) => b.xp - a.xp);
  return (
    <section className="card" data-testid="leaderboard">
      <h2 className="h2">
        {league.tier} League · {wk}
      </h2>
      <p className="text-xs text-slate-500">Resets every Monday. Top 3 earn bragging rights.</p>
      <ol className="mt-2 flex flex-col gap-1">
        {rows.map((r, i) => (
          <li key={r.id} className={`flex items-center justify-between rounded-xl px-3 py-2 ${r.id === userId ? "bg-brand-soft font-bold" : i % 2 ? "bg-slate-50" : ""}`}>
            <span>
              {i < 3 ? ["🥇", "🥈", "🥉"][i] : `${i + 1}.`} {r.name}
            </span>
            <span>{r.xp} XP</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
