"use client";

import { Banknote, ShieldCheck } from "@leadxmedia/ui/icons";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useState } from "react";
import { usd } from "@/lib/network-format";
import {
  feeFor,
  internationalMethods,
  roundMoney,
  validateAccount,
} from "@/lib/payout-methods";
import type { PayoutFormState } from "./actions";

const inputClass =
  "h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-[12px] text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]";

export function CorePayoutForm({
  balance,
  action,
}: {
  balance: number;
  action: (state: PayoutFormState, formData: FormData) => Promise<PayoutFormState>;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, {} as PayoutFormState);
  const [methodId, setMethodId] = useState(
    internationalMethods.find((item) => item.id === "Binance")?.id ?? internationalMethods[0]?.id ?? "Binance",
  );
  const [amount, setAmount] = useState(balance >= 10 ? balance.toFixed(2) : "");
  const [account, setAccount] = useState("");
  const [accountName, setAccountName] = useState("");

  useEffect(() => {
    if (!state.ok) return;
    setAmount("");
    setAccount("");
    setAccountName("");
    router.refresh();
  }, [state.ok, router]);

  const method = internationalMethods.find((item) => item.id === methodId) ?? internationalMethods[0]!;
  const minimum = Math.max(10, method.min);
  const numericAmount = roundMoney(Number(amount));
  const amountOk = Number.isFinite(numericAmount) && numericAmount > 0;
  const belowMin = amountOk && numericAmount < minimum;
  const overBalance = amountOk && numericAmount > balance;
  const accountError = account.trim() ? validateAccount(method, account) : null;
  const nameError =
    accountName.trim().length > 0 && accountName.trim().length < 2
      ? "Enter the full name on the account."
      : null;
  const eligible = balance >= 10;
  const { fee, net } = useMemo(
    () => (amountOk && !belowMin ? feeFor(method, numericAmount) : { fee: 0, net: 0 }),
    [amountOk, belowMin, method, numericAmount],
  );

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold tracking-[0.04em] text-[#475569] uppercase">Amount (USD)</span>
          <input
            name="amount"
            type="number"
            min={minimum}
            max={balance}
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0.00"
            className={inputClass}
            required
          />
          {!eligible ? (
            <span className="text-[11px] font-medium text-[#B45309]">
              Minimum payout is $10.00. Keep earning until Available reaches it.
            </span>
          ) : belowMin ? (
            <span className="text-[11px] font-medium text-[#B91C1C]">
              Minimum for {method.name} is {usd(minimum)}.
            </span>
          ) : overBalance ? (
            <span className="text-[11px] font-medium text-[#B91C1C]">
              You can request up to {usd(balance)} right now.
            </span>
          ) : (
            <span className="text-[11px] text-[#64748B]">
              Available: <strong className="font-semibold text-[#0F172A]">{usd(balance)}</strong> · minimum $10.00
            </span>
          )}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold tracking-[0.04em] text-[#475569] uppercase">Method</span>
          <select
            name="method"
            value={methodId}
            onChange={(event) => setMethodId(event.target.value)}
            className={inputClass}
          >
            {internationalMethods.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.feePct}% fee · min {usd(Math.max(10, item.min))}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-[#64748B]">
            {method.field === "email" ? "Account email" : "Account number or wallet address"}
          </span>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold tracking-[0.04em] text-[#475569] uppercase">
            {method.fieldLabel}
          </span>
          <input
            name="account"
            value={account}
            onChange={(event) => setAccount(event.target.value)}
            inputMode={method.field === "email" ? "email" : "text"}
            placeholder={method.field === "email" ? "you@example.com" : "Account number or wallet address"}
            className={inputClass}
            required
          />
          {accountError ? (
            <span className="text-[11px] font-medium text-[#B91C1C]">{accountError}</span>
          ) : (
            <span className="text-[11px] text-[#64748B]">Double-check this before you submit.</span>
          )}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold tracking-[0.04em] text-[#475569] uppercase">Account name</span>
          <input
            name="accountName"
            value={accountName}
            onChange={(event) => setAccountName(event.target.value)}
            placeholder="Name on the account"
            className={inputClass}
            required
          />
          {nameError ? (
            <span className="text-[11px] font-medium text-[#B91C1C]">{nameError}</span>
          ) : (
            <span className="text-[11px] text-[#64748B]">As it appears on your {method.name} account.</span>
          )}
        </label>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-[#DBEAFE] bg-[#F8FAFC] px-3 py-2.5 text-[12px] text-[#334155] sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-center gap-2">
          <ShieldCheck size={14} className="text-[#2563EB]" aria-hidden />
          {amountOk && !belowMin ? (
            <>
              Fee <strong className="font-semibold text-[#0F172A]">{usd(fee)}</strong> · you receive{" "}
              <strong className="font-semibold text-[#0F172A]">{usd(net)}</strong>
            </>
          ) : (
            <>Payouts are reviewed within 24 hours. No hidden cuts.</>
          )}
        </span>
        <span className="text-[11px] text-[#64748B]">Available moves to Pending on submit.</span>
      </div>

      <button
        type="submit"
        disabled={pending || !eligible || belowMin || overBalance || !amountOk || !!accountError || !!nameError || !account.trim() || accountName.trim().length < 2}
        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Banknote size={14} aria-hidden />
        {pending ? "Submitting request…" : "Request Payout"}
      </button>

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
