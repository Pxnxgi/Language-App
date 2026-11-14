import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="page flex min-h-dvh flex-col items-center justify-center gap-3 text-center">
      <p className="text-6xl">🧭</p>
      <h1 className="h1">This path isn’t on the map</h1>
      <p className="text-slate-600">The page you’re looking for doesn’t exist or isn’t available to you.</p>
      <Link href="/map" className="btn-primary">
        Back to the map
      </Link>
    </main>
  );
}
