import { NextRequest, NextResponse } from "next/server";
import { clientIp } from "@/lib/client-ip";
import { countryFromHeaders, recordClick } from "@/server/cpa-core";

export const dynamic = "force-dynamic";

function inputFrom(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  return {
    userId: p.get("p") ?? p.get("user") ?? p.get("publisher") ?? "",
    offerId: p.get("offer") ?? "",
    subId: p.get("sub") ?? p.get("subId") ?? null,
    sub1: p.get("sub1"),
    sub2: p.get("sub2"),
    sub3: p.get("sub3"),
    sub4: p.get("sub4"),
    sub5: p.get("sub5"),
    trafficSource: p.get("traffic"),
    creative: p.get("creative"),
    landingPage: p.get("lp"),
  };
}

function payload(req: NextRequest) {
  const { userId, offerId, subId, sub1, sub2, sub3, sub4, sub5, trafficSource, creative, landingPage } = inputFrom(req);
  return {
    userId,
    offerId,
    subId,
    sub1,
    sub2,
    sub3,
    sub4,
    sub5,
    trafficSource,
    creative,
    landingPage,
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
    country: countryFromHeaders(req.headers),
    headers: req.headers,
  };
}

const noStore = {
  "Cache-Control": "no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow",
};

/**
 * GET /api/track?p=<publisher>&offer=<offer>&sub=<source>
 *
 * Public tracking endpoint. Records a valid click or a fraud_logs row, then forwards the visitor
 * to the advertiser with the click id in subId. A refused click still reaches the offer, but it
 * never creates a cpa_click row and therefore never counts toward revenue.
 */
export async function GET(req: NextRequest) {
  const { userId, offerId } = inputFrom(req);
  if (!userId || !offerId) {
    return NextResponse.json({ error: "p and offer are required" }, { status: 400, headers: noStore });
  }

  const result = await recordClick(payload(req));
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status, headers: noStore });
  }

  return new Response(null, {
    status: 302,
    headers: { Location: result.destination, ...noStore },
  });
}

/** POST version for scripted tests; same checks, JSON response instead of a redirect. */
export async function POST(req: NextRequest) {
  const { userId, offerId } = inputFrom(req);
  if (!userId || !offerId) {
    return NextResponse.json({ error: "p and offer are required" }, { status: 400, headers: noStore });
  }

  const result = await recordClick(payload(req));
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status, headers: noStore });
  }

  return NextResponse.json(
    {
      ok: true,
      counted: result.counted,
      clickId: result.clickId,
      reason: result.reason ?? null,
      destination: result.destination,
    },
    { headers: noStore },
  );
}
