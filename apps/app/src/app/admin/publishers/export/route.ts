import { adminContext, canAdmin, recordAdminAudit } from "@/server/admin-rbac";
import { listPublishers } from "@/server/admin-publishers";
import { csvResponse, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await adminContext();
  if (!canAdmin(ctx, "publisher.read")) return new Response("Not found", { status: 404 });
  const sp = new URL(request.url).searchParams;
  const rows = await listPublishers({
    q: sp.get("q") ?? "",
    status: sp.get("status") ?? "",
    group: sp.get("group") ?? "",
    geo: sp.get("geo") ?? "",
    traffic: sp.get("traffic") ?? "",
    manager: sp.get("manager") ?? "",
  });
  await recordAdminAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "export.csv",
    targetType: "publisher",
    detail: { count: rows.length, filters: Object.fromEntries(sp) },
  });
  const csv = toCsv(
    ["User ID", "Company", "Email", "Name", "Country", "Primary GEO", "Vertical", "Traffic source", "Group", "Risk", "Account status", "Approval", "Rejection reason", "KYC", "Payout hold", "Wallet", "Lifetime earned", "Signup"],
    rows.map((r) => [
      r.userId,
      r.companyName,
      r.email,
      r.name ?? "",
      r.country,
      r.primaryGeo,
      r.vertical,
      r.trafficSource,
      r.group,
      r.riskScore,
      r.status,
      r.approvalStatus,
      r.approvalReason,
      r.kycStatus,
      r.holdPayout ? "yes" : "no",
      r.balance,
      r.totalEarned,
      r.signupAt.toISOString(),
    ]),
  );
  return csvResponse(`publishers-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
