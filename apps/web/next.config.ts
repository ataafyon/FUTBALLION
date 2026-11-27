import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Monorepo paketleri TypeScript kaynağı olarak gelir; Next onları derlesin.
  transpilePackages: ["@futballion/engine", "@futballion/shared"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
