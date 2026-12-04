import type { Metadata } from "next";
import { ensureAdvertiserAccount } from "@/server/advertiser";
import { approvalFor } from "../../../_lib/approval";
import { requireAdvertiser } from "../../../_lib/session";
import { PageHeader } from "../../../_components/ui";
import { VerificationPanel } from "./verification-panel";

export const metadata: Metadata = { title: "Website Verification" };
export const dynamic = "force-dynamic";

export default async function AdvertiserVerificationPage() {
  const session = await requireAdvertiser();
  const [account, approval] = await Promise.all([
    ensureAdvertiserAccount(session.user.id),
    approvalFor(session.user.id),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Website Verification"
        subtitle="Prove you own the company website with a DNS TXT record. This is required before an offer can go live."
      />
      <VerificationPanel
        companyName={account.companyName}
        website={account.website}
        domain={account.domain}
        token={account.domainToken}
        verifiedAt={account.domainVerifiedAt?.toISOString() ?? null}
        lastError={account.domainLastError ?? ""}
        adminStatus={approval.status}
      />
    </div>
  );
}
