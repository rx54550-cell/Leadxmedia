import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * LeadXMedia is CPA-only. Public pages may be indexed; the dashboard, admin console,
 * API and checkout endpoints may not.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/api/"] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
