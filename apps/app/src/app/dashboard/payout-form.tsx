"use client";

import { useMemo, useState } from "react";
import { useActionState } from "react";
import { usd } from "@/lib/network-format";
import {
  feeFor,
  internationalMethods,
  localMethods,
  PAYOUT_METHODS,
  validateAccount,
  type PayoutMethod,
} from "@/lib/payout-methods";
import type { PayoutFormState } from "./actions";

const inputClass =
  "h-11 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-[13px] text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]";

function MethodCard({
  method,
  selected,
  onSelect,
}: {
  method: PayoutMethod;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
        selected
          ? "border-[#2563EB] bg-[#EFF6FF] ring-2 ring-[#DBEAFE]"
          : "border-[#E2E8F0] bg-white hover:border-[#93C5FD] hover:bg-[#F8FAFC]"
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[12px] font-bold ${
          selected ? "bg-[#2563EB] text-white" : "bg-[#EFF6FF] text-[#2563EB]"
        }`}
      >
        {method.short}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold text-[#0F172A]">{method.name}</span>
        <span className="block text-[11px] text-[#64748B]">{method.note}</span>
      </span>
    </button>
  );
}

export function PayoutForm({
  balance,
  action,
}: {
  balance: number;
  action: (state: PayoutFormState, formData: FormData) => Promise<PayoutFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, {} as PayoutFormState);
  const [methodId, setMethodId] = useState<string>(PAYOUT_METHODS[0]!.id);
  const [amount, setAmount] = useState(balance > 0 ? balance.toFixed(2) : "");
  const [account, setAccount] = useState("");
  const [accountName, setAccountName] = useState("");

  const method = PAYOUT_METHODS.find((m) => m.id === methodId) ?? PAYOUT_METHODS[0]!;
  const numericAmount = Number(amount);
  const amountOk = Number.isFinite(numericAmount) && numericAmount > 0;
  const { fee, net } = useMemo(
    () => (amountOk ? feeFor(method, numericAmount) : { fee: 0, net: 0 }),
    [amountOk, method, numericAmount],
  );

  const accountError = account.trim() ? validateAccount(method, account) : null;
  const nameError = accountName.trim().length > 0 && accountName.trim().length < 2 ? "Enter the full name on the account." : null;
  const belowMin = amountOk && numericAmount < method.min;
  const overBalance = amountOk && numericAmount > balance;

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="method" value={method.id} />

      <div>
        <h3 className="text-[13px] font-semibold text-[#0F172A]">Mobile wallets in Bangladesh</h3>
        <p className="mt-0.5 text-[12px] text-[#64748B]">Most publishers get their money here in a few hours.</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {localMethods.map((m) => (
            <MethodCard
              key={m.id}
              method={m}
              selected={m.id === methodId}
              onSelect={() => setMethodId(m.id)}
            />
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-[13px] font-semibold text-[#0F172A]">Want to send money internationally?</h3>
        <p className="mt-0.5 text-[12px] text-[#64748B]">
          For publishers who already have one of these accounts.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {internationalMethods.map((m) => (
            <MethodCard
              key={m.id}
              method={m}
              selected={m.id === methodId}
              onSelect={() => setMethodId(m.id)}
            />
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-[#334155]">{method.fieldLabel}</span>
            <input
              name="account"
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              inputMode={method.field === "phone" ? "numeric" : "text"}
              placeholder={method.field === "phone" ? "01XXXXXXXXX" : method.field === "email" ? "you@example.com" : "Account number or wallet address"}
              className={inputClass}
              required
            />
            {accountError ? (
              <span className="text-[11px] font-medium text-[#B91C1C]">{accountError}</span>
            ) : (
              <span className="text-[11px] text-[#64748B]">
                {method.field === "phone" ? "11 digits, starting with 01." : "Double-check this before you send."}
              </span>
            )}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-[#334155]">Account Name</span>
            <input
              name="accountName"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Name on the account"
              className={inputClass}
              required
            />
            {nameError ? (
              <span className="text-[11px] font-medium text-[#B91C1C]">{nameError}</span>
            ) : (
              <span className="text-[11px] text-[#64748B]">As it shows on your {method.name} account.</span>
            )}
          </label>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold text-[#334155]">Amount ($)</span>
            <input
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className={inputClass}
              required
            />
            {belowMin ? (
              <span className="text-[11px] font-medium text-[#B91C1C]">
                Minimum for {method.name} is {usd(method.min)}.
              </span>
            ) : overBalance ? (
              <span className="text-[11px] font-medium text-[#B91C1C]">
                You can withdraw up to {usd(balance)} right now.
              </span>
            ) : (
              <span className="text-[11px] text-[#64748B]">Available: {usd(balance)}</span>
            )}
          </label>

          <button
            type="submit"
            disabled={pending || belowMin || overBalance || !!accountError || !!nameError || !amountOk}
            className="inline-flex h-11 items-center justify-center rounded-lg bg-[#2563EB] px-6 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Sending request…" : "Request Payout"}
          </button>
        </div>

        {amountOk && !belowMin ? (
          <div className="mt-4 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-2.5 text-[12px] text-[#1E3A8A]">
            You entered <strong>{usd(numericAmount)}</strong>, fee will be <strong>{usd(fee)}</strong>, you
            will receive <strong>{usd(net)}</strong>.
          </div>
        ) : null}
      </div>

      {state.error ? (
        <p role="alert" className="text-[12px] font-medium text-[#B91C1C]">
          {state.error}
        </p>
      ) : null}
      {state.ok && state.message ? (
        <p role="status" className="text-[12px] font-medium text-[#15803D]">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
