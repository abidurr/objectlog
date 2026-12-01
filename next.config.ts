import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // basePath: process.env.ENVIRONMENT === "local" ? "" : "/objectlog",
  // output: "export",
  // distDir: "dist",
  // assetPrefix: process.env.ENVIRONMENT === "local" ? "" : "/objectlog/",
  images: { unoptimized: true },
  compiler: {
    styledComponents: true,
  },
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
  },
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
