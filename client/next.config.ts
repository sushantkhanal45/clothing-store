import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Browsers call /api/v1/... on this site; Next.js forwards it to the Express API (no CORS, API host stays private).
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${process.env.API_URL ?? "http://localhost:4000"}/api/v1/:path*` }];
  },
  images: {
    // Photos are served as they are, not resized. On Vercel, where the shop and the API run as two
    // services (vercel.json), the resizer isn't set up: /_next/image answered 404 and every photo
    // showed broken. Remove this to resize again on a host that supports it.
    unoptimized: true,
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
