import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Chibi } from "@/features/avatar/Chibi";

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect(user.onboardedAt ? "/map" : "/onboarding");
  return (
    <main id="main" className="page flex min-h-dvh flex-col items-center justify-center gap-6 text-center">
      <div className="animate-float">
        <Chibi
          size={180}
          background
          cosmetics={[
            { slot: "HEAD", shape: "beret", color: "#f59e0b", name: "Mango Beret" },
            { slot: "AURA", shape: "sparkles", color: "#facc15" },
          ]}
        />
      </div>
      <div>
        <h1 className="text-4xl font-black tracking-tight text-brand-dark">LinguaQuest</h1>
        <p className="mt-2 text-lg text-slate-600">
          Explore a world map for every language. Clear lessons, prove mastery, and collect exclusive gear for your chibi.
        </p>
      </div>
      <ul className="grid w-full grid-cols-3 gap-2 text-sm">
        <li className="card p-3">🗺️<br />World maps</li>
        <li className="card p-3">🏆<br />Mastery quizzes</li>
        <li className="card p-3">🎩<br />Cosmetics</li>
      </ul>
      <Link href="/signin" className="btn-primary w-full text-lg">
        Start your quest
      </Link>
      <nav className="flex gap-4 text-sm text-slate-500">
        <Link href="/terms">Terms</Link>
        <Link href="/guidelines">Guidelines</Link>
        <Link href="/credits">Credits</Link>
      </nav>
    </main>
  );
}
