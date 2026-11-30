import { Wallet } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { usd } from "@/lib/network-format";
import { getSession } from "@/server/auth";
import { EMPTY_OVERVIEW, payoutHistory, publisherOverview } from "@/server/network";
import { requestPayoutAction } from "../actions";
import { PayoutForm } from "../payout-form";

export const metadata: Metadata = { title: "Payouts" };
export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-[#FEF3C7] text-[#92400E]",
  APPROVED: "bg-[#DBEAFE] text-[#1D4ED8]",
  PAID: "bg-[#DCFCE7] text-[#166534]",
  REJECTED: "bg-[#FEE2E2] text-[#991B1B]",
};

export default async function PayoutsPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Fpayouts");
  if (session.user.role === "ADVERTISER") redirect("/dashboard");

  const [stats, history] = await Promise.all([
    publisherOverview(session.user.id).catch((error) => {
      console.error("[payouts] overview failed", error);
      return EMPTY_OVERVIEW;
    }),
    payoutHistory(session.user.id, 25).catch((error) => {
      console.error("[payouts] history failed", error);
      return [];
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">Payouts</h1>
        <p className="mt-1 text-[13px] text-[#64748B]">
          Request your available balance and follow every payout from review to paid.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[12px] font-medium text-[#64748B]">Available Balance</p>
          <p className="mt-2 text-[22px] font-semibold tabular-nums text-[#0F172A]">{usd(stats.balance)}</p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[12px] font-medium text-[#64748B]">Pending Review</p>
          <p className="mt-2 text-[22px] font-semibold tabular-nums text-[#0F172A]">
            {usd(stats.pendingEarnings)}
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <p className="text-[12px] font-medium text-[#64748B]">Lifetime Paid</p>
          <p className="mt-2 text-[22px] font-semibold tabular-nums text-[#0F172A]">
            {usd(stats.totalEarnings)}
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
            <Wallet size={16} aria-hidden />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Request a Payout</h2>
            <p className="text-[12px] text-[#64748B]">Requests are reviewed within 24 hours.</p>
          </div>
        </div>
        <PayoutForm balance={stats.balance} action={requestPayoutAction} />
      </section>

      <section>
        <h2 className="mb-3 text-[16px] font-semibold text-[#0F172A]">Payout History</h2>
        {history.length ? (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Method</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {history.map((payout) => (
                  <tr key={payout.id}>
                    <td className="px-3 py-3 text-[12px] text-[#64748B]">
                      {payout.createdAt.toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        timeZone: "UTC",
                      })}
                    </td>
                    <td className="px-3 py-3 text-[12px] text-[#334155]">{payout.method}</td>
                    <td className="px-3 py-3 text-right text-[12px] font-semibold tabular-nums text-[#0F172A]">
                      {usd(payout.amount)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          STATUS_STYLE[payout.status] ?? "bg-[#F1F5F9] text-[#475569]"
                        }`}
                      >
                        {payout.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-[13px] text-[#64748B]">
            No payout requests yet.
          </div>
        )}
      </section>
    </div>
  );
}
