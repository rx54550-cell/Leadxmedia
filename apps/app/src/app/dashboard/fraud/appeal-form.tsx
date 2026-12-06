"use client";

import { useActionState } from "react";
import { submitFraudAppealAction, type AppealState } from "./actions";

const inputClass =
  "min-h-[84px] w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB]";

export function AppealForm({ caseId }: { caseId: string }) {
  const [state, formAction, pending] = useActionState<AppealState | null, FormData>(
    submitFraudAppealAction,
    null,
  );
  return (
    <form action={formAction} className="mt-3 space-y-2">
      <input type="hidden" name="caseId" value={caseId} />
      <textarea
        name="message"
        required
        minLength={20}
        maxLength={2000}
        placeholder="Explain what happened. Include your traffic source, sub id and anything a reviewer can verify."
        className={inputClass}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-9 items-center rounded-lg bg-[#0F172A] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
        >
          {pending ? "Sending…" : "Appeal this rejection"}
        </button>
        {state?.ok ? <span className="text-[12px] font-medium text-[#166534]">Appeal sent. We will review it.</span> : null}
        {state && !state.ok && state.error ? (
          <span className="text-[12px] font-medium text-[#991B1B]">{state.error}</span>
        ) : null}
      </div>
    </form>
  );
}
