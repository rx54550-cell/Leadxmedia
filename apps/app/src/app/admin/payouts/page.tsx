import { CPA_PAYOUT_METHODS } from "@leadxmedia/db";
import type { Metadata } from "next";
import { PageHeader, Stat } from "@/components/page";
import { int, usd } from "@/lib/network-format";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import { listPayouts, type PayoutFilters } from "@/server/admin-finance";
import { AdminToolbar } from "../_components/toolbar";
import { AdminPayoutRow, type AdminPayoutRowData } from "./row";

export const metadata: Metadata = { title: "Payouts · Admin" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AdminPayoutsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireAdminPermission("finance.read");
  const sp = await searchParams;
  const filters: PayoutFilters = {
    q: first(sp.q),
    status: first(sp.status),
    method: first(sp.method),
    from: first(sp.from),
    to: first(sp.to),
  };

  const rows = await listPayouts(filters);
  const data: AdminPayoutRowData[] = rows.map((row) => ({
    id: row.id,
    name: row.name ?? "",
    email: row.email,
    method: row.method,
    account: row.account,
    accountName: row.accountName,
    amount: row.amount,
    fee: row.fee,
    netAmount: row.netAmount || row.amount,
    status: row.status,
    reviewNote: row.reviewNote,
    txnId: row.txnId,
    requestedAt: row.createdAt.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    }),
  }));

  const pending = data.filter((row) => row.status === "PENDING");
  const pendingAmount = pending.reduce((sum, row) => sum + row.amount, 0);
  const approvedAmount = data.filter((row) => row.status === "APPROVED").reduce((sum, row) => sum + row.amount, 0);
  const paidAmount = data.filter((row) => row.status === "PAID").reduce((sum, row) => sum + row.netAmount, 0);
  const canReview = canAdmin(ctx, "finance.write");
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader
        title="Payouts"
        description="Who asked for how much, where to send it, and why a request was rejected. Click a request for the full details and manual payout steps."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Waiting for review" value={int(pending.length)} />
        <Stat label="Pending amount" value={usd(pendingAmount)} />
        <Stat label="Approved, ready to send" value={usd(approvedAmount)} />
        <Stat label="Paid out" value={usd(paidAmount)} />
      </div>

      <AdminToolbar
        action="/admin/payouts"
        q={filters.q}
        searchPlaceholder="Email, name, wallet, txn id…"
        exportHref={`/admin/payouts/export${qs ? `?${qs}` : ""}`}
        filters={[
          {
            name: "status",
            label: "Status",
            value: filters.status,
            options: [
              { value: "", label: "All statuses" },
              { value: "PENDING", label: "In review" },
              { value: "APPROVED", label: "Approved" },
              { value: "PAID", label: "Paid" },
              { value: "REJECTED", label: "Rejected" },
            ],
          },
          {
            name: "method",
            label: "Method",
            value: filters.method,
            options: [{ value: "", label: "All methods" }, ...CPA_PAYOUT_METHODS.map((m) => ({ value: m, label: m }))],
          },
        ]}
        extra={
          <>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted">From</span>
              <input type="date" name="from" defaultValue={filters.from} className="h-9 rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted">To</span>
              <input type="date" name="to" defaultValue={filters.to} className="h-9 rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none" />
            </label>
          </>
        }
      />

      {data.length ? (
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full min-w-[980px] text-left">
            <thead>
              <tr className="bg-[#F8FAFC] text-[11px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
                <th className="px-3 py-3">Publisher</th>
                <th className="px-3 py-3">Method</th>
                <th className="px-3 py-3">Send to</th>
                <th className="px-3 py-3 text-right">Amount</th>
                <th className="px-3 py-3 text-right">Fee</th>
                <th className="px-3 py-3 text-right">You send</th>
                <th className="px-3 py-3">Requested</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white">
              {data.map((row) => (
                <AdminPayoutRow key={row.id} row={row} canReview={canReview} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-[13px] text-[#64748B]">
          No payout requests match these filters.
        </div>
      )}
    </>
  );
}
