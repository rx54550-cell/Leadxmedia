/**
 * Canonical site URL for metadata, sitemap and JSON-LD.
 * Override with NEXT_PUBLIC_SITE_URL on a custom domain.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://leadxmedia.vercel.app").replace(
  /\/$/,
  "",
);

export const CONTACT_EMAIL = "support@leadxmedia.com";
export const FRAUD_EMAIL = "report@leadxmedia.com";
export const LEGAL_UPDATED = "December 2026";
