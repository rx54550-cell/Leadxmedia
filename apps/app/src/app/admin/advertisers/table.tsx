"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  approveAdvertiserAction,
  bulkApproveAdvertisersAction,
  bulkRejectAdvertisersAction,
  bulkSetAdvertiserStatusAction,
  rejectAdvertiserAction,
  setAdvertiserStatusAction,
} from "./actions";

export type AdvertiserRow = {
  userId: string;
  companyName: string;
  website: string;
  domain: string;
  email: string;
  name: string;
  country: string;
  phone: string;
  skype: string;
  telegram: string;
  balance: number;
  escrow: number;
  billingType: string;
  creditLimit: number;
  managerId: string;
  accountStatus: string;
  kycStatus: string;
  signupDate: string;
  approval: "pending" | "approved" | "rejected";
  reason: string;
};

const usd = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(v);

const TONES: Record<string, string> = {
  green: "bg-[#ECFDF3] text-[#067647]",
  amber: "bg-[#FFFAEB] text-[#B54708]",
  red: "bg-[#FEF3F2] text-[#B42318]",
  gray: "bg-[#F3F4F6] text-[#4B5563]",
  dark: "bg-[#111827] text-white",
};

function Badge({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONES[tone]}`}>
      {children}
    </span>
  );
}

const approvalBadge = (s: AdvertiserRow["approval"]) =>
  s === "approved" ? <Badge tone="green">Approved</Badge> : s === "rejected" ? <Badge tone="red">Rejected</Badge> : <Badge tone="amber">Pending</Badge>;

const accountBadge = (s: string) =>
  s === "ACTIVE" ? <Badge tone="gray">Active</Badge> : s === "SUSPENDED" ? <Badge tone="amber">Suspended</Badge> : s === "BLACKLISTED" ? <Badge tone="dark">Blacklisted</Badge> : <Badge tone="red">Banned</Badge>;

const kycBadge = (s: string) =>
  s === "VERIFIED" ? <Badge tone="green">KYC verified</Badge> : s === "PENDING" ? <Badge tone="amber">KYC pending</Badge> : s === "REJECTED" ? <Badge tone="red">KYC rejected</Badge> : <Badge tone="gray">No KYC</Badge>;

const btn = "inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export function AdvertisersTable({
  rows,
  canWrite,
  managerMap,
}: {
  rows: AdvertiserRow[];
  canWrite: boolean;
  managerMap: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [bulkReject, setBulkReject] = useState(false);
  const [bulkReason, setBulkReason] = useState("");

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.userId));
  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.userId)));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const run = (fn: () => Promise<{ ok: boolean; error?: string } | { ok: true; count: number }>, id = "") => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) {
        setError({ id, message: "error" in result ? (result.error ?? "Something went wrong.") : "Something went wrong." });
        return;
      }
      setRejecting(null);
      setReason("");
      setBulkReject(false);
      setBulkReason("");
      setSelected(new Set());
      router.refresh();
    });
  };

  const ids = [...selected];

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      {canWrite && selected.size > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-2 px-3 py-2.5">
          <span className="text-[12px] font-medium text-fg">{selected.size} selected</span>
          <button type="button" disabled={pending} onClick={() => run(() => bulkApproveAdvertisersAction(ids))} className={`${btn} bg-[#067647] text-white`}>
            Approve selected
          </button>
          <button type="button" disabled={pending} onClick={() => setBulkReject((v) => !v)} className={`${btn} bg-[#B42318] text-white`}>
            Reject selected
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => bulkSetAdvertiserStatusAction(ids, "SUSPENDED"))} className={`${btn} border border-border bg-surface text-fg`}>
            Suspend
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => bulkSetAdvertiserStatusAction(ids, "BANNED"))} className={`${btn} border border-border bg-surface text-fg`}>
            Ban
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => bulkSetAdvertiserStatusAction(ids, "BLACKLISTED"))} className={`${btn} border border-border bg-surface text-fg`}>
            Blacklist
          </button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-[11px] text-muted hover:text-fg">
            Clear
          </button>
          {bulkReject ? (
            <div className="w-full rounded-lg border border-border bg-surface p-2.5">
              <textarea
                value={bulkReason}
                onChange={(e) => setBulkReason(e.target.value)}
                rows={2}
                placeholder="Reason sent to every selected advertiser."
                className="w-full rounded-md border border-border bg-surface px-2 py-1.5 text-[11px] text-fg outline-none"
              />
              <button type="button" disabled={pending} onClick={() => run(() => bulkRejectAdvertisersAction(ids, bulkReason))} className={`${btn} mt-1.5 bg-[#B42318] text-white`}>
                Confirm reject {selected.size}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1240px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              {canWrite ? (
                <th className="w-8 px-3 py-2.5">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all advertisers" />
                </th>
              ) : null}
              {["Company", "GEO", "Contact", "Wallet / Credit", "Manager", "KYC", "Status", "Actions"].map((h) => (
                <th key={h} className="px-3 py-2.5 text-[10px] font-semibold tracking-[0.07em] text-subtle uppercase">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={canWrite ? 9 : 8} className="px-4 py-10 text-center text-[12px] text-subtle">
                  No advertisers match these filters.
                </td>
              </tr>
            ) : null}
            {rows.map((row) => (
              <tr key={row.userId} className="border-b border-border align-top last:border-b-0">
                {canWrite ? (
                  <td className="px-3 py-3">
                    <input type="checkbox" checked={selected.has(row.userId)} onChange={() => toggle(row.userId)} aria-label={`Select ${row.companyName || row.email}`} />
                  </td>
                ) : null}
                <td className="px-3 py-3">
                  <p className="text-[12px] font-semibold text-fg">{row.companyName || "Not set"}</p>
                  <p className="mt-0.5 text-[10px] text-subtle">{row.email}</p>
                  <p className="text-[10px] text-subtle">{row.domain || row.website || "No domain"}</p>
                </td>
                <td className="px-3 py-3 text-[12px] text-fg">{row.country || "—"}</td>
                <td className="px-3 py-3 text-[11px] text-muted">
                  <div>{row.phone || "No phone"}</div>
                  <div>{row.skype ? `Skype: ${row.skype}` : ""}</div>
                  <div>{row.telegram ? `TG: ${row.telegram}` : ""}</div>
                </td>
                <td className="px-3 py-3 text-[11px]">
                  <div className="font-medium text-fg">{usd(row.balance)}</div>
                  <div className="text-subtle">escrow {usd(row.escrow)}</div>
                  <div className="text-subtle">
                    {row.billingType === "POSTPAID" ? `Postpaid · limit ${usd(row.creditLimit)}` : "Prepaid"}
                  </div>
                </td>
                <td className="px-3 py-3 text-[11px] text-muted">
                  {row.managerId ? managerMap[row.managerId] ?? row.managerId : "Unassigned"}
                </td>
                <td className="px-3 py-3">{kycBadge(row.kycStatus)}</td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-1">
                    {approvalBadge(row.approval)}
                    {accountBadge(row.accountStatus)}
                  </div>
                  {row.approval === "rejected" && row.reason ? (
                    <p className="mt-1 max-w-[180px] text-[10px] leading-4 text-[#B42318]">{row.reason}</p>
                  ) : null}
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canWrite ? (
                      <>
                        <button type="button" onClick={() => run(() => approveAdvertiserAction(row.userId), row.userId)} disabled={pending || row.approval === "approved"} className={`${btn} bg-[#067647] text-white`}>
                          Approve
                        </button>
                        <button type="button" onClick={() => { setError(null); setRejecting(rejecting === row.userId ? null : row.userId); setReason(row.reason); }} disabled={pending} className={`${btn} bg-[#B42318] text-white`}>
                          Reject
                        </button>
                        <button type="button" onClick={() => run(() => setAdvertiserStatusAction(row.userId, "SUSPENDED"), row.userId)} disabled={pending} className={`${btn} border border-border bg-surface text-fg`}>
                          Suspend
                        </button>
                        <button type="button" onClick={() => run(() => setAdvertiserStatusAction(row.userId, "BANNED"), row.userId)} disabled={pending} className={`${btn} border border-border bg-surface text-fg`}>
                          Ban
                        </button>
                      </>
                    ) : null}
                    <Link href={`/admin/advertisers/${row.userId}`} className={`${btn} border border-border bg-surface text-fg`}>
                      View
                    </Link>
                  </div>
                  {error?.id === row.userId ? <p className="mt-1.5 max-w-[220px] text-[10px] font-medium text-[#B42318]">{error.message}</p> : null}
                  {rejecting === row.userId ? (
                    <div className="mt-2 w-[240px] rounded-lg border border-border bg-surface-2 p-2.5">
                      <label htmlFor={`reason-${row.userId}`} className="mb-1 block text-[10px] font-semibold text-muted uppercase">
                        Rejection reason
                      </label>
                      <textarea id={`reason-${row.userId}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Explain why this account was rejected." className="w-full rounded-md border border-border bg-surface px-2 py-1.5 text-[11px] text-fg outline-none" />
                      <div className="mt-1.5 flex gap-1.5">
                        <button type="button" onClick={() => run(() => rejectAdvertiserAction(row.userId, reason), row.userId)} disabled={pending} className={`${btn} bg-[#B42318] text-white`}>
                          Confirm reject
                        </button>
                        <button type="button" onClick={() => { setRejecting(null); setReason(""); }} className={`${btn} border border-border bg-surface text-fg`}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
