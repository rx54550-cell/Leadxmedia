import { findApiKey, activeOffers } from "@/server/publisher";

const FIELDS = [
  "id",
  "name",
  "country",
  "device",
  "type",
  "category",
  "payout",
  "cap",
  "advertiser_name",
  "tracking_url",
  "is_top",
  "is_trending",
] as const;

function csvCell(value: unknown) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function xmlEscape(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Public offer feed. ?format=json|xml|csv (default json). An api key may be supplied as ?key=...
 * and a revoked key is rejected, which is how the dashboard's Generate / Revoke buttons take effect.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const key = url.searchParams.get("key");
  if (key) {
    const record = await findApiKey(key);
    if (!record) return new Response("Invalid or revoked API key", { status: 401 });
  }

  const format = (url.searchParams.get("format") ?? "json").toLowerCase();
  const country = url.searchParams.get("country")?.toUpperCase();
  const offers = (await activeOffers()).filter((offer) => !country || offer.country === country || offer.country === "All");
  const rows = offers.map((offer) => ({
    id: offer.id,
    name: offer.name,
    country: offer.country,
    device: offer.device,
    type: offer.type,
    category: offer.category,
    payout: Number(offer.payout),
    cap: offer.cap,
    advertiser_name: offer.advertiserName,
    tracking_url: offer.trackingUrl,
    is_top: offer.isTop,
    is_trending: offer.isTrending,
  }));

  if (format === "csv") {
    const body = [FIELDS.join(","), ...rows.map((row) => FIELDS.map((field) => csvCell(row[field])).join(","))].join("\n");
    return new Response(body, {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="leadxmedia-offers.csv"' },
    });
  }

  if (format === "xml") {
    const body = `<?xml version="1.0" encoding="UTF-8"?>\n<offers>\n${rows
      .map(
        (row) =>
          `  <offer>\n${FIELDS.map(
            (field) => `    <${field}>${xmlEscape(row[field])}</${field}>`,
          ).join("\n")}\n  </offer>`,
      )
      .join("\n")}\n</offers>`;
    return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8" } });
  }

  return Response.json({ count: rows.length, offers: rows });
}
