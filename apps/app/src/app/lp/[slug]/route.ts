import { clientIp } from "@/lib/client-ip";
import { countryFromHeaders, recordClick } from "@/server/cpa-core";
import { getLandingPage } from "@/server/publisher";

/**
 * Trackable landing page. Copying an LP link from the dashboard adds ?p=<publisherId>, so the visit
 * creates a real click attributed to that publisher before forwarding to the offer.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const row = await getLandingPage(slug);
  if (!row) return new Response("Landing page not found", { status: 404 });

  const url = new URL(req.url);
  const publisherId = url.searchParams.get("p") || row.page.userId;
  const destination = row.offer?.trackingUrl ?? row.page.url;

  if (!publisherId || !row.offer) {
    return new Response(null, { status: 302, headers: { Location: destination, "Cache-Control": "no-store" } });
  }

  const result = await recordClick({
    userId: publisherId,
    offerId: row.offer.id,
    sub1: `lp:${slug}`,
    trafficSource: "Landing Page",
    landingPage: slug,
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
    country: countryFromHeaders(req.headers),
    headers: req.headers,
  });

  const location = result.ok ? result.destination : destination;
  return new Response(null, {
    status: 302,
    headers: { Location: location, "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
