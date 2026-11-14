import { NextResponse, type NextRequest } from "next/server";
import { consumeMagicLink, findOrCreateUser, startSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const email = token ? await consumeMagicLink(token) : null;
  if (!email) return NextResponse.redirect(new URL("/signin?error=link", req.url));
  const user = await findOrCreateUser(email);
  if (user.suspended) return NextResponse.redirect(new URL("/signin?error=suspended", req.url));
  await startSession(user.id);
  return NextResponse.redirect(new URL(user.onboardedAt ? "/map" : "/onboarding", req.url));
}
