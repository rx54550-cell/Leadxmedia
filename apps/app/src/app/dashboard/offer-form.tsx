"use client";

import { useActionState } from "react";
import type { OfferFormState } from "./actions";
import { OFFER_CATEGORIES, type OfferCategory } from "./offer-constants";

const CATEGORIES: OfferCategory[] = [...OFFER_CATEGORIES];

const inputClass =
  "h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]";

export type OfferDefaults = {
  id?: string;
  name?: string;
  payout?: number;
  category?: OfferCategory;
  country?: string;
  trackingUrl?: string;
  description?: string;
};

/**
 * One form for create and edit. The server action arrives as a prop so this stays a client
 * component without importing the action module (and its DB access) into the browser bundle.
 */
export function OfferForm({
  action,
  defaults,
  submitLabel,
  footer,
}: {
  action: (state: OfferFormState, formData: FormData) => Promise<OfferFormState>;
  defaults?: OfferDefaults;
  submitLabel: string;
  footer?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {} as OfferFormState);

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      {defaults?.id ? <input type="hidden" name="id" value={defaults.id} /> : null}

      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="text-[12px] font-semibold text-[#334155]">Offer Name</span>
        <input
          name="name"
          required
          maxLength={120}
          defaultValue={defaults?.name ?? ""}
          placeholder="Survey Reward"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold text-[#334155]">Payout ($)</span>
        <input
          name="payout"
          type="number"
          min="0.01"
          step="0.01"
          required
          defaultValue={defaults?.payout ?? ""}
          placeholder="4.20"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold text-[#334155]">Category</span>
        <select name="category" defaultValue={defaults?.category ?? "Survey"} className={inputClass}>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold text-[#334155]">Country</span>
        <input
          name="country"
          required
          maxLength={56}
          defaultValue={defaults?.country ?? "All"}
          placeholder="US or All"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold text-[#334155]">Tracking URL</span>
        <input
          name="trackingUrl"
          type="url"
          required
          defaultValue={defaults?.trackingUrl ?? ""}
          placeholder="https://advertiser.example/click"
          className={inputClass}
        />
      </label>

      <label className="flex flex-col gap-1.5 sm:col-span-2">
        <span className="text-[12px] font-semibold text-[#334155]">Description</span>
        <textarea
          name="description"
          rows={3}
          maxLength={500}
          defaultValue={defaults?.description ?? ""}
          placeholder="Who converts, what they get, and any traffic rules."
          className="min-h-20 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
        />
      </label>

      {state.error ? (
        <p
          role="alert"
          className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] font-medium text-[#B91C1C] sm:col-span-2"
        >
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Saving…" : submitLabel}
        </button>
        {footer}
      </div>
    </form>
  );
}
