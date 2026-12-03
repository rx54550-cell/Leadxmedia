"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { pauseCampaignAction, resumeCampaignAction } from "../actions";
import { buttonQuiet } from "./ui";

export function CampaignRowActions({
  campaignId,
  status,
}: {
  campaignId: string;
  status: string;
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    setError("");
    startTransition(async () => {
      const result =
        status === "LIVE"
          ? await pauseCampaignAction(campaignId)
          : await resumeCampaignAction(campaignId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <Link href={`/advertiser/campaigns/${campaignId}`} className={buttonQuiet}>
        View
      </Link>
      {status !== "CLOSED" && status !== "REJECTED" ? (
        <Link href={`/advertiser/campaigns/${campaignId}/edit`} className={buttonQuiet}>
          Edit
        </Link>
      ) : null}
      {status === "LIVE" || status === "PAUSED" ? (
        <button type="button" onClick={toggle} disabled={pending} className={buttonQuiet}>
          {pending ? "Saving" : status === "LIVE" ? "Pause" : "Resume"}
        </button>
      ) : null}
      {error ? <span className="basis-full text-right text-[10px] font-medium text-[#B42318]">{error}</span> : null}
    </div>
  );
}
