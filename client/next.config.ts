import type { NextConfig } from "next";
import { apiUrlFrom } from "./src/lib/api-url";

const isDev = process.env.NODE_ENV === "development";

/** Checked here, before anything is built: a missing or mistyped API_URL stops the build with the reason. */
const API_URL = apiUrlFrom(process.env);

/**
 * What the shop's and the admin's pages may load (the API sends its own headers). Scripts and
 * styles come from this site only. Inline ones are allowed: Next.js writes inline scripts into
 * the prebuilt page shells, which can't carry a per-request nonce (cacheComponents), and
 * next/image and the animations set inline styles. Photos may come from any https site, as
 * product and homepage photos are links the admin pastes. In development React also needs
 * eval, and the page reloads through a websocket.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // https only, for two years (Vercel sends this too; this keeps it when the shop is hosted elsewhere).
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // No other site may show these pages in a frame (also frame-ancestors above, for older browsers).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Features the shop never uses. Sharing and copying a product's link stay allowed.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The shop's own photos: browsers keep them 30 days instead of checking each one on every
      // visit. A photo that changes gets a new file name (src/constants/images.ts).
      { source: "/images/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }] },
    ];
  },
  // Browsers call /api/v1/... on this site; Next.js forwards it to the Express API (no CORS, API host stays private).
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${API_URL}/api/v1/:path*` }];
  },
  images: {
    // Photos are resized by the service that stores them, not by Next's resizer: on Vercel, where the
    // shop and the API run as two services (vercel.json), /_next/image answered 404 and every photo
    // showed broken. The loader asks Unsplash and Cloudinary for each photo at the width it's shown;
    // any other photo, the shop's own files included, is shown as it is (src/lib/images.ts).
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    // Next's widths plus 1440, the width a product photo needs on a high-resolution laptop (672px × 2):
    // without it the browser takes the 1920 one, almost twice the download, for no visible gain.
    deviceSizes: [640, 750, 828, 1080, 1200, 1440, 1920, 2048, 3840],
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
