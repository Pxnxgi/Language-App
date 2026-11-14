import Link from "next/link";
import { redirect } from "next/navigation";
import { demoLoginEnabled, getCurrentUser, googleEnabled } from "@/lib/auth";
import { demoLogin } from "@/features/auth/actions";
import { SignInForm } from "@/features/auth/SignInForm";
import { DEMO } from "@/lib/demo";

export const metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getCurrentUser()) redirect("/map");
  const { error } = await searchParams;
  return (
    <main id="main" className="page flex min-h-dvh flex-col justify-center gap-6">
      <div className="text-center">
        <Link href="/" className="text-3xl font-black text-brand-dark">
          LinguaQuest
        </Link>
        <p className="mt-1 text-slate-600">Sign in to continue your quest</p>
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
      <div className="card flex flex-col gap-3">
        <SignInForm />
        {googleEnabled() ? (
          <a href="/api/auth/google" className="btn-secondary w-full">
            Continue with Google
          </a>
        ) : (
          <p className="text-center text-xs text-slate-400">Google sign-in appears here once OAuth keys are configured.</p>
        )}
      </div>
      {demoLoginEnabled() && (
        <div className="card">
          <h2 className="h2 mb-2">Try a demo account</h2>
          <div className="grid grid-cols-2 gap-2">
            {[
              ["Learner", DEMO.learner],
              ["Admin", DEMO.admin],
              ["Mia (friend)", DEMO.friend],
              ["Under-13", DEMO.kid],
            ].map(([label, email]) => (
              <form key={email} action={demoLogin}>
                <input type="hidden" name="email" value={email} />
                <button className="btn-secondary w-full text-sm" type="submit">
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
