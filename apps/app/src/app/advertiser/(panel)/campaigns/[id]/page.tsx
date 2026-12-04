import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdvertiserCampaign } from "@/server/advertiser";
import { requireAdvertiser } from "../../../_lib/session";
import { CampaignDetailActions } from "../../../_components/campaign-detail-actions";
import {
  buttonSecondary,
  card,
  formatDate,
  geoLabel,
  money,
  number,
  PageHeader,
  percent,
  StatusBadge,
  tableCell,
  tableHead,
} from "../../../_components/ui";

export const metadata: Metadata = { title: "Campaign" };
export const dynamic = "force-dynamic";

const LEDGER_LABELS: Record<string, string> = {
  DEPOSIT: "Deposit",
  ESCROW_RESERVE: "Escrow reserve",
  ESCROW_RELEASE: "Escrow release",
  CONVERSION_SPEND: "Conversion spend",
  REVERSAL_REFUND: "Reversal refund",
  PAYOUT: "Payout",
  ADJUSTMENT: "Adjustment",
};

export default async function AdvertiserCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireAdvertiser();
  const data = await getAdvertiserCampaign(session.user.id, id);
  if (!data) notFound();

  const { campaign, creatives, ledger, events, clicks, leads } = data;
  const editable = campaign.status !== "CLOSED" && campaign.status !== "REJECTED";
  const used = campaign.totalBudget > 0 ? Math.min(100, (campaign.spent / campaign.totalBudget) * 100) : 0;

  return (
    <div>
      <div className="mb-3 text-[11px] font-medium text-[#6B7280]">
        <Link href="/advertiser/campaigns" className="hover:text-[#0F2340]">
          Campaigns
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-[#0F2340]">{campaign.name}</span>
      </div>

      <PageHeader
        title={campaign.name}
        subtitle={`${campaign.vertical} · ${campaign.payoutType} · created ${formatDate(campaign.createdAt)}`}
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            {editable ? (
              <Link href={`/advertiser/campaigns/${campaign.id}/edit`} className={buttonSecondary}>
                Edit
              </Link>
            ) : null}
            <CampaignDetailActions
              campaignId={campaign.id}
              status={campaign.status}
              escrowHeld={campaign.escrowHeld}
            />
          </div>
        }
      />

      <div className="mb-4 flex items-center gap-2">
        <StatusBadge status={campaign.status} />
        <span className="text-[11px] text-[#6B7280]">
          {campaign.offerId ? "Attached to a network offer" : "Not attached to a network offer yet"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Budget", value: money(campaign.totalBudget) },
          { label: "Spent", value: money(campaign.spent), note: `${percent(used)} of budget` },
          { label: "Escrow held", value: money(campaign.escrowHeld) },
          { label: "Payout", value: money(campaign.basePayout), note: campaign.payoutType },
        ].map((item) => (
          <div key={item.label} className={`${card} p-4`}>
            <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">{item.label}</p>
            <p className="mt-2 text-[22px] leading-7 font-semibold tracking-[-0.03em] tabular-nums text-[#0F2340]">
              {item.value}
            </p>
            {item.note ? <p className="mt-1 text-[11px] text-[#6B7280]">{item.note}</p> : null}
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section className={`${card} p-4`}>
          <h2 className="text-[13px] font-semibold text-[#0F2340]">Targeting</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-[12px]">
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">GEO</dt>
              <dd className="mt-0.5 text-[#0F2340]">{geoLabel(campaign.targetGeos)}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Device</dt>
              <dd className="mt-0.5 text-[#0F2340]">{campaign.device}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">OS</dt>
              <dd className="mt-0.5 text-[#0F2340]">{campaign.os}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Daily cap</dt>
              <dd className="mt-0.5 tabular-nums text-[#0F2340]">
                {campaign.dailyCap ? number(campaign.dailyCap) : "Unlimited"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Total cap</dt>
              <dd className="mt-0.5 tabular-nums text-[#0F2340]">
                {campaign.totalCap ? number(campaign.totalCap) : "Unlimited"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Conversions</dt>
              <dd className="mt-0.5 tabular-nums text-[#0F2340]">
                {number(leads)} leads / {number(clicks)} clicks
              </dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-[#F3F4F6] pt-3">
            <p className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Allowed traffic</p>
            <p className="mt-1 text-[12px] leading-5 text-[#374151]">{campaign.allowedTraffic}</p>
            <p className="mt-3 text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Disallowed traffic</p>
            <p className="mt-1 text-[12px] leading-5 text-[#374151]">{campaign.disallowedTraffic}</p>
          </div>
        </section>

        <section className={`${card} p-4`}>
          <h2 className="text-[13px] font-semibold text-[#0F2340]">Destinations</h2>
          <dl className="mt-3 space-y-3 text-[12px]">
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Landing URL</dt>
              <dd className="mt-0.5 break-all text-[#0F2340]">{campaign.landingUrl}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Backup landing</dt>
              <dd className="mt-0.5 break-all text-[#0F2340]">{campaign.backupLandingUrl || "None"}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Postback URL</dt>
              <dd className="mt-0.5 break-all font-mono text-[11px] text-[#0F2340]">{campaign.postbackUrl}</dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-[#F3F4F6] pt-3">
            <h3 className="text-[12px] font-semibold text-[#0F2340]">Creatives</h3>
            {creatives.length ? (
              <ul className="mt-2 divide-y divide-[#F3F4F6]">
                {creatives.map((creative) => (
                  <li key={creative.id} className="flex items-center justify-between gap-3 py-2 text-[11px]">
                    <span className="truncate text-[#374151]">{creative.filename}</span>
                    <span className="shrink-0 tabular-nums text-[#6B7280]">
                      {creative.slot} · {creative.width}×{creative.height}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[11px] text-[#6B7280]">No creatives uploaded.</p>
            )}
          </div>
        </section>
      </div>

      <section className={`${card} mt-4 overflow-hidden`}>
        <div className="border-b border-[#F3F4F6] px-4 py-3">
          <h2 className="text-[13px] font-semibold text-[#0F2340]">Ledger</h2>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">Every money movement on this campaign. Immutable.</p>
        </div>
        {ledger.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr>
                  <th className={tableHead}>Event</th>
                  <th className={`${tableHead} text-right`}>Amount</th>
                  <th className={`${tableHead} text-right`}>Balance after</th>
                  <th className={`${tableHead} text-right`}>Escrow after</th>
                  <th className={tableHead}>Date</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((row) => {
                  const credit = row.kind === "DEPOSIT" || row.kind === "REVERSAL_REFUND" || row.kind === "ESCROW_RELEASE";
                  return (
                    <tr key={row.id}>
                      <td className={tableCell}>{LEDGER_LABELS[row.kind] ?? row.kind}</td>
                      <td className={`${tableCell} text-right font-semibold tabular-nums`}>
                        {credit ? "+" : "−"}
                        {money(row.amount)}
                      </td>
                      <td className={`${tableCell} text-right tabular-nums`}>{money(row.balanceAfter)}</td>
                      <td className={`${tableCell} text-right tabular-nums`}>{money(row.escrowAfter)}</td>
                      <td className={`${tableCell} whitespace-nowrap text-[#6B7280]`}>{formatDate(row.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-4 py-6 text-center text-[11px] text-[#6B7280]">
            No ledger entries yet. The budget reserve appears here when the offer is submitted.
          </p>
        )}
      </section>

      <section className={`${card} mt-4`}>
        <div className="border-b border-[#F3F4F6] px-4 py-3">
          <h2 className="text-[13px] font-semibold text-[#0F2340]">Activity</h2>
        </div>
        {events.length ? (
          <ul className="divide-y divide-[#F3F4F6]">
            {events.map((event) => (
              <li key={event.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-[#0F2340]">{event.title}</p>
                  {event.detail ? <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">{event.detail}</p> : null}
                </div>
                <span className="shrink-0 text-[10px] text-[#9CA3AF]">{formatDate(event.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-center text-[11px] text-[#6B7280]">No activity recorded for this campaign.</p>
        )}
      </section>
    </div>
  );
}
