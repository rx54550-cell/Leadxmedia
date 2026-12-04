"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { X } from "@leadxmedia/ui/icons";
import { updateCompanyAction, verifyDomainAction } from "../actions";
import { CopyValue } from "./copy-value";
import { buttonSecondary, ErrorBanner, input, label, SuccessBanner } from "./ui";

/**
 * Verification gate. The server refuses to create, edit or resume a campaign
 * until the advertiser's domain is verified by TXT record, so this banner is the
 * only way in: save the company website, publish the record, then verify.
 */
export function VerifyBanner({
  companyName,
  website,
  domain,
  token,
  lastError,
}: {
  companyName: string;
  website: string;
  domain: string;
  token: string;
  lastError: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(companyName);
  const [site, setSite] = useState(website);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  const save = () => {
    setError("");
    setNotice("");
    startTransition(async () => {
      const result = await updateCompanyAction({ companyName: name, website: site });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNotice("Website saved. Publish the TXT record below, then verify.");
      router.refresh();
    });
  };

  const verify = () => {
    setError("");
    setNotice("");
    startTransition(async () => {
      const result = await verifyDomainAction();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNotice(`Verified ${result.domain}. Offers can now go live.`);
      setOpen(false);
      router.refresh();
    });
  };

  const recordName = domain ? `_leadx-verification.${domain}` : "";

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[12px] font-semibold text-[#0F2340]">
            Verify Website via TXT Record to go Live
          </p>
          <p className="mt-0.5 text-[11px] leading-4 text-[#6B7280]">
            Offers cannot be submitted, edited or resumed until your company domain is verified.
          </p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className={`${buttonSecondary} shrink-0`}>
          Verify website
        </button>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2340]/35 p-0 sm:items-center sm:p-4">
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close" onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="verify-title"
            className="relative z-10 max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#E5E7EB] bg-white p-5 shadow-xl sm:rounded-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 id="verify-title" className="text-[16px] font-semibold tracking-[-0.02em] text-[#0F2340]">
                  Verify company website
                </h2>
                <p className="mt-1 text-[11px] leading-5 text-[#6B7280]">
                  We check DNS TXT records. No file upload and no access to your site are required.
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1 text-[#6B7280] hover:bg-[#F3F4F6]">
                <X size={16} aria-hidden />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="verify-company" className={label}>
                  Company name
                </label>
                <input
                  id="verify-company"
                  className={input}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Acme Media Ltd"
                />
              </div>
              <div>
                <label htmlFor="verify-website" className={label}>
                  Company website
                </label>
                <input
                  id="verify-website"
                  className={input}
                  value={site}
                  onChange={(event) => setSite(event.target.value)}
                  placeholder="https://acme.com"
                  inputMode="url"
                />
              </div>
              <button type="button" onClick={save} disabled={pending} className={buttonSecondary}>
                {pending ? "Saving" : "Save and show TXT record"}
              </button>
            </div>

            {error ? <div className="mt-3"><ErrorBanner>{error}</ErrorBanner></div> : null}
            {notice ? <div className="mt-3"><SuccessBanner>{notice}</SuccessBanner></div> : null}

            {domain ? (
              <div className="mt-5 border-t border-[#F3F4F6] pt-4">
                <p className="text-[12px] font-semibold text-[#0F2340]">Publish this TXT record</p>
                <p className="mt-1 text-[11px] leading-5 text-[#6B7280]">
                  Add it at your DNS provider. Propagation is usually a few minutes and can take up to 24 hours.
                </p>
                <div className="mt-3 space-y-2">
                  <div>
                    <p className="mb-1 text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Name</p>
                    <CopyValue value={recordName} />
                  </div>
                  <div>
                    <p className="mb-1 text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Value</p>
                    <CopyValue value={token} />
                  </div>
                  <p className="text-[10px] leading-4 text-[#6B7280]">
                    If your provider rejects the subdomain, the same value at the apex <span className="font-mono">{domain}</span> is accepted.
                  </p>
                </div>
                {lastError ? (
                  <p className="mt-2 text-[10px] leading-4 text-[#B42318]">Last check: {lastError}</p>
                ) : null}
                <button type="button" onClick={verify} disabled={pending} className={`${buttonSecondary} mt-3`}>
                  {pending ? "Checking DNS" : "Verify now"}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
