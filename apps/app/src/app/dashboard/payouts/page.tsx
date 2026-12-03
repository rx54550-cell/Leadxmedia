import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Banknote, CheckCircle2, Clock, ShieldAlert, Trophy, Users, Wallet } from "@leadxmedia/ui/icons";
import { appUrl } from "@/lib/app-url";
import { PAYOUT_METHODS, maskAccount } from "@/lib/payout-methods";
import { int, usd } from "@/lib/network-format";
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
const primaryClass =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]";
const secondaryClass =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1E293B]";
const tertiaryClass =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-[12px] font-semibold text-[#475569] hover:bg-[#F8FAFC]";

function Metric({ label, value, hint, icon: Icon, tone = "slate" }: { label: string; value: string; hint: string; icon: typeof Wallet; tone?: "green" | "amber" | "slate" }) {
  const toneClass = tone === "green" ? "text-[#166534]" : tone === "amber" ? "text-[#92400E]" : "text-[#0F172A]";
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
      <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
        <Icon size={13} aria-hidden /> {label}
      </p>
      <p className={`mt-2 text-[24px] font-semibold leading-7 tabular-nums tracking-[-0.02em] ${toneClass}`}>{value}</p>
      <p className="mt-1 text-[11px] text-[#94A3B8]">{hint}</p>
    </div>
  );
}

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

  if (loadError) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <div className="w-full max-w-sm rounded-2xl border border-[#FCA5A5] bg-white p-6 text-center shadow-sm">
          <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FEE2E2] text-[#991B1B]">
            <ShieldAlert size={20} aria-hidden />
          </span>
          <h1 className="mt-3 text-[17px] font-semibold text-[#0F172A]">Could not load payouts</h1>
          <p className="mt-1 text-[12px] text-[#64748B]">The database request failed. Your balance is unchanged.</p>
          <form action="/dashboard/payouts" method="get" className="mt-4">
            <button type="submit" className={secondaryClass}>
              Retry
            </button>
          </form>
        </div>
      </div>
    );
  }

  const available = wallet?.available ?? 0;
  const pending = wallet?.pending ?? 0;
  const lifetime = wallet?.lifetimeEarned ?? referral?.lifetime ?? 0;
  const referralCount = referral?.count ?? 0;
  const referralEarnings = referral?.earnings ?? 0;
  const belowMinimum = available < MIN_PAYOUT;
  const referralLink = `${appUrl()}/?ref=${session.user.id}`;
  const bonusGoal = 100;
  const bonusProgress = Math.min(100, (lifetime / bonusGoal) * 100);
  const bonusUnlocked = lifetime >= bonusGoal;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">Payouts</h1>
          <p className="text-[12px] text-[#64748B]">Balance, requests and referral earnings come from the database.</p>
        </div>
        <Link href="/dashboard/settings" className={tertiaryClass}>
          Payout settings <ArrowRight size={14} aria-hidden />
        </Link>
      </div>

      {error ? <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">{error}</div> : null}
      {requested ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">Payout request saved. Your Available balance moved to Pending and the action is in audit_logs.</div> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="Available" value={usd(available)} hint={belowMinimum ? `Minimum ${usd(MIN_PAYOUT)} to withdraw` : "Ready to withdraw"} icon={Wallet} tone="green" />
        <Metric label="Pending" value={usd(pending)} hint={`${int(wallet?.openPayouts ?? 0)} open request${(wallet?.openPayouts ?? 0) === 1 ? "" : "s"}`} icon={Clock} tone="amber" />
        <Metric label="Lifetime approved" value={usd(lifetime)} hint="All approved earnings" icon={Banknote} />
        <Metric label="Referral earnings" value={usd(referralEarnings)} hint={`${int(referralCount)} referred publisher${referralCount === 1 ? "" : "s"}`} icon={Users} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <section id="request" className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Request payout</h2>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            Minimum {usd(MIN_PAYOUT)}. Submitting creates a payout row and moves Available → Pending.
          </p>

          {belowMinimum ? (
            <div className="mt-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[12px] text-[#92400E]">
              Payout is disabled. You have {usd(available)} available; you need {usd(MIN_PAYOUT)}.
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
            <button
              type="submit"
              disabled={belowMinimum}
              className={`inline-flex h-10 w-full items-center justify-center rounded-lg text-[12px] font-semibold ${
                belowMinimum
                  ? "cursor-not-allowed bg-[#E2E8F0] text-[#64748B]"
                  : "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
              }`}
            >
              {belowMinimum ? `Need ${usd(MIN_PAYOUT)} available` : "Request payout"}
            </button>
            {belowMinimum ? (
              <p className="text-center text-[11px] text-[#64748B]">
                <Link href="/dashboard/offers#builder" className="font-semibold text-[#2563EB] hover:underline">
                  Get a tracking link
                </Link>{" "}
                to start earning.
              </p>
            ) : null}
          </form>
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-[#0F172A]"><Users size={15} aria-hidden /> Referral link</h2>
            <p className="mt-0.5 text-[11px] text-[#64748B]">New signups through this link create a publisher_referrals row.</p>
            <p className="mt-2 break-all rounded-lg bg-[#F8FAFC] p-2 font-mono text-[10px] text-[#0F172A] ring-1 ring-[#E2E8F0]">{referralLink}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <form action={saveReferralAction}>
                <button type="submit" className={`${secondaryClass} h-8 text-[11px]`}>{referralSaved ? "Saved ✓" : "Save link to DB"}</button>
              </form>
              <CopyLogButton value={referralLink} label="Copy link" />
            </div>
            <p className="mt-2 text-[11px] text-[#64748B]">
              <span className="font-semibold text-[#0F172A]">{int(referralCount)}</span> referred publisher{referralCount === 1 ? "" : "s"} ·{" "}
              <span className="font-semibold text-[#166534]">{usd(referralEarnings)}</span> earned
            </p>
          </section>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-[#0F172A]"><Trophy size={15} aria-hidden /> Loyalty bonus</h2>
            {bonusUnlocked ? (
              <div className="mt-2 rounded-lg border border-[#86EFAC] bg-[#F0FDF4] p-3">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#166534]"><CheckCircle2 size={15} aria-hidden /> Loyalty Bonus: $5 Unlocked</p>
                <p className="mt-0.5 text-[11px] text-[#166534]">Lifetime approved earnings {usd(lifetime)} reached {usd(bonusGoal)}.</p>
              </div>
            ) : (
              <div className="mt-2">
                <p className="text-[12px] text-[#64748B]">Earn {usd(bonusGoal - lifetime)} more to unlock the $5 bonus.</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F1F5F9]"><div className="h-full rounded-full bg-[#F59E0B]" style={{ width: `${bonusProgress}%` }} /></div>
                <p className="mt-1 text-[10px] text-[#94A3B8]">{usd(lifetime)} / {usd(bonusGoal)} lifetime</p>
              </div>
            )}
          </section>
        </div>
      </div>

      <section className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] p-4">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Payout history</h2>
            <p className="text-[11px] text-[#64748B]">{int(history.length)} request{history.length === 1 ? "" : "s"} · cpa_payout_request</p>
          </div>
          <span className="text-[11px] text-[#94A3B8]">Last 20 requests</span>
        </div>

        {history.length ? (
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
                    <td className="max-w-[220px] truncate px-4 py-2.5 text-[11px] text-[#64748B]">{row.reviewNote || "No note"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-10 text-center">
              <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
                <Banknote size={20} aria-hidden />
              </span>
              <p className="mt-3 text-[13px] font-semibold text-[#0F172A]">No payout requests yet.</p>
              <p className="mt-1 text-[11px] text-[#64748B]">
                {belowMinimum
                  ? `Your first request appears here after you reach ${usd(MIN_PAYOUT)} available.`
                  : "Your first request appears here as soon as you submit it."}
              </p>
              {belowMinimum ? (
                <Link href="/dashboard/offers#builder" className={`${primaryClass} mt-3`}>
                  Browse offers <ArrowRight size={14} aria-hidden />
                </Link>
              ) : (
                <a href="#request" className={`${primaryClass} mt-3`}>
                  Request payout <ArrowRight size={14} aria-hidden />
                </a>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
