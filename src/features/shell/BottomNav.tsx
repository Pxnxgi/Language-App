"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icon";
import { SECTIONS as TABS } from "./sections";

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 [view-transition-name:bottom-nav] px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
      <ul className="mx-auto grid max-w-md grid-cols-5 rounded-[1.75rem] border border-line bg-card/95 p-1.5 shadow-[var(--shadow-lift)] backdrop-blur">
        {TABS.map((t) => {
          const active = t.match.some((m) => path.startsWith(m));
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-[1.25rem] py-1.5 text-[11px] font-extrabold transition ${
                  active ? "bg-brand-soft text-brand-dark" : "text-muted hover:text-ink"
                }`}
              >
                <Icon name={t.icon} size={22} strokeWidth={active ? 2.1 : 1.7} />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
