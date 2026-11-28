import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FUTBALLION",
    short_name: "FUTBALLION",
    lang: "tr",
    start_url: "/",
    display: "standalone",
    background_color: "#0e0f14",
    theme_color: "#0e0f14",
    icons: [
      { src: "/apple-icon.png", sizes: "192x192", type: "image/png" },
      { src: "/apple-icon1.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
