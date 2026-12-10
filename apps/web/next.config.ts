import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@aircourier/core", "@aircourier/client"],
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
