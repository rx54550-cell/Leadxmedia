"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { X } from "@leadxmedia/ui/icons";
import { createDepositAction } from "../actions";
import { buttonPrimary, buttonSecondary, ErrorBanner, input, label } from "./ui";

const METHODS = ["bKash", "Nagad", "USDT", "Payoneer", "Wise", "Bank"] as const;
type Method = (typeof METHODS)[number];

export function AddFundsButton({
  className = "",
  variant = "primary",
}: {
  className?: string;
  variant?: "primary" | "outline";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<Method>("bKash");
  const [amount, setAmount] = useState("");
  const [txnId, setTxnId] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ number: string; amount: number } | null>(null);
  const [pending, startTransition] = useTransition();

  const close = () => {
    setOpen(false);
    setError("");
    setDone(null);
    setAmount("");
    setTxnId("");
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${variant === "outline" ? buttonSecondary : buttonPrimary} ${className}`}>
        Add Funds
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2340]/35 p-0 sm:items-center sm:p-4">
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close" onClick={close} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-funds-title"
            className="relative z-10 w-full max-w-md rounded-t-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl sm:rounded-xl"
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 id="add-funds-title" className="text-[17px] font-semibold tracking-[-0.02em] text-[#0F2340]">
                  Add funds
                </h2>
                <p className="mt-1 text-[12px] leading-5 text-[#6B7280]">
                  Send the payment first, then submit the transaction ID. Finance verifies every deposit before it is
                  credited.
                </p>
              </div>
              <button type="button" onClick={close} className="rounded-md p-1 text-[#6B7280] hover:bg-[#F3F4F6]">
                <X size={16} aria-hidden />
              </button>
            </div>

            {done ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-3 text-[12px] leading-5 text-[#067647]">
                  Deposit submitted. Invoice <span className="font-semibold">{done.number}</span> for{" "}
                  <span className="font-semibold">${done.amount.toFixed(2)}</span> is pending verification.
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className={buttonPrimary}
                    onClick={() => {
                      close();
                      router.push("/advertiser/billing");
                    }}
                  >
                    View invoices
                  </button>
                  <button type="button" className={buttonSecondary} onClick={close}>
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  setError("");
                  startTransition(async () => {
                    const result = await createDepositAction({
                      amount: Number(amount),
                      method,
                      txnId,
                    });
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setDone({ number: result.invoice.number, amount: result.invoice.amount });
                    router.refresh();
                  });
                }}
              >
                {error ? <ErrorBanner>{error}</ErrorBanner> : null}
                <div>
                  <label className={label} htmlFor="deposit-method">
                    Payment method
                  </label>
                  <select
                    id="deposit-method"
                    className={input}
                    value={method}
                    onChange={(event) => setMethod(event.target.value as Method)}
                  >
                    {METHODS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={label} htmlFor="deposit-amount">
                    Amount (USD)
                  </label>
                  <input
                    id="deposit-amount"
                    className={input}
                    inputMode="decimal"
                    placeholder="500.00"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    required
                  />
                  <p className="mt-1 text-[11px] text-[#6B7280]">Minimum deposit $10.00.</p>
                </div>
                <div>
                  <label className={label} htmlFor="deposit-txn">
                    Transaction ID
                  </label>
                  <input
                    id="deposit-txn"
                    className={input}
                    placeholder="e.g. 8N7A2K91QX"
                    value={txnId}
                    onChange={(event) => setTxnId(event.target.value)}
                    required
                  />
                </div>
                <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-[11px] leading-4 text-[#6B7280]">
                  Deposits stay pending until the transaction is confirmed. Your balance changes only after approval.
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" className={buttonSecondary} onClick={close}>
                    Cancel
                  </button>
                  <button type="submit" className={buttonPrimary} disabled={pending}>
                    {pending ? "Submitting" : "Submit deposit"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
