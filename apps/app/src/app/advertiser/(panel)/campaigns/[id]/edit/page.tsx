import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ADVERTISER_VERTICALS, getAdvertiserCampaign } from "@/server/advertiser";
import { requireAdvertiser } from "../../../../_lib/session";
import { CampaignEditForm } from "../../../../_components/campaign-edit-form";
import { PageHeader, buttonSecondary } from "../../../../_components/ui";

export const metadata: Metadata = { title: "Edit campaign" };
export const dynamic = "force-dynamic";

export default async function EditAdvertiserCampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireAdvertiser();
  const data = await getAdvertiserCampaign(session.user.id, id);
  if (!data) notFound();

  const { campaign } = data;
  if (campaign.status === "CLOSED" || campaign.status === "REJECTED") {
    redirect(`/advertiser/campaigns/${campaign.id}`);
  }

  return (
    <div>
      <PageHeader
        title="Edit campaign"
        subtitle={campaign.name}
        action={
          <Link href={`/advertiser/campaigns/${campaign.id}`} className={buttonSecondary}>
            Cancel
          </Link>
        }
      />
      <CampaignEditForm
        campaignId={campaign.id}
        verticals={ADVERTISER_VERTICALS}
        initial={{
          name: campaign.name,
          vertical: campaign.vertical,
          description: campaign.description,
          allowedTraffic: campaign.allowedTraffic,
          disallowedTraffic: campaign.disallowedTraffic,
          payoutType: campaign.payoutType,
          basePayout: campaign.basePayout,
          geoPayouts: campaign.geoPayouts,
          device: campaign.device,
          os: campaign.os,
          dailyCap: campaign.dailyCap,
          totalCap: campaign.totalCap,
          totalBudget: campaign.totalBudget,
          landingUrl: campaign.landingUrl,
          backupLandingUrl: campaign.backupLandingUrl,
          postbackUrl: campaign.postbackUrl,
        }}
      />
    </div>
  );
}
