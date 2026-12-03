import { clientIp } from "@/lib/client-ip";
import { countryFromHeaders, recordClick } from "@/server/cpa-core";

/**
 * Publisher tracking link: /r/<publisherId>?offer=<offerId>&sub=<source>.
 *
 * Kept as a short, readable alias for /api/track. It uses the same fraud checks, duplicate
 * window and click insert, so both URLs produce identical, trustworthy data.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(req.url);
  const offerId = url.searchParams.get("offer");
  if (!offerId) return new Response("Not found", { status: 404 });

  const result = await recordClick({
    userId: slug,
    offerId,
    subId: url.searchParams.get("sub"),
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
    country: countryFromHeaders(req.headers),
    headers: req.headers,
  });

  if (!result.ok) return new Response(result.error, { status: result.status });

  return new Response(null, {
    status: 302,
    headers: {
      Location: result.destination,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
