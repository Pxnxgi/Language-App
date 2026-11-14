import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { displayStreak } from "@/lib/progress";
import { dayKey } from "@/lib/time";
import { xpThisWeek } from "@/server/progress";
import { BottomNav } from "@/features/shell/BottomNav";
import { LanguageSwitcher } from "@/features/shell/LanguageSwitcher";
import { OfflineBanner } from "@/features/shell/OfflineBanner";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [streak, languages, xp] = await Promise.all([
    db.streak.findUnique({ where: { userId: user.id } }),
    db.language.findMany({ select: { id: true, name: true } }),
    xpThisWeek(user.id),
  ]);
  const days = streak ? displayStreak(streak, dayKey()) : 0;
  return (
    <>
      <header className="sticky top-0 z-30 border-b-2 border-slate-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-2">
          <LanguageSwitcher languages={languages} current={user.activeLangId ?? "es"} />
          <div className="flex items-center gap-2">
            <span className="chip" title="Daily streak" aria-label={`${days} day streak`}>
              🔥 {days}
            </span>
            <span className="chip" title="XP this week" aria-label={`${xp} XP this week`}>
              ⭐ {xp}
            </span>
            {user.role === "ADMIN" && (
              <Link href="/admin" className="chip bg-amber-100">
                Admin
              </Link>
            )}
          </div>
        </div>
        <OfflineBanner />
      </header>
      <div id="main">{children}</div>
      <BottomNav />
    </>
  );
}
