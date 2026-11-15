import Link from "next/link";
import { redirect } from "next/navigation";
import { demoLoginEnabled, getCurrentUser, googleEnabled } from "@/lib/auth";
import { demoLogin } from "@/features/auth/actions";
import { SignInForm } from "@/features/auth/SignInForm";
import { DEMO } from "@/lib/demo";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getCurrentUser()) redirect("/map");
  const { error } = await searchParams;
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-10">
      <div className="text-center">
        <Link href="/" className="font-serif text-3xl font-semibold text-brand-dark">
          LinguaQuest
        </Link>
        <p className="mt-1 text-slate-600">Welcome back, traveller.</p>
      </div>
      {error === "link" && (
        <p role="alert" className="rounded-2xl bg-red-50 p-3 text-center text-bad">
          That sign-in link is invalid or has expired. Request a new one.
        </p>
      )}
      {error === "suspended" && (
        <p role="alert" className="rounded-2xl bg-red-50 p-3 text-center text-bad">
          This account is suspended.
        </p>
      )}
      <div className="card flex flex-col gap-3 p-5">
        <SignInForm />
        {googleEnabled() ? (
          <a href="/api/auth/google" className="btn-secondary w-full">
            Continue with Google
          </a>
        ) : (
          <p className="text-center text-xs text-muted">Google sign-in appears here once OAuth keys are configured.</p>
        )}
      </div>
      {demoLoginEnabled() && (
        <div className="card p-5">
          <h2 className="h2 mb-3 flex items-center gap-2">
            <Icon name="sparkle" size={18} className="text-honey" /> Try a demo traveller
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {[
              ["Learner", DEMO.learner],
              ["Admin", DEMO.admin],
              ["Mia (friend)", DEMO.friend],
              ["Under-13", DEMO.kid],
            ].map(([label, email]) => (
              <form key={email} action={demoLogin}>
                <input type="hidden" name="email" value={email} />
                <button className="btn-secondary w-full py-2.5 text-sm" type="submit">
                  {label}
                </button>
              </form>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
