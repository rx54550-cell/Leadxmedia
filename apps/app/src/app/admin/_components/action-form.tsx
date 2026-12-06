"use client";

import { useActionState } from "react";

export type FormResult = { ok: boolean; error?: string; message?: string };
export type FormAction = (prev: FormResult | null, formData: FormData) => Promise<FormResult>;

/**
 * Small wrapper for server-action forms: disables the button while pending and shows the
 * action's own success/error text. Keeps the admin pages free of per-form client code.
 */
export function ActionForm({
  action,
  children,
  submit,
  className,
  compact,
}: {
  action: FormAction;
  children: React.ReactNode;
  submit: string;
  className?: string;
  compact?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className={className}>
      {children}
      <div className={compact ? "mt-2 flex flex-wrap items-center gap-2" : "mt-4 flex flex-wrap items-center gap-2"}>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-9 items-center rounded-md bg-[#0F2340] px-3 text-[13px] font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {pending ? "Saving…" : submit}
        </button>
        {state?.ok ? (
          <span className="text-[12px] font-medium text-[#067647]">{state.message ?? "Saved"}</span>
        ) : null}
        {state && !state.ok && state.error ? (
          <span className="text-[12px] font-medium text-[#B42318]">{state.error}</span>
        ) : null}
      </div>
    </form>
  );
}

export function Field({
  label,
  name,
  defaultValue,
  placeholder,
  type = "text",
  required,
  hint,
  step,
  min,
  max,
  inputMode,
}: {
  label: string;
  name: string;
  defaultValue?: string | number | null;
  placeholder?: string;
  type?: string;
  required?: boolean;
  hint?: string;
  step?: string | number;
  min?: string | number;
  max?: string | number;
  inputMode?: "decimal" | "numeric";
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[11px] font-medium text-muted">{label}</span>
      <input
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        required={required}
        step={step}
        min={min}
        max={max}
        inputMode={inputMode}
        className="h-9 min-w-0 rounded-md border border-border bg-surface px-2.5 text-[13px] text-fg outline-none focus:border-border-strong"
      />
      {hint ? <span className="text-[10px] text-subtle">{hint}</span> : null}
    </label>
  );
}

export function TextArea({
  label,
  name,
  defaultValue,
  rows = 3,
  placeholder,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  rows?: number;
  placeholder?: string;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[11px] font-medium text-muted">{label}</span>
      <textarea
        name={name}
        rows={rows}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        className="min-w-0 rounded-md border border-border bg-surface px-2.5 py-2 text-[13px] text-fg outline-none focus:border-border-strong"
      />
    </label>
  );
}

export function Select({
  label,
  name,
  defaultValue,
  options,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[11px] font-medium text-muted">{label}</span>
      <select
        name={name}
        defaultValue={defaultValue ?? ""}
        className="h-9 min-w-0 rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none focus:border-border-strong"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
