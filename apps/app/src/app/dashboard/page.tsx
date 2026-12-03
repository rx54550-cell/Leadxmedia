import type { Icon } from "@leadxmedia/ui/icons";
import {
  BadgeCheck,
  Calendar,
  ChartColumn,
  Clock,
  Download,
  Filter,
  History,
  MousePointerClick,
  ShieldAlert,
  ShieldCheck,
  TrendUp,
  Wallet,
} from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { int, usd } from "@/lib/network-format";
import { getSession } from "@/server/auth";
import {
  GROUPS,
  TIMEZONES,
  getDashboardData,
  getPublisherSettings,
  reportGroup,
  reportPeriod,
  reportTimezone,
  type DashboardData,
  type ReportGroup,
  type ReportPeriod,
} from "@/server/publisher";
import { saveTimezoneAction } from "./sniper-actions";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

const PERIOD_LABEL: Record<ReportPeriod, string> = { today: "Today", "7d": "7D", "30d": "30D", custom: "Custom" };
const GROUP_LABEL: Record<ReportGroup, string> = {
  sub: "Sub-ID",
  geo: "GEO",
  device: "Device",
  hour: "Hour",
  offer: "Offer",
};
const AUDIT_LABEL: Record<string, string> = {
  payout_request: "Payout requested",
  conversion: "Conversion",
  login: "Login",
  link_created: "Link created",
  link_copied: "Link copied",
  locker_created: "Locker created",
  offer_bookmarked: "Offer bookmarked",
  api_key_created: "API key generated",
  api_key_revoked: "API key revoked",
  postback_created: "Postback saved",
  postback_tested: "Postback tested",
  webhook_saved: "Webhook saved",
  settings_updated: "Settings saved",
  kyc_submitted: "KYC submitted",
  ticket_created: "Ticket created",
  callback_requested: "Callback requested",
  notification_read: "Notification read",
  referral_created: "Referral created",
  report_toggled: "Report preference",
  smartlink_created: "SmartLink created",
  unlock: "Locker unlocked",
};

function Stat({
  label,
  value,
  hint,
  icon: Icon,
  tone = "blue",
}: {
  label: string;
  value: string;
  hint: string;
  icon: Icon;
  tone?: "blue" | "green" | "amber" | "red" | "slate";
}) {
  const toneClass = {
    blue: "bg-[#EFF6FF] text-[#2563EB]",
    green: "bg-[#DCFCE7] text-[#166534]",
    amber: "bg-[#FEF3C7] text-[#92400E]",
    red: "bg-[#FEE2E2] text-[#991B1B]",
    slate: "bg-[#F1F5F9] text-[#475569]",
  }[tone];
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
      <div className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
        <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon size={15} aria-hidden />
        </span>
        {label}
      </div>
      <p className="mt-3 text-[24px] leading-7 font-semibold tabular-nums tracking-[-0.02em] text-[#0F172A]">{value}</p>
      <p className="mt-1 text-[11px] leading-4 text-[#94A3B8]">{hint}</p>
    </div>
  );
}

