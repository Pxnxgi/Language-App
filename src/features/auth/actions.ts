"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  createMagicLink,
  demoLoginEnabled,
  endSession,
  findOrCreateUser,
  magicLinksShownOnScreen,
  startSession,
} from "@/lib/auth";
import { isValidEmail } from "@/lib/auth/token";
import { db } from "@/lib/db";
import { DEMO } from "@/lib/demo";

export interface LinkState {
  error?: string;
  sent?: boolean;
  devLink?: string;
  email?: string;
}

async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function requestMagicLink(_prev: LinkState, form: FormData): Promise<LinkState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!isValidEmail(email)) return { error: "Please enter a valid email address.", email };
  const recent = await db.magicLinkToken.count({ where: { email, createdAt: { gte: new Date(Date.now() - 10 * 60_000) } } });
  if (recent >= 5) return { error: "Too many sign-in links requested. Try again in a few minutes.", email };
  const link = await createMagicLink(email, await origin());
  if (magicLinksShownOnScreen()) return { sent: true, devLink: link, email };
  // A mail provider (EMAIL_SERVER) would send `link` here.
  console.info(`[auth] magic link for ${email} queued`);
  return { sent: true, email };
}

export async function demoLogin(form: FormData) {
  if (!demoLoginEnabled()) redirect("/signin");
  const email = String(form.get("email"));
  if (!Object.values(DEMO).includes(email)) redirect("/signin");
  const user = await findOrCreateUser(email);
  await startSession(user.id);
  redirect("/map");
}

export async function signOut() {
  await endSession();
  // go to sign-in (not "/") so switching accounts works even with dev auto-login
  redirect("/signin");
}
