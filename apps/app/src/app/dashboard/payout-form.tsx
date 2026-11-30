"use client";

import { useActionState } from "react";
import type { PayoutFormState } from "./actions";

const METHODS = ["PayPal", "Payoneer", "Wire", "Crypto"] as const;

const inputClass =
  "h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]";

export function PayoutForm({
  balance,
  action,
}: {
  balance: number;
  action: (state: PayoutFormState, formData: FormData) => Promise<PayoutFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, {} as PayoutFormState);

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold text-[#334155]">Amount ($)</span>
        <input
          name="amount"
          type="number"
          min="0.01"
          step="0.01"
          required
          defaultValue={balance > 0 ? balance.toFixed(2) : ""}
          placeholder="0.00"
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold text-[#334155]">Method</span>
        <select name="method" defaultValue="PayPal" className={inputClass}>
          {METHODS.map((method) => (
            <option key={method} value={method}>
              {method}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Sending…" : "Request Payout"}
      </button>

      {state.error ? (
        <p role="alert" className="text-[12px] font-medium text-[#B91C1C] sm:col-span-3">
          {state.error}
        </p>
      ) : null}
      {state.ok && state.message ? (
        <p role="status" className="text-[12px] font-medium text-[#15803D] sm:col-span-3">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
