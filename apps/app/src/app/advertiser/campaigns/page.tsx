import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "@leadxmedia/ui/icons";
import { ADVERTISER_CAMPAIGN_STATUSES } from "@leadxmedia/db";
import { requireAdvertiser } from "../_lib/session";
import { listCampaigns } from "@/server/advertiser";
import { CampaignRowActions } from "../_components/campaign-row-actions";
import {
  buttonPrimary,
  buttonSecondary,
  card,
  EmptyState,
  geoLabel,
  money,
  number,
  PageHeader,
  StatusBadge,
  SuccessBanner,
  tableCell,
  tableHead,
} from "../_components/ui";

export const metadata: Metadata = { title: "Campaigns" };
export const dynamic = "force-dynamic";

const FILTERS = ["", ...ADVERTISER_CAMPAIGN_STATUSES] as const;

export default async function AdvertiserCampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; submitted?: string }>;
}) {
  const session = await requireAdvertiser();
  const params = await searchParams;
  const status = params.status && ADVERTISER_CAMPAIGN_STATUSES.includes(params.status as never) ? params.status : "";
  const campaigns = await listCampaigns(session.user.id, status || undefined);

  return (
    <div>
      <PageHeader
        title="Campaigns"
        subtitle="Every offer, its review state, spend and budget cap."
        action={
          <Link href="/advertiser/campaigns/new" className={buttonPrimary}>
            <Plus size={15} aria-hidden /> Create Offer
          </Link>
        }
      />

      {params.submitted ? (
        <div className="mb-4">
          <SuccessBanner>
            Offer submitted. Your budget is now in escrow and the offer is pending network review.
          </SuccessBanner>
        </div>
      ) : null}

      <div className={`${card} mb-4 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between`}>
        <form method="get" className="flex items-center gap-2">
          <label htmlFor="status" className="text-[11px] font-semibold tracking-[0.04em] text-[#6B7280] uppercase">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={status}
            className="h-9 rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-[12px] font-medium text-[#0F2340] outline-none focus:border-[#2563EB]"
          >
            {FILTERS.map((value) => (
              <option key={value || "all"} value={value}>
                {value ? value.replaceAll("_", " ") : "All statuses"}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonSecondary}>
            Apply
          </button>
          {status ? (
            <Link href="/advertiser/campaigns" className="text-[11px] font-medium text-[#6B7280] underline underline-offset-2">
              Clear
            </Link>
          ) : null}
        </form>
        <p className="text-[11px] text-[#6B7280]">
          {campaigns.length} {campaigns.length === 1 ? "campaign" : "campaigns"}
        </p>
      </div>

      {campaigns.length ? (
        <div className={`${card} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead>
                <tr>
                  <th className={tableHead}>Name</th>
                  <th className={tableHead}>Vertical</th>
                  <th className={tableHead}>Payout</th>
                  <th className={tableHead}>GEO</th>
                  <th className={tableHead}>Status</th>
                  <th className={`${tableHead} text-right`}>Spent</th>
                  <th className={`${tableHead} text-right`}>Cap</th>
                  <th className={`${tableHead} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {campaigns.map((campaign) => (
                  <tr key={campaign.id} className="hover:bg-[#FCFCFD]">
                    <td className={tableCell}>
                      <Link
                        href={`/advertiser/campaigns/${campaign.id}`}
                        className="text-[12px] font-semibold text-[#0F2340] hover:text-[#2563EB]"
                      >
                        {campaign.name}
                      </Link>
                      <p className="mt-0.5 text-[10px] text-[#9CA3AF]">{campaign.payoutType}</p>
                    </td>
                    <td className={tableCell}>{campaign.vertical}</td>
                    <td className={`${tableCell} font-semibold tabular-nums text-[#0F2340]`}>
                      {money(campaign.basePayout)}
                    </td>
                    <td className={`${tableCell} whitespace-nowrap`}>{geoLabel(campaign.targetGeos)}</td>
                    <td className={tableCell}>
                      <StatusBadge status={campaign.status} />
                    </td>
                    <td className={`${tableCell} text-right tabular-nums`}>{money(campaign.spent)}</td>
                    <td className={`${tableCell} text-right tabular-nums`}>
                      {campaign.totalCap
                        ? number(campaign.totalCap)
                        : campaign.dailyCap
                          ? `${number(campaign.dailyCap)}/day`
                          : "Unlimited"}
                    </td>
                    <td className={`${tableCell} text-right`}>
                      <CampaignRowActions campaignId={campaign.id} status={campaign.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          title={status ? "No campaigns with this status" : "No campaigns yet"}
          body={
            status
              ? "Change the status filter to see the rest of your campaigns."
              : "Create an offer to reserve a budget, upload creatives and submit it for network review."
          }
          href={status ? "/advertiser/campaigns" : "/advertiser/campaigns/new"}
          cta={status ? "Clear filter" : "Create your first offer"}
        />
      )}
    </div>
  );
}
