import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import {
  getPublisherStats,
  getStatsFacets,
  getWalletSnapshot,
  periodFrom,
} from "@/server/cpa-core";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store, max-age=0" };

/**
 * GET /api/stats?period=today|7d|30d&geo=US&device=iOS
 *
 * Publisher-only. Every figure is a database aggregate over cpa_click / cpa_conversion /
 * fraud_logs. Fraud clicks are stored apart from cpa_click, so "validClicks" needs no
 * extra exclusion logic. EPC = approved earnings / valid clicks. CR = conversions / clicks.
 */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStore });
  if (session.user.role === "ADVERTISER") {
    return NextResponse.json({ error: "Publisher account required" }, { status: 403, headers: noStore });
  }

  const p = req.nextUrl.searchParams;
  const period = periodFrom(p.get("period"));
  const geo = p.get("geo")?.trim().toUpperCase() || null;
  const device = p.get("device")?.trim() || null;

  const [stats, facets, wallet] = await Promise.all([
    getPublisherStats(session.user.id, { period, geo, device }),
    getStatsFacets(session.user.id),
    getWalletSnapshot(session.user.id),
  ]);

  return NextResponse.json(
    {
      ...stats,
      wallet,
      facets,
    },
    { headers: noStore },
  );
}
