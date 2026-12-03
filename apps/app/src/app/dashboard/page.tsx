import type { Icon } from "@leadxmedia/ui/icons";
import {
  Banknote,
  Clock,
  Coins,
  History,
  LayoutDashboard,
  MousePointerClick,
  Plus,
  ShieldCheck,
  TrendUp,
  Users,
  Wallet,
} from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { appUrl } from "@/lib/app-url";
import { int, usd } from "@/lib/network-format";
import { maskAccount } from "@/lib/payout-methods";
import { getSession } from "@/server/auth";
import {
  getAuditLogs,
  getPayoutHistory,
  getPublisherStats,
  getStatsFacets,
  getWalletSnapshot,
  periodFrom,
  type Period,
  type PublisherStats,
  type StatsFacets,
  type WalletSnapshot,
} from "@/server/cpa-core";
import {
  EMPTY_ADVERTISER_OVERVIEW,
  advertiserOffers,
  advertiserOverview,
  listOffers,
} from "@/server/network";
import { createOfferAction, requestPayoutAction, simulateConversionAction } from "./actions";
import { CoreLinkBuilder } from "./core-link-builder";
import { CorePayoutForm } from "./core-payout-form";
import { CoreSimulateForm } from "./core-simulate-form";
import { OfferForm } from "./offer-form";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  action,
}: {
  label: string;
  value: string;
  hint: string;
  icon: Icon;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-4">
      <div className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
          <Icon size={15} aria-hidden />
        </span>
        {label}
      </div>
      <p className="mt-3 text-[24px] leading-7 font-semibold tabular-nums tracking-[-0.02em] text-[#0F172A]">
        {value}
      </p>
      <p className="mt-1 text-[11px] leading-4 text-[#94A3B8]">{hint}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

function SectionHead({ title, hint, href, link }: { title: string; hint: string; href?: string; link?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-[16px] font-semibold text-[#0F172A]">{title}</h2>
        <p className="text-[12px] text-[#64748B]">{hint}</p>
      </div>
      {href && link ? (
        <Link href={href} className="shrink-0 text-[12px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]">
          {link}
        </Link>
      ) : null}
    </div>
  );
}

function EmptyPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-[13px] text-[#64748B]">
      {children}
    </div>
  );
}

const PERIODS: Period[] = ["today", "7d", "30d"];

const PERIOD_LABEL: Record<Period, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
};

const PERIOD_SHORT: Record<Period, string> = { today: "Today", "7d": "7D", "30d": "30D" };

const PAYOUT_STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-[#FEF3C7] text-[#92400E]",
  APPROVED: "bg-[#DBEAFE] text-[#1D4ED8]",
  PAID: "bg-[#DCFCE7] text-[#166534]",
  REJECTED: "bg-[#FEE2E2] text-[#991B1B]",
};

const PAYOUT_STATUS_LABEL: Record<string, string> = {
  PENDING: "In review",
  APPROVED: "Approved",
  PAID: "Paid",
  REJECTED: "Rejected",
};

const AUDIT_ACTION_LABEL: Record<string, string> = {
  payout_request: "Payout",
  conversion: "Conversion",
  login: "Login",
};

const EMPTY_WALLET: WalletSnapshot = {
  available: 0,
  pending: 0,
  hold: 0,
  lifetimeEarned: 0,
  openPayouts: 0,
};

const EMPTY_FACETS: StatsFacets = { countries: [], devices: [] };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

function emptyStats(period: Period, geo: string | null, device: string | null): PublisherStats {
  return {
    period,
    since: new Date().toISOString(),
    filters: { geo, device },
    validClicks: 0,
    fraudBlocked: 0,
    conversions: { pending: 0, approved: 0, rejected: 0, total: 0 },
    approvedEarnings: 0,
    pendingEarnings: 0,
    epc: 0,
    cr: 0,
  };
}

function auditSummary(action: string, raw: unknown): string {
  const details = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  if (action === "login") {
    const method = typeof details.method === "string" ? details.method : "";
    if (method.includes("sign-up")) return "Account created and signed in";
    if (method.includes("two-factor")) return "Two-factor sign-in";
    if (method.includes("social") || method.includes("callback")) return "Social sign-in";
    return "Signed in with email and password";
  }
  if (action === "payout_request") {
    const amount = Number(details.amount ?? 0);
    const method = typeof details.method === "string" ? details.method : "payout";
    if (details.status === "REJECTED") return `Payout rejected · ${usd(amount)} returned to Available`;
    return `Payout requested · ${usd(amount)} via ${method}`;
  }
  if (action === "conversion") {
    const payout = Number(details.payout ?? 0);
    const status = typeof details.status === "string" ? details.status.toLowerCase() : "recorded";
    if (details.test === true) return `Test approved conversion · ${usd(payout)} credited`;
    if (details.transition === "PENDING") return `Pending conversion ${status} · ${usd(payout)}`;
    return `Conversion ${status} · ${usd(payout)}`;
  }
  return action.replaceAll("_", " ");
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="px-4 py-3">
      <p className="text-[10px] font-semibold tracking-[0.08em] text-[#64748B] uppercase">{label}</p>
      <p className="mt-1 text-[18px] leading-6 font-semibold tabular-nums tracking-[-0.02em] text-[#0F172A]">
        {value}
      </p>
      {hint ? <p className="mt-0.5 text-[10px] text-[#94A3B8]">{hint}</p> : null}
    </div>
  );
}