const chip = (active: boolean) =>
  `inline-flex h-8 items-center rounded-lg px-2.5 text-[12px] font-semibold transition-colors ${
    active ? "bg-[#2563EB] text-white" : "bg-white text-[#475569] ring-1 ring-[#E2E8F0] hover:bg-[#F8FAFC]"
  }`;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard");
  if (session.user.role === "ADVERTISER") redirect("/dashboard/my-offers");

  const sp = await searchParams;
  const settings = await getPublisherSettings(session.user.id).catch(() => null);
  const timezone = reportTimezone(one(sp.timezone) || settings?.timezone);
  const period = reportPeriod(one(sp.period));
  const group = reportGroup(one(sp.group));
  const from = one(sp.from);
  const to = one(sp.to);
  const geo = one(sp.geo).toUpperCase();
  const device = one(sp.device);

  let data: DashboardData | null = null;
  let loadError = "";
  try {
    data = await getDashboardData(session.user.id, { period, timezone, from, to, group, geo, device });
  } catch (error) {
    console.error("[dashboard] load failed", error);
    loadError = "Could not load your dashboard from the database. Please retry.";
  }

  const params = (patch: Record<string, string>) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({ period, timezone, group, from, to, geo, device, ...patch })) {
      if (value) next.set(key, value);
    }
    return `/dashboard?${next.toString()}`;
  };
  const exportHref = `/api/reports/export?${new URLSearchParams({
    period,
    timezone,
    group,
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(geo ? { geo } : {}),
    ...(device ? { device } : {}),
  }).toString()}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">Publisher dashboard</h1>
          <p className="text-[12px] text-[#64748B]">
            Every figure below is a SQL sum/series from your database · {data?.range.label ?? `${from || "—"} → ${to || "—"}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={exportHref} prefetch={false} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 text-[12px] font-semibold text-white hover:bg-[#1E293B]">
            <Download size={14} aria-hidden /> Export CSV
          </Link>
        </div>
      </div>

      {loadError ? (
        <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-[13px] text-[#991B1B]">{loadError}</div>
      ) : null}

      {/* Period + timezone controls */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
        <div className="flex items-center gap-1">
          {(["today", "7d", "30d"] as ReportPeriod[]).map((value) => (
            <Link key={value} href={params({ period: value })} className={chip(period === value)}>
              {PERIOD_LABEL[value]}
            </Link>
          ))}
          <Link href={params({ period: "custom" })} className={chip(period === "custom")}>
            Custom
          </Link>
        </div>
        <form method="get" action="/dashboard" className="flex flex-wrap items-center gap-1.5">
          <input type="hidden" name="period" value="custom" />
          <input type="hidden" name="group" value={group} />
          <input type="date" name="from" defaultValue={from} required className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 text-[12px] text-[#0F172A]" />
          <input type="date" name="to" defaultValue={to} required className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 text-[12px] text-[#0F172A]" />
          <button type="submit" className="inline-flex h-8 items-center rounded-lg bg-[#2563EB] px-2.5 text-[12px] font-semibold text-white">
            Apply
          </button>
        </form>
        <form action={saveTimezoneAction} className="ml-auto flex items-center gap-1.5">
          <input type="hidden" name="period" value={period} />
          <label htmlFor="timezone" className="text-[11px] font-semibold text-[#64748B]">Timezone</label>
          <select id="timezone" name="timezone" defaultValue={timezone} className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 text-[12px] text-[#0F172A]">
            {TIMEZONES.map((zone) => (
              <option key={zone} value={zone}>
                {zone === "Asia/Dhaka" ? "GMT+6 · Asia/Dhaka" : zone}
              </option>
            ))}
          </select>
          <button type="submit" className="inline-flex h-8 items-center rounded-lg bg-white px-2.5 text-[12px] font-semibold text-[#2563EB] ring-1 ring-[#E2E8F0]">
            Save
          </button>
        </form>
      </div>

      {/* Wallet — five DB balances */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Available" value={data ? usd(data.wallet.available) : "—"} hint="Withdrawable balance" icon={Wallet} tone="green" />
        <Stat label="Pending" value={data ? usd(data.wallet.pending) : "—"} hint="Payout requests in review" icon={Clock} tone="amber" />
        <Stat label="Hold" value={data ? usd(data.wallet.hold) : "—"} hint="Leads awaiting approval" icon={TrendUp} tone="slate" />
        <Stat label="Fraud Blocked" value={data ? int(data.fraudBlocked) : "—"} hint="Clicks rejected in period" icon={ShieldAlert} tone="red" />
        <Stat label="Lifetime Approved" value={data ? usd(data.wallet.lifetimeEarned) : "—"} hint="Never reduced by payouts" icon={BadgeCheck} tone="blue" />
      </div>

      {/* Stats — period scoped */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Stat label="Valid Clicks" value={data ? int(data.validClicks) : "—"} hint="Fraud excluded" icon={MousePointerClick} />
        <Stat label="Leads Approved" value={data ? int(data.conversions.approved) : "—"} hint="APPROVED conversions" icon={BadgeCheck} tone="green" />
        <Stat label="Leads Pending" value={data ? int(data.conversions.pending) : "—"} hint="PENDING conversions" icon={Clock} tone="amber" />
        <Stat label="Leads Rejected" value={data ? int(data.conversions.rejected) : "—"} hint="REJECTED conversions" icon={ShieldAlert} tone="red" />
        <Stat label="CR" value={data ? `${data.cr.toFixed(2)}%` : "—"} hint="Leads / valid clicks" icon={ChartColumn} />
        <Stat label="EPC" value={data ? usd(data.epc) : "—"} hint="Approved revenue / click" icon={TrendUp} tone="green" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 lg:col-span-1">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-[#64748B]">
            <ShieldCheck size={14} aria-hidden /> QUALITY SCORE
          </div>
          <p className="mt-2 text-[32px] font-semibold tabular-nums tracking-[-0.03em] text-[#0F172A]">{data ? `${data.qualityScore.toFixed(1)}%` : "—"}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F1F5F9]">
            <div className="h-full rounded-full bg-[#16A34A]" style={{ width: `${Math.min(100, data?.qualityScore ?? 0)}%` }} />
          </div>
          <p className="mt-2 text-[11px] text-[#94A3B8]">Approved leads ÷ total leads in the selected period. From conversions.</p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-[#64748B]">
              <Calendar size={14} aria-hidden /> END-OF-MONTH PACER
            </div>
            <span className="text-[11px] text-[#94A3B8]">{data?.pacer.monthLabel ?? "—"}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-x-6 gap-y-2">
            <div>
              <p className="text-[11px] text-[#94A3B8]">Revenue so far</p>
              <p className="text-[20px] font-semibold tabular-nums text-[#0F172A]">{data ? usd(data.pacer.revenue) : "—"}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Projected</p>
              <p className="text-[20px] font-semibold tabular-nums text-[#166534]">{data ? usd(data.pacer.projected) : "—"}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Days</p>
              <p className="text-[13px] font-semibold tabular-nums text-[#475569]">{data ? `${data.pacer.daysPassed} / ${data.pacer.daysInMonth}` : "—"}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#94A3B8]">Goal</p>
              <p className="text-[13px] font-semibold tabular-nums text-[#475569]">{data ? `${data.pacer.percentOfGoal.toFixed(0)}% of ${usd(data.pacer.goal)}` : "—"}</p>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-[#94A3B8]">(Approved revenue ÷ days passed) × days in month. SQL sum from conversions.</p>
        </div>
      </div>

      {/* Group by */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] p-4">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Performance breakdown</h2>
            <p className="text-[11px] text-[#64748B]">The GROUP BY changes in SQL — not a browser filter.</p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-[#F8FAFC] p-1 ring-1 ring-[#E2E8F0]">
            <Filter size={13} className="ml-1 text-[#64748B]" aria-hidden />
            {GROUPS.map((value) => (
              <Link key={value} href={params({ group: value })} className={chip(group === value)}>
                {GROUP_LABEL[value]}
              </Link>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[12px]">
            <thead className="bg-[#F8FAFC] text-[10px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
              <tr>
                <th className="px-4 py-2.5">{GROUP_LABEL[group]}</th>
                <th className="px-4 py-2.5 text-right">Clicks</th>
                <th className="px-4 py-2.5 text-right">Leads</th>
                <th className="px-4 py-2.5 text-right">Approved</th>
                <th className="px-4 py-2.5 text-right">Pending</th>
                <th className="px-4 py-2.5 text-right">Rejected</th>
                <th className="px-4 py-2.5 text-right">Revenue</th>
                <th className="px-4 py-2.5 text-right">CR</th>
                <th className="px-4 py-2.5 text-right">EPC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {(data?.groups ?? []).map((row) => (
                <tr key={row.label} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-2.5 font-medium text-[#0F172A]">{row.label}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#475569]">{int(row.clicks)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#475569]">{int(row.leads)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#166534]">{int(row.approved)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#92400E]">{int(row.pending)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#991B1B]">{int(row.rejected)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#0F172A]">{usd(row.revenue)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#475569]">{row.cr.toFixed(2)}%</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#475569]">{usd(row.epc)}</td>
                </tr>
              ))}
              {!data?.groups.length ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[12px] text-[#64748B]">
                    No tracked traffic in this period yet. Clicks and conversions will appear here from SQL.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] p-4">
          <History size={15} className="text-[#64748B]" aria-hidden />
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Audit log</h2>
          <span className="ml-auto text-[11px] text-[#94A3B8]">Last 20 actions · audit_logs</span>
        </div>
        <ul className="divide-y divide-[#F1F5F9]">
          {(data?.audit ?? []).map((entry) => (
            <li key={entry.id} className="flex items-center gap-3 px-4 py-2.5 text-[12px]">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[10px] font-bold text-[#475569]">
                {AUDIT_LABEL[entry.action]?.slice(0, 1) ?? "•"}
              </span>
              <span className="font-medium text-[#0F172A]">{AUDIT_LABEL[entry.action] ?? entry.action}</span>
              <span className="ml-auto shrink-0 text-[11px] tabular-nums text-[#94A3B8]">
                {new Date(entry.createdAt).toLocaleString("en-GB", { timeZone: timezone, dateStyle: "medium", timeStyle: "short" })}
              </span>
            </li>
          ))}
          {!data?.audit.length ? <li className="px-4 py-6 text-center text-[12px] text-[#64748B]">No actions yet.</li> : null}
        </ul>
      </div>
    </div>
  );
}
