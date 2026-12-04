import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Clock } from "@leadxmedia/ui/icons";
import { requireAdvertiser } from "../../_lib/session";
import { getAdvertiserDashboard } from "@/server/advertiser";
import { PerformanceChart } from "../../_components/performance-chart";
import {
  buttonSecondary,
  card,
  EmptyState,
  formatDate,
  money,
  number,
  PageHeader,
  percent,
  relativeTime,
  StatusBadge,
} from "../../_components/ui";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function AdvertiserDashboardPage() {
  const session = await requireAdvertiser();
  const data = await getAdvertiserDashboard(session.user.id);
  const { account, pacing } = data;

  const cards = [
    { label: "Available Balance", value: money(account.balance), note: "Ready to reserve" },
    { label: "Escrowed", value: money(account.escrow), note: "Held against campaign budgets" },
    { label: "Spent Today", value: money(data.spentToday), note: "Approved conversions" },
    { label: "Spent MTD", value: money(data.spentMtd), note: "This calendar month" },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Prepaid balance, campaign pacing and the latest account activity."
        action={
          <Link href="/advertiser/campaigns" className={buttonSecondary}>
            View campaigns <ArrowUpRight size={14} aria-hidden />
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((item) => (
          <div key={item.label} className={`${card} p-4`}>
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">{item.label}</p>
            <p className="mt-2 text-[24px] leading-7 font-semibold tracking-[-0.03em] tabular-nums text-[#0F2340]">
              {item.value}
            </p>
            <p className="mt-1 text-[11px] text-[#6B7280]">{item.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <section className={`${card} p-4 xl:col-span-2`}>
          <div className="mb-1 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[14px] font-semibold text-[#0F2340]">Performance</h2>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">Clicks, leads and cost across your offers.</p>
            </div>
          </div>
          <PerformanceChart series7={data.series7} series30={data.series30} />
        </section>

        <section className={`${card} flex flex-col p-4`}>
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-[14px] font-semibold text-[#0F2340]">Budget pacing</h2>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">Live, paused and pending campaigns.</p>
            </div>
            <span className="rounded-md bg-[#F9FAFB] px-2 py-1 text-[10px] font-semibold text-[#6B7280]">
              {percent(pacing.percent)} used
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Budget</p>
              <p className="mt-1 text-[18px] font-semibold tabular-nums text-[#0F2340]">{money(pacing.budget)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Spent</p>
              <p className="mt-1 text-[18px] font-semibold tabular-nums text-[#0F2340]">{money(pacing.spent)}</p>
            </div>
          </div>

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#F3F4F6]">
            <div
              className="h-full rounded-full bg-[#2563EB]"
              style={{ width: `${Math.min(100, Math.max(0, pacing.percent))}%` }}
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#F3F4F6] pt-3">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Remaining</p>
              <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#0F2340]">{money(pacing.remaining)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Days left</p>
              <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#0F2340]">{pacing.daysLeft}</p>
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-4 text-[#6B7280]">
            Daily spend to finish this month:{" "}
            <span className="font-semibold text-[#0F2340]">{money(pacing.dailyToFinish)}</span>
          </p>

          <div className="mt-4 flex-1 space-y-3 border-t border-[#F3F4F6] pt-3">
            {pacing.campaigns.length ? (
              pacing.campaigns.map((campaign) => (
                <div key={campaign.id}>
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/advertiser/campaigns/${campaign.id}`}
                      className="truncate text-[12px] font-medium text-[#0F2340] hover:text-[#2563EB]"
                    >
                      {campaign.name}
                    </Link>
                    <span className="shrink-0 text-[11px] tabular-nums text-[#6B7280]">
                      {money(campaign.spent)} / {money(campaign.budget)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#F3F4F6]">
                    <div
                      className="h-full rounded-full bg-[#0F2340]"
                      style={{ width: `${Math.min(100, Math.max(0, campaign.percent))}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-[11px] leading-4 text-[#6B7280]">
                No campaign budget yet.{" "}
                <Link href="/advertiser/campaigns/new" className="font-semibold text-[#2563EB]">
                  Create an offer
                </Link>
                .
              </p>
            )}
          </div>
        </section>
      </div>

      <section className={`${card} mt-4`}>
        <div className="flex items-center justify-between border-b border-[#F3F4F6] px-4 py-3">
          <div>
            <h2 className="text-[14px] font-semibold text-[#0F2340]">Activity</h2>
            <p className="mt-0.5 text-[11px] text-[#6B7280]">Last 10 account events.</p>
          </div>
          <Clock size={15} className="text-[#9CA3AF]" aria-hidden />
        </div>
        {data.activity.length ? (
          <ul className="divide-y divide-[#F3F4F6]">
            {data.activity.map((event) => (
              <li key={event.id} className="flex items-start gap-3 px-4 py-3">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold text-[#0F2340]">{event.title}</p>
                  {event.detail ? <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">{event.detail}</p> : null}
                </div>
                <div className="shrink-0 text-right">
                  {event.amount != null ? (
                    <p
                      className={`text-[12px] font-semibold tabular-nums ${
                        event.kind === "REVERSAL_REFUND" || event.kind.includes("reversed")
                          ? "text-[#067647]"
                          : "text-[#0F2340]"
                      }`}
                    >
                      {event.kind === "conversion.spend" ? "-" : event.kind.includes("reversed") ? "+" : ""}
                      {money(event.amount)}
                    </p>
                  ) : null}
                  <p className="mt-0.5 text-[10px] text-[#9CA3AF]" title={formatDate(event.createdAt)}>
                    {relativeTime(event.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="p-4">
            <EmptyState
              title="No activity yet"
              body="Deposits, campaign submissions, conversion charges and reversals appear here."
              href="/advertiser/campaigns/new"
              cta="Create your first offer"
            />
          </div>
        )}
      </section>

      {pacing.campaigns.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-[#6B7280]">
          <span>Campaign status:</span>
          {["LIVE", "PENDING_REVIEW", "PAUSED"].map((status) => (
            <StatusBadge key={status} status={status} />
          ))}
          <span className="ml-1">Numbers are zero until traffic and conversions are recorded.</span>
        </div>
      ) : null}
    </div>
  );
}
