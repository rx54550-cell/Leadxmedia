import { cpaPayoutRequest, user } from "@leadxmedia/db";
import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page";
import { usd } from "@/lib/network-format";
import { requireAdmin } from "@/server/admin";
import { db } from "@/server/db";
import { AdminPayoutRow, type AdminPayoutRowData } from "./row";

export const metadata: Metadata = { title: "Payouts · Admin" };
export const dynamic = "force-dynamic";

async function payoutRequests(): Promise<AdminPayoutRowData[]> {
  try {
    const rows = await db()
      .select({
        id: cpaPayoutRequest.id,
        amount: cpaPayoutRequest.amount,
        fee: cpaPayoutRequest.fee,
        netAmount: cpaPayoutRequest.netAmount,
        method: cpaPayoutRequest.method,
        account: cpaPayoutRequest.account,
        accountName: cpaPayoutRequest.accountName,
        status: cpaPayoutRequest.status,
        reviewNote: cpaPayoutRequest.reviewNote,
        txnId: cpaPayoutRequest.txnId,
        createdAt: cpaPayoutRequest.createdAt,
        name: user.name,
        email: user.email,
      })
      .from(cpaPayoutRequest)
      .innerJoin(user, eq(cpaPayoutRequest.userId, user.id))
      .orderBy(desc(cpaPayoutRequest.createdAt))
      .limit(200);

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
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
  } catch (error) {
    console.error("[admin] payout requests failed", error);
    return [];
  }
}

export default async function AdminPayoutsPage() {
  await requireAdmin();
  const rows = await payoutRequests();

  const pending = rows.filter((row) => row.status === "PENDING");
  const pendingAmount = pending.reduce((sum, row) => sum + row.amount, 0);
  const paidAmount = rows
    .filter((row) => row.status === "PAID")
    .reduce((sum, row) => sum + row.netAmount, 0);

  return (
    <>
      <PageHeader
        title="Payouts"
        description="Who asked for how much, where to send it, and why a request was rejected. Click a request for the full details and manual payout steps."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[12px] font-medium text-[#64748B]">Waiting for review</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-[#0F172A]">{pending.length}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[12px] font-medium text-[#64748B]">Pending amount</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-[#0F172A]">{usd(pendingAmount)}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[12px] font-medium text-[#64748B]">Paid out</p>
          <p className="mt-1 text-[22px] font-semibold tabular-nums text-[#0F172A]">{usd(paidAmount)}</p>
        </div>
      </div>

      {rows.length ? (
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
              {rows.map((row) => (
                <AdminPayoutRow key={row.id} row={row} canReview />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-[13px] text-[#64748B]">
          No payout requests yet. They appear here the moment a publisher asks for one.
        </div>
      )}
    </>
  );
}
