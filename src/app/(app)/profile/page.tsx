import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { canSeeMature, isUnder13 } from "@/lib/auth/rules";
import { ProfileForm } from "@/features/profile/ProfileForm";
import { deleteAccount } from "@/features/profile/actions";
import { CaptionsToggle } from "@/features/profile/CaptionsToggle";

export const metadata = { title: "Profile" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;
  const p = user.profile!;
  return (
    <main className="page flex flex-col gap-4">
      <Link href="/avatar" className="btn-ghost self-start">
        ← Profile
      </Link>
      <h1 className="h1">Settings & privacy</h1>
      <ProfileForm
        displayName={p.displayName}
        isPublic={p.isPublic}
        showStats={p.showStats}
        reducedMotion={p.reducedMotion}
        showMature={p.showMature}
        under13={isUnder13(user)}
        canMature={canSeeMature(user)}
      />
      <CaptionsToggle />
      <section className="card flex flex-col gap-2">
        <h2 className="h2">Your data</h2>
        <p className="text-sm text-slate-600">Download everything LinguaQuest stores about you as JSON.</p>
        <a href="/api/export" className="btn-secondary" download data-testid="export">
          ⬇️ Export my data
        </a>
      </section>
      <section className="card flex flex-col gap-2 border-red-200">
        <h2 className="h2 text-bad">Delete account</h2>
        <p className="text-sm text-slate-600">This permanently deletes your progress, cosmetics, quizzes and chats. It cannot be undone.</p>
        <form action={deleteAccount} className="flex flex-col gap-2">
          <label htmlFor="confirm" className="text-sm">
            Type <strong>DELETE</strong> to confirm
          </label>
          <input id="confirm" name="confirm" className="input" autoComplete="off" />
          {error === "confirm" && (
            <p role="alert" className="text-sm text-bad">
              Type DELETE exactly to confirm.
            </p>
          )}
          <button className="btn-danger" data-testid="delete-account">
            Delete my account
          </button>
        </form>
      </section>
    </main>
  );
}
