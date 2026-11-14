import "server-only";
import { db, parseJson } from "@/lib/db";

/** Shared helper: the cosmetics a user has equipped, ready for <Chibi>. */
export async function getWorn(userId: string) {
  const loadout = await db.avatarLoadout.findUnique({ where: { userId } });
  const equipped = parseJson<Record<string, string>>(loadout?.equipped, {});
  const ids = Object.values(equipped);
  const items = ids.length ? await db.cosmetic.findMany({ where: { id: { in: ids } } }) : [];
  return { loadout, worn: items.map((c) => ({ slot: c.slot, shape: c.shape, color: c.color, name: c.name, id: c.id })) };
}
