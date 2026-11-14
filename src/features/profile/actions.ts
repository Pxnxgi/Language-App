"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { endSession, requireUser } from "@/lib/auth";
import { canSeeMature, isUnder13 } from "@/lib/auth/rules";

const ProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(24),
  isPublic: z.boolean(),
  showStats: z.boolean(),
  reducedMotion: z.boolean(),
  showMature: z.boolean(),
});

export async function updateProfile(_: unknown, form: FormData): Promise<{ ok?: boolean; error?: string }> {
  const user = await requireUser();
  const parsed = ProfileSchema.safeParse({
    displayName: form.get("displayName"),
    isPublic: form.get("isPublic") === "on",
    showStats: form.get("showStats") === "on",
    reducedMotion: form.get("reducedMotion") === "on",
    showMature: form.get("showMature") === "on",
  });
  if (!parsed.success) return { error: "Display name must be 1–24 characters." };
  const d = parsed.data;
  await db.profile.update({
    where: { userId: user.id },
    data: {
      displayName: d.displayName,
      // under-13: never public; mature content only for verified adults
      isPublic: isUnder13(user) ? false : d.isPublic,
      showStats: d.showStats,
      reducedMotion: d.reducedMotion,
      showMature: canSeeMature(user) ? d.showMature : false,
    },
  });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteAccount(form: FormData) {
  const user = await requireUser();
  if (String(form.get("confirm")) !== "DELETE") redirect("/profile?error=confirm");
  await db.auditLog.create({ data: { action: "ACCOUNT_DELETED", target: `user:${user.id}` } });
  await endSession();
  await db.user.delete({ where: { id: user.id } }); // cascades to all user-owned rows
  redirect("/?deleted=1");
}
