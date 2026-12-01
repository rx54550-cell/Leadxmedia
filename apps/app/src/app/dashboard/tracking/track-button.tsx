"use client";

import { useState, useTransition } from "react";
import { recordClick } from "./actions";

/**
 * The Track button records a click for the signed-in publisher. It lives in a client component
 * because onClick handlers cannot be passed from a Server Component.
 */
export function TrackButton({ offerId, affiliate }: { offerId: string; affiliate: string }) {
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending || done}
      onClick={() =>
        startTransition(async () => {
          await recordClick({ offerId, affiliate });
          setDone(true);
        })
      }
      className="inline-flex h-8 items-center justify-center rounded-lg border border-primary bg-primary text-[11px] font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
      aria-label="Track click"
    >
      <small>{done ? "Tracked" : pending ? "..." : "Track"}</small>
    </button>
  );
}
