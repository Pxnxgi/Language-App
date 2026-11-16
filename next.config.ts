import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // NEXT_DIST_DIR lets the E2E build use its own folder so it never clobbers a running `next dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  webpack(config, { dev }) {
    if (dev) {
      // Test runs write databases, build output and reports; don't let them trigger dev recompiles.
      const prev = config.watchOptions?.ignored;
      const extra = ["**/.next-e2e/**", "**/test-results/**", "**/playwright-report/**", "**/prisma/*.db", "**/prisma/*.db-journal", "**/*.db"];
      config.watchOptions = {
        ...config.watchOptions,
        ignored: [...(Array.isArray(prev) ? prev : typeof prev === "string" ? [prev] : ["**/node_modules/**", "**/.git/**"]), ...extra],
      };
    }
    return config;
  },
};

export default nextConfig;
