import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LinguaQuest",
    short_name: "LinguaQuest",
    description: "Explore a world map for every language and earn cosmetics for your chibi.",
    start_url: "/map",
    display: "standalone",
    background_color: "#f0fdfa",
    theme_color: "#0d9488",
    orientation: "portrait",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
