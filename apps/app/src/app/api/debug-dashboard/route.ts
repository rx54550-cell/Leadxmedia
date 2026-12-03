import { and, eq, inArray, sql } from "drizzle-orm";
import { cpaClick, cpaConversion } from "@leadxmedia/db";
import { getSession } from "@/server/auth";
import { db } from "@/server/db";
import { browseOffers, getDashboardData, getPublisherSettings } from "@/server/publisher";

export const dynamic = "force-dynamic";

/** Temporary production diagnostic. Removed once the dashboard load error is identified. */
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key");
  if (!key || key !== process.env.CPA_POSTBACK_SECRET) return new Response("Not found", { status: 404 });

  const session = await getSession();
  if (!session) return Response.json({ ok: false, stage: "session", message: "no session" }, { status: 401 });

  const result: Record<string, unknown> = { userId: session.user.id };
  try {
    const settings = await getPublisherSettings(session.user.id);
    result.settings = Boolean(settings);
  } catch (error) {
    result.settingsError = error instanceof Error ? error.message : String(error);
  }

  try {
    const data = await getDashboardData(session.user.id, {});
    result.dashboard = {
      groups: data.groups.length,
      clicks: data.validClicks,
      available: data.wallet.available,
    };
  } catch (error) {
    const e = error as Error & { cause?: { message?: string } };
    return Response.json(
      { ...result, ok: false, stage: "getDashboardData", message: e.message, cause: e.cause?.message, stack: e.stack },
      { status: 500 },
    );
  }

  try {
    const offers = await browseOffers(session.user.id, { tab: "top" });
    const top = offers.slice(0, 3);
    result.offers = top.map((offer) => offer.id);
    if (top.length) {
      const stats = await db()
        .select({
          offerId: cpaClick.offerId,
          clicks: sql<number>`count(*)::int`,
          revenue: sql<number>`coalesce(sum(${cpaConversion.payout}) filter (where ${cpaConversion.status} = 'APPROVED'), 0)::float8`,
        })
        .from(cpaClick)
        .leftJoin(cpaConversion, eq(cpaConversion.clickId, cpaClick.id))
        .where(and(eq(cpaClick.userId, session.user.id), inArray(cpaClick.offerId, top.map((offer) => offer.id))))
        .groupBy(cpaClick.offerId);
      result.offerStats = stats;
    }
  } catch (error) {
    const e = error as Error & { cause?: { message?: string } };
    return Response.json(
      { ...result, ok: false, stage: "topOffers", message: e.message, cause: e.cause?.message, stack: e.stack },
      { status: 500 },
    );
  }

  return Response.json({ ...result, ok: true });
}
