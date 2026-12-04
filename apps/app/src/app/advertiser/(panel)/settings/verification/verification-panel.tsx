"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateCompanyAction, verifyDomainAction } from "../../../actions";
import { CopyValue } from "../../../_components/copy-value";
import { buttonPrimary, buttonSecondary, card, ErrorBanner, input, label } from "../../../_components/ui";

const TXT_NOT_FOUND = "TXT not found yet. DNS can take 5-10 min. Try again.";

function StatusBadge({ verified }: { verified: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        verified ? "bg-[#ECFDF3] text-[#067647]" : "bg-[#FFFAEB] text-[#B54708]"
      }`}
    >
      {verified ? "Verified" : "Pending"}
    </span>
  );
}

export function VerificationPanel({
  companyName,
  website,
  domain,
  token,
  verifiedAt,
  lastError,
  adminStatus,
}: {
  companyName: string;
  website: string;
  domain: string;
  token: string;
  verifiedAt: string | null;
  lastError: string;
  adminStatus: "pending" | "approved" | "rejected";
}) {
  const router = useRouter();
  const [verified, setVerified] = useState(Boolean(verifiedAt));
  const [name, setName] = useState(companyName);
  const [site, setSite] = useState(website);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();

  const check = () => {
    setError("");
    setDetail("");
    setNotice("");
    startTransition(async () => {
      const result = await verifyDomainAction();
      if (!result.ok) {
        setError(TXT_NOT_FOUND);
        setDetail(result.error);
        return;
      }
      setVerified(true);
      setNotice("Verified");
      router.refresh();
    });
  };

  const save = () => {
    setError("");
    setDetail("");
    setNotice("");
    startTransition(async () => {
      const result = await updateCompanyAction({ companyName: name, website: site });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNotice("Website saved. Publish the TXT record, then check verification.");
      router.refresh();
    });
  };

  const recordName = domain ? `_leadx-verification.${domain}` : "";

  return (
    <div className="space-y-4">
      <div className={`${card} p-5`}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F2340]">Company website</h2>
            <p className="mt-1 text-[11px] leading-5 text-[#6B7280]">
              We check the DNS TXT record on your domain. No file upload and no access to your site are required.
            </p>
          </div>
          <StatusBadge verified={verified} />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Company</p>
            <p className="mt-1 text-[13px] font-medium text-[#0F2340]">{companyName || "Not set"}</p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Domain</p>
            <p className="mt-1 font-mono text-[13px] text-[#0F2340]">{domain || "Not set"}</p>
          </div>
        </div>

        {verified ? (
          <div className="mt-4 rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-2.5">
            <p className="text-[12px] font-semibold text-[#067647]">Verified</p>
            <p className="mt-0.5 text-[11px] text-[#067647]">
              {domain} is verified
              {verifiedAt ? ` · ${new Date(verifiedAt).toISOString().slice(0, 10)}` : ""}.
            </p>
            <p className="mt-1 text-[11px] text-[#067647]">
              Admin approval is {adminStatus === "approved" ? "complete" : adminStatus === "rejected" ? "rejected" : "pending"}.
            </p>
          </div>
        ) : null}
      </div>

      {!verified && domain ? (
        <div className={`${card} p-5`}>
          <h2 className="text-[15px] font-semibold text-[#0F2340]">Publish this TXT record</h2>
          <p className="mt-1 text-[11px] leading-5 text-[#6B7280]">
            Add the record at your DNS provider. Propagation is usually a few minutes and can take up to 24 hours.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <p className="mb-1 text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">Domain</p>
              <CopyValue value={domain} />
            </div>
            <div>
              <p className="mb-1 text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">
                TXT record name
              </p>
              <CopyValue value={recordName} />
            </div>
            <div>
              <p className="mb-1 text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase">TXT value</p>
              <CopyValue value={token} />
            </div>
          </div>

          <ol className="mt-5 space-y-1.5 border-t border-[#F3F4F6] pt-4 text-[12px] leading-5 text-[#374151]">
            <li>1. Go to your DNS provider.</li>
            <li>2. Add a TXT record with the name and value above.</li>
            <li>3. Click Check Verification.</li>
          </ol>

          {error ? (
            <div className="mt-3">
              <ErrorBanner>{error}</ErrorBanner>
              {detail ? <p className="mt-1 text-[10px] leading-4 text-[#9CA3AF]">Last check: {detail}</p> : null}
            </div>
          ) : null}
          {notice ? (
            <div className="mt-3 rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-2">
              <p className="text-[12px] font-semibold text-[#067647]">{notice}</p>
            </div>
          ) : null}
          {lastError && !error ? (
            <p className="mt-2 text-[10px] leading-4 text-[#B42318]">Last check: {lastError}</p>
          ) : null}

          <button type="button" onClick={check} disabled={pending} className={`${buttonPrimary} mt-4`}>
            {pending ? "Checking DNS" : "Check Verification"}
          </button>
        </div>
      ) : null}

      {!domain ? (
        <div className={`${card} p-5`}>
          <h2 className="text-[15px] font-semibold text-[#0F2340]">Add your company website</h2>
          <p className="mt-1 text-[11px] leading-5 text-[#6B7280]">
            Enter the domain you will advertise. We generate a TXT record for it.
          </p>
          <div className="mt-4 space-y-3">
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
          </div>
          {error ? <div className="mt-3"><ErrorBanner>{error}</ErrorBanner></div> : null}
          {notice ? (
            <div className="mt-3 rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-2">
              <p className="text-[12px] font-semibold text-[#067647]">{notice}</p>
            </div>
          ) : null}
          <button type="button" onClick={save} disabled={pending} className={`${buttonSecondary} mt-4`}>
            {pending ? "Saving" : "Save website"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
