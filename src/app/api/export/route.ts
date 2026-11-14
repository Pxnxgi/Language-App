import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** Data export: everything we store about the signed-in user, as JSON. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const data = await db.user.findUnique({
    where: { id: user.id },
    include: {
      profile: true,
      avatar: true,
      streak: true,
      lessonProgress: true,
      masteryAttempts: { include: { answers: true } },
      masteries: true,
      srsCards: true,
      xpEvents: true,
      cosmetics: true,
      titles: true,
      plazaQuizzes: { include: { items: true } },
      plazaPlays: true,
      plazaRatings: true,
      reports: true,
      feedbackReqs: { include: { issues: true } },
      mistakePatterns: true,
      chatThreads: { include: { messages: true } },
      translations: true,
    },
  });
  return new NextResponse(JSON.stringify({ exportedAt: new Date().toISOString(), user: data }, null, 2), {
    headers: {
      "content-type": "application/json",
      "content-disposition": `attachment; filename="linguaquest-export.json"`,
    },
  });
}
