import { requireUser } from "@/lib/auth";
import { getWorldMap } from "@/server/course";
import { WorldMap } from "@/features/map/WorldMap";

export const metadata = { title: "World" };

export default async function MapPage() {
  const user = await requireUser();
  const map = await getWorldMap(user.id, user.activeLangId ?? "es", user.placementLevel);
  if (!map) return <main className="page">Language not found.</main>;
  return (
    <main>
      <h1 className="sr-only">{map.language.name} world map</h1>
      <WorldMap key={map.language.id} map={map} />
    </main>
  );
}
