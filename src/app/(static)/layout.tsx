import Link from "next/link";

export default function StaticLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="page flex flex-col gap-4">
      <Link href="/" className="btn-ghost self-start">
        ← LinguaQuest
      </Link>
      <article className="card flex flex-col gap-3 leading-relaxed [&_h2]:mt-2 [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">{children}</article>
    </main>
  );
}
