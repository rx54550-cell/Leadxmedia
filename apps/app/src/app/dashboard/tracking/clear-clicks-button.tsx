"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { clearMyClicks } from "./actions";

/**
 * Destructive action for the publisher's own test data. The server action only ever deletes
 * rows for the signed-in user, so this can never wipe someone else's clicks.
 */
export function ClearClicksButton({ count }: { count: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  if (!count) return null;

  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          const ok = window.confirm(
            `Are you sure? This deletes all ${count} clicks on your account and cannot be undone.`,
          );
          if (!ok) return;
          setMessage(null);
          startTransition(async () => {
            const result = await clearMyClicks();
            if (result.error) {
              setMessage(result.error);
              return;
            }
            setMessage(`Deleted ${result.deleted ?? count} clicks.`);
            router.refresh();
          });
        }}
        className="inline-flex h-9 items-center justify-center rounded-lg border border-[#FECACA] bg-white px-3 text-[12px] font-semibold text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete Test Clicks"}
      </button>
      {message ? <p className="text-[11px] text-[#64748B]">{message}</p> : null}
    </div>
  );
}
