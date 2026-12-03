"use client";

import { Check, Copy } from "@leadxmedia/ui/icons";
import { useState } from "react";
import { logCopyAction } from "@/app/dashboard/sniper-actions";

export function CopyLogButton({
  value,
  label = "Copy",
  linkId,
  kind = "link",
  className,
}: {
  value: string;
  label?: string;
  linkId?: string;
  kind?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    if (linkId) void logCopyAction(linkId, kind).catch(() => undefined);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={
        className ??
        "inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-[11px] font-semibold text-[#2563EB] ring-1 ring-[#E2E8F0] hover:bg-[#EFF6FF]"
      }
      aria-live="polite"
    >
      {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
      {copied ? "Copied ✓" : label}
    </button>
  );
}
