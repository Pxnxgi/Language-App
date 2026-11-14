import { execSync } from "node:child_process";

/** Prepare an isolated SQLite DB for unit/integration tests. */
export default function setup() {
  execSync("npx prisma db push --skip-generate", {
    stdio: "ignore",
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
  });
}