/** Publisher core: tracking, fraud visibility, payout movement and the audit trail. */
async function PublisherDashboard({
  userId,
  firstName,
  searchParams,
}: {
  userId: string;
  firstName: string;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const period = periodFrom(one(searchParams.period));
  const geo = one(searchParams.geo).trim().toUpperCase() || null;
  const device = one(searchParams.device).trim() || null;

  const [statsResult, walletResult, facetsResult, offersResult, auditResult, payoutsResult] =
    await Promise.allSettled([
      getPublisherStats(userId, { period, geo, device }),
      getWalletSnapshot(userId),
      getStatsFacets(userId),
      listOffers({}, 20),
      getAuditLogs(userId, 5),
      getPayoutHistory(userId, 5),
    ]);

  for (const result of [statsResult, walletResult, facetsResult, offersResult, auditResult, payoutsResult]) {
    if (result.status === "rejected") console.error("[dashboard] publisher core query failed", result.reason);
  }

  const stats = statsResult.status === "fulfilled" ? statsResult.value : emptyStats(period, geo, device);
  const wallet = walletResult.status === "fulfilled" ? walletResult.value : EMPTY_WALLET;
  const facets = facetsResult.status === "fulfilled" ? facetsResult.value : EMPTY_FACETS;
  const offers = offersResult.status === "fulfilled" ? offersResult.value : [];
  const audit = auditResult.status === "fulfilled" ? auditResult.value : [];
  const payouts = payoutsResult.status === "fulfilled" ? payoutsResult.value : [];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const origin = appUrl().replace(/\/+$/, "");
  const linkOffers = offers.map((offer) => ({
    id: offer.id,
    name: offer.name,
    payout: offer.payout,
    country: offer.country,
    device: offer.device,
  }));
  const simulateOffers = offers.map((offer) => ({ id: offer.id, name: offer.name, payout: offer.payout }));

  const periodHref = (next: Period) => {
    const params = new URLSearchParams({ period: next });
    if (geo) params.set("geo", geo);
    if (device) params.set("device", device);
    return `/dashboard?${params.toString()}`;
  };

  const filterActive = Boolean(geo || device);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.14em] text-[#2563EB] uppercase">Publisher core</p>
          <h1 className="mt-1 text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 max-w-[680px] text-[13px] leading-5 text-[#64748B]">
            Every click, conversion and payout below is read from the database. Fraud is blocked before it
            can enter your revenue figures.
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3">
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[#64748B] uppercase">Lifetime approved</p>
          <p className="mt-1 text-[20px] leading-6 font-semibold tabular-nums tracking-[-0.02em] text-[#0F172A]">
            {usd(wallet.lifetimeEarned)}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Available"
          value={usd(wallet.available)}
          hint="Withdrawable now · minimum $10"
          icon={Wallet}
        />
        <StatCard
          label="Pending"
          value={usd(wallet.pending)}
          hint={`${int(wallet.openPayouts)} payout request${wallet.openPayouts === 1 ? "" : "s"} in review`}
          icon={Clock}
        />
        <StatCard
          label="Hold"
          value={usd(wallet.hold)}
          hint="Conversions waiting for advertiser approval"
          icon={Banknote}
        />
        <StatCard
          label="Fraud Blocked"
          value={int(stats.fraudBlocked)}
          hint={`${PERIOD_LABEL[period]} · duplicate, bot, VPN/proxy`}
          icon={ShieldCheck}
        />
      </div>

      <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E2E8F0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Performance</h2>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              {PERIOD_LABEL[period]} · {geo ?? "All GEOs"} · {device ?? "All devices"}
            </p>
          </div>
          <div className="flex w-fit items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5">
            {PERIODS.map((value) => (
              <Link
                key={value}
                href={periodHref(value)}
                aria-current={value === period ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                  value === period
                    ? "bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                {PERIOD_SHORT[value]}
              </Link>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 divide-x divide-y divide-[#E2E8F0] sm:grid-cols-3 xl:grid-cols-6 xl:divide-y-0">
          <Metric label="Valid Clicks" value={int(stats.validClicks)} hint="Fraud excluded" />
          <Metric label="Approved" value={int(stats.conversions.approved)} hint="Conversions" />
          <Metric label="Pending" value={int(stats.conversions.pending)} hint="Conversions" />
          <Metric label="Rejected" value={int(stats.conversions.rejected)} hint="Conversions" />
          <Metric label="EPC" value={usd(stats.epc)} hint="Approved $ / click" />
          <Metric label="CR" value={`${stats.cr.toFixed(1)}%`} hint="Conversions / click" />
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[11px] text-[#64748B]">
          <span>
            Approved earnings:{" "}
            <strong className="font-semibold text-[#0F172A]">{usd(stats.approvedEarnings)}</strong>
          </span>
          <span>
            Pending earnings:{" "}
            <strong className="font-semibold text-[#0F172A]">{usd(stats.pendingEarnings)}</strong>
          </span>
          <span className="ml-auto">All figures are UTC.</span>
        </div>
      </section>

      <form
        method="get"
        action="/dashboard"
        className="flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:flex-row sm:items-end"
      >
        <input type="hidden" name="period" value={period} />
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[10px] font-semibold tracking-[0.08em] text-[#64748B] uppercase">GEO</span>
          <select
            name="geo"
            defaultValue={geo ?? ""}
            className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB]"
          >
            <option value="">All GEOs</option>
            {facets.countries.map((country) => (
              <option key={country} value={country}>
                {country}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[10px] font-semibold tracking-[0.08em] text-[#64748B] uppercase">Device</span>
          <select
            name="device"
            defaultValue={device ?? ""}
            className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB]"
          >
            <option value="">All devices</option>
            {facets.devices.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="inline-flex h-9 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white px-3 text-[11px] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
          >
            Apply filter
          </button>
          {filterActive ? (
            <Link
              href={`/dashboard?period=${period}`}
              className="text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              Reset
            </Link>
          ) : null}
        </div>
      </form>

      <section>
        <SectionHead
          title="Get Link + Sub-ID"
          hint="Choose an offer, label the traffic source and copy the tracking URL. Every click is checked for fraud and duplicates before it counts."
        />
        <CoreLinkBuilder userId={userId} origin={origin} offers={linkOffers} />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <SectionHead
            title="Request Payout"
            hint="Minimum $10. Available moves to Pending the moment you submit."
          />
          <CorePayoutForm balance={wallet.available} action={requestPayoutAction} />
        </section>

        <section className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <SectionHead
            title="Payout History"
            hint="Your last five withdrawal requests."
            href="/dashboard/payouts"
            link="View all"
          />
          {payouts.length ? (
            <div className="divide-y divide-[#E2E8F0] overflow-hidden rounded-lg border border-[#E2E8F0]">
              {payouts.map((payout) => (
                <div key={payout.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-[#0F172A]">
                      {usd(payout.amount)} · {payout.method}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#64748B]">
                      {payout.createdAt.toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        timeZone: "UTC",
                      })}
                      {payout.account ? ` · ${maskAccount(payout.method, payout.account)}` : ""}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      PAYOUT_STATUS_STYLE[payout.status] ?? "bg-[#F1F5F9] text-[#475569]"
                    }`}
                  >
                    {PAYOUT_STATUS_LABEL[payout.status] ?? payout.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyPanel>No payout requests yet. Your first request will appear here.</EmptyPanel>
          )}
        </section>
      </div>

      <section>
        <SectionHead
          title="Audit Log"
          hint="The last five money and access events on your account."
          href="/dashboard/payouts"
          link="Payout records"
        />
        {audit.length ? (
          <div className="divide-y divide-[#E2E8F0] overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            {audit.map((entry) => (
              <div key={entry.id} className="flex items-start gap-3 px-4 py-3">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#EFF6FF] text-[#2563EB]">
                  {entry.action === "login" ? (
                    <History size={13} aria-hidden />
                  ) : entry.action === "payout_request" ? (
                    <Banknote size={13} aria-hidden />
                  ) : (
                    <TrendUp size={13} aria-hidden />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold text-[#0F172A]">
                    {AUDIT_ACTION_LABEL[entry.action] ?? entry.action}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">{auditSummary(entry.action, entry.details)}</p>
                </div>
                <time className="shrink-0 text-[10px] text-[#94A3B8]">
                  {entry.createdAt.toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                    timeZone: "UTC",
                  })}
                </time>
              </div>
            ))}
          </div>
        ) : (
          <EmptyPanel>No audit events yet. Sign-ins, conversions and payout requests will appear here.</EmptyPanel>
        )}
      </section>

      <section className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-[14px] font-semibold text-[#0F172A]">
              Simulate Conversion
              <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[9px] font-semibold tracking-[0.06em] text-[#92400E] uppercase">
                Test only
              </span>
            </h2>
            <p className="mt-1 max-w-[620px] text-[11px] leading-5 text-[#64748B]">
              Writes a real approved conversion to the database and credits Available. Use it once to verify
              the full click-to-payout path; it is not a substitute for advertiser postbacks.
            </p>
          </div>
          <CoreSimulateForm offers={simulateOffers} action={simulateConversionAction} />
        </div>
      </section>
    </div>
  );
}

/** An advertiser's supply side: spend, offer health, and the form that adds inventory. */
async function AdvertiserDashboard({ userId }: { userId: string }) {
  const [overviewResult, offersResult] = await Promise.allSettled([
    advertiserOverview(userId),
    advertiserOffers(userId),
  ]);
  for (const result of [overviewResult, offersResult]) {
    if (result.status === "rejected") console.error("[dashboard] advertiser query failed", result.reason);
  }
  const overview = overviewResult.status === "fulfilled" ? overviewResult.value : EMPTY_ADVERTISER_OVERVIEW;
  const offers = offersResult.status === "fulfilled" ? offersResult.value : [];

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">
            Advertiser Dashboard
          </h1>
          <p className="mt-1 text-[13px] text-[#64748B]">
            Manage your offers, watch traffic quality and keep publishers supplied with converting inventory.
          </p>
        </div>
        <Link
          href="#create-offer"
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#2563EB] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
        >
          <Plus size={14} aria-hidden /> Create New Offer
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Spend" value={usd(overview.totalSpend)} hint="Approved payouts on your offers" icon={Coins} />
        <StatCard
          label="Active Offers"
          value={int(overview.activeOffers)}
          hint={`${int(overview.totalOffers)} total offers created`}
          icon={LayoutDashboard}
        />
        <StatCard label="Total Clicks" value={int(overview.totalClicks)} hint="Clicks across your offers" icon={MousePointerClick} />
        <StatCard
          label="Total Leads"
          value={int(overview.totalLeads)}
          hint="Conversions recorded on your offers"
          icon={Users}
          action={
            <Link
              href="#create-offer"
              className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-[#2563EB] px-3 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Create New Offer
            </Link>
          }
        />
      </div>

      <section>
        <SectionHead
          title="My Offers"
          hint="Every offer you own, with the traffic it has received so far."
          href="/dashboard/my-offers"
          link="Manage offers"
        />
        {offers.length ? (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
                  <th className="px-3 py-3">Offer Name</th>
                  <th className="px-3 py-3 text-right">Payout</th>
                  <th className="px-3 py-3 text-right">Clicks</th>
                  <th className="px-3 py-3 text-right">Leads</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {offers.map((offer) => (
                  <tr key={offer.id} className="align-middle hover:bg-[#F8FAFC]">
                    <td className="px-3 py-3">
                      <p className="text-[13px] font-semibold text-[#0F172A]">{offer.name}</p>
                      <p className="mt-0.5 max-w-[320px] truncate text-[11px] text-[#64748B]">
                        {offer.country} · {offer.type}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right text-[13px] font-semibold tabular-nums text-[#0F172A]">
                      {usd(offer.payout)}
                    </td>
                    <td className="px-3 py-3 text-right text-[12px] tabular-nums text-[#334155]">
                      {int(offer.clicks)}
                    </td>
                    <td className="px-3 py-3 text-right text-[12px] tabular-nums text-[#334155]">
                      {int(offer.leads)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          offer.isActive ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#F1F5F9] text-[#475569]"
                        }`}
                      >
                        {offer.isActive ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Link
                        href={`/dashboard/my-offers/${offer.id}/edit`}
                        className="text-[12px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center">
            <p className="text-[13px] font-medium text-[#334155]">No offers yet</p>
            <p className="mt-1 text-[12px] text-[#64748B]">
              Add your first offer so publishers can start sending traffic.
            </p>
            <Link
              href="#create-offer"
              className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Create Your First Offer
            </Link>
          </div>
        )}
      </section>

      <section
        id="create-offer"
        className="scroll-mt-24 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-6"
      >
        <div className="mb-4">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">Create New Offer</h2>
          <p className="mt-1 text-[12px] text-[#64748B]">
            Set the payout, category and destination. The offer goes live immediately for publishers.
          </p>
        </div>
        <OfferForm action={createOfferAction} submitLabel="Create Offer" />
      </section>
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

  const role = session.user.role ?? "PUBLISHER";
  const name = session.user.name?.trim() || session.user.email || "Publisher";
  const firstName = name.split(" ")[0] || name;

  if (role === "ADVERTISER") return <AdvertiserDashboard userId={session.user.id} />;
  return (
    <PublisherDashboard
      userId={session.user.id}
      firstName={firstName}
      searchParams={await searchParams}
    />
  );
}
