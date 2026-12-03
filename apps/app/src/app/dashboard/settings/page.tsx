import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeCheck, KeyRound, Settings2, ShieldCheck, Upload, Wallet } from "@leadxmedia/ui/icons";
import { PAYOUT_METHODS, maskAccount } from "@/lib/payout-methods";
import { getSession } from "@/server/auth";
import { getPublisherSettings } from "@/server/publisher";
import {
  saveKycAction,
  savePayoutInfoAction,
  saveProfileAction,
  toggleTwoFactorAction,
} from "../sniper-actions";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
const inputClass = "h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB]";
const labelClass = "text-[10px] font-semibold tracking-[0.06em] text-[#64748B] uppercase";

const KYC_STYLE: Record<string, string> = {
  NOT_SUBMITTED: "bg-[#F1F5F9] text-[#475569]",
  PENDING: "bg-[#FEF3C7] text-[#92400E]",
  VERIFIED: "bg-[#DCFCE7] text-[#166534]",
  REJECTED: "bg-[#FEE2E2] text-[#991B1B]",
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Fsettings");
  const sp = await searchParams;
  const error = one(sp.error);

  const settings = await getPublisherSettings(session.user.id).catch(() => null);
  const kyc = settings?.kycStatus ?? "NOT_SUBMITTED";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">Settings</h1>
          <p className="text-[12px] text-[#64748B]">Profile, KYC, 2FA and payout details are written to the database.</p>
        </div>
        <Link href="/dashboard/support" className="inline-flex h-9 items-center rounded-lg bg-white px-3 text-[12px] font-semibold text-[#475569] ring-1 ring-[#E2E8F0]">Support</Link>
      </div>

      {error ? <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">{error}</div> : null}
      {one(sp.profile) ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">Profile saved.</div> : null}
      {one(sp.kyc) ? <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[12px] text-[#92400E]">KYC submitted. Status is now Pending.</div> : null}
      {one(sp.twofactor) ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">2FA preference saved.</div> : null}
      {one(sp.payout) ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">Payout information saved.</div> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Profile */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><Settings2 size={15} aria-hidden /> Profile</h2>
          <form action={saveProfileAction} className="mt-3 space-y-2">
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Name</span>
              <input name="name" required maxLength={120} defaultValue={session.user.name ?? ""} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Email</span>
              <input name="email" type="email" required maxLength={200} defaultValue={session.user.email ?? ""} className={inputClass} />
            </label>
            <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-[#2563EB] px-3 text-[12px] font-semibold text-white">Save profile</button>
          </form>
        </div>

        {/* KYC */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center gap-2">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><BadgeCheck size={15} aria-hidden /> KYC verification</h2>
            <span className={`ml-auto rounded-md px-2 py-0.5 text-[10px] font-semibold ${KYC_STYLE[kyc] ?? KYC_STYLE.NOT_SUBMITTED}`}>{kyc.replace("_", " ")}</span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Submit your NID number or a document URL. Status is stored as Pending for review.</p>
          <form action={saveKycAction} className="mt-3 space-y-2">
            <label className="flex flex-col gap-1">
              <span className={labelClass}>NID number / document URL</span>
              <input name="document" required maxLength={500} defaultValue={settings?.kycDocument ?? ""} placeholder="NID number or https://... document" className={inputClass} />
            </label>
            <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 text-[12px] font-semibold text-white"><Upload size={13} aria-hidden /> Submit KYC</button>
          </form>
        </div>

        {/* 2FA */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><ShieldCheck size={15} aria-hidden /> Two-factor authentication</h2>
          <p className="mt-0.5 text-[11px] text-[#64748B]">The preference is saved in publisher_settings.</p>
          <form action={toggleTwoFactorAction} className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] px-3 py-2.5">
            <div>
              <p className="text-[12px] font-semibold text-[#0F172A]">{settings?.twoFactorEnabled ? "2FA enabled" : "2FA disabled"}</p>
              <p className="text-[10px] text-[#64748B]">{settings?.twoFactorEnabled ? "Sign-in requires a second step." : "Enable to save the preference."}</p>
            </div>
            <button type="submit" className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold ${settings?.twoFactorEnabled ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#F1F5F9] text-[#475569]"}`}>
              <KeyRound size={12} aria-hidden /> {settings?.twoFactorEnabled ? "Turn off" : "Turn on"}
            </button>
          </form>
        </div>

        {/* Payout info */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><Wallet size={15} aria-hidden /> Payout information</h2>
          <p className="mt-0.5 text-[11px] text-[#64748B]">
            {settings?.payoutAccount ? `Saved account: ${maskAccount(settings.payoutMethod ?? "", settings.payoutAccount)}` : "No payout account saved yet."}
          </p>
          <form action={savePayoutInfoAction} className="mt-3 space-y-2">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className={labelClass}>Method</span>
                <select name="method" required defaultValue={settings?.payoutMethod ?? "bKash"} className={inputClass}>
                  {PAYOUT_METHODS.map((method) => <option key={method.id} value={method.id}>{method.name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className={labelClass}>Wallet address / number</span>
                <input name="account" required maxLength={200} defaultValue={settings?.payoutAccount ?? ""} placeholder="01XXXXXXXXX" className={inputClass} />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Account name</span>
              <input name="accountName" maxLength={200} defaultValue={settings?.payoutAccountName ?? ""} placeholder="Full name" className={inputClass} />
            </label>
            <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-[#2563EB] px-3 text-[12px] font-semibold text-white">Save payout info</button>
          </form>
        </div>
      </div>
    </div>
  );
}
