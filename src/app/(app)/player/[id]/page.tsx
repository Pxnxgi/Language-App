import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { profileIsPublic } from "@/lib/auth/rules";
import { db } from "@/lib/db";
import { Chibi, CosmeticIcon } from "@/features/avatar/Chibi";
import { getWorn } from "@/server/avatar";

export default async function PlayerCard({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireUser();
  const user = await db.user.findUnique({
    where: { id },
    include: { profile: true, cosmetics: { include: { cosmetic: true } }, titles: { include: { title: true } }, masteries: { include: { topic: true } } },
  });
  const self = viewer.id === id;
  if (!user || (!self && (!profileIsPublic(user) || user.suspended))) notFound();
  const { loadout, worn } = await getWorn(user.id);
  const showStats = self || user.profile?.showStats;
  return (
    <main className="page flex flex-col gap-4">
      <Link href="/plaza?tab=players" className="btn-ghost self-start">
        ← Players
      </Link>
      <section className="card flex flex-col items-center gap-2 bg-gradient-to-b from-cyan-100 to-white text-center" data-testid="player-card">
        <Chibi loadout={loadout ?? {}} cosmetics={worn} size={180} />
        <h1 className="h1">{user.profile?.displayName}</h1>
        {user.profile?.equippedTitle && <p className="chip bg-amber-100">🏅 {user.profile.equippedTitle}</p>}
        {self && !profileIsPublic(user) && <p className="text-xs text-slate-500">Your card is private — only you can see it.</p>}
      </section>
      <section className="card">
        <h2 className="h2">Cosmetics ({user.cosmetics.length})</h2>
        <ul className="mt-2 grid grid-cols-4 gap-2">
          {user.cosmetics.map((c) => (
            <li key={c.id} className="flex flex-col items-center text-center text-[10px]" data-testid={`card-cosmetic-${c.cosmeticId}`}>
              <CosmeticIcon c={c.cosmetic} size={44} />
              {c.cosmetic.name}
            </li>
          ))}
        </ul>
      </section>
      {showStats && (
        <section className="card">
          <h2 className="h2">Titles & mastery</h2>
          <ul className="mt-1 flex flex-wrap gap-1">
            {user.titles.map((t) => (
              <li key={t.id} className="chip text-xs">
                {t.title.text}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-slate-600">
            👑 {user.masteries.filter((m) => m.tier === "MASTERED").length} mastered · 🥉 {user.masteries.filter((m) => m.tier === "CLEARED").length} cleared
          </p>
        </section>
      )}
      {!self && (
        <p className="text-center text-xs text-slate-400">
          See something wrong? Report it from any of this player’s quizzes.
        </p>
      )}
    </main>
  );
}
