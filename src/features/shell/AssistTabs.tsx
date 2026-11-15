import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";

const TABS: { href: string; label: string; icon: IconName; key: "tutor" | "translate" }[] = [
  { href: "/tutor", label: "Tutor chat", icon: "chat", key: "tutor" },
  { href: "/translate", label: "Translate", icon: "translate", key: "translate" },
];

/** Segmented switch between the Tutor chat and Translate (one "Tutor" section in the bottom nav). */
export function AssistTabs({ active }: { active: "tutor" | "translate" }) {
  return (
    <nav aria-label="Tutor tools" className="grid grid-cols-2 gap-1 rounded-full border border-line bg-paper-deep/60 p-1">
      {TABS.map((t) => {
        const on = t.key === active;
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={on ? "page" : undefined}
            data-testid={`assist-${t.key}`}
            className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-sm font-extrabold transition ${
              on ? "bg-card text-brand-dark shadow-[var(--shadow-soft)]" : "text-muted hover:text-ink"
            }`}
          >
            <Icon name={t.icon} size={17} />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
