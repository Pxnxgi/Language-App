import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getWorldMap } from "@/server/course";
import { MapView } from "@/features/map/MapView";

export const metadata = { title: "World Map" };

export default async function MapPage({ searchParams }: { searchParams: Promise<{ placed?: string }> }) {
  const user = await requireUser();
  const { placed } = await searchParams;
  const map = await getWorldMap(user.id, user.activeLangId ?? "es", user.placementLevel);
  if (!map) return <main className="page">Language not found.</main>;
  const counts = {
    mastered: map.topics.filter((t) => t.state === "MASTERED").length,
    cleared: map.topics.filter((t) => t.state === "CLEARED").length,
  };
  return (
    <main className="page pt-3">
      <div className="mb-2 flex items-end justify-between">
        <div>
          <h1 className="h1">
            {map.language.name} <span className="text-slate-400">{map.language.nativeName}</span>
          </h1>
          <p className="text-sm text-slate-500">
            👑 {counts.mastered} mastered · 🥉 {counts.cleared} cleared
          </p>
        </div>
        <Link href="/training" className="btn-secondary px-3 py-2 text-sm">
          🏋️ Review {map.dueCount > 0 && <span className="rounded-full bg-bad px-2 text-white">{map.dueCount}</span>}
        </Link>
      </div>
      {placed && (
        <p role="status" className="mb-2 rounded-2xl bg-brand-soft p-3 text-sm font-semibold">
          Great placement score! The Intermediate Highlands are open.
        </p>
      )}
      <MapView map={map} />
    </main>
  );
}
