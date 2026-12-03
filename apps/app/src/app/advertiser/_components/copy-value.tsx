"use client";

import { Copy } from "@leadxmedia/ui/icons";
import { useState } from "react";
import { buttonSecondary } from "./ui";

export function CopyValue({ value, mono = true }: { value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <code
        className={`min-w-0 flex-1 truncate rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1.5 text-[11px] text-[#0F2340] ${
          mono ? "font-mono" : ""
        }`}
        title={value}
      >
        {value}
      </code>
      <button
        type="button"
        className={buttonSecondary}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            setCopied(false);
          }
        }}
      >
        <Copy size={13} aria-hidden /> {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
