import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db, parseJson } from "@/lib/db";
import { Chibi } from "@/features/avatar/Chibi";
import { TitlePicker, Wardrobe } from "@/features/avatar/Wardrobe";
import { getWorn } from "@/server/avatar";
import { totalXp } from "@/server/progress";
import { CATEGORY_LABEL, type Category } from "@/lib/feedback/schema";
import { signOut } from "@/features/auth/actions";

export const metadata = { title: "Profile" };

const LEVEL = { BEGINNER: "Beginner", INTERMEDIATE: "Intermediate", ADVANCED: "Advanced" } as Record<string, string>;

export default async function AvatarPage() {
  const user = await requireUser();
  const [{ loadout, worn }, cosmetics, owned, titles, patterns, masteries, xp] = await Promise.all([
    getWorn(user.id),
    db.cosmetic.findMany({ include: { topic: true, language: true }, orderBy: [{ languageId: "asc" }, { id: "asc" }] }),
    db.userCosmetic.findMany({ where: { userId: user.id } }),
    db.userTitle.findMany({ where: { userId: user.id }, include: { title: true } }),
    db.mistakePattern.findMany({ where: { userId: user.id }, orderBy: { count: "desc" }, take: 5 }),
    db.mastery.count({ where: { userId: user.id, tier: "MASTERED" } }),
    totalXp(user.id),
  ]);
  const ownedIds = new Set(owned.map((o) => o.cosmeticId));
  const equipped = parseJson<Record<string, string>>(loadout?.equipped, {});
  const equippedIds = new Set(Object.values(equipped));
  const items = cosmetics.map((c) => ({
    id: c.id,
    name: c.name,
    slot: c.slot,
    shape: c.shape,
    color: c.color,
    rarity: c.rarity,
    owned: ownedIds.has(c.id),
    equipped: equippedIds.has(c.id),
    unlockHint: c.topic ? `Master ${c.language?.name ?? ""} · ${LEVEL[c.level ?? ""] ?? ""} · ${c.topic.name}` : "Special",
  }));
  const maxPattern = Math.max(1, ...patterns.map((p) => p.count));

  return (
    <main className="page flex flex-col gap-5">
      <section className="flex flex-col items-center gap-2 text-center">
        <div className="rounded-[2rem] bg-sky p-3">
          <Chibi loadout={loadout ?? {}} cosmetics={worn} size={190} />
        </div>
        <h1 className="h1" data-testid="display-name">
          {user.profile?.displayName}
        </h1>
        {user.profile?.equippedTitle && <p className="chip bg-amber-100">🏅 {user.profile.equippedTitle}</p>}
        <p className="text-sm text-slate-500">
          ⭐ {xp} XP · 👑 {masteries} mastered · 🎩 {ownedIds.size} cosmetics
        </p>
        <div className="flex gap-2">
          <Link href="/profile" className="btn-secondary px-3 py-2 text-sm">
            ⚙️ Settings & privacy
          </Link>
          <Link href={`/player/${user.id}`} className="btn-secondary px-3 py-2 text-sm">
            🪪 My player card
          </Link>
        </div>
      </section>

      <TitlePicker titles={titles.map((t) => t.title.text)} current={user.profile?.equippedTitle ?? null} />

      <section className="card" aria-labelledby="mistakes-h" data-testid="common-mistakes">
        <h2 id="mistakes-h" className="h2">
          Your common mistakes
        </h2>
        {patterns.length === 0 ? (
          <p className="text-sm text-slate-500">Use “Get feedback” on your writing and recurring mistakes will appear here.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {patterns.map((p) => (
              <li key={p.id} className="flex items-center gap-2" data-subcategory={p.subcategory}>
                <span className={`cat-${p.category} rounded-full px-2 py-0.5 text-xs font-semibold`}>{CATEGORY_LABEL[p.category as Category] ?? p.category}</span>
                <span className="flex-1">
                  <span className="font-semibold capitalize">{p.subcategory.replace(/_/g, " ")}</span>
                  <span className="mt-1 block h-2 rounded-full bg-slate-100">
                    <span className="block h-2 rounded-full bg-brand" style={{ width: `${(p.count / maxPattern) * 100}%` }} />
                  </span>
                </span>
                <span className="text-sm text-slate-500">{p.count}×</span>
                <Link href={`/training/drill/${p.subcategory}`} className="chip bg-brand-soft">
                  Practice
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Wardrobe items={items} />

      <form action={signOut}>
        <button className="btn-ghost w-full">Sign out</button>
      </form>
    </main>
  );
}
