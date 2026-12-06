import { csvResponse, toCsv } from "@/lib/csv";
import { adminContext, canAdmin, recordAdminAudit } from "@/server/admin-rbac";
import { listDeposits, listLedger, type DepositFilters, type LedgerFilters } from "@/server/admin-finance";

export const dynamic = "force-dynamic";

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : "");

export async function GET(request: Request) {
  const ctx = await adminContext();
  if (!canAdmin(ctx, "finance.read")) return new Response("Not found", { status: 404 });

  const sp = new URL(request.url).searchParams;
  const tab = sp.get("tab") === "ledger" ? "ledger" : "deposits";

  let headers: string[] = [];
  let rows: unknown[][] = [];

  if (tab === "ledger") {
    const filters: LedgerFilters = {
      q: sp.get("q") ?? "",
      kind: sp.get("kind") ?? "",
      advertiser: sp.get("advertiser") ?? "",
      from: sp.get("from") ?? "",
      to: sp.get("to") ?? "",
    };
    headers = ["When", "Advertiser", "Email", "Kind", "Amount USD", "Balance after", "Escrow after", "Reference", "Note"];
    rows = (await listLedger(filters, 10000)).map((r) => [
      iso(r.createdAt), r.companyName, r.email, r.kind, r.amount, r.balanceAfter, r.escrowAfter, r.reference ?? "", r.note,
    ]);
  } else {
    const filters: DepositFilters = {
      q: sp.get("q") ?? "",
      status: sp.get("status") ?? "",
      method: sp.get("method") ?? "",
      advertiser: sp.get("advertiser") ?? "",
      from: sp.get("from") ?? "",
      to: sp.get("to") ?? "",
    };
    headers = ["When", "Invoice", "ID", "Advertiser", "Email", "Amount USD", "Method", "Transaction", "Status", "Reviewed at"];
    rows = (await listDeposits(filters, 10000)).map((r) => [
      iso(r.createdAt), r.number, r.id, r.companyName, r.email, r.amount, r.method, r.txnId, r.status, iso(r.reviewedAt),
    ]);
  }

  await recordAdminAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "export.csv",
    targetType: `finance.${tab}`,
    detail: { count: rows.length, filters: Object.fromEntries(sp) },
  });

  return csvResponse(`finance-${tab}-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(headers, rows));
}
