"use client";

import Link from "next/link";
import { buttonPrimary } from "./ui";

/**
 * Verification gate. The server refuses to create, edit or resume a campaign
 * until the advertiser's domain is verified by TXT record and the account is
 * approved by an administrator. This banner is the entry point to both checks.
 */
export function VerifyBanner() {
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-[12px] font-semibold text-[#0F2340]">
          Verify Website via TXT Record to go Live
        </p>
        <p className="mt-0.5 text-[11px] leading-4 text-[#6B7280]">
          Offers cannot be submitted, edited or resumed until your company domain is verified.
        </p>
      </div>
      <Link href="/advertiser/settings/verification" className={`${buttonPrimary} shrink-0`}>
        Verify
      </Link>
    </div>
  );
}
