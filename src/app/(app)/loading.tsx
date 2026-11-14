export default function Loading() {
  return (
    <div className="page flex flex-col gap-3" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-2/3 animate-pulse rounded-2xl bg-slate-200" />
      <div className="h-40 animate-pulse rounded-3xl bg-slate-200" />
      <div className="h-16 animate-pulse rounded-3xl bg-slate-200" />
      <div className="h-16 animate-pulse rounded-3xl bg-slate-200" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
