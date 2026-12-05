"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  bulkOfferStatusAction,
  cloneOfferAction,
  setOfferStatusAction,
  setOfferVisibilityAction,
} from "./actions";

export type OfferRow = {
  id: string;
  name: string;
  slug: string;
  advertiserName: string;
  category: string;
  payout: number;
  advertiserRevenue: number;
  margin: number;
  payoutModel: string;
  type: string;
  country: string;
  geos: string[];
  device: string;
  cap: number | null;
  budget: number;
  visibility: string;
  status: string;
  smartLink: boolean;
  isTop: boolean;
  isTrending: boolean;
  isLockerOnly: boolean;
  isFastPay: boolean;
};

const usd = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(v);

const TONES: Record<string, string> = {
  green: "bg-[#ECFDF3] text-[#067647]",
  amber: "bg-[#FFFAEB] text-[#B54708]",
  red: "bg-[#FEF3F2] text-[#B42318]",
  gray: "bg-[#F3F4F6] text-[#4B5563]",
  dark: "bg-[#111827] text-white",
  blue: "bg-[#EFF8FF] text-[#175CD3]",
  violet: "bg-[#F4F3FF] text-[#5925DC]",
};

function Badge({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONES[tone]}`}>{children}</span>;
}

const statusBadge = (s: string) => {
  const tone =
    s === "APPROVED" ? "green" : s === "PENDING" ? "amber" : s === "PAUSED" ? "blue" : s === "REJECTED" ? "red" : s === "ARCHIVED" ? "dark" : "gray";
  return <Badge tone={tone as keyof typeof TONES}>{s}</Badge>;
};

const visibilityBadge = (v: string) =>
  v === "PUBLIC" ? <Badge tone="gray">Public</Badge> : v === "REQUEST" ? <Badge tone="violet">By request</Badge> : <Badge tone="dark">Private</Badge>;

const btn = "inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export function OffersTable({ rows, canWrite }: { rows: OfferRow[]; canWrite: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState<{ id: string; message: string } | null>(null);

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const run = (
    fn: () => Promise<{ ok: boolean; error?: string } | { ok: true; count: number } | { ok: true; id: string }>,
    id = "",
  ) => {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) {
        setError({ id, message: "error" in result ? (result.error ?? "Something went wrong.") : "Something went wrong." });
        return;
      }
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
          <button type="button" disabled={pending} onClick={() => run(() => bulkOfferStatusAction(ids, "APPROVED"))} className={`${btn} bg-[#067647] text-white`}>
            Approve
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => bulkOfferStatusAction(ids, "PAUSED"))} className={`${btn} border border-border bg-surface text-fg`}>
            Pause
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => bulkOfferStatusAction(ids, "REJECTED"))} className={`${btn} bg-[#B42318] text-white`}>
            Reject
          </button>
          <button type="button" disabled={pending} onClick={() => run(() => bulkOfferStatusAction(ids, "ARCHIVED"))} className={`${btn} border border-border bg-surface text-fg`}>
            Archive
          </button>
          <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-[11px] text-muted hover:text-fg">
            Clear
          </button>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1280px] border-collapse text-left">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              {canWrite ? (
                <th className="w-8 px-3 py-2.5">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all offers" />
                </th>
              ) : null}
              {["Offer", "Advertiser", "Payout / Rev / Margin", "Model", "Targeting", "Visibility", "Status", "Actions"].map((h) => (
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
                  No offers match these filters.
                </td>
              </tr>
            ) : null}
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-border align-top last:border-b-0">
                {canWrite ? (
                  <td className="px-3 py-3">
                    <input type="checkbox" checked={selected.has(row.id)} onChange={() => toggle(row.id)} aria-label={`Select ${row.name}`} />
                  </td>
                ) : null}
                <td className="px-3 py-3">
                  <p className="text-[12px] font-semibold text-fg">{row.name}</p>
                  <p className="mt-0.5 text-[10px] text-subtle">{row.category || "General"} · {row.type}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {row.isTop ? <Badge tone="violet">Top</Badge> : null}
                    {row.isTrending ? <Badge tone="amber">Trending</Badge> : null}
                    {row.smartLink ? <Badge tone="blue">Smart link</Badge> : null}
                    {row.isLockerOnly ? <Badge tone="dark">Locker</Badge> : null}
                  </div>
                </td>
                <td className="px-3 py-3 text-[11px] text-muted">{row.advertiserName || "—"}</td>
                <td className="px-3 py-3 text-[11px]">
                  <div className="font-medium text-fg">{usd(row.payout)}</div>
                  <div className="text-subtle">rev {usd(row.advertiserRevenue)}</div>
                  <div className={row.margin >= 0 ? "text-[#067647]" : "text-[#B42318]"}>margin {usd(row.margin)}</div>
                </td>
                <td className="px-3 py-3 text-[11px] text-muted">
                  <div>{row.payoutModel}</div>
                  <div className="text-subtle">budget {usd(row.budget)}</div>
                </td>
                <td className="px-3 py-3 text-[11px] text-muted">
                  <div>{row.geos.length ? `${row.country} +${row.geos.length}` : row.country}</div>
                  <div className="text-subtle">{row.device}{row.cap ? ` · cap ${row.cap}` : ""}</div>
                </td>
                <td className="px-3 py-3">{visibilityBadge(row.visibility)}</td>
                <td className="px-3 py-3">{statusBadge(row.status)}</td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canWrite ? (
                      <>
                        <button type="button" onClick={() => run(() => setOfferStatusAction(row.id, "APPROVED"), row.id)} disabled={pending || row.status === "APPROVED"} className={`${btn} bg-[#067647] text-white`}>
                          Approve
                        </button>
                        <button type="button" onClick={() => run(() => setOfferStatusAction(row.id, "PAUSED"), row.id)} disabled={pending || row.status === "PAUSED"} className={`${btn} border border-border bg-surface text-fg`}>
                          Pause
                        </button>
                        <button type="button" onClick={() => run(() => setOfferStatusAction(row.id, "REJECTED"), row.id)} disabled={pending} className={`${btn} bg-[#B42318] text-white`}>
                          Reject
                        </button>
                        <button type="button" onClick={() => run(() => setOfferVisibilityAction(row.id, row.visibility === "PUBLIC" ? "PRIVATE" : "PUBLIC"), row.id)} disabled={pending} className={`${btn} border border-border bg-surface text-fg`}>
                          {row.visibility === "PUBLIC" ? "Make private" : "Make public"}
                        </button>
                        <button type="button" onClick={() => run(() => cloneOfferAction(row.id), row.id)} disabled={pending} className={`${btn} border border-border bg-surface text-fg`}>
                          Clone
                        </button>
                      </>
                    ) : null}
                    <Link href={`/admin/offers/${row.id}`} className={`${btn} border border-border bg-surface text-fg`}>
                      Edit
                    </Link>
                  </div>
                  {error?.id === row.id ? <p className="mt-1.5 max-w-[220px] text-[10px] font-medium text-[#B42318]">{error.message}</p> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
