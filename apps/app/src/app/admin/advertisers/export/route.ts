import { adminContext, canAdmin, recordAdminAudit } from "@/server/admin-rbac";
import { listAdvertisers } from "@/server/admin-advertisers";
import { csvResponse, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await adminContext();
  if (!canAdmin(ctx, "advertiser.read")) return new Response("Not found", { status: 404 });
  const sp = new URL(request.url).searchParams;
  const rows = await listAdvertisers({
    q: sp.get("q") ?? "",
    status: sp.get("status") ?? "",
    geo: sp.get("geo") ?? "",
    billing: sp.get("billing") ?? "",
    manager: sp.get("manager") ?? "",
  });
  await recordAdminAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "export.csv",
    targetType: "advertiser",
    detail: { count: rows.length, filters: Object.fromEntries(sp) },
  });
  const csv = toCsv(
    ["User ID", "Company", "Email", "Website", "Domain", "Country", "Phone", "Skype", "Telegram", "Balance", "Escrow", "Billing", "Credit limit", "Account status", "KYC", "Approval", "Rejection reason", "Signup"],
    rows.map((r) => [
      r.userId,
      r.companyName,
      r.email,
      r.website,
      r.domain,
      r.country,
      r.phone,
      r.skype,
      r.telegram,
      r.balance,
      r.escrow,
      r.billingType,
      r.creditLimit,
      r.status,
      r.kycStatus,
      r.approval,
      r.approvalReason,
      r.createdAt.toISOString(),
    ]),
  );
  return csvResponse(`advertisers-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
