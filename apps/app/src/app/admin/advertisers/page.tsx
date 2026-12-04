import { advertiserAccount, user } from "@leadxmedia/db";
import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page";
import { approvalsFor } from "@/app/advertiser/_lib/approval";
import { requireAdmin } from "@/server/admin";
import { db } from "@/server/db";
import { AdvertisersTable } from "./table";

export const metadata: Metadata = { title: "Advertisers · Admin" };
export const dynamic = "force-dynamic";

/** Every advertiser account: verification, approval and the signup answers the owner needs to judge it. */
export default async function AdminAdvertisersPage() {
  await requireAdmin();
  const rows = await db()
    .select({
      userId: advertiserAccount.userId,
      companyName: advertiserAccount.companyName,
      website: advertiserAccount.website,
      domain: advertiserAccount.domain,
      country: advertiserAccount.country,
      phone: advertiserAccount.phone,
      whatToPromote: advertiserAccount.whatToPromote,
      domainVerifiedAt: advertiserAccount.domainVerifiedAt,
      createdAt: advertiserAccount.createdAt,
      email: user.email,
      name: user.name,
    })
    .from(advertiserAccount)
    .innerJoin(user, eq(user.id, advertiserAccount.userId))
    .orderBy(desc(advertiserAccount.createdAt));

  const approvals = await approvalsFor(rows.map((row) => row.userId));

  return (
    <>
      <PageHeader
        title="Advertisers"
        description="Verify the website first, then approve the account. Only approved advertisers can submit offers."
      />
      <AdvertisersTable
        rows={rows.map((row) => {
          const approval = approvals.get(row.userId);
          return {
            userId: row.userId,
            companyName: row.companyName,
            website: row.website,
            email: row.email,
            country: row.country,
            phone: row.phone,
            whatToPromote: row.whatToPromote ?? [],
            signupDate: row.createdAt.toISOString(),
            verified: Boolean(row.domainVerifiedAt),
            domain: row.domain,
            status: approval?.status ?? "pending",
            reason: approval?.reason ?? "",
          };
        })}
      />
    </>
  );
}
