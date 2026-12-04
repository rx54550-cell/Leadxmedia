import type { Metadata } from "next";
import Link from "next/link";
import { requireAdvertiser } from "../../_lib/session";
import { getAdvertiserReport, type ReportGroup, type ReportRange } from "@/server/advertiser";
import { ReportReversal } from "../../_components/report-reversal";
import {
  buttonSecondary,
  card,
  EmptyState,
  formatDate,
  FraudScore,
  money,
  number,
  PageHeader,
  percent,
  tableCell,
  tableHead,
} from "../../_components/ui";

export const metadata: Metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

const RANGES: Array<{ value: ReportRange; label: string }> = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7D" },
  { value: "30d", label: "30D" },
];

const GROUPS: Array<{ value: ReportGroup; label: string; column: string }> = [
  { value: "offer", label: "By Offer", column: "Offer" },
  { value: "publisher", label: "By Publisher", column: "Publisher ID" },
  { value: "geo", label: "By GEO", column: "GEO" },
  { value: "device", label: "By Device", column: "Device" },
];

const isRange = (value: string): value is ReportRange => RANGES.some((item) => item.value === value);
const isGroup = (value: string): value is ReportGroup => GROUPS.some((item) => item.value === value);

export default async function AdvertiserReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; group?: string }>;
}) {
  const params = await searchParams;
  const range: ReportRange = params.range && isRange(params.range) ? params.range : "7d";
  const group: ReportGroup = params.group && isGroup(params.group) ? params.group : "offer";

  const session = await requireAdvertiser();
  const report = await getAdvertiserReport(session.user.id, range, group);
  const column = GROUPS.find((item) => item.value === group)?.column ?? "Offer";

  const hrefFor = (next: { range?: ReportRange; group?: ReportGroup }) => {
    const search = new URLSearchParams();
    search.set("range", next.range ?? range);
    search.set("group", next.group ?? group);
    return `/advertiser/reports?${search.toString()}`;
  };

  const exportHref = `/advertiser/reports/export?range=${range}&group=${group}`;

  const totals = [
    { label: "Clicks", value: number(report.totals.clicks) },
    { label: "Leads", value: number(report.totals.leads) },
    { label: "CR", value: percent(report.totals.cr, 2) },
    { label: "eCPA", value: money(report.totals.ecpa) },
    { label: "Cost", value: money(report.totals.cost) },
    { label: "Fraud Score", value: null },
  ];

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle={`${formatDate(report.start)} to ${formatDate(report.end)} · approvals only, reversed conversions excluded`}
        action={
          <a href={exportHref} className={buttonSecondary} download>
            Export CSV
          </a>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[#E5E7EB] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[10px] font-semibold tracking-[0.07em] text-[#6B7280] uppercase">Date</span>
          {RANGES.map((item) => {
            const active = item.value === range;
            return (
              <Link
                key={item.value}
                href={hrefFor({ range: item.value })}
                className={`inline-flex h-8 items-center rounded-md px-3 text-[12px] font-semibold ${
                  active ? "bg-[#EFF6FF] text-[#2563EB]" : "text-[#4B5563] hover:bg-[#F9FAFB]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-1 text-[10px] font-semibold tracking-[0.07em] text-[#6B7280] uppercase">Group by</span>
          {GROUPS.map((item) => {
            const active = item.value === group;
            return (
              <Link
                key={item.value}
                href={hrefFor({ group: item.value })}
                className={`inline-flex h-8 items-center rounded-md px-3 text-[12px] font-semibold ${
                  active ? "bg-[#EFF6FF] text-[#2563EB]" : "text-[#4B5563] hover:bg-[#F9FAFB]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {totals.map((item) => (
          <div key={item.label} className={`${card} p-4`}>
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">{item.label}</p>
            <p className="mt-2 text-[20px] leading-7 font-semibold tracking-[-0.03em] tabular-nums text-[#0F2340]">
              {item.value ?? <FraudScore value={report.totals.fraudScore} />}
            </p>
          </div>
        ))}
      </div>

      {report.rows.length ? (
        <section className={`${card} mt-4 overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left">
              <thead>
                <tr>
                  <th className={tableHead}>{column}</th>
                  <th className={`${tableHead} text-right`}>Clicks</th>
                  <th className={`${tableHead} text-right`}>Leads</th>
                  <th className={`${tableHead} text-right`}>CR</th>
                  <th className={`${tableHead} text-right`}>eCPA</th>
                  <th className={`${tableHead} text-right`}>Cost</th>
                  <th className={`${tableHead} text-right`}>Fraud Score</th>
                  <th className={tableHead}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row) => (
                  <tr key={row.key}>
                    <td className={`${tableCell} max-w-[260px] truncate font-medium text-[#0F2340]`} title={row.label}>
                      {row.label}
                    </td>
                    <td className={`${tableCell} text-right tabular-nums`}>{number(row.clicks)}</td>
                    <td className={`${tableCell} text-right tabular-nums`}>{number(row.leads)}</td>
                    <td className={`${tableCell} text-right tabular-nums`}>{percent(row.cr, 2)}</td>
                    <td className={`${tableCell} text-right tabular-nums`}>{money(row.ecpa)}</td>
                    <td className={`${tableCell} text-right font-semibold tabular-nums text-[#0F2340]`}>{money(row.cost)}</td>
                    <td className={`${tableCell} text-right tabular-nums`}>
                      <FraudScore value={row.fraudScore} />
                    </td>
                    <td className={`${tableCell} whitespace-nowrap`}>
                      <ReportReversal row={row} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className={`${tableCell} font-semibold text-[#0F2340]`}>Total</td>
                  <td className={`${tableCell} text-right font-semibold tabular-nums text-[#0F2340]`}>
                    {number(report.totals.clicks)}
                  </td>
                  <td className={`${tableCell} text-right font-semibold tabular-nums text-[#0F2340]`}>
                    {number(report.totals.leads)}
                  </td>
                  <td className={`${tableCell} text-right font-semibold tabular-nums text-[#0F2340]`}>
                    {percent(report.totals.cr, 2)}
                  </td>
                  <td className={`${tableCell} text-right font-semibold tabular-nums text-[#0F2340]`}>
                    {money(report.totals.ecpa)}
                  </td>
                  <td className={`${tableCell} text-right font-semibold tabular-nums text-[#0F2340]`}>
                    {money(report.totals.cost)}
                  </td>
                  <td className={`${tableCell} text-right font-semibold tabular-nums`}>
                    <FraudScore value={report.totals.fraudScore} />
                  </td>
                  <td className={tableCell} />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      ) : (
        <div className="mt-4">
          <EmptyState
            title="No report data for this period"
            body="Performance appears after your offers receive clicks and approved conversions. Change the date range or group, or check that a campaign is live."
            href="/advertiser/campaigns"
            cta="View campaigns"
          />
        </div>
      )}
    </div>
  );
}
