import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db, parseJson } from "@/lib/db";
import {
  approveItem,
  resolveReport,
  reviewFlaggedAnswer,
  saveCosmetic,
  saveExerciseAnswers,
  saveTip,
  setLanguageReady,
  setUserStatus,
} from "@/features/admin/actions";

export const metadata = { title: "Admin" };

const TABS = [
  ["moderation", "Moderation"],
  ["content", "Content"],
  ["cosmetics", "Cosmetics"],
  ["users", "Users"],
  ["audit", "Audit log"],
] as const;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; topic?: string }> }) {
  const admin = await requireAdmin();
  const { tab = "moderation", topic } = await searchParams;
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <h1 className="h1">🛡️ Admin</h1>
        <Link href="/map" className="btn-ghost">
          Back to app
        </Link>
      </div>
      <nav aria-label="Admin sections" className="flex flex-wrap gap-2">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/admin?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`chip ${tab === k ? "bg-brand text-white" : ""}`}>
            {l}
          </Link>
        ))}
      </nav>
      {tab === "moderation" && <Moderation />}
      {tab === "content" && <Content topicId={topic} />}
      {tab === "cosmetics" && <Cosmetics />}
      {tab === "users" && <Users adminId={admin.id} />}
      {tab === "audit" && <Audit />}
    </main>
  );
}

