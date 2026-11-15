import type { Metadata, Viewport } from "next";
import "@fontsource-variable/nunito";
import "@fontsource-variable/fraunces";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { RegisterSW } from "@/features/shell/RegisterSW";

export const metadata: Metadata = {
  title: { default: "LinguaQuest", template: "%s · LinguaQuest" },
  description: "Explore a world map for each language, master topics, and earn cosmetics for your chibi avatar.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "LinguaQuest", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#6f8f6a",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  const reduce = user?.profile?.reducedMotion ? "reduce-motion" : "";
  return (
    <html lang="en">
      <body className={`min-h-dvh antialiased ${reduce}`}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-white focus:p-2">
          Skip to content
        </a>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
