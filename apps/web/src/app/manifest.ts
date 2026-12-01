import type { MetadataRoute } from "next";

// GEL-12 (#315): kurulabilir uygulama. Maskelenebilir simgelerde logo güvenli alanda (%72) durur.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "FUTBALLION",
    short_name: "FUTBALLION",
    description: "Online futbol menajerlik oyunu: kulübünü kur, taktiğini ver, maçı canlı izle.",
    lang: "tr",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0e0f14",
    theme_color: "#0e0f14",
    categories: ["games", "sports"],
    icons: [
      { src: "/icon.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/apple-icon1.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
