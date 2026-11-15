import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { UPCOMING_COURSES } from "@/lib/courses";
import { getEnrolledCourses } from "@/server/courses";
import { addCourse } from "@/features/shell/actions";
import { Flag } from "@/components/Flag";
import { Icon } from "@/components/Icon";
import { worldFor } from "@/lib/map/world";

export const metadata = { title: "Courses" };

export default async function CoursesPage() {
  const user = await requireUser();
  const current = user.activeLangId ?? "es";
  const [languages, enrolled] = await Promise.all([
    db.language.findMany({
      orderBy: { name: "asc" },
      include: { regions: { select: { _count: { select: { topics: true } } } } },
    }),
    getEnrolledCourses(user.id, current),
  ]);
  const enrolledIds = new Set(enrolled.map((c) => c.id));
  const available = languages.map((l) => ({
    id: l.id,
    name: l.name,
    nativeName: l.nativeName,
    world: worldFor(l.mapTheme).title,
    topics: l.regions.reduce((n, r) => n + r._count.topics, 0),
    enrolled: enrolledIds.has(l.id),
    current: l.id === current,
  }));
  const upcoming = UPCOMING_COURSES.filter((u) => !languages.some((l) => l.id === u.id));

  return (
    <main className="page flex flex-col gap-5 pb-28">
      <div className="flex items-center gap-2">
        <Link href="/map" className="btn-ghost -ml-2 px-2" aria-label="Back to map">
          <Icon name="back" size={20} />
        </Link>
        <div>
          <p className="eyebrow">Add course</p>
          <h1 className="h1">Choose a language</h1>
        </div>
      </div>

      <section aria-labelledby="available-h" className="flex flex-col gap-2.5">
        <h2 id="available-h" className="h2">
          Available now
        </h2>
        <ul className="flex flex-col gap-2.5">
          {available.map((c) => (
            <li key={c.id} className="card flex items-center gap-3 py-3" data-testid={`catalog-${c.id}`}>
              <Flag lang={c.id} round size={46} />
              <div className="min-w-0 flex-1">
                <p className="font-serif text-lg leading-tight font-semibold">
                  {c.name} <span className="font-sans text-sm font-semibold text-muted">{c.nativeName}</span>
                </p>
                <p className="text-sm text-slate-600">
                  {c.world} · {c.topics} topics
                </p>
              </div>
              {c.enrolled ? (
                <form action={addCourse}>
                  <input type="hidden" name="languageId" value={c.id} />
                  <button className={c.current ? "btn-secondary px-3 py-2 text-sm" : "btn-primary px-3 py-2 text-sm"}>
                    {c.current ? "Learning" : "Continue"}
                  </button>
                </form>
              ) : (
                <form action={addCourse}>
                  <input type="hidden" name="languageId" value={c.id} />
                  <button className="btn-primary gap-1 px-3 py-2 text-sm" data-testid={`add-${c.id}`}>
                    <Icon name="plus" size={16} strokeWidth={2.2} /> Add
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>

      {upcoming.length > 0 && (
        <section aria-labelledby="soon-h" className="flex flex-col gap-2.5">
          <h2 id="soon-h" className="h2">
            Coming soon
          </h2>
          <ul className="grid grid-cols-2 gap-2.5">
            {upcoming.map((c) => (
              <li key={c.id} className="card flex items-center gap-2.5 py-3 opacity-75">
                <Flag lang={c.id} round size={32} />
                <div className="min-w-0">
                  <p className="truncate font-bold">{c.name}</p>
                  <p className="truncate text-xs text-muted">{c.nativeName}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
