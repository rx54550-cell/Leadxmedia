import { clientIp } from "@/lib/client-ip";
import { countryFromHeaders, recordClick } from "@/server/cpa-core";
import { incrementLinkClicks, publisherLink } from "@/server/publisher";

/**
 * Public tracking entry point.
 *
 * Two shapes are supported:
 *  - /r/<linkId>?offer=<offerId>&sub1=...  (a link saved by the link builder)
 *  - /r/<publisherId>?offer=<offerId>&sub=...  (legacy direct link)
 *
 * The link builder URL is stored in publisher_links, so a click here always resolves to the
 * database row first. Fraud checks, duplicate windows and the click insert are shared with /api/track.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(req.url);
  const saved = await publisherLink(slug).catch(() => null);

  const offerId = saved?.link.offerId ?? url.searchParams.get("offer");
  if (!offerId) return new Response("Not found", { status: 404 });

  const userId = saved?.link.userId ?? slug;
  const sub = (key: string) => saved ? saved.link[key as "sub1"] : null;

  const result = await recordClick({
    userId,
    offerId,
    sub1: url.searchParams.get("sub1") ?? sub("sub1"),
    sub2: url.searchParams.get("sub2") ?? sub("sub2"),
    sub3: url.searchParams.get("sub3") ?? sub("sub3"),
    sub4: url.searchParams.get("sub4") ?? sub("sub4"),
    sub5: url.searchParams.get("sub5") ?? sub("sub5"),
    subId: url.searchParams.get("sub"),
    trafficSource: saved?.link.trafficSource ?? url.searchParams.get("traffic"),
    creative: saved?.link.creative ?? url.searchParams.get("creative"),
    landingPage: saved?.link.landingPage ?? url.searchParams.get("lp"),
    linkId: saved?.link.id ?? null,
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
    country: countryFromHeaders(req.headers),
    headers: req.headers,
  });

  if (!result.ok) return new Response(result.error, { status: result.status });

  if (saved && result.counted) await incrementLinkClicks(saved.link.id).catch(() => undefined);

  return new Response(null, {
    status: 302,
    headers: {
      Location: result.destination,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