async function Moderation() {
  const [reports, flaggedItems, flaggedAnswers] = await Promise.all([
    db.report.findMany({ where: { status: "OPEN" }, include: { reporter: { include: { profile: true } } }, orderBy: { createdAt: "asc" } }),
    db.plazaItem.findMany({ where: { judgeStatus: { in: ["FLAGGED", "REJECTED"] } }, include: { quiz: true } }),
    db.attemptAnswer.findMany({ where: { flagged: true }, take: 20, orderBy: { createdAt: "desc" } }),
  ]);
  const quizIds = reports.filter((r) => r.targetType === "PLAZA_QUIZ").map((r) => r.targetId);
  const quizzes = await db.plazaQuiz.findMany({ where: { id: { in: quizIds } } });
  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="reports-h">
        <h2 id="reports-h" className="h2">
          Open reports ({reports.length})
        </h2>
        {reports.length === 0 && <p className="text-slate-500">Queue is clear. 🎉</p>}
        <ul className="mt-2 flex flex-col gap-2">
          {reports.map((r) => {
            const quiz = quizzes.find((q) => q.id === r.targetId);
            return (
              <li key={r.id} className="card" data-testid={`report-${r.id}`}>
                <p className="font-bold">
                  {r.reason.replace(/_/g, " ").toLowerCase()} · {r.targetType.toLowerCase()}
                  {quiz && (
                    <>
                      {" "}
                      · <Link href={`/plaza/quiz/${quiz.id}`}>{quiz.title}</Link>
                    </>
                  )}
                </p>
                <p className="text-sm text-slate-600">
                  “{r.details}” — {r.reporter.profile?.displayName}
                </p>
                <form action={resolveReport} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="reportId" value={r.id} />
                  <label htmlFor={`note-${r.id}`} className="sr-only">
                    Moderator note
                  </label>
                  <input id={`note-${r.id}`} name="note" className="input py-1 text-sm" placeholder="Note (optional)" />
                  <button name="action" value="RESOLVE" className="btn-primary px-3 py-1 text-sm" data-testid="resolve-report">
                    Resolve
                  </button>
                  <button name="action" value="REMOVE_QUIZ" className="btn-danger px-3 py-1 text-sm">
                    Remove quiz
                  </button>
                  <button name="action" value="DISMISS" className="btn-secondary px-3 py-1 text-sm">
                    Dismiss
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="flags-h">
        <h2 id="flags-h" className="h2">
          AI-flagged Plaza items ({flaggedItems.length})
        </h2>
        <ul className="mt-2 flex flex-col gap-2">
          {flaggedItems.map((it) => (
            <li key={it.id} className="card">
              <p className="text-sm text-slate-500">{it.quiz.title}</p>
              <p className="font-semibold">{it.prompt}</p>
              <p className="text-sm">Answer: {parseJson<string[]>(it.answers, []).join(" / ")}</p>
              <p className="text-sm text-amber-700">
                {it.judgeStatus}: {it.judgeNote}
              </p>
              <form action={approveItem}>
                <input type="hidden" name="itemId" value={it.id} />
                <button className="btn-secondary mt-1 px-3 py-1 text-sm">Approve anyway</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="judge-h">
        <h2 id="judge-h" className="h2">
          Leniently graded answers to review ({flaggedAnswers.length})
        </h2>
        <ul className="mt-2 flex flex-col gap-2">
          {flaggedAnswers.map((a) => (
            <li key={a.id} className="card text-sm">
              <p>
                {a.prompt} → “{a.rawAnswer}” (expected “{a.correctAnswer}”, judged by {a.judgeMethod.toLowerCase()})
              </p>
              <form action={reviewFlaggedAnswer} className="mt-1 flex gap-2">
                <input type="hidden" name="answerId" value={a.id} />
                <button name="verdict" value="correct" className="btn-secondary px-3 py-1 text-sm">
                  Correct
                </button>
                <button name="verdict" value="wrong" className="btn-secondary px-3 py-1 text-sm">
                  Wrong
                </button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

async function Content({ topicId }: { topicId?: string }) {
  const languages = await db.language.findMany({ include: { regions: { orderBy: { order: "asc" }, include: { topics: { orderBy: { order: "asc" } } } } } });
  const pending = await db.exercise.groupBy({ by: ["reviewStatus"], _count: true });
  const topic = topicId
    ? await db.topic.findUnique({ where: { id: topicId }, include: { tips: true, exercises: { orderBy: [{ lessonId: "asc" }, { order: "asc" }] } } })
    : null;
  return (
    <div className="flex flex-col gap-4">
      <section className="card">
        <h2 className="h2">Native-speaker review</h2>
        <p className="text-sm text-slate-600">
          {pending.map((p) => `${p.reviewStatus.toLowerCase().replace(/_/g, " ")}: ${p._count}`).join(" · ")}
        </p>
        <ul className="mt-2 flex flex-col gap-1">
          {languages.map((l) => (
            <li key={l.id} className="flex items-center justify-between">
              <span>
                {l.name}: {l.ready ? "✅ ready" : "⏳ awaiting review"}
              </span>
              <form action={setLanguageReady}>
                <input type="hidden" name="languageId" value={l.id} />
                <input type="hidden" name="ready" value={String(!l.ready)} />
                <button className="btn-secondary px-3 py-1 text-sm">{l.ready ? "Mark not ready" : "Mark ready (requires all reviewed)"}</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2 className="h2">Topics</h2>
        <div className="mt-2 flex flex-wrap gap-1">
          {languages.flatMap((l) =>
            l.regions.flatMap((r) =>
              r.topics.map((t) => (
                <Link key={t.id} href={`/admin?tab=content&topic=${t.id}`} className={`chip text-xs ${t.id === topicId ? "bg-brand text-white" : ""}`}>
                  {l.id}: {t.name}
                </Link>
              )),
            ),
          )}
        </div>
      </section>
      {topic && (
        <>
          {topic.tips.map((tip) => (
            <form key={tip.id} action={saveTip} className="card flex flex-col gap-2">
              <h3 className="h2">Learning Tip</h3>
              <input type="hidden" name="tipId" value={tip.id} />
              <label htmlFor="tip-title" className="text-sm font-semibold">
                Title
              </label>
              <input id="tip-title" name="title" className="input text-base" defaultValue={tip.title} />
              <label htmlFor="tip-body" className="text-sm font-semibold">
                Body (supports **bold** and *italic*)
              </label>
              <textarea id="tip-body" name="body" className="input min-h-28 text-base" defaultValue={tip.body} />
              <button className="btn-primary self-start">Save tip</button>
            </form>
          ))}
          <section className="card">
            <h3 className="h2">Exercises ({topic.exercises.length})</h3>
            <p className="text-xs text-slate-500">Accepted answers are separated by “|”. The first is shown as the correct answer.</p>
            <ul className="mt-2 flex flex-col gap-2">
              {topic.exercises.map((e) => (
                <li key={e.id} className="rounded-2xl bg-slate-50 p-2 text-sm">
                  <p className="font-semibold">
                    {e.type} · {e.lessonId ?? "mastery"} — {e.prompt.split("\n")[0]}
                  </p>
                  <form action={saveExerciseAnswers} className="mt-1 flex flex-wrap items-center gap-2">
                    <input type="hidden" name="exerciseId" value={e.id} />
                    <label className="sr-only" htmlFor={`ans-${e.id}`}>
                      Answers
                    </label>
                    <input id={`ans-${e.id}`} name="answers" className="input flex-1 py-1 text-sm" defaultValue={parseJson<string[]>(e.answers, []).join(" | ")} />
                    <label className="flex items-center gap-1 text-xs">
                      <input type="checkbox" name="reviewed" defaultChecked={e.reviewStatus === "NATIVE_REVIEWED"} /> native-reviewed
                    </label>
                    <button className="btn-secondary px-3 py-1 text-xs">Save</button>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

async function Cosmetics() {
  const cosmetics = await db.cosmetic.findMany({ include: { topic: true, _count: { select: { owners: true } } }, orderBy: { id: "asc" } });
  return (
    <ul className="flex flex-col gap-2">
      {cosmetics.map((c) => (
        <li key={c.id} className="card">
          <form action={saveCosmetic} className="flex flex-wrap items-center gap-2 text-sm">
            <input type="hidden" name="cosmeticId" value={c.id} />
            <span className="w-28 text-xs text-slate-500">
              {c.slot} · {c.topic?.name} · {c._count.owners} owners
            </span>
            <label className="sr-only" htmlFor={`n-${c.id}`}>
              Name
            </label>
            <input id={`n-${c.id}`} name="name" className="input flex-1 py-1 text-sm" defaultValue={c.name} />
            <label className="sr-only" htmlFor={`c-${c.id}`}>
              Colour
            </label>
            <input id={`c-${c.id}`} name="color" type="color" defaultValue={c.color} className="h-9 w-12" />
            <label className="sr-only" htmlFor={`r-${c.id}`}>
              Rarity
            </label>
            <select id={`r-${c.id}`} name="rarity" defaultValue={c.rarity} className="input w-32 py-1 text-sm">
              {["COMMON", "RARE", "EPIC", "LEGENDARY"].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <button className="btn-secondary px-3 py-1 text-xs">Save</button>
          </form>
        </li>
      ))}
    </ul>
  );
}

async function Users({ adminId }: { adminId: string }) {
  const users = await db.user.findMany({ include: { profile: true, _count: { select: { reports: true, plazaQuizzes: true } } }, orderBy: { createdAt: "asc" }, take: 100 });
  return (
    <ul className="flex flex-col gap-2">
      {users.map((u) => (
        <li key={u.id} className="card flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>
            <strong>{u.profile?.displayName}</strong> · {u.email} · {u.role} {u.suspended && <span className="chip bg-red-100 text-xs">suspended</span>}
            <span className="block text-xs text-slate-500">
              born {u.birthYear ?? "?"} · {u._count.plazaQuizzes} quizzes · {u._count.reports} reports filed
            </span>
          </span>
          {u.id !== adminId && (
            <form action={setUserStatus} className="flex gap-1">
              <input type="hidden" name="userId" value={u.id} />
              <button name="op" value={u.suspended ? "unsuspend" : "suspend"} className="btn-secondary px-3 py-1 text-xs">
                {u.suspended ? "Unsuspend" : "Suspend"}
              </button>
              <button name="op" value={u.role === "ADMIN" ? "removeAdmin" : "makeAdmin"} className="btn-secondary px-3 py-1 text-xs">
                {u.role === "ADMIN" ? "Remove admin" : "Make admin"}
              </button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}

async function Audit() {
  const logs = await db.auditLog.findMany({ include: { actor: { include: { profile: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left">
          <th scope="col">When</th>
          <th scope="col">Who</th>
          <th scope="col">Action</th>
          <th scope="col">Target</th>
        </tr>
      </thead>
      <tbody>
        {logs.map((l) => (
          <tr key={l.id} className="odd:bg-white" data-testid="audit-row">
            <td className="p-1 whitespace-nowrap">{l.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
            <td className="p-1">{l.actor?.profile?.displayName ?? "system"}</td>
            <td className="p-1">{l.action}</td>
            <td className="p-1 text-xs">{l.target}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
