import { csvResponse, toCsv } from "@/lib/csv";
import { adminContext, canAdmin, recordAdminAudit } from "@/server/admin-rbac";
import {
  listAdvertiserKyc,
  listAgreements,
  listPublisherKyc,
  type AgreementFilters,
  type KycFilters,
} from "@/server/admin-compliance";

export const dynamic = "force-dynamic";

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : "");

export async function GET(request: Request) {
  const ctx = await adminContext();
  if (!canAdmin(ctx, "compliance.read")) return new Response("Not found", { status: 404 });

  const sp = new URL(request.url).searchParams;
  const tab = sp.get("tab") === "publisher" ? "publisher" : sp.get("tab") === "agreements" ? "agreements" : "advertiser";
  const common = { q: sp.get("q") ?? "", status: sp.get("status") ?? "", from: sp.get("from") ?? "", to: sp.get("to") ?? "" };

  let headers: string[] = [];
  let rows: unknown[][] = [];

  if (tab === "agreements") {
    const filters: AgreementFilters = common;
    headers = ["Advertiser", "Advertiser email", "Publisher", "Publisher email", "Status", "Private payout USD", "Note", "Updated"];
    rows = (await listAgreements(filters)).map((r) => [
      r.advertiserCompany, r.advertiserEmail, r.publisherName ?? "", r.publisherEmail, r.status,
      r.privatePayout ?? "", r.note, iso(r.updatedAt),
    ]);
  } else if (tab === "publisher") {
    const filters: KycFilters = common;
    headers = ["Publisher", "Email", "Country", "Approval", "KYC status", "KYC doc", "Identity doc", "Note", "Signed up"];
    rows = (await listPublisherKyc(filters)).map((r) => [
      r.companyName || r.name || r.email, r.email, r.country, r.approvalStatus, r.kycStatus,
      r.kycDocument, r.kycIdentityDoc, r.kycNote, iso(r.createdAt),
    ]);
  } else {
    const filters: KycFilters = common;
    headers = ["Advertiser", "Email", "Country", "Account", "KYC status", "Company doc", "Identity doc", "Note", "Signed up"];
    rows = (await listAdvertiserKyc(filters)).map((r) => [
      r.companyName || r.name || r.email, r.email, r.country, r.accountStatus, r.kycStatus,
      r.kycCompanyDoc, r.kycIdentityDoc, r.kycNote, iso(r.createdAt),
    ]);
  }

  await recordAdminAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "export.csv",
    targetType: `compliance.${tab}`,
    detail: { count: rows.length, filters: Object.fromEntries(sp) },
  });

  return csvResponse(`compliance-${tab}-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(headers, rows));
}
