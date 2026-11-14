"use server";

import { revalidatePath } from "next/cache";
import { db, parseJson } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { SLOTS } from "@/lib/content/types";

/** Equip an owned cosmetic into its slot (replacing whatever was there). */
export async function equipCosmetic(cosmeticId: string) {
  const user = await requireUser();
  const owned = await db.userCosmetic.findUnique({
    where: { userId_cosmeticId: { userId: user.id, cosmeticId } },
    include: { cosmetic: true },
  });
  if (!owned) throw new Error("You don't own that item yet.");
  const loadout = await db.avatarLoadout.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
  const equipped = parseJson<Record<string, string>>(loadout.equipped, {});
  equipped[owned.cosmetic.slot] = cosmeticId;
  await db.avatarLoadout.update({ where: { userId: user.id }, data: { equipped: JSON.stringify(equipped) } });
  revalidatePath("/avatar");
}

export async function unequipSlot(slot: string) {
  const user = await requireUser();
  if (!(SLOTS as readonly string[]).includes(slot)) return;
  const loadout = await db.avatarLoadout.findUnique({ where: { userId: user.id } });
  if (!loadout) return;
  const equipped = parseJson<Record<string, string>>(loadout.equipped, {});
  delete equipped[slot];
  await db.avatarLoadout.update({ where: { userId: user.id }, data: { equipped: JSON.stringify(equipped) } });
  revalidatePath("/avatar");
}

export async function setTitle(titleText: string | null) {
  const user = await requireUser();
  if (titleText) {
    const owns = await db.userTitle.findFirst({ where: { userId: user.id, title: { text: titleText } } });
    if (!owns) throw new Error("You haven't earned that title.");
  }
  await db.profile.update({ where: { userId: user.id }, data: { equippedTitle: titleText } });
  revalidatePath("/avatar");
}

export async function updateLook(look: { skin: string; hair: string; hairColor: string; eyes: string; body: string }) {
  const user = await requireUser();
  const clean = Object.fromEntries(Object.entries(look).map(([k, v]) => [k, String(v).slice(0, 20)]));
  await db.avatarLoadout.upsert({ where: { userId: user.id }, create: { userId: user.id, ...clean }, update: clean });
  revalidatePath("/avatar");
}

