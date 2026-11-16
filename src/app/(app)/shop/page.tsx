import { requireUser } from "@/lib/auth";
import { Icon, type IconName } from "@/components/Icon";
import { getCoinBalance } from "@/server/coins";

export const metadata = { title: "Shop" };

/**
 * Placeholder. Planned: subscriptions, one-time passes, and a soft currency
 * ("Coins") for buying cosmetics. Nothing here is purchasable yet.
 */
const SECTIONS: { id: string; icon: IconName; title: string; text: string; items: { name: string; note: string }[] }[] = [
  {
    id: "subscriptions",
    icon: "crown",
    title: "Subscriptions",
    text: "Monthly or yearly plans with extra perks across every course.",
    items: [
      { name: "Monthly plan", note: "Unlimited Tutor chats, offline lessons" },
      { name: "Yearly plan", note: "Everything in monthly, plus a seasonal cosmetic" },
    ],
  },
  {
    id: "passes",
    icon: "ticket",
    title: "One-time passes",
    text: "Pay once for a short boost, no subscription needed.",
    items: [
      { name: "Streak freeze", note: "Keep your streak on a missed day" },
      { name: "Weekend pass", note: "Double XP from Friday to Sunday" },
    ],
  },
  {
    id: "currency",
    icon: "coin",
    title: "Coins",
    text: "A currency for buying cosmetics for your chibi. Earn some by playing, or top up.",
    items: [
      { name: "Pouch of coins", note: "Small top-up" },
      { name: "Chest of coins", note: "Best value" },
    ],
  },
];

export default async function ShopPage() {
  const user = await requireUser();
  const coins = await getCoinBalance(user.id);
  return (
    <main className="page flex flex-col gap-5 pb-28">
      <div>
        <p className="eyebrow">Coming soon</p>
        <h1 className="h1 flex items-center gap-2">
          <Icon name="bag" size={26} className="text-clay" /> Shop
        </h1>
        <p className="mt-1 text-slate-600">The shop is being set up. Nothing can be bought yet, and every lesson stays free to play.</p>
      </div>

      <div className="card flex items-center gap-3 py-3" data-testid="shop-balance">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-honey-soft text-[#8a6418]">
          <Icon name="coin" size={20} />
        </span>
        <div className="flex-1">
          <p className="text-sm font-semibold text-muted">Your coins</p>
          <p className="font-serif text-2xl leading-none font-semibold">{coins}</p>
        </div>
        <span className="text-xs text-muted">Earning coins is coming soon</span>
      </div>

      {SECTIONS.map((s) => (
        <section key={s.id} aria-labelledby={`${s.id}-h`} className="card flex flex-col gap-3" data-testid={`shop-${s.id}`}>
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-honey-soft text-[#9a6f1f]">
              <Icon name={s.icon} size={20} />
            </span>
            <div>
              <h2 id={`${s.id}-h`} className="h2">
                {s.title}
              </h2>
              <p className="text-sm text-slate-600">{s.text}</p>
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-2">
            {s.items.map((it) => (
              <li key={it.name} className="flex flex-col gap-1 rounded-2xl border border-dashed border-line bg-paper p-3">
                <span className="font-bold">{it.name}</span>
                <span className="text-xs text-muted">{it.note}</span>
                <span className="mt-auto pt-1 text-xs font-extrabold tracking-wide text-brand-dark uppercase">Soon</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
