import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { displayStreak } from "@/lib/progress";
import { dayKey } from "@/lib/time";
import { xpThisWeek } from "@/server/progress";
import { BottomNav } from "@/features/shell/BottomNav";
import { CourseMenu } from "@/features/shell/CourseMenu";
import { getEnrolledCourses } from "@/server/courses";
import { getCoinBalance } from "@/server/coins";
import { OfflineBanner } from "@/features/shell/OfflineBanner";
import { NavTransitions } from "@/features/shell/NavTransitions";
import { Icon } from "@/components/Icon";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const current = user.activeLangId ?? "es";
  const [streak, courses, xp, coins] = await Promise.all([
    db.streak.findUnique({ where: { userId: user.id } }),
    getEnrolledCourses(user.id, current),
    xpThisWeek(user.id),
    getCoinBalance(user.id),
  ]);
  const days = streak ? displayStreak(streak, dayKey()) : 0;
  return (
    <>
      <header className="sticky top-0 z-30 px-3 pt-3 [view-transition-name:site-header]">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 rounded-full border border-line bg-card/90 py-1.5 pr-1.5 pl-1.5 sm:pl-4 shadow-[var(--shadow-soft)] backdrop-blur">
          <Link href="/map" className="flex items-center gap-1.5 font-serif text-lg font-semibold text-brand-dark" aria-label="LinguaQuest home">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-card sm:hidden">
              <Icon name="map" size={17} />
            </span>
            <span className="hidden sm:inline">LinguaQuest</span>
          </Link>
          <div className="flex items-center gap-1.5">
            <span className="chip border-transparent bg-clay-soft text-clay" title="Daily streak" aria-label={`${days} day streak`}>
              <Icon name="flame" size={16} /> {days}
            </span>
            <Link href="/shop" className="chip border-transparent bg-honey-soft text-[#8a6418]" title="Coins" aria-label={`${coins} coins`} data-testid="coin-balance">
              <Icon name="coin" size={16} /> {coins}
            </Link>
            <span className="chip border-transparent bg-brand-soft text-brand-dark" title="XP this week" aria-label={`${xp} XP this week`}>
              <Icon name="star" size={16} /> {xp}
            </span>
            {user.role === "ADMIN" && (
              <Link href="/admin" className="chip border-transparent bg-paper-deep" aria-label="Admin">
                <Icon name="shield" size={16} />
              </Link>
            )}
            <CourseMenu key={current} courses={courses} current={current} />
          </div>
        </div>
        <OfflineBanner />
      </header>
      <div id="main">{children}</div>
      <BottomNav />
      <NavTransitions />
    </>
  );
}
