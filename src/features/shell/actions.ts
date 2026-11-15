"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { enrollAndActivate } from "@/server/courses";

/** Switch to one of the learner's courses (from the header "Learning" menu). */
export async function switchLanguage(form: FormData) {
  const user = await requireUser();
  if (!(await enrollAndActivate(user.id, String(form.get("languageId"))))) return;
  revalidatePath("/", "layout");
}

/** Add a course from the catalog, make it active and open its world map. */
export async function addCourse(form: FormData) {
  const user = await requireUser();
  if (!(await enrollAndActivate(user.id, String(form.get("languageId"))))) redirect("/courses");
  revalidatePath("/", "layout");
  redirect("/map");
}
