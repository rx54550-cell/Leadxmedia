"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { X } from "@leadxmedia/ui/icons";
import { setPrivatePayoutAction, setPublisherStatusAction } from "../actions";
import { buttonDark, buttonSecondary, ErrorBanner, input, label, money } from "./ui";

type PublisherStatus = "PENDING" | "APPROVED" | "REJECTED" | "PAUSED";

const actionButton =
  "inline-flex h-7 items-center rounded-md border border-[#D1D5DB] bg-white px-2 text-[11px] font-semibold text-[#0F2340] transition-colors hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-40";

export function PublisherRowActions({
  publisherId,
  code,
  status,
  privatePayout,
}: {
  publisherId: string;
  code: string;
  status: PublisherStatus;
  privatePayout: number | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(privatePayout == null ? "" : String(privatePayout));

  const setStatus = (next: PublisherStatus) => {
    setError("");
    startTransition(async () => {
      const result = await setPublisherStatusAction(publisherId, next);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  const savePayout = () => {
    setError("");
    const parsed = amount.trim() === "" ? null : Number(amount);
    if (parsed != null && (!Number.isFinite(parsed) || parsed < 0)) {
      setError("Enter a payout of $0 or more, or leave it blank to remove the override.");
      return;
    }
    startTransition(async () => {
      const result = await setPrivatePayoutAction(publisherId, parsed);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className={actionButton} onClick={() => setStatus("APPROVED")} disabled={pending || status === "APPROVED"}>
          Approve
        </button>
        <button type="button" className={actionButton} onClick={() => setStatus("REJECTED")} disabled={pending || status === "REJECTED"}>
          Reject
        </button>
        <button type="button" className={actionButton} onClick={() => setStatus("PAUSED")} disabled={pending || status === "PAUSED"}>
          Pause
        </button>
        <button
          type="button"
          className={actionButton}
          onClick={() => {
            setError("");
            setAmount(privatePayout == null ? "" : String(privatePayout));
            setOpen(true);
          }}
        >
          Private Payout
        </button>
      </div>
      {error ? <p className="mt-1 max-w-[280px] text-[10px] leading-4 text-[#B42318]">{error}</p> : null}

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2340]/35 p-0 sm:items-center sm:p-4">
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="private-payout-title"
            className="relative z-10 w-full max-w-md rounded-t-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl sm:rounded-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="private-payout-title" className="text-[16px] font-semibold tracking-[-0.02em] text-[#0F2340]">
                  Private payout
                </h2>
                <p className="mt-1 text-[11px] leading-5 text-[#6B7280]">
                  {code}. This override applies to this publisher only and replaces the campaign base payout on their
                  approved conversions.
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1 text-[#6B7280] hover:bg-[#F3F4F6]">
                <X size={16} aria-hidden />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="private-payout-amount" className={label}>
                  Payout per conversion (USD)
                </label>
                <input
                  id="private-payout-amount"
                  className={input}
                  inputMode="decimal"
                  placeholder="e.g. 4.50"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
                <p className="mt-1 text-[10px] leading-4 text-[#6B7280]">
                  Leave blank to remove the override and fall back to the campaign base payout.
                </p>
              </div>
              {privatePayout != null ? (
                <p className="text-[11px] text-[#6B7280]">
                  Current override: <span className="font-semibold text-[#0F2340]">{money(privatePayout)}</span>
                </p>
              ) : null}
              {error ? <ErrorBanner>{error}</ErrorBanner> : null}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" className={buttonSecondary} onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button type="button" className={buttonDark} onClick={savePayout} disabled={pending}>
                  {pending ? "Saving" : "Save payout"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
