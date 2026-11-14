"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export async function switchLanguage(form: FormData) {
  const user = await requireUser();
  const id = String(form.get("languageId"));
  if (!(await db.language.findUnique({ where: { id } }))) return;
  await db.user.update({ where: { id: user.id }, data: { activeLangId: id } });
  revalidatePath("/", "layout");
}
