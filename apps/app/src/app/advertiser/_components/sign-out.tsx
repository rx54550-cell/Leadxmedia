"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AdvertiserSignOut({
  redirectTo = "/login",
  label = "Sign out",
  variant = "default",
}: {
  redirectTo?: string;
  label?: string;
  variant?: "default" | "primary";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const className =
    variant === "primary"
      ? "inline-flex h-11 items-center justify-center rounded-lg bg-[#2563EB] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
      : "inline-flex h-8 items-center rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-semibold text-[#4B5563] hover:bg-[#F9FAFB] disabled:opacity-50";
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await authClient.signOut();
        router.push(redirectTo);
        router.refresh();
      }}
      className={className}
    >
      {busy ? "Signing out" : label}
    </button>
  );
}
