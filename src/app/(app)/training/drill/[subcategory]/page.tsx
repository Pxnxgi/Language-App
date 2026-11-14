import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db, parseJson } from "@/lib/db";
import { seededShuffle } from "@/lib/content/generator";
import { toDTO } from "@/server/course";
import { Player } from "@/features/exercises/Player";
import { COURSES } from "../../../../../../data/content";

/** One-tap practice for a recurring mistake category: sentence-building items from topics tagged with it. */
export default async function DrillPage({ params }: { params: Promise<{ subcategory: string }> }) {
  const { subcategory } = await params;
  const user = await requireUser();
  const langId = user.activeLangId ?? "es";
  const lang = await db.language.findUniqueOrThrow({ where: { id: langId } });
  const tips = await db.learningTip.findMany({ where: { topic: { region: { languageId: langId } } } });
  const topicIds = tips.filter((t) => parseJson<string[]>(t.tags, []).includes(subcategory)).map((t) => t.topicId);
  const pool = await db.exercise.findMany({
    where: { topicId: { in: topicIds }, lessonId: { not: null }, type: { in: ["WORD_BANK", "MISSING_WORD", "TYPE_TRANSLATION"] } },
  });
  const picks = seededShuffle(pool, `${user.id}-${subcategory}-${Date.now()}`).slice(0, 8);
  return (
    <main className="page">
      <h1 className="sr-only">Drill: {subcategory.replace(/_/g, " ")}</h1>
      {picks.length === 0 ? (
        <div className="card flex flex-col gap-3 text-center">
          <p>No drills for “{subcategory.replace(/_/g, " ")}” yet.</p>
          <Link href="/training" className="btn-primary">
            Back
          </Link>
        </div>
      ) : (
        <Player
          mode="practice"
          title={`Drill: ${subcategory}`}
          exercises={picks.map((e) => toDTO(e, langId, "lesson"))}
          locale={lang.ttsLocale}
          spaceless={COURSES.find((c) => c.id === langId)?.spaceless ?? false}
          languageId={langId}
          exitHref="/training"
        />
      )}
    </main>
  );
}
