import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { advertiserOffers, offerStats } from "@/server/network";
import { int, usd } from "@/lib/network-format";
import { CopyButton } from "../copy-button";

export const metadata: Metadata = { title: "Advertiser Dashboard" };
export const dynamic = "force-dynamic";

export default async function AdvertiserDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Fadvertiser");
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN")
    redirect("/dashboard/offers");

  const offers = await advertiserOffers(session.user.id);
  const offerIds = offers.map((o) => o.id);
  const stats = await offerStats(offerIds);

  // Calculate totals
  const totalClicks = offers.reduce((sum, o) => sum + (stats[o.id]?.clicks ?? 0), 0);
  const totalLeads = offers.reduce((sum, o) => sum + (stats[o.id]?.conversions ?? 0), 0);
  const totalSpend = offers.reduce(
    (sum, o) => sum + (stats[o.id]?.earnings ?? 0),
    0
  );

  // Find pending offers (not yet approved)
  const pendingOffers = offers.filter(
    (o) => o.isActive === false || o.isActive === undefined
  );

  // Find active offers
  const activeOffers = offers.filter((o) => o.isActive === true);

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-card border border-muted p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary-subtle flex items-center justify-center">
            <span className="text-[20px]">📊</span>
          </div>
          <div>
            <p className="text-[12px] font-medium text-muted uppercase">Total Clicks</p>
            <p className="text-[22px] font-semibold text-fg">{totalClicks}</p>
          </div>
        </div>

        <div className="rounded-xl bg-card border border-muted p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary-subtle flex items-center justify-center">
            <span className="text-[20px]">✓</span>
          </div>
          <div>
            <p className="text-[12px] font-medium text-muted uppercase">Total Leads</p>
            <p className="text-[22px] font-semibold text-fg">{totalLeads}</p>
          </div>
        </div>

        <div className="rounded-xl bg-card border border-muted p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary-subtle flex items-center justify-center">
            <span className="text-[20px]">💲</span>
          </div>
          <div>
            <p className="text-[12px] font-medium text-muted uppercase">Total Spend</p>
            <p className="text-[22px] font-semibold text-fg">{usd(totalSpend)}</p>
          </div>
        </div>

        <div className="rounded-xl bg-card border border-muted p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary-subtle flex items-center justify-center">
            <span className="text-[20px]">📈</span>
          </div>
          <div>
            <p className="text-[12px] font-medium text-muted uppercase">Earnings</p>
            <p className="text-[22px] font-semibold text-fg">{usd(totalSpend)}</p>
          </div>
        </div>
      </div>

      {/* Offers Management */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {/* Active Offers */}
        <div className="rounded-xl bg-card border border-muted p-6">
          <h2 className="text-[14px] font-semibold text-fg mb-3">Active Offers</h2>
          <p className="text-[12px] text-muted mb-4">
            Offers currently live and driving traffic
          </p>
          {activeOffers.length ? (
            <div className="space-y-3">
              {activeOffers.map((offer) => {
                const stat = stats[offer.id] || { clicks: 0, conversions: 0, earnings: 0 };
                const epc = stat.clicks > 0 ? (stat.earnings / stat.clicks).toFixed(2) : "0.00";
                const cr = stat.clicks > 0 ? ((stat.conversions / stat.clicks) * 100).toFixed(2) : "0.00";
                return (
                  <div
                    key={offer.id}
                    className="rounded-bg bg-primary-subtle px-3 py-2 text-[11px] font-medium text-primary"
                  >
                    {offer.name} · EPC: ${epc} · CR: {cr}%
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[12px] text-muted">No active offers</p>
          )}
        </div>

        {/* Pending Offers */}
        <div className="rounded-xl bg-card border border-muted p-6">
          <h2 className="text-[14px] font-semibold text-fg mb-3">Pending Approval</h2>
          <p className="text-[12px] text-muted mb-4">
            Offers awaiting admin approval
          </p>
          {pendingOffers.length ? (
            <div className="space-y-3">
              {pendingOffers.map((offer) => {
                return (
                  <div
                    key={offer.id}
                    className="rounded-bg bg-primary-subtle px-3 py-2 text-[11px] font-medium text-primary"
                  >
                    {offer.name} · Pending approval
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[12px] text-muted">No pending offers</p>
          )}
        </div>

        {/* All Offers Button */}
        <div className="rounded-xl bg-card border border-muted p-6">
          <h2 className="text-[14px] font-semibold text-fg mb-3">My Offers</h2>
          <p className="text-[12px] text-muted mb-4">
            View all offers in your account
          </p>
          <Link
            href="/dashboard/my-offers"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 text-[12px] font-semibold text-white hover:bg-primary-hover"
          >
            View All
            <span className="align-middle">→</span>
          </Link>
        </div>
      </div>
    </div>
  );
}