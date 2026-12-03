"use client";

import { Loader2, Send } from "@leadxmedia/ui/icons";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import type { SimulateFormState } from "./actions";

export type SimulateOffer = { id: string; name: string; payout: number };

export function CoreSimulateForm({
  offers,
  action,
}: {
  offers: SimulateOffer[];
  action: (state: SimulateFormState, formData: FormData) => Promise<SimulateFormState>;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, {} as SimulateFormState);

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state.ok, router]);

  return (
    <form action={formAction} className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[320px]">
      <div className="flex flex-col gap-2 sm:flex-row">
        <select
          name="offerId"
          className="h-10 min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
          defaultValue={offers[0]?.id ?? ""}
          disabled={!offers.length}
        >
          {offers.length ? (
            offers.map((offer) => (
              <option key={offer.id} value={offer.id}>
                {offer.name} · ${offer.payout.toFixed(2)}
              </option>
            ))
          ) : (
            <option value="">No active offer</option>
          )}
        </select>
        <button
          type="submit"
          disabled={pending || !offers.length}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-4 text-[12px] font-semibold text-[#334155] transition-colors hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Send size={14} aria-hidden />}
          {pending ? "Writing…" : "Simulate Conversion (Test Only)"}
        </button>
      </div>
      {state.error ? (
        <p role="alert" className="text-[11px] font-medium text-[#B91C1C]">
          {state.error}
        </p>
      ) : null}
      {state.ok && state.message ? (
        <p role="status" className="text-[11px] font-medium text-[#15803D]">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
