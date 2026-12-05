import { adminContext, canAdmin, recordAdminAudit } from "@/server/admin-rbac";
import { listOffers } from "@/server/admin-offers";
import { csvResponse, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await adminContext();
  if (!canAdmin(ctx, "offer.read")) return new Response("Not found", { status: 404 });
  const sp = new URL(request.url).searchParams;
  const rows = await listOffers({
    q: sp.get("q") ?? "",
    status: sp.get("status") ?? "",
    visibility: sp.get("visibility") ?? "",
    model: sp.get("model") ?? "",
    geo: sp.get("geo") ?? "",
    advertiser: sp.get("advertiser") ?? "",
    type: sp.get("type") ?? "",
    device: sp.get("device") ?? "",
  });
  await recordAdminAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "export.csv",
    targetType: "offer",
    detail: { count: rows.length, filters: Object.fromEntries(sp) },
  });
  const csv = toCsv(
    ["ID", "Name", "Slug", "Advertiser", "Category", "Type", "Model", "Payout", "Revenue", "Margin", "Budget", "Country", "Extra GEOs", "Device", "OS", "Carrier", "Daily cap", "Total cap", "Per-publisher cap", "Visibility", "Status", "Active", "Smart link", "Top", "Trending", "Locker only", "Fast pay", "Tracking URL", "Postback URL", "Created"],
    rows.map((r) => [
      r.id,
      r.name,
      r.slug,
      r.advertiserName,
      r.category,
      r.type,
      r.payoutModel,
      r.payout,
      r.advertiserRevenue,
      r.margin,
      r.budget,
      r.country,
      r.geos.join(" "),
      r.device,
      r.os,
      r.carrier,
      r.cap ?? "",
      r.totalCap ?? "",
      r.perPublisherCap ?? "",
      r.visibility,
      r.status,
      r.isActive ? "yes" : "no",
      r.smartLink ? "yes" : "no",
      r.isTop ? "yes" : "no",
      r.isTrending ? "yes" : "no",
      r.isLockerOnly ? "yes" : "no",
      r.isFastPay ? "yes" : "no",
      r.trackingUrl,
      r.postbackUrl ?? "",
      r.createdAt.toISOString(),
    ]),
  );
  return csvResponse(`offers-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
