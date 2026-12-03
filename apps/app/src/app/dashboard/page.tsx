import type { Icon } from "@leadxmedia/ui/icons";
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  ChartColumn,
  Clock,
  Coins,
  Filter,
  History,
  MousePointerClick,
  ShieldAlert,
  ShieldCheck,
  TrendUp,
  Wallet,
} from "@leadxmedia/ui/icons";
import { and, eq, inArray, sql } from "drizzle-orm";
import { cpaClick, cpaConversion } from "@leadxmedia/db";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CopyLogButton } from "@/components/dashboard/copy-log-button";
import { appUrl } from "@/lib/app-url";
import { int, usd } from "@/lib/network-format";
import { getSession } from "@/server/auth";
import { db } from "@/server/db";
import {
  GROUPS,
  TIMEZONES,
  browseOffers,
  getDashboardData,
  getPublisherSettings,
  reportGroup,
  reportPeriod,
  reportTimezone,
  type BrowserOffer,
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

type SortKey = "clicks" | "leads" | "cr" | "epc" | "revenue";
const SORTS: SortKey[] = ["clicks", "leads", "cr", "epc", "revenue"];

type TopOffer = BrowserOffer & { epc: number; clicks: number };

const chip = (active: boolean) =>
  `inline-flex h-8 items-center rounded-lg px-2.5 text-[12px] font-semibold transition-colors ${
    active ? "bg-[#2563EB] text-white" : "bg-white text-[#475569] ring-1 ring-[#E2E8F0] hover:bg-[#F8FAFC]"
  }`;

function Snapshot({ label, value, icon: Icon, tone = "slate" }: { label: string; value: string; icon: Icon; tone?: "blue" | "green" | "amber" | "red" | "slate" }) {
  const toneClass =
    tone === "blue"
      ? "text-[#2563EB]"
      : tone === "green"
        ? "text-[#166534]"
        : tone === "amber"
          ? "text-[#92400E]"
          : tone === "red"
            ? "text-[#991B1B]"
            : "text-[#475569]";
  return (
    <div className="bg-white px-3 py-2.5">
      <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.05em] text-[#64748B]">
        <Icon size={12} className={toneClass} aria-hidden /> {label}
      </p>
      <p className={`mt-1 text-[15px] font-semibold tabular-nums ${toneClass}`}>{value}</p>
    </div>
  );
}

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
  const sort = (SORTS as string[]).includes(one(sp.sort)) ? (one(sp.sort) as SortKey) : "revenue";
  const auditAll = one(sp.audit) === "all";

  let data: DashboardData | null = null;
  let topOffers: TopOffer[] = [];
  let loadError = false;

  try {
    data = await getDashboardData(session.user.id, { period, timezone, from, to, group });

    // Top three DB offers, with EPC from this publisher's own clicks/conversions.
    const offers = await browseOffers(session.user.id, { tab: "top" });
    const top = offers.slice(0, 3);
    const stats = top.length
      ? await db()
          .select({
            offerId: cpaClick.offerId,
            clicks: sql<number>`count(*)::int`,
            revenue: sql<number>`coalesce(sum(${cpaConversion.payout}) filter (where ${cpaConversion.status} = 'APPROVED'), 0)::float8`,
          })
          .from(cpaClick)
          .leftJoin(cpaConversion, eq(cpaConversion.clickId, cpaClick.id))
          .where(and(eq(cpaClick.userId, session.user.id), inArray(cpaClick.offerId, top.map((offer) => offer.id))))
          .groupBy(cpaClick.offerId)
      : [];
    const byOffer = new Map(stats.map((row) => [row.offerId, row]));
    topOffers = top.map((offer) => {
      const row = byOffer.get(offer.id);
      const clicks = Number(row?.clicks ?? 0);
      return { ...offer, clicks, epc: clicks ? Number(row?.revenue ?? 0) / clicks : 0 };
    });
  } catch (error) {
    console.error("[dashboard] load failed", error);
    loadError = true;
  }

  // Error state: one message, one Retry button. No cards, no dashes.
  if (loadError || !data) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <div className="w-full max-w-sm rounded-2xl border border-[#FCA5A5] bg-white p-6 text-center shadow-sm">
          <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FEE2E2] text-[#991B1B]">
            <ShieldAlert size={20} aria-hidden />
          </span>
          <h1 className="mt-3 text-[17px] font-semibold text-[#0F172A]">Could not load dashboard</h1>
          <p className="mt-1 text-[12px] text-[#64748B]">The database request failed. Your data is unchanged.</p>
          <form action="/dashboard" method="get" className="mt-4">
            <button
              type="submit"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-[#0F172A] px-4 text-[12px] font-semibold text-white hover:bg-[#1E293B]"
            >
              Retry
            </button>
          </form>
        </div>
      </div>
    );
  }

  const params = (patch: Record<string, string>) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({
      period,
      timezone,
      group,
      from,
      to,
      sort,
      audit: auditAll ? "all" : "",
      ...patch,
    })) {
      if (value) next.set(key, value);
    }
    return `/dashboard?${next.toString()}`;
  };

  const rows = [...data.groups].sort((a, b) => Number(b[sort]) - Number(a[sort]));
  const canWithdraw = data.wallet.available >= 10;
  const referralLink = `${appUrl()}/?ref=${session.user.id}`;
  const avgPerDay = data.pacer.daysPassed ? data.pacer.revenue / data.pacer.daysPassed : 0;
  const auditRows = auditAll ? data.audit : data.audit.slice(0, 5);

  return (
    <div className="space-y-5">
      {/* Hero: cash position + month pacer, one row on desktop. */}
      <div className="grid gap-4 lg:grid-cols-5">
        <section className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm lg:col-span-3">
          <Link href="/dashboard/payouts" className="absolute inset-0 z-0" aria-label="Open payouts" />
          <div className="pointer-events-none relative z-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B]">Available</p>
            <p className="mt-1 text-[32px] font-semibold leading-9 tabular-nums tracking-[-0.03em] text-[#0F172A]">
              {usd(data.wallet.available)}
            </p>
            <p className="mt-1 text-[12px] text-[#64748B]">Withdrawable balance · tap the card to open payouts</p>

            <div className="mt-4 flex flex-wrap gap-2">
              {canWithdraw ? (
                <Link
                  href="/dashboard/payouts"
                  className="pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  Request Payout
                </Link>
              ) : (
                <span
                  title="Need $10"
                  aria-disabled="true"
                  className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-lg bg-[#E2E8F0] px-3.5 text-[12px] font-semibold text-[#64748B]"
                >
                  Request Payout
                </span>
              )}
              <CopyLogButton
                value={referralLink}
                label="Copy Referral Link"
                className="pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-[12px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link
                href="/dashboard/payouts"
                className="pointer-events-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 hover:border-[#CBD5E1]"
              >
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.05em] text-[#64748B]">
                  <Clock size={12} aria-hidden /> Pending
                </span>
                <span className="mt-0.5 block text-[17px] font-semibold tabular-nums text-[#92400E]">{usd(data.wallet.pending)}</span>
              </Link>
              <Link
                href="/dashboard/payouts"
                className="pointer-events-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 hover:border-[#CBD5E1]"
              >
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.05em] text-[#64748B]">
                  <TrendUp size={12} aria-hidden /> Hold
                </span>
                <span className="mt-0.5 block text-[17px] font-semibold tabular-nums text-[#475569]">{usd(data.wallet.hold)}</span>
              </Link>
            </div>

            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <ShieldAlert size={12} className="text-[#991B1B]" aria-hidden /> Fraud blocked{" "}
                <strong className="font-semibold text-[#991B1B]">{int(data.fraudBlocked)}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <BadgeCheck size={12} className="text-[#166534]" aria-hidden /> Lifetime approved{" "}
                <strong className="font-semibold text-[#166534]">{usd(data.wallet.lifetimeEarned)}</strong>
              </span>
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B]">
              <Calendar size={13} aria-hidden /> EOM Pacer
            </p>
            <span className="text-[11px] text-[#94A3B8]">{data.pacer.monthLabel}</span>
          </div>
          <p className="mt-2 text-[32px] font-semibold leading-9 tabular-nums tracking-[-0.03em] text-[#166534]">
            {usd(data.pacer.projected)}
          </p>
          <p className="mt-1 text-[12px] text-[#64748B]">Projected · based on avg {usd(avgPerDay)}/day</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg bg-[#F8FAFC] px-2.5 py-2">
              <p className="text-[#94A3B8]">Revenue so far</p>
              <p className="font-semibold tabular-nums text-[#0F172A]">{usd(data.pacer.revenue)}</p>
            </div>
            <div className="rounded-lg bg-[#F8FAFC] px-2.5 py-2">
              <p className="text-[#94A3B8]">Month goal</p>
              <p className="font-semibold tabular-nums text-[#0F172A]">{data.pacer.percentOfGoal.toFixed(0)}% of {usd(data.pacer.goal)}</p>
            </div>
          </div>
          <Link
            href="#performance"
            className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-[12px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            View Report <ArrowRight size={14} aria-hidden />
          </Link>
        </section>
      </div>

      {/* One compact DB snapshot strip — not ten cards. */}
      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#E2E8F0] sm:grid-cols-7">
        <Snapshot label="Valid clicks" value={int(data.validClicks)} icon={MousePointerClick} tone="blue" />
        <Snapshot label="Leads" value={int(data.conversions.approved)} icon={BadgeCheck} tone="green" />
        <Snapshot label="Pending" value={int(data.conversions.pending)} icon={Clock} tone="amber" />
        <Snapshot label="Rejected" value={int(data.conversions.rejected)} icon={ShieldAlert} tone="red" />
        <Snapshot label="CR" value={`${data.cr.toFixed(2)}%`} icon={ChartColumn} />
        <Snapshot label="EPC" value={usd(data.epc)} icon={TrendUp} tone="green" />
        <Snapshot label="Quality" value={`${data.qualityScore.toFixed(1)}%`} icon={ShieldCheck} tone="green" />
      </div>

      {/* Performance table (60%) + top offers (40%). */}
      <div className="grid gap-4 lg:grid-cols-5">
        <section id="performance" className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm lg:col-span-3">
          <div className="border-b border-[#E2E8F0] p-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">Performance breakdown</h2>
              <p className="text-[11px] text-[#64748B]">SQL GROUP BY · {data.range.label}</p>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                {(["today", "7d", "30d"] as ReportPeriod[]).map((value) => (
                  <Link key={value} href={params({ period: value, from: "", to: "" })} className={chip(period === value)}>
                    {PERIOD_LABEL[value]}
                  </Link>
                ))}
                <Link href={params({ period: "custom" })} className={chip(period === "custom")}>
                  Custom
                </Link>
              </div>

              <form method="get" action="/dashboard" className="flex flex-wrap items-center gap-1.5">
                <input type="hidden" name="period" value={period} />
                <input type="hidden" name="timezone" value={timezone} />
                {period === "custom" ? (
                  <>
                    <input type="date" name="from" defaultValue={from} required className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 text-[11px] text-[#0F172A]" aria-label="From date" />
                    <input type="date" name="to" defaultValue={to} required className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 text-[11px] text-[#0F172A]" aria-label="To date" />
                  </>
                ) : null}
                <label htmlFor="group" className="sr-only">
                  Group by
                </label>
                <select id="group" name="group" defaultValue={group} className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 text-[12px] font-semibold text-[#475569]">
                  {GROUPS.map((value) => (
                    <option key={value} value={value}>
                      {GROUP_LABEL[value]}
                    </option>
                  ))}
                </select>
                <button type="submit" className="inline-flex h-8 items-center rounded-lg bg-[#0F172A] px-3 text-[12px] font-semibold text-white hover:bg-[#1E293B]">
                  Apply
                </button>
              </form>

              <form action={saveTimezoneAction} className="ml-auto flex items-center gap-1.5">
                <input type="hidden" name="period" value={period} />
                <input type="hidden" name="group" value={group} />
                {from ? <input type="hidden" name="from" value={from} /> : null}
                {to ? <input type="hidden" name="to" value={to} /> : null}
                <select name="timezone" defaultValue={timezone} aria-label="Report timezone" className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 text-[11px] text-[#475569]">
                  {TIMEZONES.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone === "Asia/Dhaka" ? "GMT+6 · Asia/Dhaka" : zone}
                    </option>
                  ))}
                </select>
                <button type="submit" className="inline-flex h-8 items-center rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-semibold text-[#475569] hover:bg-[#F8FAFC]">
                  Save
                </button>
              </form>
            </div>
            <p className="mt-2 flex items-center gap-1 text-[10px] text-[#94A3B8]">
              <Filter size={11} aria-hidden /> Click a column header to sort the same SQL rows.
            </p>
          </div>

          {rows.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-[13px] font-semibold text-[#0F172A]">No tracked traffic yet.</p>
              <p className="mt-1 text-[11px] text-[#64748B]">Create a link and send your first click — rows will appear here from the database.</p>
              <Link
                href="/dashboard/offers#builder"
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
              >
                Get Link <ArrowRight size={14} aria-hidden />
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[12px]">
                <thead className="bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-2.5">{GROUP_LABEL[group]}</th>
                    {(
                      [
                        ["clicks", "Clicks", "right"],
                        ["leads", "Leads", "right"],
                        ["cr", "CR", "right"],
                        ["epc", "EPC", "right"],
                        ["revenue", "Revenue", "right"],
                      ] as [SortKey, string, string][]
                    ).map(([key, label, align]) => (
                      <th key={key} className={`px-4 py-2.5 ${align === "right" ? "text-right" : ""}`}>
                        <Link
                          href={params({ sort: key })}
                          className={`inline-flex items-center gap-1 hover:text-[#2563EB] ${sort === key ? "text-[#2563EB]" : ""}`}
                        >
                          {label}
                          {sort === key ? <span aria-hidden>↓</span> : null}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {rows.map((row) => (
                    <tr key={row.label} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5 font-medium text-[#0F172A]">{row.label}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#475569]">{int(row.clicks)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#475569]">{int(row.leads)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#475569]">{row.cr.toFixed(2)}%</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[#475569]">{usd(row.epc)}</td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums text-[#0F172A]">{usd(row.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-[#0F172A]">
              <Coins size={15} className="text-[#2563EB]" aria-hidden /> Top Offers
            </h2>
            <Link href="/dashboard/offers" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline">
              View all offers <ArrowRight size={12} aria-hidden />
            </Link>
          </div>

          <div className="mt-3 space-y-2.5">
            {topOffers.length ? (
              topOffers.map((offer) => (
                <div key={offer.id} className="rounded-xl border border-[#E2E8F0] p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#0F172A]">{offer.name}</p>
                      <p className="mt-0.5 text-[10px] text-[#64748B]">
                        GEO {offer.country} · {offer.device} · {offer.category}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[15px] font-semibold tabular-nums text-[#166534]">{usd(offer.payout)}</p>
                      <p className="text-[9px] uppercase tracking-[0.05em] text-[#94A3B8]">Payout</p>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#64748B]">
                    <span className="tabular-nums">EPC {usd(offer.epc)}</span>
                    <span>{int(offer.clicks)} clicks</span>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <Link
                      href={`/dashboard/offers?offer=${encodeURIComponent(offer.id)}#builder`}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg bg-[#2563EB] text-[11px] font-semibold text-white hover:bg-[#1D4ED8]"
                    >
                      Get Link
                    </Link>
                    <CopyLogButton
                      value={`${appUrl()}/r/${session.user.id}?offer=${encodeURIComponent(offer.id)}`}
                      label="Copy"
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-[#E2E8F0] bg-white text-[11px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-[#E2E8F0] px-3 py-6 text-center text-[11px] text-[#64748B]">
                No live offers in the database yet.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Audit log: five rows, one tertiary View All. */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] p-4">
          <History size={15} className="text-[#64748B]" aria-hidden />
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Audit log</h2>
          <span className="text-[11px] text-[#94A3B8]">{auditAll ? "last 20" : "last 5"}</span>
          <Link
            href={params({ audit: auditAll ? "" : "all" })}
            className="ml-auto inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 text-[11px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            {auditAll ? "Show less" : "View All"} <ArrowRight size={12} aria-hidden />
          </Link>
        </div>
        <ul className="divide-y divide-[#F1F5F9]">
          {auditRows.map((entry) => (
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
          {auditRows.length === 0 ? <li className="px-4 py-6 text-center text-[12px] text-[#64748B]">No actions yet.</li> : null}
        </ul>
      </section>
    </div>
  );
}
