import { adminAuditLog, cpaOffer, publisherAccount, publisherOfferPayout, user } from "@leadxmedia/db";
import { and, asc, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import { db } from "@/server/db";
import { ActionForm, Field, Select, TextArea } from "../../_components/action-form";
import {
  publisherApproveFormAction,
  publisherGroupFormAction,
  publisherHoldFormAction,
  publisherRejectFormAction,
  publisherStatusFormAction,
  removePublisherOfferPayoutFormAction,
  setPublisherOfferPayoutForm,
  updatePublisherForm,
  updatePublisherKycForm,
} from "../actions";

export const metadata: Metadata = { title: "Publisher · Admin" };
export const dynamic = "force-dynamic";

const usd = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(v);
const head = "border-b border-border px-3 py-2.5 text-[10px] font-semibold tracking-[0.06em] text-subtle uppercase";

export default async function AdminPublisherDetail({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdminPermission("publisher.read");
  const { id } = await params;
  const [row] = await db()
    .select({ user, account: publisherAccount })
    .from(user)
    .leftJoin(publisherAccount, eq(publisherAccount.userId, user.id))
    .where(and(eq(user.id, id), eq(user.role, "PUBLISHER")))
    .limit(1);
  if (!row) notFound();
  const a = row.account;
  const [payouts, offers, audit] = await Promise.all([
    db()
      .select({ offerId: publisherOfferPayout.offerId, payout: publisherOfferPayout.payout, revenue: publisherOfferPayout.revenue, name: cpaOffer.name })
      .from(publisherOfferPayout)
      .innerJoin(cpaOffer, eq(cpaOffer.id, publisherOfferPayout.offerId))
      .where(eq(publisherOfferPayout.publisherId, id))
      .orderBy(asc(cpaOffer.name)),
    db().select({ id: cpaOffer.id, name: cpaOffer.name, payout: cpaOffer.payout }).from(cpaOffer).where(eq(cpaOffer.isActive, true)).orderBy(asc(cpaOffer.name)).limit(300),
    db()
      .select()
      .from(adminAuditLog)
      .where(and(eq(adminAuditLog.targetType, "publisher"), eq(adminAuditLog.targetId, id)))
      .orderBy(desc(adminAuditLog.createdAt))
      .limit(100),
  ]);
  const canWrite = canAdmin(ctx, "publisher.write");
  const profile = {
    companyName: a?.companyName ?? "",
    website: a?.website ?? "",
    country: a?.country ?? "",
    phone: a?.phone ?? "",
    skype: a?.skype ?? "",
    telegram: a?.telegram ?? "",
    trafficSource: a?.trafficSource ?? "",
    primaryGeo: a?.primaryGeo ?? "",
    vertical: a?.vertical ?? "",
    experience: a?.experience ?? "",
    group: a?.group ?? "NEW",
    riskScore: a?.riskScore ?? 0,
    managerId: a?.managerId ?? "",
    privateNotes: a?.privateNotes ?? "",
    referralCode: a?.referralCode ?? "",
    referredBy: a?.referredBy ?? "",
    kycStatus: a?.kycStatus ?? "NOT_SUBMITTED",
    kycDocument: a?.kycDocument ?? "",
    kycIdentityDoc: a?.kycIdentityDoc ?? "",
    kycNote: a?.kycNote ?? "",
    status: a?.status ?? "ACTIVE",
    approvalStatus: a?.approvalStatus ?? "PENDING",
    approvalReason: a?.approvalReason ?? "",
    holdPayout: a?.holdPayout ?? false,
  };

  return (
    <div className="max-w-5xl">
      <PageHeader
        title={profile.companyName || row.user.name || "Publisher"}
        description={`${row.user.email} · signed up ${row.user.createdAt.toISOString().slice(0, 10)} · ${profile.primaryGeo || "no GEO"}`}
        actions={
          <div className="flex items-center gap-3">
            <Link href={`/admin/publishers/${id}/preview`} className="text-[13px] text-muted hover:text-fg">Login-As (read-only)</Link>
            <Link href="/admin/publishers" className="text-[13px] text-muted hover:text-fg">Back</Link>
          </div>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        <Box label="Wallet" value={usd(row.user.balance)} sub={`lifetime ${usd(row.user.totalEarned)}`} />
        <Box label="Group" value={profile.group} sub={`risk ${profile.riskScore}/100`} />
        <Box label="Approval" value={profile.approvalStatus} sub={profile.approvalReason || "—"} />
        <Box label="Account" value={profile.status} sub={profile.holdPayout ? "Payout on hold" : `KYC ${profile.kycStatus.replaceAll("_", " ").toLowerCase()}`} />
      </div>

      {canWrite ? (
        <div className="mb-5 flex flex-wrap gap-2 rounded-xl border border-border bg-surface p-4">
          <form action={publisherApproveFormAction}>
            <input type="hidden" name="userId" value={id} />
            <button className="inline-flex h-8 items-center rounded-md bg-[#067647] px-3 text-[12px] font-semibold text-white">Approve</button>
          </form>
          <form action={publisherRejectFormAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="userId" value={id} />
            <input name="reason" placeholder="Rejection reason" className="h-8 w-56 rounded-md border border-border bg-surface px-2 text-[12px] text-fg outline-none" />
            <button className="inline-flex h-8 items-center rounded-md bg-[#B42318] px-3 text-[12px] font-semibold text-white">Reject</button>
          </form>
          <form action={publisherGroupFormAction} className="flex items-center gap-2 border-l border-border pl-2">
            <input type="hidden" name="userId" value={id} />
            <select name="group" defaultValue={profile.group} className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-fg">
              {["NEW", "TRUSTED", "VIP", "RISKY", "BLACKLISTED"].map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <button className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-2.5 text-[11px] font-semibold text-fg">Set group</button>
          </form>
          <form action={publisherHoldFormAction} className="flex items-center gap-2 border-l border-border pl-2">
            <input type="hidden" name="userId" value={id} />
            <input type="hidden" name="hold" value={profile.holdPayout ? "false" : "true"} />
            <button className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-2.5 text-[11px] font-semibold text-fg">{profile.holdPayout ? "Release payout hold" : "Hold payouts"}</button>
          </form>
          <form action={publisherStatusFormAction} className="flex flex-wrap items-center gap-2 border-l border-border pl-2">
            <input type="hidden" name="userId" value={id} />
            <input name="reason" placeholder="Status reason (optional)" className="h-8 w-44 rounded-md border border-border bg-surface px-2 text-[12px] text-fg outline-none" />
            {(["ACTIVE", "SUSPENDED", "BANNED", "BLACKLISTED"] as const).map((s) => (
              <button key={s} name="status" value={s} className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-2.5 text-[11px] font-semibold text-fg hover:bg-surface-2">
                {s === "ACTIVE" ? "Activate" : s === "SUSPENDED" ? "Suspend" : s === "BANNED" ? "Ban" : "Blacklist"}
              </button>
            ))}
          </form>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-3 text-[14px] font-medium text-fg">Publisher profile</h2>
          <ActionForm action={updatePublisherForm} submit="Save profile">
            <input type="hidden" name="userId" value={id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Company / network" name="companyName" defaultValue={profile.companyName} />
              <Field label="Website" name="website" defaultValue={profile.website} />
              <Field label="Country (ISO-2)" name="country" defaultValue={profile.country} />
              <Field label="Phone" name="phone" defaultValue={profile.phone} />
              <Field label="Skype" name="skype" defaultValue={profile.skype} />
              <Field label="Telegram" name="telegram" defaultValue={profile.telegram} />
              <Field label="Traffic source" name="trafficSource" defaultValue={profile.trafficSource} />
              <Field label="Primary GEO" name="primaryGeo" defaultValue={profile.primaryGeo} />
              <Field label="Vertical" name="vertical" defaultValue={profile.vertical} />
              <Field label="Experience" name="experience" defaultValue={profile.experience} />
              <Select label="Group" name="group" defaultValue={profile.group} options={["NEW", "TRUSTED", "VIP", "RISKY", "BLACKLISTED"].map((g) => ({ value: g, label: g }))} />
              <Field label="Risk score (0–100)" name="riskScore" type="number" defaultValue={profile.riskScore} />
              <Field label="Referral code" name="referralCode" defaultValue={profile.referralCode} />
              <Field label="Referred by" name="referredBy" defaultValue={profile.referredBy} />
            </div>
            <div className="mt-3">
              <TextArea label="Private notes (staff only)" name="privateNotes" defaultValue={profile.privateNotes} rows={4} />
            </div>
          </ActionForm>
        </section>

        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-3 text-[14px] font-medium text-fg">KYC</h2>
          <ActionForm action={updatePublisherKycForm} submit="Save KYC">
            <input type="hidden" name="userId" value={id} />
            <div className="grid gap-3">
              <Select label="KYC status" name="kycStatus" defaultValue={profile.kycStatus} options={[
                { value: "NOT_SUBMITTED", label: "Not submitted" },
                { value: "PENDING", label: "Pending review" },
                { value: "VERIFIED", label: "Verified" },
                { value: "REJECTED", label: "Rejected" },
              ]} />
              <Field label="ID document URL" name="kycDocument" defaultValue={profile.kycDocument} placeholder="https://…" />
              <Field label="Address / company document URL" name="kycIdentityDoc" defaultValue={profile.kycIdentityDoc} placeholder="https://…" />
              <TextArea label="Reviewer note" name="kycNote" defaultValue={profile.kycNote} rows={2} />
            </div>
          </ActionForm>
        </section>
      </div>

      <section className="mt-4 rounded-xl border border-border bg-surface p-5">
        <h2 className="mb-1 text-[14px] font-medium text-fg">Custom payout per offer</h2>
        <p className="mb-3 text-[12px] text-muted">Overrides the offer's default publisher payout. Revenue is what the advertiser pays on this deal.</p>
        {canWrite ? (
          <ActionForm action={setPublisherOfferPayoutForm} submit="Save payout" className="mb-4">
            <input type="hidden" name="publisherId" value={id} />
            <div className="grid gap-3 sm:grid-cols-4">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-[11px] font-medium text-muted">Offer</span>
                <select name="offerId" className="h-9 rounded-md border border-border bg-surface px-2 text-[13px] text-fg">
                  {offers.map((o) => <option key={o.id} value={o.id}>{o.name} (default ${o.payout})</option>)}
                </select>
              </label>
              <Field label="Publisher payout (USD)" name="payout" type="number" step="0.01" min="0" inputMode="decimal" />
              <Field label="Advertiser revenue (USD)" name="revenue" type="number" step="0.01" min="0" inputMode="decimal" />
            </div>
          </ActionForm>
        ) : null}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr><th className={head}>Offer</th><th className={head}>Payout</th><th className={head}>Revenue</th><th className={head} /></tr></thead>
            <tbody>
              {payouts.length === 0 ? <tr><td colSpan={4} className="px-3 py-4 text-[12px] text-subtle">No custom payouts. The offer default applies.</td></tr> : null}
              {payouts.map((p) => (
                <tr key={p.offerId} className="border-t border-border">
                  <td className="px-3 py-2 text-[12px] text-fg">{p.name}</td>
                  <td className="px-3 py-2 text-[12px] text-fg">{usd(p.payout)}</td>
                  <td className="px-3 py-2 text-[12px] text-fg">{usd(p.revenue)}</td>
                  <td className="px-3 py-2 text-right">
                    {canWrite ? (
                      <form action={removePublisherOfferPayoutFormAction}>
                        <input type="hidden" name="publisherId" value={id} />
                        <input type="hidden" name="offerId" value={p.offerId} />
                        <button className="text-[11px] font-semibold text-[#B42318]">Remove</button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-4 overflow-hidden rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-5 py-3 text-[14px] font-medium text-fg">Admin audit trail</h2>
        <table className="w-full text-left">
          <thead><tr><th className={head}>When</th><th className={head}>Actor</th><th className={head}>Action</th><th className={head}>Detail</th></tr></thead>
          <tbody>
            {audit.length === 0 ? <tr><td colSpan={4} className="px-5 py-6 text-[12px] text-subtle">No admin actions yet.</td></tr> : null}
            {audit.map((log) => (
              <tr key={log.id} className="border-t border-border">
                <td className="px-5 py-2 text-[11px] text-muted">{log.createdAt.toISOString().slice(0, 19).replace("T", " ")}</td>
                <td className="px-5 py-2 text-[11px] text-muted">{log.actorEmail}</td>
                <td className="px-5 py-2 font-mono text-[11px] text-fg">{log.action}</td>
                <td className="px-5 py-2 text-[11px] text-subtle">{JSON.stringify(log.detail).slice(0, 160)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Box({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="text-[11px] text-subtle">{label}</div>
      <div className="mt-1 truncate text-[16px] font-medium text-fg">{value}</div>
      <div className="truncate text-[11px] text-subtle">{sub}</div>
    </div>
  );
}
