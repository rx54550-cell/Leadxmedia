import { Card } from "@leadxmedia/ui";
import { ChartColumn, Coins, MousePointerClick, ShieldAlert, Target, TrendUp } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import { PageHeader, Stat } from "@/components/page";
import { int, pct, usd } from "@/lib/network-format";
import { requireAdminPermission } from "@/server/admin-rbac";
import {
  REPORT_GROUPS,
  REPORT_RANGES,
  reportFacets,
  reportRows,
  reportTotals,
  type ReportFilters,
  type ReportGroup,
} from "@/server/admin-reports";
import { AdminToolbar } from "../_components/toolbar";

export const metadata: Metadata = { title: "Reports · Admin" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const head = "border-b border-border px-3 py-2.5 text-[10px] font-semibold tracking-[0.06em] text-subtle uppercase";
const cell = "border-b border-border px-3 py-2.5 text-[11px] text-muted last:border-b-0";

const GROUP_LABEL: Record<ReportGroup, string> = {
  offer: "Offer",
  publisher: "Publisher",
  advertiser: "Advertiser",
  geo: "GEO",
  device: "Device",
  date: "Date (UTC)",
};

const RANGE_LABEL: Record<string, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  all: "All time",
};

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPermission("report.read");
  const sp = await searchParams;
  const filters: ReportFilters = {
    q: first(sp.q),
    range: first(sp.range) || "7d",
    group: first(sp.group) || "offer",
    offer: first(sp.offer),
    advertiser: first(sp.advertiser),
    publisher: first(sp.publisher),
    country: first(sp.country),
  };
  const group = (REPORT_GROUPS.includes(filters.group as ReportGroup) ? filters.group : "offer") as ReportGroup;

  const [totals, rows, facets] = await Promise.all([
    reportTotals(filters),
    reportRows(filters),
    reportFacets(),
  ]);
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader
        title="Reports"
        description="Cross-network performance grouped by offer, publisher, advertiser, GEO, device or day. Revenue uses the advertiser rate; payout uses the publisher rate."
      />
      <AdminToolbar
        action="/admin/reports"
        q={filters.q}
        searchPlaceholder="Filter the result labels…"
        exportHref={`/admin/reports/export${qs ? `?${qs}` : ""}`}
        filters={[
          {
            name: "range",
            label: "Range",
            value: filters.range,
            options: REPORT_RANGES.map((r) => ({ value: r, label: RANGE_LABEL[r] ?? r })),
          },
          {
            name: "group",
            label: "Group by",
            value: group,
            options: REPORT_GROUPS.map((g) => ({ value: g, label: GROUP_LABEL[g] })),
          },
          {
            name: "offer",
            label: "Offer",
            value: filters.offer,
            options: [{ value: "", label: "All offers" }, ...facets.offers.map((o) => ({ value: o.id, label: o.name }))],
          },
          {
            name: "advertiser",
            label: "Advertiser",
            value: filters.advertiser,
            options: [
              { value: "", label: "All advertisers" },
              ...facets.advertisers.map((a) => ({ value: a.id!, label: a.name || a.id! })),
            ],
          },
          {
            name: "publisher",
            label: "Publisher",
            value: filters.publisher,
            options: [
              { value: "", label: "All publishers" },
              ...facets.publishers.map((p) => ({ value: p.id, label: p.name ? `${p.name} (${p.email})` : p.email })),
            ],
          },
          {
            name: "country",
            label: "GEO",
            value: filters.country,
            options: [{ value: "", label: "All GEOs" }, ...facets.countries.map((c) => ({ value: c, label: c }))],
          },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Clicks" value={int(totals.clicks)} icon={MousePointerClick} />
        <Stat label="Leads" value={int(totals.conversions)} sub={<><b>{int(totals.approved)}</b> approved · {int(totals.pending)} pending</>} icon={Target} />
        <Stat label="Conversion rate" value={`${totals.cr.toFixed(2)}%`} sub={`${int(totals.rejected)} rejected`} icon={ChartColumn} />
        <Stat label="EPC" value={usd(totals.epc)} sub="Revenue per click" icon={TrendUp} />
        <Stat label="Advertiser revenue" value={usd(totals.revenue)} icon={Coins} />
        <Stat label="Publisher payout" value={usd(totals.payout)} icon={Coins} />
        <Stat
          label="Margin"
          value={usd(totals.margin)}
          sub={totals.revenue > 0 ? `${pct(totals.margin, totals.revenue)} of revenue` : "No revenue in range"}
          icon={TrendUp}
        />
        <Stat label="Fraud rejects" value={int(totals.fraud)} sub="Clicks the tracker refused" icon={ShieldAlert} />
      </div>

      <Card className="mt-6 overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-[13px] font-medium text-fg">
            {GROUP_LABEL[group]} · {RANGE_LABEL[filters.range ?? "7d"] ?? filters.range}
          </h2>
          <span className="text-[11px] text-subtle">{rows.length} rows</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left">
            <thead>
              <tr>
                {[GROUP_LABEL[group], "Clicks", "Leads", "CR", "Approved", "Pending", "Rejected", "Payout", "Revenue", "Margin", "EPC"].map((h) => (
                  <th key={h} className={head}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={11} className="px-4 py-10 text-center text-[12px] text-subtle">No traffic matches these filters.</td></tr>
              ) : null}
              {rows.map((r) => (
                <tr key={r.label} className="hover:bg-surface-2">
                  <td className={`${cell} font-medium text-fg`}>{r.label}</td>
                  <td className={cell}>{int(r.clicks)}</td>
                  <td className={cell}>{int(r.conversions)}</td>
                  <td className={cell}>{r.cr.toFixed(2)}%</td>
                  <td className={cell}>{int(r.approved)}</td>
                  <td className={cell}>{int(r.pending)}</td>
                  <td className={cell}>{int(r.rejected)}</td>
                  <td className={cell}>{usd(r.payout)}</td>
                  <td className={cell}>{usd(r.revenue)}</td>
                  <td className={`${cell} ${r.margin < 0 ? "text-[#B42318]" : "text-fg"}`}>{usd(r.margin)}</td>
                  <td className={cell}>{usd(r.epc)}</td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 ? (
              <tfoot>
                <tr className="bg-surface-2 font-medium text-fg">
                  <td className={cell}>Total</td>
                  <td className={cell}>{int(totals.clicks)}</td>
                  <td className={cell}>{int(totals.conversions)}</td>
                  <td className={cell}>{totals.cr.toFixed(2)}%</td>
                  <td className={cell}>{int(totals.approved)}</td>
                  <td className={cell}>{int(totals.pending)}</td>
                  <td className={cell}>{int(totals.rejected)}</td>
                  <td className={cell}>{usd(totals.payout)}</td>
                  <td className={cell}>{usd(totals.revenue)}</td>
                  <td className={cell}>{usd(totals.margin)}</td>
                  <td className={cell}>{usd(totals.epc)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </Card>
    </>
  );
}
