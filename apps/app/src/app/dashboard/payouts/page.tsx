import { ArrowRight, Wallet } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { usd } from "@/lib/network-format";
import { maskAccount } from "@/lib/payout-methods";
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

const STATUS_LABEL: Record<string, string> = {
  PENDING: "In review",
  APPROVED: "Approved",
  PAID: "Paid",
  REJECTED: "Rejected",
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
          Get paid your way — bKash, Nagad, Rocket or international. No hidden cuts.
        </p>
      </div>

      {/* Available balance */}
      <section className="rounded-2xl border border-[#DBEAFE] bg-gradient-to-br from-[#EFF6FF] via-white to-white p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.08em] text-[#2563EB] uppercase">
              Available Balance
            </p>
            <p className="mt-2 text-[44px] leading-[1.05] font-semibold tracking-[-0.03em] tabular-nums text-[#0F172A] sm:text-[52px]">
              {usd(stats.balance)}
            </p>
            <p className="mt-2 text-[13px] text-[#64748B]">This is what you can withdraw right now.</p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:w-[280px]">
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
              <p className="text-[11px] font-medium text-[#64748B]">In review</p>
              <p className="mt-1 text-[16px] font-semibold tabular-nums text-[#0F172A]">
                {usd(stats.pendingEarnings)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
              <p className="text-[11px] font-medium text-[#64748B]">Lifetime earned</p>
              <p className="mt-1 text-[16px] font-semibold tabular-nums text-[#0F172A]">
                {usd(stats.totalEarnings)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Request form */}
      <section
        id="request"
        className="scroll-mt-20 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-6"
      >
        <div className="mb-5 flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
            <Wallet size={18} aria-hidden />
          </span>
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">How do you want to receive your money?</h2>
            <p className="text-[12px] text-[#64748B]">
              Pick a method, add your details, and we&apos;ll review it within 24 hours.
            </p>
          </div>
        </div>
        <PayoutForm balance={stats.balance} action={requestPayoutAction} />
      </section>

      {/* History */}
      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">Payout History</h2>
          {history.length ? (
            <span className="text-[12px] text-[#64748B]">{history.length} request{history.length === 1 ? "" : "s"}</span>
          ) : null}
        </div>

        {history.length ? (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Method</th>
                  <th className="px-3 py-3">Account</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3 text-right">Fee</th>
                  <th className="px-3 py-3 text-right">You receive</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] bg-white">
                {history.map((payout) => (
                  <tr key={payout.id}>
                    <td className="whitespace-nowrap px-3 py-3 text-[12px] text-[#64748B]">
                      {payout.createdAt.toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        timeZone: "UTC",
                      })}
                    </td>
                    <td className="px-3 py-3 text-[12px] font-medium text-[#334155]">{payout.method}</td>
                    <td className="max-w-[180px] truncate px-3 py-3 text-[12px] text-[#64748B]">
                      {maskAccount(payout.method, payout.account) || "—"}
                    </td>
                    <td className="px-3 py-3 text-right text-[12px] font-semibold tabular-nums text-[#0F172A]">
                      {usd(payout.amount)}
                    </td>
                    <td className="px-3 py-3 text-right text-[12px] tabular-nums text-[#64748B]">
                      {usd(payout.fee)}
                    </td>
                    <td className="px-3 py-3 text-right text-[12px] font-semibold tabular-nums text-[#0F172A]">
                      {usd(payout.netAmount || payout.amount)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          STATUS_STYLE[payout.status] ?? "bg-[#F1F5F9] text-[#475569]"
                        }`}
                      >
                        {STATUS_LABEL[payout.status] ?? payout.status}
                      </span>
                      {payout.status === "PAID" && payout.txnId ? (
                        <p className="mt-1 text-[10px] text-[#166534]">Txn ID: {payout.txnId}</p>
                      ) : null}
                      {payout.status === "REJECTED" && payout.reviewNote ? (
                        <p className="mt-1 text-[11px] text-[#B91C1C]">{payout.reviewNote}</p>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#DBEAFE] bg-[#F8FAFC] px-6 py-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
              <Wallet size={22} aria-hidden />
            </span>
            <p className="mt-3 text-[14px] font-semibold text-[#0F172A]">
              You haven&apos;t taken any payout yet
            </p>
            <p className="mx-auto mt-1 max-w-[360px] text-[12px] leading-5 text-[#64748B]">
              Take your first payout — choose a method above and we&apos;ll send the money to your wallet.
            </p>
            <Link
              href="#request"
              className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
            >
              Take your first payout
              <ArrowRight size={14} />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
