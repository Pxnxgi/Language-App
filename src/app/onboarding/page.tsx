import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Onboarding } from "@/features/onboarding/Onboarding";

export const metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const user = await requireUser({ allowNotOnboarded: true });
  if (user.onboardedAt) redirect("/map");
  return (
    <main id="main" className="page">
      <Onboarding defaultName={user.profile?.displayName ?? ""} />
    </main>
  );
}
