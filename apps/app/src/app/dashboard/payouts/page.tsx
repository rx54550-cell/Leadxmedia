import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Banknote, CheckCircle2, Clock, Trophy, Users, Wallet } from "@leadxmedia/ui/icons";
import { appUrl } from "@/lib/app-url";
import { PAYOUT_METHODS, maskAccount } from "@/lib/payout-methods";
import { usd } from "@/lib/network-format";
import { getSession } from "@/server/auth";
import { MIN_PAYOUT, getWalletSnapshot } from "@/server/cpa-core";
import { getPublisherSettings, getReferralSummary, payoutHistory } from "@/server/publisher";
import { CopyLogButton } from "@/components/dashboard/copy-log-button";
import { requestPayoutSniperAction, saveReferralAction } from "../sniper-actions";

export const metadata: Metadata = { title: "Payouts" };
export const dynamic = "force-dynamic";

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-[#FEF3C7] text-[#92400E]",
  APPROVED: "bg-[#DBEAFE] text-[#1D4ED8]",
  PAID: "bg-[#DCFCE7] text-[#166534]",
  REJECTED: "bg-[#FEE2E2] text-[#991B1B]",
};
const STATUS_LABEL: Record<string, string> = { PENDING: "Pending", APPROVED: "Approved", PAID: "Paid", REJECTED: "Rejected" };

const inputClass =
  "h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB] disabled:bg-[#F1F5F9] disabled:text-[#94A3B8]";
const labelClass = "text-[10px] font-semibold tracking-[0.06em] text-[#64748B] uppercase";

