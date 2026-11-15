import Link from "next/link";
import { redirect } from "next/navigation";
import { devAutoLoginEmail, getCurrentUser } from "@/lib/auth";
import { Chibi } from "@/features/avatar/Chibi";
import { Icon, type IconName } from "@/components/Icon";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "map", title: "Explore a living town", text: "Order at the restaurant, haggle at the market, ask for directions at the station." },
  { icon: "compass", title: "Learn in any order", text: "Pick whatever you want to study, at your level. No locked paths." },
  { icon: "crown", title: "Master & collect", text: "Ace a topic's Mastery Quiz to earn gear for your chibi." },
];

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect("/map");
  if (devAutoLoginEmail()) redirect("/api/dev-login");
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-7 px-5 py-10">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="animate-float rounded-[2.5rem] bg-gradient-to-b from-sky to-brand-soft p-3 shadow-[var(--shadow-soft)]">
          <Chibi size={150} cosmetics={[{ slot: "HEAD", shape: "beret", color: "#d9a441", name: "Mango Beret" }]} />
        </div>
        <div>
          <p className="eyebrow">A cozy language adventure</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-ink">LinguaQuest</h1>
          <p className="mt-2 text-slate-600">Wander a little town, learn the words you need for each place, and collect keepsakes as you master them.</p>
        </div>
      </div>
      <ul className="flex flex-col gap-2.5">
        {FEATURES.map((f) => (
          <li key={f.title} className="card flex items-start gap-3 py-3">
            <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
              <Icon name={f.icon} size={18} />
            </span>
            <span>
              <span className="block font-bold">{f.title}</span>
              <span className="text-sm text-slate-600">{f.text}</span>
            </span>
          </li>
        ))}
      </ul>
      <Link href="/signin" className="btn-primary w-full text-lg">
        Begin your journey
      </Link>
      <nav className="flex justify-center gap-5 text-sm font-semibold text-muted">
        <Link href="/terms" className="hover:text-ink">Terms</Link>
        <Link href="/guidelines" className="hover:text-ink">Guidelines</Link>
        <Link href="/credits" className="hover:text-ink">Credits</Link>
      </nav>
    </main>
  );
}
