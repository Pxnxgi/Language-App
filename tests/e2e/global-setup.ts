import { execSync } from "node:child_process";

/** Fresh, seeded SQLite DB for every E2E run (demo accounts only). */
export default function globalSetup() {
  const env = { ...process.env, DATABASE_URL: "file:./e2e.db" };
  execSync("npx prisma db push --skip-generate", { stdio: "ignore", env });
  execSync("npx tsx prisma/seed/index.ts", { stdio: "ignore", env });
}