export default async function PayoutsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Fpayouts");
  if (session.user.role === "ADVERTISER") redirect("/dashboard/my-offers");
  const sp = await searchParams;
  const error = one(sp.error);
  const requested = one(sp.paid);
  const referralSaved = one(sp.referral);

  let wallet: Awaited<ReturnType<typeof getWalletSnapshot>> | null = null;
  let history: Awaited<ReturnType<typeof payoutHistory>> = [];
  let referral: Awaited<ReturnType<typeof getReferralSummary>> | null = null;
  let settings: Awaited<ReturnType<typeof getPublisherSettings>> = null;
  let loadError = "";
  try {
    [wallet, history, referral, settings] = await Promise.all([
      getWalletSnapshot(session.user.id),
      payoutHistory(session.user.id, 20),
      getReferralSummary(session.user.id),
      getPublisherSettings(session.user.id),
    ]);
  } catch (cause) {
    console.error("[payouts] load failed", cause);
    loadError = "Could not load payout data from the database. Please retry.";
  }

  const available = wallet?.available ?? 0;
  const belowMinimum = available < MIN_PAYOUT;
  const referralLink = `${appUrl()}/?ref=${session.user.id}`;
  const bonusGoal = 100;
  const lifetime = referral?.lifetime ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">Payouts & referrals</h1>
        <p className="text-[12px] text-[#64748B]">Balance checks, payout rows, audit logging and referral earnings come from the database.</p>
      </div>

      {error ? <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">{error}</div> : null}
      {loadError ? <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">{loadError}</div> : null}
      {requested ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">Payout request saved. Your Available balance moved to Pending and the action is in audit_logs.</div> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4"><p className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]"><Wallet size={13} aria-hidden /> Available</p><p className="mt-2 text-[24px] font-semibold tabular-nums text-[#166534]">{wallet ? usd(wallet.available) : "—"}</p></div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4"><p className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]"><Clock size={13} aria-hidden /> Pending</p><p className="mt-2 text-[24px] font-semibold tabular-nums text-[#92400E]">{wallet ? usd(wallet.pending) : "—"}</p></div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4"><p className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]"><Banknote size={13} aria-hidden /> Lifetime</p><p className="mt-2 text-[24px] font-semibold tabular-nums text-[#0F172A]">{wallet ? usd(wallet.lifetimeEarned) : "—"}</p></div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4"><p className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]"><Users size={13} aria-hidden /> Referral earnings</p><p className="mt-2 text-[24px] font-semibold tabular-nums text-[#0F172A]">{referral ? usd(referral.earnings) : "—"}</p></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        {/* Request payout */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Request payout</h2>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            Minimum {usd(MIN_PAYOUT)}. Submitting creates a payout row and moves Available → Pending.
          </p>

          {belowMinimum ? (
            <div className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[12px] text-[#92400E]">
              Payout is disabled. You have {wallet ? usd(available) : "—"} available; you need {usd(MIN_PAYOUT)}.
            </div>
          ) : null}

          <form action={requestPayoutSniperAction} className="mt-3 space-y-2">
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Method</span>
              <select name="method" required defaultValue={settings?.payoutMethod ?? "bKash"} className={inputClass} disabled={belowMinimum}>
                {PAYOUT_METHODS.map((method) => <option key={method.id} value={method.id}>{method.name} · min {usd(method.min)} · {method.feePct}% fee</option>)}
              </select>
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className={labelClass}>Wallet / account</span>
                <input name="account" required defaultValue={settings?.payoutAccount ?? ""} placeholder="01XXXXXXXXX" className={inputClass} disabled={belowMinimum} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={labelClass}>Account name</span>
                <input name="accountName" required defaultValue={settings?.payoutAccountName ?? ""} placeholder="Full name" className={inputClass} disabled={belowMinimum} />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Amount (USD)</span>
              <input name="amount" type="number" min={MIN_PAYOUT} step="0.01" max={available || undefined} defaultValue={available ? available.toFixed(2) : ""} className={inputClass} disabled={belowMinimum} />
            </label>
            <button type="submit" disabled={belowMinimum} className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-[#2563EB] text-[12px] font-semibold text-white hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#94A3B8]">
              {belowMinimum ? `Need ${usd(MIN_PAYOUT)} available` : "Request payout"}
            </button>
          </form>
        </div>

        {/* Referral + bonus */}
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-[#0F172A]"><Users size={15} aria-hidden /> Referral link</h2>
            <p className="mt-0.5 text-[11px] text-[#64748B]">New signups through this link create a publisher_referrals row.</p>
            <p className="mt-2 break-all rounded-lg bg-[#F8FAFC] p-2 font-mono text-[10px] text-[#0F172A] ring-1 ring-[#E2E8F0]">{referralLink}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <form action={saveReferralAction}>
                <button type="submit" className="inline-flex h-8 items-center rounded-lg bg-[#0F172A] px-2.5 text-[11px] font-semibold text-white">{referralSaved ? "Saved ✓" : "Save link to DB"}</button>
              </form>
              <CopyLogButton value={referralLink} label="Copy link" />
            </div>
            <p className="mt-2 text-[11px] text-[#64748B]">{referral ? `${referral.count} referred publisher${referral.count === 1 ? "" : "s"} · ${usd(referral.earnings)} earned` : "—"}</p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-[#0F172A]"><Trophy size={15} aria-hidden /> Loyalty bonus</h2>
            {lifetime > bonusGoal ? (
              <div className="mt-2 rounded-lg border border-[#86EFAC] bg-[#F0FDF4] p-3">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#166534]"><CheckCircle2 size={15} aria-hidden /> Loyalty Bonus: $5 Unlocked</p>
                <p className="mt-0.5 text-[11px] text-[#166534]">Lifetime approved earnings {usd(lifetime)} &gt; {usd(bonusGoal)}.</p>
              </div>
            ) : (
              <div className="mt-2">
                <p className="text-[12px] text-[#64748B]">Earn {usd(bonusGoal - lifetime)} more to unlock the $5 bonus.</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F1F5F9]"><div className="h-full rounded-full bg-[#F59E0B]" style={{ width: `${Math.min(100, (lifetime / bonusGoal) * 100)}%` }} /></div>
                <p className="mt-1 text-[10px] text-[#94A3B8]">{usd(lifetime)} / {usd(bonusGoal)} lifetime</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* History */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] p-4">
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Payout history</h2>
          <span className="text-[11px] text-[#94A3B8]">{history.length} requests · cpa_payout_request</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[12px]">
            <thead className="bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Method</th>
                <th className="px-4 py-2.5">Account</th>
                <th className="px-4 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5 text-right">Net</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {history.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2.5 tabular-nums text-[#64748B]">{new Date(row.createdAt).toLocaleDateString("en-GB")}</td>
                  <td className="px-4 py-2.5 font-medium text-[#0F172A]">{row.method}</td>
                  <td className="px-4 py-2.5 text-[#475569]">{maskAccount(row.method, row.account)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#0F172A]">{usd(Number(row.amount))}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#166534]">{usd(Number(row.netAmount))}</td>
                  <td className="px-4 py-2.5"><span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[row.status]}`}>{STATUS_LABEL[row.status] ?? row.status}</span></td>
                  <td className="max-w-[220px] truncate px-4 py-2.5 text-[11px] text-[#64748B]">{row.reviewNote || "—"}</td>
                </tr>
              ))}
              {history.length === 0 ? <tr><td colSpan={7} className="px-4 py-6 text-center text-[12px] text-[#64748B]">No payout requests yet. They will appear here after your first request.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
