"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { slideDirection } from "./sections";

type ViewTransitionDoc = Document & { startViewTransition?: (update: () => Promise<void>) => { finished: Promise<void> } };

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean(document.querySelector(".reduce-motion"));
}

/**
 * Slides the screen left or right when a link moves to another section
 * (bottom nav order: World, Tutor, Shop, Plaza, Profile). Uses the View
 * Transitions API, so page layout is untouched (the fixed 3D map keeps
 * working); browsers without it, and reduced motion, just navigate.
 */
export function NavTransitions() {
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const arrived = useRef<(() => void) | null>(null);

  useEffect(() => {
    pathRef.current = pathname;
    arrived.current?.();
    arrived.current = null;
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      const dir = slideDirection(pathRef.current, url.pathname);
      const doc = document as ViewTransitionDoc;
      if (!dir || !doc.startViewTransition || reducedMotion()) return;

      e.preventDefault();
      document.documentElement.dataset.navDir = dir;
      const t = doc.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            arrived.current = resolve;
            router.push(url.pathname + url.search + url.hash);
            // never hold the old screen for long if the page is slow to commit
            setTimeout(resolve, 2500);
          }),
      );
      t.finished.finally(() => {
        delete document.documentElement.dataset.navDir;
      });
    };
    // capture phase: runs before next/link's own handler, which then sees defaultPrevented and stands down
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  return null;
}
