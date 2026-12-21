import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le code partagé (calculs, types) est en TypeScript brut : Next le compile.
  transpilePackages: ["@flair/shared"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  poweredByHeader: false,
};

export default nextConfig;
