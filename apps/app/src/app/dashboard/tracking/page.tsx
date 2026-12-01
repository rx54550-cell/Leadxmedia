import type { Metadata } from "next";
import type { Icon } from "@leadxmedia/ui/icons";
import { Check, Clock, MousePointerClick, TrendUp } from "@leadxmedia/ui/icons";
import { redirect } from "next/navigation";
import { appUrl } from "@/lib/app-url";
import { int, usd } from "@/lib/network-format";
import { getSession } from "@/server/auth";
import {
  listOffers,
  startOfUtcDay,
  trackingClicks,
  trackingClicksCount,
  trackingOfferOptions,
  trackingStats,
  type TrackingClick,
  type TrackingStats,
} from "@/server/network";
import { CopyButton } from "../copy-button";
import { ClearClicksButton } from "./clear-clicks-button";
import { LoadMore, TrackingFilters } from "./tracking-filters";

export const metadata: Metadata = { title: "Tracking" };
export const dynamic = "force-dynamic";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const EMPTY_STATS: TrackingStats = {
  totalClicks: 0,
  todayClicks: 0,
  totalConversions: 0,
  conversionRate: 0,
};

const STATUS_STYLE: Record<string, string> = {
  Clicked: "bg-[#EFF6FF] text-[#2563EB]",
  Converted: "bg-[#DCFCE7] text-[#166534]",
  Pending: "bg-[#FEF3C7] text-[#92400E]",
  Rejected: "bg-[#FEE2E2] text-[#991B1B]",
};

/** "2 Dec, 9:53 PM" in UTC, matching the UTC day used by the counters. */
function formatWhen(value: Date) {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "UTC",
  }).format(new Date(value));
  return formatted.replace(/\bam\b/i, "AM").replace(/\bpm\b/i, "PM");
}

function deviceOf(userAgent: string | null) {
  if (!userAgent) return "—";
  if (/android/i.test(userAgent)) return "Android";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "iOS";
  if (/mobile/i.test(userAgent)) return "Mobile";
  return "Desktop";
}

function statusOf(click: TrackingClick) {
  if (click.status === "APPROVED") return "Converted";
  if (click.status === "PENDING") return "Pending";
  if (click.status === "REJECTED") return "Rejected";
  return "Clicked";
}

function StatCard({ label, value, icon: Icon }: { label: string; value: string; icon: Icon }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
      <div className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
          <Icon size={15} aria-hidden />
        </span>
        {label}
      </div>
      <p className="mt-2 text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">{value}</p>
    </div>
  );
}

export default async function TrackingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  let user: { id: string } | null = null;
  try {
    const session = await getSession();
    user = session?.user ?? null;
  } catch (error) {
    console.error("[tracking] session failed", error);
  }
  if (!user) redirect("/login?next=%2Fdashboard%2Ftracking");
  const userId = user.id;

  const sp = await searchParams;
  const offerId = one(sp.offer);
  const rangeParam = one(sp.range);
  const range = rangeParam === "today" || rangeParam === "7d" ? rangeParam : "all";
  const limit = Math.min(200, Math.max(50, Number(one(sp.limit)) || 50));

  const start = startOfUtcDay();
  const since =
    range === "today" ? start : range === "7d" ? new Date(start.getTime() - 6 * 24 * 60 * 60 * 1000) : undefined;
  const filter = { offerId: offerId || undefined, since };

  let stats: TrackingStats = EMPTY_STATS;
  try {
    stats = await trackingStats(userId);
  } catch (error) {
    console.error("[tracking] stats failed", error);
  }

  let offerOptions: Awaited<ReturnType<typeof trackingOfferOptions>> = [];
  try {
    offerOptions = await trackingOfferOptions(userId);
  } catch (error) {
    console.error("[tracking] offer filter failed", error);
  }

  let clicks: TrackingClick[] = [];
  let total = 0;
  try {
    [clicks, total] = await Promise.all([
      trackingClicks(userId, filter, limit),
      trackingClicksCount(userId, filter),
    ]);
  } catch (error) {
    console.error("[tracking] clicks failed", error);
  }

  const offers = await listOffers({}, 50).catch((error) => {
    console.error("[tracking] offers failed", error);
    return [];
  });
  const safeOffers = offers ?? [];
  const origin = appUrl().replace(/\/+$/, "");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">
            Tracking
          </h1>
          <p className="mt-1 text-[13px] text-[#64748B]">
            Every click on your links, newest first. Times are UTC.
          </p>
        </div>
        <ClearClicksButton count={stats.totalClicks} />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Clicks" value={int(stats.totalClicks)} icon={MousePointerClick} />
        <StatCard label="Today's Clicks" value={int(stats.todayClicks)} icon={Clock} />
        <StatCard label="Conversions" value={int(stats.totalConversions)} icon={Check} />
        <StatCard label="Conversion Rate" value={`${stats.conversionRate.toFixed(1)}%`} icon={TrendUp} />
      </div>

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Recent Clicks</h2>
            <p className="text-[12px] text-[#64748B]">Newest first · {int(total)} matching clicks</p>
          </div>
          <TrackingFilters offers={offerOptions} offerId={offerId} range={range} />
        </div>

        {clicks.length ? (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full min-w-[860px] text-left">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
                  <th className="px-3 py-3">Date / Time</th>
                  <th className="px-3 py-3">Offer</th>
                  <th className="px-3 py-3">Country</th>
                  <th className="px-3 py-3">Device</th>
                  <th className="px-3 py-3">Source</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-right">Payout</th>
                </tr>
              </thead>
              <tbody>
                {clicks.map((click) => {
                  const status = statusOf(click);
                  const source = click.subId && click.subId !== userId ? click.subId : "direct";
                  return (
                    <tr key={click.id} className="border-t border-[#E2E8F0] text-[12px] text-[#0F172A]">
                      <td className="whitespace-nowrap px-3 py-2.5 text-[#475569]">{formatWhen(click.createdAt)}</td>
                      <td className="px-3 py-2.5 font-medium">{click.offerName}</td>
                      <td className="px-3 py-2.5 text-[#475569]">{click.country || "—"}</td>
                      <td className="px-3 py-2.5 text-[#475569]">{deviceOf(click.userAgent)}</td>
                      <td className="px-3 py-2.5 text-[#475569]">{source}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[status] ?? ""}`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium">
                        {status === "Converted" ? usd(click.payout ?? 0) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-[13px] text-[#64748B]">
            {stats.totalClicks === 0 && !offerId && range === "all"
              ? "No clicks yet — promote an offer to see clicks here."
              : "No clicks match these filters."}
          </div>
        )}

        <LoadMore shown={clicks.length} total={total} limit={limit} />
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">My Tracking Links</h2>
          <p className="text-[12px] text-[#64748B]">
            Every link carries your publisher id. Append <code className="text-[#2563EB]">?sub=source</code> to
            label a traffic source.
          </p>
        </div>

        {safeOffers.length ? (
          <div className="space-y-2">
            {safeOffers.map((offer) => {
              const link = `${origin}/r/${userId}?offer=${encodeURIComponent(offer.id)}`;
              return (
                <div
                  key={offer.id}
                  className="flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:flex-col sm:flex-row sm:items-center sm:gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13px] font-semibold text-[#0F172A]">{offer.name}</p>
                      <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                        {offer.country} · {offer.device}
                      </span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[11px] text-[#64748B]">{link}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <CopyButton value={link} />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-[13px] text-[#64748B]">
            No live offers yet. Tracking links appear here once offers are available.
          </div>
        )}
      </section>
    </div>
  );
}
