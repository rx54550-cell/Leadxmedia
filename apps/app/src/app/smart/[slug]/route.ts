import { clientIp } from "@/lib/client-ip";
import { countryFromHeaders, recordClick } from "@/server/cpa-core";
import { bestOfferForTraffic, getSmartLink } from "@/server/publisher";

function deviceFromRequest(req: Request): "iOS" | "Android" | "Desktop" {
  const param = new URL(req.url).searchParams.get("device");
  if (param === "iOS" || param === "Android" || param === "Desktop") return param;
  const ua = req.headers.get("user-agent") ?? "";
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/android/i.test(ua)) return "Android";
  return "Desktop";
}

/**
 * SmartLink: read the visitor GEO (or ?geo= for a deterministic test), pick the best active DB offer
 * for that country and device, record a real click and redirect.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const link = await getSmartLink(slug);
  if (!link) return new Response("SmartLink not found", { status: 404 });

  const url = new URL(req.url);
  const geo = (url.searchParams.get("geo") || countryFromHeaders(req.headers) || "").toUpperCase() || "US";
  const device = deviceFromRequest(req);
  const offer = await bestOfferForTraffic(geo, device);
  if (!offer) return new Response("No offer available for this traffic", { status: 404 });

  const result = await recordClick({
    userId: link.userId,
    offerId: offer.id,
    sub1: `smartlink:${slug}`,
    trafficSource: "SmartLink",
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
    country: geo,
    headers: req.headers,
  });

  if (!result.ok) return new Response(result.error, { status: result.status });

  return new Response(null, {
    status: 302,
    headers: { Location: result.destination, "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
