import { csvResponse, toCsv } from "@/lib/csv";
import { requireAdminPermission } from "@/server/admin-rbac";
import { recordAdminAudit } from "@/server/admin-rbac";
import { REPORT_GROUPS, reportRows, reportTotals, type ReportFilters, type ReportGroup } from "@/server/admin-reports";

export const dynamic = "force-dynamic";

const GROUP_LABEL: Record<ReportGroup, string> = {
  offer: "Offer",
  publisher: "Publisher",
  advertiser: "Advertiser",
  geo: "GEO",
  device: "Device",
  date: "Date",
};

export async function GET(request: Request) {
  const ctx = await requireAdminPermission("report.read");
  const sp = new URL(request.url).searchParams;
  const filters: ReportFilters = {
    q: sp.get("q") ?? "",
    range: sp.get("range") ?? "7d",
    group: sp.get("group") ?? "offer",
    offer: sp.get("offer") ?? "",
    advertiser: sp.get("advertiser") ?? "",
    publisher: sp.get("publisher") ?? "",
    country: sp.get("country") ?? "",
  };
  const group = (REPORT_GROUPS.includes(filters.group as ReportGroup) ? filters.group : "offer") as ReportGroup;

  const [rows, totals] = await Promise.all([reportRows(filters, 5000), reportTotals(filters)]);
  await recordAdminAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "export.csv",
    targetType: "report",
    detail: { group, range: filters.range, count: rows.length, filters: Object.fromEntries(sp) },
  });

  const csv = toCsv(
    [GROUP_LABEL[group], "Clicks", "Leads", "CR %", "Approved", "Pending", "Rejected", "Payout USD", "Revenue USD", "Margin USD", "EPC USD"],
    [
      ...rows.map((r) => [
        r.label, r.clicks, r.conversions, r.cr.toFixed(2), r.approved, r.pending, r.rejected,
        r.payout.toFixed(2), r.revenue.toFixed(2), r.margin.toFixed(2), r.epc.toFixed(4),
      ]),
      [
        "Total", totals.clicks, totals.conversions, totals.cr.toFixed(2), totals.approved, totals.pending, totals.rejected,
        totals.payout.toFixed(2), totals.revenue.toFixed(2), totals.margin.toFixed(2), totals.epc.toFixed(4),
      ],
    ],
  );
  return csvResponse(`report-${group}-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
