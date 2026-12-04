"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { X } from "@leadxmedia/ui/icons";
import type { ReportRow } from "@/server/advertiser";
import { reverseConversionAction } from "../actions";
import { buttonDark, buttonSecondary, ErrorBanner, input, label, money } from "./ui";

function stamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Reversal opens the row's conversions so the advertiser reverses one specific
 * conversion, not a whole aggregate row. The server writes a REVERSAL_REFUND
 * ledger entry and claws the payout back from the publisher.
 */
export function ReportReversal({ row }: { row: ReportRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [conversionId, setConversionId] = useState(row.conversions[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  const disabled = row.conversions.length === 0;

  const submit = () => {
    setError("");
    setNotice("");
    startTransition(async () => {
      const result = await reverseConversionAction(conversionId, reason);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      setReason("");
      setNotice(`Reversed. ${money(result.refund)} returned to escrow.`);
      router.refresh();
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError("");
          setNotice("");
          setOpen(true);
        }}
        disabled={disabled}
        title={disabled ? "No conversions in this row for the selected range" : "Reverse one conversion"}
        className="inline-flex h-7 items-center rounded-md border border-[#D1D5DB] bg-white px-2 text-[11px] font-semibold text-[#0F2340] hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Reversal
      </button>
      {notice ? <p className="mt-1 text-[10px] leading-4 text-[#067647]">{notice}</p> : null}

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2340]/35 p-0 sm:items-center sm:p-4">
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reversal-title"
            className="relative z-10 w-full max-w-md rounded-t-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl sm:rounded-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="reversal-title" className="text-[16px] font-semibold tracking-[-0.02em] text-[#0F2340]">
                  Reverse conversion
                </h2>
                <p className="mt-1 text-[11px] leading-5 text-[#6B7280]">
                  {row.label}. Only conversions in this row are listed. The refund returns to campaign escrow and the
                  publisher payout is clawed back.
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1 text-[#6B7280] hover:bg-[#F3F4F6]">
                <X size={16} aria-hidden />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="reversal-conversion" className={label}>
                  Conversion
                </label>
                <select
                  id="reversal-conversion"
                  className={input}
                  value={conversionId}
                  onChange={(event) => setConversionId(event.target.value)}
                >
                  {row.conversions.map((conversion) => (
                    <option key={conversion.id} value={conversion.id}>
                      {stamp(conversion.createdAt)} · {conversion.publisher} · {conversion.geo} · {money(conversion.amount)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="reversal-reason" className={label}>
                  Reason
                </label>
                <textarea
                  id="reversal-reason"
                  className="w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2.5 text-[13px] leading-5 text-[#0F2340] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
                  rows={3}
                  placeholder="Duplicate lead, incentivised traffic, wrong GEO..."
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={500}
                />
                <p className="mt-1 text-[10px] text-[#6B7280]">Minimum 5 characters. Stored permanently with the reversal.</p>
              </div>
              {error ? <ErrorBanner>{error}</ErrorBanner> : null}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" className={buttonSecondary} onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button type="button" className={buttonDark} onClick={submit} disabled={pending || reason.trim().length < 5}>
                  {pending ? "Reversing" : "Reverse conversion"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
