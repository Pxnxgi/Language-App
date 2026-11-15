import { NextResponse, type NextRequest } from "next/server";
import { devAutoLoginEmail, findOrCreateUser, startSession } from "@/lib/auth";

/**
 * Development shortcut: signs in as DEV_AUTO_LOGIN (e.g. the demo learner) and
 * goes straight to the app, skipping the landing and sign-in screens.
 * Disabled in production builds and whenever DEV_AUTO_LOGIN is unset.
 */
export async function GET(req: NextRequest) {
  const email = devAutoLoginEmail();
  if (!email) return new NextResponse("Not found", { status: 404 });
  const next = req.nextUrl.searchParams.get("next") ?? "/map";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/map";
  const user = await findOrCreateUser(email);
  await startSession(user.id);
  return NextResponse.redirect(new URL(safeNext, req.url));
}
