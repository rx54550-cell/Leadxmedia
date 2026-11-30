"use client";

import { Check, Copy } from "@leadxmedia/ui/icons";
import { useState } from "react";

/** Copies a tracking link and confirms it inline. Never renders the link itself. */
export function CopyButton({
  value,
  label = "Copy",
  className = "",
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          window.prompt("Copy this link", value);
          return;
        }
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
        copied
          ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
          : "border-[#2563EB] bg-white text-[#2563EB] hover:bg-[#EFF6FF]"
      } ${className}`}
      title="Copy link"
    >
      {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
      {copied ? "Copied" : label}
    </button>
  );
}
