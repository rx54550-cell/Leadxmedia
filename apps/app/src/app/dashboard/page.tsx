import type { Icon } from "@leadxmedia/ui/icons";
import {
  ArrowRight,
  Coins,
  LayoutDashboard,
  MousePointerClick,
  Plus,
  Users,
  Wallet,
} from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { appUrl } from "@/lib/app-url";
import { int, pct, usd } from "@/lib/network-format";
import { getSession } from "@/server/auth";
import {
  EMPTY_ADVERTISER_OVERVIEW,
  EMPTY_OVERVIEW,
  advertiserOffers,
  advertiserOverview,
  listOffers,
  offerStats,
  publisherOverview,
  recentConversions,
  type OfferStat,
} from "@/server/network";
import { createOfferAction } from "./actions";
import { CopyButton } from "./copy-button";
import { OfferForm } from "./offer-form";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  APPROVED: "bg-[#DCFCE7] text-[#166534]",
  PENDING: "bg-[#FEF3C7] text-[#92400E]",
  REJECTED: "bg-[#FEE2E2] text-[#991B1B]",
};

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

/** A publisher's earning workspace: what is live, what it pays, and the links that earn. */
async function PublisherDashboard({ userId, firstName }: { userId: string; firstName: string }) {
  const [statsResult, offersResult, conversionsResult] = await Promise.allSettled([
    publisherOverview(userId),
    listOffers({}, 6),
    recentConversions(userId, 6),
  ]);
  for (const result of [statsResult, offersResult, conversionsResult]) {
    if (result.status === "rejected") console.error("[dashboard] publisher query failed", result.reason);
  }

  const stats = statsResult.status === "fulfilled" ? statsResult.value : EMPTY_OVERVIEW;
  const offers = offersResult.status === "fulfilled" ? offersResult.value : [];
  const conversions = conversionsResult.status === "fulfilled" ? conversionsResult.value : [];

  let statsByOffer: Record<string, OfferStat> = {};
  if (offers.length) {
    try {
      statsByOffer = await offerStats(offers.map((offer) => offer.id));
    } catch (error) {
      console.error("[dashboard] offer stats failed", error);
    }
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const origin = appUrl().replace(/\/+$/, "");

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 text-[13px] text-[#64748B]">
            Pick an offer, grab your link and send traffic. Earnings update as conversions are approved.
          </p>
        </div>
        <Link
          href="/dashboard/offers"
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#2563EB] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
        >
          <LayoutDashboard size={14} aria-hidden /> Browse offers
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Earnings"
          value={usd(stats.totalEarnings)}
          hint="Approved conversions, all time"
          icon={Coins}
        />
        <StatCard
          label="Today's Clicks"
          value={int(stats.todayClicks)}
          hint="Clicks recorded since 00:00 UTC"
          icon={MousePointerClick}
        />
        <StatCard
          label="Today's Leads"
          value={int(stats.todayConversions)}
          hint="Conversions recorded today"
          icon={Users}
        />
        <StatCard
          label="Available Balance"
          value={usd(stats.balance)}
          hint={`${usd(stats.pendingEarnings)} pending review`}
          icon={Wallet}
          action={
            <Link
              href="/dashboard/payouts"
              className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-[#2563EB] px-3 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Request Payout
            </Link>
          }
        />
      </div>

      <section>
        <SectionHead
          title="Top Offers For You"
          hint="Live offers ranked by creation date. Copy a link and start promoting."
          href="/dashboard/offers"
          link="View all offers"
        />
        {offers.length ? (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
                  <th className="px-3 py-3">Offer Name</th>
                  <th className="px-3 py-3 text-right">Payout</th>
                  <th className="px-3 py-3 text-right">EPC</th>
                  <th className="px-3 py-3 text-right">CR</th>
                  <th className="px-3 py-3 text-right">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {offers.map((offer) => {
                  const stat = statsByOffer[offer.id];
                  const clicks = stat?.clicks ?? 0;
                  const conversions = stat?.conversions ?? 0;
                  const earnings = stat?.earnings ?? 0;
                  const epc = clicks > 0 ? earnings / clicks : 0;
                  const link = `${origin}/r/${userId}?offer=${encodeURIComponent(offer.id)}`;
                  return (
                    <tr key={offer.id} className="align-middle hover:bg-[#F8FAFC]">
                      <td className="px-3 py-3">
                        <p className="text-[13px] font-semibold text-[#0F172A]">{offer.name}</p>
                        <p className="mt-0.5 max-w-[360px] truncate text-[11px] text-[#64748B]">
                          {offer.description || `${offer.country} · ${offer.device}`}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right text-[13px] font-semibold tabular-nums text-[#0F172A]">
                        {usd(offer.payout)}
                      </td>
                      <td className="px-3 py-3 text-right text-[12px] tabular-nums text-[#334155]">
                        {usd(epc)}
                      </td>
                      <td className="px-3 py-3 text-right text-[12px] tabular-nums text-[#334155]">
                        {pct(conversions, clicks)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <CopyButton value={link} label="Get Link" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyPanel>
            No live offers yet. New offers will appear here as soon as they are added to the network.
          </EmptyPanel>
        )}
      </section>

      <section>
        <SectionHead
          title="My Tracking Links"
          hint="Each link carries your publisher id. Add ?sub= to label a traffic source."
          href="/dashboard/tracking"
          link="All links"
        />
        {offers.length ? (
          <div className="space-y-2">
            {offers.slice(0, 3).map((offer) => {
              const link = `${origin}/r/${userId}?offer=${encodeURIComponent(offer.id)}`;
              return (
                <div
                  key={offer.id}
                  className="flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:flex-row sm:items-center sm:gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold text-[#0F172A]">{offer.name}</p>
                    <p className="truncate font-mono text-[11px] text-[#64748B]">{link}</p>
                  </div>
                  <CopyButton value={link} />
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyPanel>No tracking links yet. They appear here once the network has live offers.</EmptyPanel>
        )}
      </section>

      <section>
        <SectionHead
          title="Recent Conversions"
          hint="Conversions recorded for your links, newest first."
          href="/dashboard/tracking"
          link="View tracking"
        />
        {conversions.length ? (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Offer</th>
                  <th className="px-3 py-3">Country</th>
                  <th className="px-3 py-3 text-right">Payout</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {conversions.map((conversion) => (
                  <tr key={conversion.id}>
                    <td className="px-3 py-3 text-[12px] text-[#64748B]">
                      {conversion.createdAt.toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                        timeZone: "UTC",
                      })}
                    </td>
                    <td className="px-3 py-3 text-[12px] font-medium text-[#0F172A]">
                      {conversion.offerName}
                    </td>
                    <td className="px-3 py-3 text-[12px] text-[#334155]">{conversion.country ?? "—"}</td>
                    <td className="px-3 py-3 text-right text-[12px] font-semibold tabular-nums text-[#0F172A]">
                      {usd(conversion.payout)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          STATUS_STYLE[conversion.status] ?? "bg-[#F1F5F9] text-[#475569]"
                        }`}
                      >
                        {conversion.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyPanel>No conversions yet - Promote an offer to earn</EmptyPanel>
        )}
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

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard");

  const role = session.user.role ?? "PUBLISHER";
  const name = session.user.name?.trim() || session.user.email || "Publisher";
  const firstName = name.split(" ")[0] || name;

  if (role === "ADVERTISER") return <AdvertiserDashboard userId={session.user.id} />;
  return <PublisherDashboard userId={session.user.id} firstName={firstName} />;
}
