"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

async function audit(actorId: string, action: string, target: string, meta: unknown = {}) {
  await db.auditLog.create({ data: { actorId, action, target, meta: JSON.stringify(meta) } });
}

export async function resolveReport(form: FormData) {
  const admin = await requireAdmin();
  const reportId = String(form.get("reportId"));
  const action = z.enum(["DISMISS", "REMOVE_QUIZ", "WARN_USER", "RESOLVE"]).parse(form.get("action"));
  const note = String(form.get("note") ?? "").slice(0, 300);
  const report = await db.report.findUniqueOrThrow({ where: { id: reportId } });
  if (action === "REMOVE_QUIZ" && report.targetType === "PLAZA_QUIZ") {
    await db.plazaQuiz.update({ where: { id: report.targetId }, data: { status: "REMOVED" } });
  }
  await db.report.update({ where: { id: reportId }, data: { status: action === "DISMISS" ? "DISMISSED" : "RESOLVED" } });
  await db.moderationAction.create({ data: { reportId, adminId: admin.id, action, note } });
  await audit(admin.id, `REPORT_${action}`, `report:${reportId}`, { note });
  revalidatePath("/admin");
}

export async function approveItem(form: FormData) {
  const admin = await requireAdmin();
  const itemId = String(form.get("itemId"));
  const item = await db.plazaItem.update({ where: { id: itemId }, data: { judgeStatus: "VERIFIED", judgeNote: "Approved by a moderator" } });
  await db.moderationAction.create({ data: { adminId: admin.id, action: "APPROVE_ITEM", note: itemId } });
  await audit(admin.id, "ITEM_APPROVED", `plazaItem:${itemId}`);
  const remaining = await db.plazaItem.count({ where: { quizId: item.quizId, judgeStatus: { not: "VERIFIED" } } });
  if (remaining === 0) await db.plazaQuiz.update({ where: { id: item.quizId }, data: { status: "PUBLISHED", publishedAt: new Date() } });
  revalidatePath("/admin");
}

export async function reviewFlaggedAnswer(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("answerId"));
  const correct = form.get("verdict") === "correct";
  await db.attemptAnswer.update({ where: { id }, data: { flagged: false, correct } });
  await audit(admin.id, "JUDGE_REVIEWED", `attemptAnswer:${id}`, { correct });
  revalidatePath("/admin");
}

export async function setUserStatus(form: FormData) {
  const admin = await requireAdmin();
  const userId = String(form.get("userId"));
  if (userId === admin.id) return;
  const field = z.enum(["suspend", "unsuspend", "makeAdmin", "removeAdmin"]).parse(form.get("op"));
  const data =
    field === "suspend" ? { suspended: true } : field === "unsuspend" ? { suspended: false } : field === "makeAdmin" ? { role: "ADMIN" } : { role: "USER" };
  await db.user.update({ where: { id: userId }, data });
  if (field === "suspend") await db.session.deleteMany({ where: { userId } });
  await db.moderationAction.create({ data: { adminId: admin.id, action: field.toUpperCase(), note: userId } });
  await audit(admin.id, `USER_${field.toUpperCase()}`, `user:${userId}`);
  revalidatePath("/admin");
}

export async function saveTip(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("tipId"));
  const title = z.string().trim().min(1).max(120).parse(form.get("title"));
  const body = z.string().trim().min(1).max(4000).parse(form.get("body"));
  await db.learningTip.update({ where: { id }, data: { title, body } });
  await audit(admin.id, "TIP_EDITED", `tip:${id}`);
  revalidatePath("/admin");
}

export async function saveExerciseAnswers(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("exerciseId"));
  const answers = String(form.get("answers") ?? "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  const reviewed = form.get("reviewed") === "on";
  await db.exercise.update({
    where: { id },
    data: { ...(answers.length ? { answers: JSON.stringify(answers) } : {}), reviewStatus: reviewed ? "NATIVE_REVIEWED" : "PENDING_NATIVE_REVIEW" },
  });
  await audit(admin.id, "EXERCISE_EDITED", `exercise:${id}`, { answers, reviewed });
  revalidatePath("/admin");
}

export async function setLanguageReady(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("languageId"));
  const ready = form.get("ready") === "true";
  if (ready) {
    const pending = await db.exercise.count({ where: { topic: { region: { languageId: id } }, reviewStatus: "PENDING_NATIVE_REVIEW" } });
    if (pending > 0) return; // native review is required before a language is marked ready
  }
  await db.language.update({ where: { id }, data: { ready } });
  await audit(admin.id, "LANGUAGE_READY", `language:${id}`, { ready });
  revalidatePath("/admin");
}

export async function saveCosmetic(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("cosmeticId"));
  const data = z
    .object({
      name: z.string().trim().min(1).max(60),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      rarity: z.enum(["COMMON", "RARE", "EPIC", "LEGENDARY"]),
    })
    .parse({ name: form.get("name"), color: form.get("color"), rarity: form.get("rarity") });
  await db.cosmetic.update({ where: { id }, data });
  await audit(admin.id, "COSMETIC_EDITED", `cosmetic:${id}`, data);
  revalidatePath("/admin");
}
