import { csvResponse, toCsv } from "@/lib/csv";
import {
  listClicks,
  listConversions,
  listFraudLogs,
  listPostbacks,
  TRACKING_TABS,
  type TrackingFilters,
  type TrackingTab,
} from "@/server/admin-tracking";
import { adminContext, canAdmin, recordAdminAudit } from "@/server/admin-rbac";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await adminContext();
  if (!canAdmin(ctx, "tracking.read")) return new Response("Not found", { status: 404 });

  const sp = new URL(request.url).searchParams;
  const requested = (sp.get("tab") ?? "conversions") as TrackingTab;
  const tab: TrackingTab = TRACKING_TABS.includes(requested) ? requested : "conversions";
  const filters: TrackingFilters = {
    q: sp.get("q") ?? "",
    status: sp.get("status") ?? "",
    offer: sp.get("offer") ?? "",
    publisher: sp.get("publisher") ?? "",
    from: sp.get("from") ?? "",
    to: sp.get("to") ?? "",
  };

  const iso = (d: Date | null | undefined) => (d ? d.toISOString() : "");
  let headers: string[] = [];
  let rows: unknown[][] = [];
  let name = tab;

  if (tab === "clicks") {
    headers = ["When", "Click ID", "Offer", "Publisher", "GEO", "Sub ID", "Traffic source", "Creative", "Landing page", "IP", "User agent"];
    rows = (await listClicks(filters, 5000)).map((r) => [
      iso(r.createdAt), r.id, r.offerName, r.publisherEmail, r.country ?? "", r.subId ?? "",
      r.trafficSource ?? "", r.creative ?? "", r.landingPage ?? "", r.ip ?? "", r.userAgent ?? "",
    ]);
  } else if (tab === "postbacks") {
    headers = ["When", "Postback", "Click ID", "Offer", "Publisher", "Status", "Source", "HTTP"];
    rows = (await listPostbacks(filters, 5000)).map((r) => [
      iso(r.createdAt), r.id, r.clickId, r.offerName ?? "", r.publisherEmail ?? "", r.status, r.source, r.responseStatus ?? "",
    ]);
  } else if (tab === "fraud") {
    headers = ["When", "Log", "Click ID", "Offer", "Publisher", "Reason", "IP"];
    rows = (await listFraudLogs(filters, 5000)).map((r) => [
      iso(r.createdAt), r.id, r.clickId, r.offerName ?? "", r.publisherEmail ?? "", r.reason, r.ip ?? "",
    ]);
  } else {
    name = "conversions";
    headers = ["When", "Conversion", "Click ID", "Offer", "Advertiser", "Publisher", "GEO", "Sub ID", "Payout USD", "Revenue USD", "Status"];
    rows = (await listConversions(filters, 5000)).map((r) => [
      iso(r.createdAt), r.id, r.clickId, r.offerName, r.advertiserName, r.publisherEmail,
      r.country ?? "", r.subId ?? "", r.payout, r.revenue, r.status,
    ]);
  }

  await recordAdminAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "export.csv",
    targetType: "tracking",
    detail: { tab: name, count: rows.length, filters: Object.fromEntries(sp) },
  });

  return csvResponse(`tracking-${name}-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(headers, rows));
}
