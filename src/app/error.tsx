"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main" className="page flex min-h-dvh flex-col items-center justify-center gap-3 text-center" data-testid="error-page">
      <p className="text-6xl">🌧️</p>
      <h1 className="h1">Something went wrong</h1>
      <p className="text-slate-600">We hit a snag loading this page. Your progress is safe.</p>
      <div className="flex gap-2">
        <button className="btn-primary" onClick={reset}>
          Try again
        </button>
        <Link href="/map" className="btn-secondary">
          Map
        </Link>
      </div>
    </main>
  );
}
