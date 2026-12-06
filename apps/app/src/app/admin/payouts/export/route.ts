import { csvResponse, toCsv } from "@/lib/csv";
import { adminContext, canAdmin, recordAdminAudit } from "@/server/admin-rbac";
import { listPayouts, type PayoutFilters } from "@/server/admin-finance";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await adminContext();
  if (!canAdmin(ctx, "finance.read")) return new Response("Not found", { status: 404 });

  const sp = new URL(request.url).searchParams;
  const filters: PayoutFilters = {
    q: sp.get("q") ?? "",
    status: sp.get("status") ?? "",
    method: sp.get("method") ?? "",
    from: sp.get("from") ?? "",
    to: sp.get("to") ?? "",
  };
  const rows = await listPayouts(filters, 10000);

  await recordAdminAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "export.csv",
    targetType: "payout",
    detail: { count: rows.length, filters: Object.fromEntries(sp) },
  });

  const csv = toCsv(
    ["Requested", "Publisher", "Email", "Method", "Account", "Account name", "Amount USD", "Fee USD", "Net USD", "Status", "Txn ID", "Review note"],
    rows.map((r) => [
      r.createdAt.toISOString(), r.name ?? "", r.email, r.method, r.account, r.accountName,
      r.amount, r.fee, r.netAmount || r.amount, r.status, r.txnId ?? "", r.reviewNote ?? "",
    ]),
  );
  return csvResponse(`payouts-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
