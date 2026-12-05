"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  approvePublisherAction,
  bulkApprovePublishersAction,
  bulkPublisherStatusAction,
  rejectPublisherAction,
  setPublisherStatusAction,
} from "./actions";

export type PublisherRow = {
  userId: string;
  companyName: string;
  email: string;
  name: string;
  country: string;
  primaryGeo: string;
  vertical: string;
  trafficSource: string;
  group: string;
  riskScore: number;
  status: string;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
  approvalReason: string;
  managerId: string;
  kycStatus: string;
  holdPayout: boolean;
  signupAt: string;
  balance: number;
  totalEarned: number;
};

const usd = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(v);

const TONES: Record<string, string> = {
  green: "bg-[#ECFDF3] text-[#067647]",
  amber: "bg-[#FFFAEB] text-[#B54708]",
  red: "bg-[#FEF3F2] text-[#B42318]",
  gray: "bg-[#F3F4F6] text-[#4B5563]",
  dark: "bg-[#111827] text-white",
  violet: "bg-[#F4F3FF] text-[#5925DC]",
};

function Badge({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONES[tone]}`}>{children}</span>;
}

const groupBadge = (g: string) =>
  g === "VIP" ? <Badge tone="violet">VIP</Badge> : g === "TRUSTED" ? <Badge tone="green">Trusted</Badge> : g === "RISKY" ? <Badge tone="amber">Risky</Badge> : g === "BLACKLISTED" ? <Badge tone="dark">Blacklisted</Badge> : <Badge tone="gray">New</Badge>;

const approvalBadge = (s: PublisherRow["approvalStatus"]) =>
  s === "APPROVED" ? <Badge tone="green">Approved</Badge> : s === "REJECTED" ? <Badge tone="red">Rejected</Badge> : <Badge tone="amber">Pending</Badge>;

const statusBadge = (s: string) =>
  s === "ACTIVE" ? <Badge tone="gray">Active</Badge> : s === "SUSPENDED" ? <Badge tone="amber">Suspended</Badge> : s === "BLACKLISTED" ? <Badge tone="dark">Blacklisted</Badge> : <Badge tone="red">Banned</Badge>;

const kycBadge = (s: string) =>
  s === "VERIFIED" ? <Badge tone="green">KYC verified</Badge> : s === "PENDING" ? <Badge tone="amber">KYC pending</Badge> : s === "REJECTED" ? <Badge tone="red">KYC rejected</Badge> : <Badge tone="gray">No KYC</Badge>;

const riskColor = (n: number) => (n >= 70 ? "text-[#B42318]" : n >= 40 ? "text-[#B54708]" : "text-[#067647]");
const btn = "inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export function PublishersTable({
  rows,
  canWrite,
  managerMap,
}: {
  rows: PublisherRow[];
  canWrite: boolean;
  managerMap: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.userId));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.userId)));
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
          <button type="button" disabled={pending} onClick={() => run(() => bulkApprovePublishersAction(ids))} className={`${btn} bg-[#067647] text-white`}>Approve selected</button>
          <button type="button" disabled={pending} onClick={() => run(() => bulkPublisherStatusAction(ids, "SUSPENDED"))} className={`${btn} border border-border bg-surface text-fg`}>Suspend</button>
          <button type="button" disabled={pending} onClick={() => run(() => bulkPublisherStatusAction(ids, "BANNED"))} className={`${btn} border border-border bg-surface text-fg`}>Ban</button>
          <button type="button" disabled={pending} onClick={() => run(() => bulkPublisherStatusAction(ids, "BLACKLISTED"))} className={`${btn} border border-border bg-surface text-fg`}>Blacklist</button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-[11px] text-muted hover:text-fg">Clear</button>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1240px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              {canWrite ? (
                <th className="w-8 px-3 py-2.5"><input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all publishers" /></th>
              ) : null}
              {["Publisher", "GEO / Vertical", "Traffic", "Group / Risk", "KYC", "Status", "Wallet", "Actions"].map((h) => (
                <th key={h} className="px-3 py-2.5 text-[10px] font-semibold tracking-[0.07em] text-subtle uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={canWrite ? 9 : 8} className="px-4 py-10 text-center text-[12px] text-subtle">No publishers match these filters.</td></tr>
            ) : null}
            {rows.map((row) => (
              <tr key={row.userId} className="border-b border-border align-top last:border-b-0">
                {canWrite ? (
                  <td className="px-3 py-3"><input type="checkbox" checked={selected.has(row.userId)} onChange={() => toggle(row.userId)} aria-label={`Select ${row.email}`} /></td>
                ) : null}
                <td className="px-3 py-3">
                  <p className="text-[12px] font-semibold text-fg">{row.companyName || row.name || "Unnamed publisher"}</p>
                  <p className="mt-0.5 text-[10px] text-subtle">{row.email}</p>
                  <p className="text-[10px] text-subtle">{row.managerId ? managerMap[row.managerId] ?? row.managerId : "No manager"}</p>
                </td>
                <td className="px-3 py-3 text-[11px] text-muted">
                  <div>{row.primaryGeo || row.country || "—"}</div>
                  <div className="text-subtle">{row.vertical || "No vertical"}</div>
                </td>
                <td className="px-3 py-3 text-[11px] text-muted">{row.trafficSource || "—"}</td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-1">
                    {groupBadge(row.group)}
                    <span className={`num text-[11px] font-semibold ${riskColor(row.riskScore)}`}>{row.riskScore}</span>
                  </div>
                  {row.holdPayout ? <p className="mt-1 text-[10px] font-medium text-[#B54708]">Payout on hold</p> : null}
                </td>
                <td className="px-3 py-3">{kycBadge(row.kycStatus)}</td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-1">{approvalBadge(row.approvalStatus)}{statusBadge(row.status)}</div>
                  {row.approvalStatus === "REJECTED" && row.approvalReason ? <p className="mt-1 max-w-[180px] text-[10px] leading-4 text-[#B42318]">{row.approvalReason}</p> : null}
                </td>
                <td className="px-3 py-3 text-[11px]">
                  <div className="font-medium text-fg">{usd(row.balance)}</div>
                  <div className="text-subtle">earned {usd(row.totalEarned)}</div>
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canWrite ? (
                      <>
                        <button type="button" onClick={() => run(() => approvePublisherAction(row.userId), row.userId)} disabled={pending || row.approvalStatus === "APPROVED"} className={`${btn} bg-[#067647] text-white`}>Approve</button>
                        <button type="button" onClick={() => { setError(null); setRejecting(rejecting === row.userId ? null : row.userId); setReason(row.approvalReason); }} disabled={pending} className={`${btn} bg-[#B42318] text-white`}>Reject</button>
                        <button type="button" onClick={() => run(() => setPublisherStatusAction(row.userId, "SUSPENDED"), row.userId)} disabled={pending} className={`${btn} border border-border bg-surface text-fg`}>Suspend</button>
                        <button type="button" onClick={() => run(() => setPublisherStatusAction(row.userId, "BANNED"), row.userId)} disabled={pending} className={`${btn} border border-border bg-surface text-fg`}>Ban</button>
                      </>
                    ) : null}
                    <Link href={`/admin/publishers/${row.userId}`} className={`${btn} border border-border bg-surface text-fg`}>View</Link>
                  </div>
                  {error?.id === row.userId ? <p className="mt-1.5 max-w-[220px] text-[10px] font-medium text-[#B42318]">{error.message}</p> : null}
                  {rejecting === row.userId ? (
                    <div className="mt-2 w-[240px] rounded-lg border border-border bg-surface-2 p-2.5">
                      <label htmlFor={`preason-${row.userId}`} className="mb-1 block text-[10px] font-semibold text-muted uppercase">Rejection reason</label>
                      <textarea id={`preason-${row.userId}`} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Explain why this publisher was rejected." className="w-full rounded-md border border-border bg-surface px-2 py-1.5 text-[11px] text-fg outline-none" />
                      <div className="mt-1.5 flex gap-1.5">
                        <button type="button" onClick={() => run(() => rejectPublisherAction(row.userId, reason), row.userId)} disabled={pending} className={`${btn} bg-[#B42318] text-white`}>Confirm reject</button>
                        <button type="button" onClick={() => { setRejecting(null); setReason(""); }} className={`${btn} border border-border bg-surface text-fg`}>Cancel</button>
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
