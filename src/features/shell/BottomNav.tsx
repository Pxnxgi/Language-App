"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/map", label: "World Map", icon: "🗺️", match: ["/map", "/topic", "/lesson", "/mastery", "/training", "/history"] },
  { href: "/avatar", label: "Avatar", icon: "🧸", match: ["/avatar", "/profile"] },
  { href: "/tutor", label: "Tutor", icon: "💬", match: ["/tutor"] },
  { href: "/translate", label: "Translate", icon: "🔤", match: ["/translate"] },
  { href: "/plaza", label: "Plaza", icon: "🏛️", match: ["/plaza", "/player"] },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-slate-100 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {TABS.map((t) => {
          const active = t.match.some((m) => path.startsWith(m));
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold ${active ? "text-brand-dark" : "text-slate-500"}`}
              >
                <span className={`text-2xl ${active ? "" : "grayscale"}`} aria-hidden>
                  {t.icon}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
