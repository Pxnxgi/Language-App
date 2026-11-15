import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LinguaQuest",
    short_name: "LinguaQuest",
    description: "Explore a world map for every language and earn cosmetics for your chibi.",
    start_url: "/map",
    display: "standalone",
    background_color: "#f7f0e3",
    theme_color: "#6f8f6a",
    orientation: "portrait",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
