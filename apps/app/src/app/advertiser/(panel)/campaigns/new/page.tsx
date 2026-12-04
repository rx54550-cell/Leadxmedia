import type { Metadata } from "next";
import { randomString } from "@/lib/id";
import { requireAdvertiser } from "../../../_lib/session";
import { approvalFor } from "../../../_lib/approval";
import { ADVERTISER_VERTICALS, ensureAdvertiserAccount, listDraftCreatives } from "@/server/advertiser";
import { CampaignWizard } from "../../../_components/campaign-wizard";
import { PageHeader } from "../../../_components/ui";

export const metadata: Metadata = { title: "Create Offer" };
export const dynamic = "force-dynamic";

export default async function NewAdvertiserCampaignPage() {
  const session = await requireAdvertiser();
  const [account, approval] = await Promise.all([
    ensureAdvertiserAccount(session.user.id),
    approvalFor(session.user.id),
  ]);
  const draftKey = randomString(24);
  const secretKey = randomString(32);
  const creatives = await listDraftCreatives(session.user.id, draftKey);

  return (
    <div>
      <PageHeader
        title="Create Offer"
        subtitle="Six steps. Every step is required. The budget is reserved only at submission."
      />
      <CampaignWizard
        draftKey={draftKey}
        secretKey={secretKey}
        verticals={ADVERTISER_VERTICALS}
        companyName={account.companyName}
        verified={Boolean(account.domainVerifiedAt)}
        adminStatus={approval.status}
        balance={account.balance}
        initialCreatives={creatives}
      />
    </div>
  );
}
