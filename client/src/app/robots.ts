import type { MetadataRoute } from "next";
import { SITE_URL } from "@/constants/app";

/**
 * /robots.txt: search engines may crawl the shop, but not the admin, the API, or pages that
 * are personal to one shopper (cart, checkout, wishlist) or endless (search results).
 * Those pages also say noindex themselves.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/cart", "/checkout", "/wishlist", "/search"],
    },
    sitemap: new URL("/sitemap.xml", SITE_URL).href,
  };
}
