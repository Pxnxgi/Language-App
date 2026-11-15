"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { switchLanguage } from "./actions";

/**
 * Header course button: a round flag of the course being learned. Opens the
 * "Learning" menu listing the learner's courses, with "Add course" below.
 */
export function CourseMenu({ courses, current }: { courses: { id: string; name: string }[]; current: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const active = courses.find((c) => c.id === current);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        data-testid="course-menu-toggle"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Learning ${active?.name ?? current}. Change course`}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-9 w-9 items-center justify-center rounded-full ring-2 transition hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-honey-soft ${
          open ? "ring-brand" : "ring-card"
        }`}
      >
        <Flag lang={current} round size={34} />
      </button>

      {open && (
        <div
          id={menuId}
          data-testid="course-menu"
          className="animate-rise absolute top-full right-0 mt-2 w-60 rounded-[1.25rem] border border-line bg-card p-2 shadow-[var(--shadow-lift)]"
        >
          <p className="eyebrow px-2 pt-1 pb-1.5">Learning</p>
          <ul className="flex flex-col gap-0.5">
            {courses.map((c) => {
              const isCurrent = c.id === current;
              return (
                <li key={c.id}>
                  <form action={switchLanguage} onSubmit={() => setOpen(false)}>
                    <input type="hidden" name="languageId" value={c.id} />
                    <button
                      data-testid={`course-${c.id}`}
                      aria-current={isCurrent ? "true" : undefined}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left font-bold transition ${
                        isCurrent ? "bg-brand-soft text-brand-dark" : "hover:bg-paper"
                      }`}
                    >
                      <Flag lang={c.id} round size={26} />
                      <span className="flex-1">{c.name}</span>
                      {isCurrent && <Icon name="check" size={17} label="Current course" />}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
          <div className="mt-1.5 border-t border-line pt-1.5">
            <Link
              href="/courses"
              data-testid="add-course"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-2 py-2 font-bold text-brand-dark transition hover:bg-paper"
            >
              <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full border-2 border-dashed border-brand/60">
                <Icon name="plus" size={15} strokeWidth={2.2} />
              </span>
              Add course
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
