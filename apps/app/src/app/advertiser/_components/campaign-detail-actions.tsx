"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { X } from "@leadxmedia/ui/icons";
import { closeCampaignAction, pauseCampaignAction, resumeCampaignAction } from "../actions";
import { buttonPrimary, buttonSecondary, money } from "./ui";

export function CampaignDetailActions({
  campaignId,
  status,
  escrowHeld,
}: {
  campaignId: string;
  status: string;
  escrowHeld: number;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    setError("");
    startTransition(async () => {
      const result =
        status === "LIVE" ? await pauseCampaignAction(campaignId) : await resumeCampaignAction(campaignId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  const close = () => {
    setError("");
    startTransition(async () => {
      const result = await closeCampaignAction(campaignId);
      if (!result.ok) {
        setError(result.error);
        setConfirming(false);
        return;
      }
      setConfirming(false);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {status === "LIVE" || status === "PAUSED" ? (
          <button type="button" className={buttonSecondary} onClick={toggle} disabled={pending}>
            {pending ? "Saving" : status === "LIVE" ? "Pause" : "Resume"}
          </button>
        ) : null}
        {status !== "CLOSED" && status !== "REJECTED" ? (
          <button
            type="button"
            className={`${buttonSecondary} text-[#B42318]`}
            onClick={() => setConfirming(true)}
            disabled={pending}
          >
            Close campaign
          </button>
        ) : null}
      </div>
      {error ? <p className="max-w-xs text-right text-[10px] font-medium text-[#B42318]">{error}</p> : null}

      {confirming ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2340]/35 p-4">
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Cancel" onClick={() => setConfirming(false)} />
          <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-sm rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between">
              <h2 className="text-[15px] font-semibold text-[#0F2340]">Close this campaign?</h2>
              <button type="button" onClick={() => setConfirming(false)} className="rounded-md p-1 text-[#6B7280] hover:bg-[#F3F4F6]">
                <X size={15} aria-hidden />
              </button>
            </div>
            <p className="mt-2 text-[12px] leading-5 text-[#6B7280]">
              The offer stops receiving traffic. Unused escrow of{" "}
              <span className="font-semibold text-[#0F2340]">{money(escrowHeld)}</span> returns to your available
              balance. This cannot be undone.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={buttonSecondary} onClick={() => setConfirming(false)}>
                Keep open
              </button>
              <button type="button" className={buttonPrimary} onClick={close} disabled={pending}>
                {pending ? "Closing" : "Close campaign"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
