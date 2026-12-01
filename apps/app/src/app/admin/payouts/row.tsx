"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { usd } from "@/lib/network-format";
import { approvePayout, markPayoutPaid, rejectPayout } from "./actions";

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

const LOCAL_METHODS = new Set(["bKash", "Nagad", "Rocket", "Upay", "Tap"]);

export type AdminPayoutRowData = {
  id: string;
  name: string;
  email: string;
  method: string;
  /** Full number, email or wallet address — never masked here, the admin has to send money. */
  account: string;
  accountName: string;
  amount: number;
  fee: number;
  netAmount: number;
  status: string;
  reviewNote: string | null;
  txnId: string | null;
  requestedAt: string;
};

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-[#64748B]">{label}</p>
      <p
        className={`mt-0.5 break-all text-[12px] font-semibold text-[#0F172A] ${
          mono ? "font-mono tracking-[0.01em]" : ""
        }`}
      >
        {value || "—"}
      </p>
    </div>
  );
}

export function AdminPayoutRow({
  row,
  canReview,
}: {
  row: AdminPayoutRowData;
  canReview: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [txnId, setTxnId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isLocal = LOCAL_METHODS.has(row.method);
  const tk = Math.round(row.netAmount * 100);

  const run = (work: () => Promise<{ error?: string }>) =>
    startTransition(async () => {
      setError(null);
      const result = await work();
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });

  return (
    <>
      <tr className="cursor-pointer align-top hover:bg-[#F8FAFC]" onClick={() => setOpen((v) => !v)}>
        <td className="px-3 py-3">
          <p className="text-[12px] font-semibold text-[#0F172A]">{row.name || "—"}</p>
          <p className="text-[11px] text-[#64748B]">{row.email}</p>
        </td>
        <td className="whitespace-nowrap px-3 py-3 text-[12px] font-medium text-[#334155]">
          {row.method}
        </td>
        <td className="px-3 py-3">
          <p className="text-[12px] font-medium text-[#0F172A]">{row.account || "—"}</p>
          <p className="text-[11px] text-[#64748B]">{row.accountName || "—"}</p>
        </td>
        <td className="px-3 py-3 text-right text-[12px] font-semibold tabular-nums text-[#0F172A]">
          {usd(row.amount)}
        </td>
        <td className="px-3 py-3 text-right text-[12px] tabular-nums text-[#64748B]">{usd(row.fee)}</td>
        <td className="px-3 py-3 text-right text-[12px] font-semibold tabular-nums text-[#0F172A]">
          {usd(row.netAmount)}
        </td>
        <td className="whitespace-nowrap px-3 py-3 text-[12px] text-[#64748B]">{row.requestedAt}</td>
        <td className="px-3 py-3">
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              STATUS_STYLE[row.status] ?? "bg-[#F1F5F9] text-[#475569]"
            }`}
          >
            {STATUS_LABEL[row.status] ?? row.status}
          </span>
          {row.status === "PAID" && row.txnId ? (
            <p className="mt-1 max-w-[160px] text-[10px] text-[#166534]">Txn ID: {row.txnId}</p>
          ) : null}
          {row.status === "REJECTED" && row.reviewNote ? (
            <p className="mt-1 max-w-[160px] text-[10px] text-[#B91C1C]">{row.reviewNote}</p>
          ) : null}
        </td>
        <td className="px-3 py-3">
          {canReview && row.status === "PENDING" ? (
            <div
              className="flex flex-col items-start gap-1.5"
              onClick={(event) => event.stopPropagation()}
            >
              {rejecting ? (
                <div className="flex w-full flex-col gap-1.5">
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Reason, e.g. Wrong number"
                    className="h-8 w-full min-w-[180px] rounded-lg border border-[#E2E8F0] bg-white px-2 text-[11px] text-[#0F172A] outline-none focus:border-[#2563EB]"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => rejectPayout(row.id, reason))}
                      className="inline-flex h-7 items-center rounded-md bg-[#DC2626] px-2 text-[11px] font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60"
                    >
                      Confirm reject
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setRejecting(false);
                        setError(null);
                      }}
                      className="inline-flex h-7 items-center rounded-md border border-[#E2E8F0] bg-white px-2 text-[11px] font-medium text-[#475569] hover:bg-[#F8FAFC]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => run(() => approvePayout(row.id))}
                    className="inline-flex h-7 items-center rounded-md bg-[#2563EB] px-2.5 text-[11px] font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                  >
                    {pending ? "…" : "Approve"}
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => setRejecting(true)}
                    className="inline-flex h-7 items-center rounded-md border border-[#FECACA] bg-white px-2.5 text-[11px] font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60"
                  >
                    Reject
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="text-[10px] font-semibold text-[#2563EB] hover:underline"
              >
                Manual payout
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="text-[11px] font-semibold text-[#2563EB] hover:underline"
            >
              {open ? "Hide" : "Details"}
            </button>
          )}
          {error ? <p className="mt-1 text-[10px] font-medium text-[#B91C1C]">{error}</p> : null}
        </td>
      </tr>

      {open ? (
        <tr>
          <td colSpan={9} className="bg-[#F8FAFC] px-4 py-4">
            <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
                <p className="text-[12px] font-semibold text-[#0F172A]">Full payout details</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <Field label="Publisher" value={`${row.name || "—"} · ${row.email}`} />
                  <Field label="Method" value={row.method} />
                  <Field
                    label={isLocal ? "Full wallet number" : "Full account / wallet"}
                    value={row.account}
                    mono
                  />
                  <Field label="Full account name" value={row.accountName} />
                  <Field label="Amount" value={usd(row.amount)} />
                  <Field label="Fee" value={usd(row.fee)} />
                  <Field label="Net amount" value={usd(row.netAmount)} />
                  <Field label="Requested" value={row.requestedAt} />
                  {row.status === "PAID" && row.txnId ? (
                    <Field label="Transaction ID" value={row.txnId} mono />
                  ) : null}
                </div>
              </div>

              <div className="rounded-xl border border-[#DBEAFE] bg-white p-4">
                <p className="text-[12px] font-semibold text-[#0F172A]">Manual payout</p>

                {row.status === "PAID" ? (
                  <p className="mt-2 rounded-lg bg-[#F0FDF4] px-3 py-2 text-[12px] text-[#166534]">
                    Paid{row.txnId ? ` — Txn ID: ${row.txnId}` : ""}. The publisher can see this.
                  </p>
                ) : row.status === "REJECTED" ? (
                  <p className="mt-2 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#991B1B]">
                    Rejected{row.reviewNote ? ` — ${row.reviewNote}` : ""}.
                  </p>
                ) : (
                  <div className="mt-2 space-y-3">
                    <div className="flex gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[10px] font-bold text-[#2563EB]">
                        1
                      </span>
                      <p className="text-[12px] leading-5 text-[#334155]">
                        Send <strong>{usd(row.netAmount)}</strong>
                        {isLocal ? (
                          <>
                            {" "}
                            (<strong>{tk.toLocaleString("en-US")} Tk</strong>)
                          </>
                        ) : null}{" "}
                        to <strong>{row.method}</strong>{" "}
                        <strong className="break-all font-mono">{row.account}</strong> from your own{" "}
                        {isLocal ? `${row.method} app` : "account"}.
                        {row.accountName ? (
                          <>
                            {" "}
                            Account name: <strong>{row.accountName}</strong>.
                          </>
                        ) : null}
                      </p>
                    </div>

                    <div className="flex gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[10px] font-bold text-[#2563EB]">
                        2
                      </span>
                      <label className="min-w-0 flex-1">
                        <span className="text-[12px] leading-5 text-[#334155]">
                          After sending, paste your Transaction ID here:
                        </span>
                        <input
                          value={txnId}
                          onChange={(e) => setTxnId(e.target.value)}
                          placeholder="e.g. 9HX123ABC"
                          className="mt-1.5 h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
                        />
                      </label>
                    </div>

                    <div className="flex gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[10px] font-bold text-[#2563EB]">
                        3
                      </span>
                      <div>
                        <button
                          type="button"
                          disabled={pending || txnId.trim().length < 4}
                          onClick={() => run(() => markPayoutPaid(row.id, txnId))}
                          className="inline-flex h-9 items-center rounded-lg bg-[#2563EB] px-4 text-[12px] font-semibold text-white hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {pending ? "Saving…" : "Mark as Paid"}
                        </button>
                        <p className="mt-1.5 text-[10px] text-[#64748B]">
                          Status becomes Paid, and the publisher sees the transaction ID in their
                          history.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}
