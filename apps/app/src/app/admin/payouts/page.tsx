import { cpaPayoutRequest, user } from "@leadxmedia/db";
import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page";
import { usd } from "@/lib/network-format";
import { requireAdmin } from "@/server/admin";
import { db } from "@/server/db";
import { PayoutReview } from "./review";

export const metadata: Metadata = { title: "Payouts · Admin" };
export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-[#FEF3C7] text-[#92400E]",
  APPROVED: "bg-[#DBEAFE] text-[#1D4ED8]",
  PAID: "bg-[#DCFCE7] text-[#166534]",
  REJECTED: "bg-[#FEE2E2] text-[#991B1B]",
};

const STATUS_LABEL: Record<string, string> = {
  PENDING: "In review",
  APPROVED: "Approved",
  PAID: "Paid",
  REJECTED: "Rejected",
};

type Row = {
  id: string;
  amount: number;
  fee: number;
  netAmount: number;
  method: string;
  account: string;
  accountName: string;
  status: string;
  reviewNote: string | null;
  createdAt: Date;
  name: string;
  email: string;
};

async function payoutRequests(): Promise<Row[]> {
  try {
    return await db()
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
        createdAt: cpaPayoutRequest.createdAt,
        name: user.name,
        email: user.email,
      })
      .from(cpaPayoutRequest)
      .innerJoin(user, eq(cpaPayoutRequest.userId, user.id))
      .orderBy(desc(cpaPayoutRequest.createdAt))
      .limit(200);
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
    .reduce((sum, row) => sum + (row.netAmount || row.amount), 0);

  return (
    <>
      <PageHeader
        title="Payouts"
        description="Who asked for how much, where to send it, and why a request was rejected. Newest first."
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
                <tr key={row.id} className="align-top">
                  <td className="px-3 py-3">
                    <p className="text-[12px] font-semibold text-[#0F172A]">{row.name || "—"}</p>
                    <p className="text-[11px] text-[#64748B]">{row.email}</p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-[12px] font-medium text-[#334155]">
                    {row.method}
                  </td>
                  <td className="px-3 py-3">
                    <p className="text-[12px] font-medium text-[#0F172A]">{row.account || "—"}</p>
                    <p className="text-[11px] text-[#64748B]">{row.accountName || "—"}</p>
                  </td>
                  <td className="px-3 py-3 text-right text-[12px] font-semibold tabular-nums text-[#0F172A]">
                    {usd(row.amount)}
                  </td>
                  <td className="px-3 py-3 text-right text-[12px] tabular-nums text-[#64748B]">{usd(row.fee)}</td>
                  <td className="px-3 py-3 text-right text-[12px] font-semibold tabular-nums text-[#0F172A]">
                    {usd(row.netAmount || row.amount)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-[12px] text-[#64748B]">
                    {row.createdAt.toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: "UTC",
                    })}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        STATUS_STYLE[row.status] ?? "bg-[#F1F5F9] text-[#475569]"
                      }`}
                    >
                      {STATUS_LABEL[row.status] ?? row.status}
                    </span>
                    {row.status === "REJECTED" && row.reviewNote ? (
                      <p className="mt-1 max-w-[160px] text-[10px] text-[#B91C1C]">{row.reviewNote}</p>
                    ) : null}
                  </td>
                  <td className="px-3 py-3">
                    {row.status === "PENDING" ? (
                      <PayoutReview id={row.id} />
                    ) : (
                      <span className="text-[11px] text-[#94A3B8]">—</span>
                    )}
                  </td>
                </tr>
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
