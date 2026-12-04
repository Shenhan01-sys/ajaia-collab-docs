import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets several local dev servers run side by side (NEXT_DIST_DIR=.next-x).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Lets you test two demo users side by side in dev: one window on
  // localhost, the other on 127.0.0.1 (separate cookies per host).
  allowedDevOrigins: ["127.0.0.1", "*.localhost"],
  serverExternalPackages: ["@libsql/client", "libsql"],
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
