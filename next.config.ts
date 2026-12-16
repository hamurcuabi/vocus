import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server in .next/standalone, used by `npx`, the desktop app and `npm start`.
  output: "standalone",
  outputFileTracingRoot: __dirname,
  // Store images are shown as they are; this also keeps the build free of platform-specific image code.
  images: { unoptimized: true },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
