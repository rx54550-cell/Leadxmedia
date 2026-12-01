import { cpaClick, cpaOffer, user } from "@leadxmedia/db";
import { and, eq } from "drizzle-orm";
import { clientIp } from "@/lib/client-ip";
import { createId } from "@/lib/id";
import { getSession } from "@/server/auth";
import { db } from "@/server/db";
import { limit } from "@/server/ratelimit";

/**
 * Publisher tracking link: /r/<publisherId>?offer=<offerId>&sub=<source>.
 *
 * The dashboard shows exactly this URL. It records a real cpa_click for that publisher and
 * forwards to the advertiser with the click id as subId, which the postback reports back.
 * If the publisher follows their own link while signed in, the click is forwarded but NOT
 * recorded, so testing your own links never pollutes real traffic data.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(req.url);
  const offerId = url.searchParams.get("offer");
  if (!offerId) return new Response("Not found", { status: 404 });

  const ip = clientIp(req);
  const [allowed, offerRows, publisherRows] = await Promise.all([
    limit(`network-r:${ip ?? "unknown"}`, 120, 60_000),
    db()
      .select()
      .from(cpaOffer)
      .where(and(eq(cpaOffer.id, offerId), eq(cpaOffer.isActive, true)))
      .limit(1),
    db().select({ id: user.id }).from(user).where(eq(user.id, slug)).limit(1),
  ]);

  if (!allowed.ok) return new Response("Too many requests", { status: 429 });
  const offer = offerRows[0];
  const publisher = publisherRows[0];
  if (!offer || !publisher) return new Response("Not found", { status: 404 });

  let destination: URL;
  try {
    destination = new URL(offer.trackingUrl);
  } catch {
    return new Response("Offer destination unavailable", { status: 502 });
  }

  // Signed-in publisher following their own link: forward, but do not record a click.
  const session = await getSession().catch(() => null);
  const selfClick = session?.user.id === publisher.id;

  const clickId = createId("clk");
  const sub = url.searchParams.get("sub")?.slice(0, 120) || null;
  const country =
    (req.headers.get("x-vercel-ip-country") ?? req.headers.get("cf-ipcountry"))?.toUpperCase() ?? null;

  if (!selfClick) {
    try {
      await db().insert(cpaClick).values({
        id: clickId,
        offerId: offer.id,
        userId: publisher.id,
        ip,
        userAgent: req.headers.get("user-agent")?.slice(0, 500) ?? null,
        country,
        subId: sub,
      });
    } catch (error) {
      console.error("[tracking] click not recorded", error);
      return new Response("Not found", { status: 404 });
    }

    destination.searchParams.set("subId", clickId);
    if (sub) destination.searchParams.set("sub1", sub);
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: destination.toString(),
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
