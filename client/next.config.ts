import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Browsers call /api/v1/... on this site; Next.js forwards it to the Express API (no CORS, API host stays private).
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${process.env.API_URL ?? "http://localhost:4000"}/api/v1/:path*` }];
  },
  images: {
    // Product photos can also come from Cloudinary (admin media library, Phase 5).
    remotePatterns: [new URL("https://res.cloudinary.com/**")],
  },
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
