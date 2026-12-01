"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { approvePayout, rejectPayout } from "./actions";

/**
 * Approve / Reject controls for one pending payout. Reject opens a small reason box, because the
 * publisher needs to know why ("Wrong number") before they try again.
 */
export function PayoutReview({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const approve = () =>
    startTransition(async () => {
      setError(null);
      const result = await approvePayout(id);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });

  const reject = () =>
    startTransition(async () => {
      setError(null);
      const result = await rejectPayout(id, reason);
      if (result.error) {
        setError(result.error);
        return;
      }
      setRejecting(false);
      router.refresh();
    });

  return (
    <div className="flex flex-col items-start gap-2">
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
              onClick={reject}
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
            onClick={approve}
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
      {error ? <p className="text-[10px] font-medium text-[#B91C1C]">{error}</p> : null}
    </div>
  );
}
