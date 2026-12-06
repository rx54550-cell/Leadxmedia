import { advertiserAccount, user } from "@leadxmedia/db";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { approvalFor } from "@/app/advertiser/_lib/approval";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import { db } from "@/server/db";
import { ActionForm, Field, Select, TextArea } from "../../_components/action-form";
import {
  advertiserApproveFormAction,
  advertiserAuditTrail,
  advertiserRejectFormAction,
  advertiserStatusFormAction,
  managerOptions,
  updateAdvertiserForm,
  updateAdvertiserKycForm,
} from "../actions";

export const metadata: Metadata = { title: "Advertiser · Admin" };
export const dynamic = "force-dynamic";

const usd = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(v);

const head = "border-b border-border px-3 py-2.5 text-[10px] font-semibold tracking-[0.06em] text-subtle uppercase";

export default async function AdminAdvertiserDetail({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdminPermission("advertiser.read");
  const { id } = await params;
  const [row] = await db()
    .select({
      account: advertiserAccount,
      email: user.email,
      name: user.name,
      userBalance: user.balance,
    })
    .from(advertiserAccount)
    .innerJoin(user, eq(user.id, advertiserAccount.userId))
    .where(eq(advertiserAccount.userId, id))
    .limit(1);
  if (!row) notFound();
  const a = row.account;
  const [approval, managers, audit] = await Promise.all([
    approvalFor(a.userId),
    managerOptions(),
    advertiserAuditTrail(a.userId),
  ]);
  const canWrite = canAdmin(ctx, "advertiser.write");

  return (
    <div className="max-w-5xl">
      <PageHeader
        title={a.companyName || "Advertiser"}
        description={`${row.email} · signed up ${a.createdAt.toISOString().slice(0, 10)} · ${a.country || "no GEO"}`}
        actions={
          <Link href="/admin/advertisers" className="text-[13px] text-muted hover:text-fg">
            Back to advertisers
          </Link>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        <Box label="Wallet" value={usd(a.balance)} sub={`escrow ${usd(a.escrow)}`} />
        <Box label="Billing" value={a.billingType === "POSTPAID" ? "Postpaid" : "Prepaid"} sub={`limit ${usd(a.creditLimit)}`} />
        <Box label="Approval" value={approval.status === "approved" ? "Approved" : approval.status === "rejected" ? "Rejected" : "Pending"} sub={approval.reason || "—"} />
        <Box label="Account" value={a.status} sub={`KYC ${a.kycStatus.replaceAll("_", " ").toLowerCase()}`} />
      </div>

      {canWrite ? (
        <div className="mb-5 flex flex-wrap gap-2 rounded-xl border border-border bg-surface p-4">
          <form action={advertiserApproveFormAction}>
            <input type="hidden" name="userId" value={a.userId} />
            <button className="inline-flex h-8 items-center rounded-md bg-[#067647] px-3 text-[12px] font-semibold text-white">Approve</button>
          </form>
          <form action={advertiserRejectFormAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="userId" value={a.userId} />
            <input name="reason" placeholder="Rejection reason" className="h-8 w-56 rounded-md border border-border bg-surface px-2 text-[12px] text-fg outline-none" />
            <button className="inline-flex h-8 items-center rounded-md bg-[#B42318] px-3 text-[12px] font-semibold text-white">Reject</button>
          </form>
          <form action={advertiserStatusFormAction} className="flex flex-wrap items-center gap-2 border-l border-border pl-2">
            <input type="hidden" name="userId" value={a.userId} />
            <input name="reason" placeholder="Status reason (optional)" className="h-8 w-48 rounded-md border border-border bg-surface px-2 text-[12px] text-fg outline-none" />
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
          <h2 className="mb-3 text-[14px] font-medium text-fg">Company profile</h2>
          <ActionForm action={updateAdvertiserForm} submit="Save profile">
            <input type="hidden" name="userId" value={a.userId} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Company name" name="companyName" defaultValue={a.companyName} />
              <Field label="Website" name="website" defaultValue={a.website} />
              <Field label="Country (ISO-2)" name="country" defaultValue={a.country} placeholder="US" />
              <Field label="Phone" name="phone" defaultValue={a.phone} />
              <Field label="Skype" name="skype" defaultValue={a.skype} />
              <Field label="Telegram" name="telegram" defaultValue={a.telegram} />
              <Select label="Billing type" name="billingType" defaultValue={a.billingType} options={[{ value: "PREPAID", label: "Prepaid" }, { value: "POSTPAID", label: "Postpaid" }]} />
              <Field label="Credit limit (USD)" name="creditLimit" type="number" step="0.01" min="0" inputMode="decimal" defaultValue={a.creditLimit} />
              <Select label="Manager" name="managerId" defaultValue={a.managerId ?? ""} options={[{ value: "", label: "Unassigned" }, ...managers.map((m) => ({ value: m.id, label: m.label }))]} />
            </div>
            <div className="mt-3">
              <TextArea label="Private notes (staff only)" name="privateNotes" defaultValue={a.privateNotes} rows={4} />
            </div>
          </ActionForm>
        </section>

        <section className="rounded-xl border border-border bg-surface p-5">
          <h2 className="mb-3 text-[14px] font-medium text-fg">KYC</h2>
          <ActionForm action={updateAdvertiserKycForm} submit="Save KYC">
            <input type="hidden" name="userId" value={a.userId} />
            <div className="grid gap-3">
              <Select
                label="KYC status"
                name="kycStatus"
                defaultValue={a.kycStatus}
                options={[
                  { value: "NOT_SUBMITTED", label: "Not submitted" },
                  { value: "PENDING", label: "Pending review" },
                  { value: "VERIFIED", label: "Verified" },
                  { value: "REJECTED", label: "Rejected" },
                ]}
              />
              <Field label="Company registration document URL" name="kycCompanyDoc" defaultValue={a.kycCompanyDoc} placeholder="https://…" />
              <Field label="NID / passport document URL" name="kycIdentityDoc" defaultValue={a.kycIdentityDoc} placeholder="https://…" />
              <TextArea label="Reviewer note" name="kycNote" defaultValue={a.kycNote} rows={2} />
            </div>
          </ActionForm>
        </section>
      </div>

      <section className="mt-4 rounded-xl border border-border bg-surface p-5">
        <h2 className="mb-1 text-[14px] font-medium text-fg">Verification</h2>
        <p className="mb-3 text-[12px] text-muted">
          Domain <span className="font-mono">{a.domain || "—"}</span> · TXT{" "}
          <span className="font-mono">{a.domainToken}</span>
        </p>
        <div className="grid gap-2 text-[12px] text-muted sm:grid-cols-2">
          <div>Website verified: <b className="text-fg">{a.domainVerifiedAt ? a.domainVerifiedAt.toISOString().slice(0, 10) : "No"}</b></div>
          <div>Last DNS check: <b className="text-fg">{a.domainCheckedAt ? a.domainCheckedAt.toISOString() : "Never"}</b></div>
        </div>
        {a.domainLastError ? <p className="mt-2 text-[11px] text-[#B42318]">{a.domainLastError}</p> : null}
      </section>

      <section className="mt-4 overflow-hidden rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-5 py-3 text-[14px] font-medium text-fg">Admin audit trail</h2>
        <table className="w-full text-left">
          <thead>
            <tr>
              <th className={head}>When</th>
              <th className={head}>Actor</th>
              <th className={head}>Action</th>
              <th className={head}>Detail</th>
            </tr>
          </thead>
          <tbody>
            {audit.length === 0 ? (
              <tr><td colSpan={4} className="px-5 py-6 text-[12px] text-subtle">No admin actions yet.</td></tr>
            ) : null}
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
