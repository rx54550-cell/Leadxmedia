"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, Upload, X } from "@leadxmedia/ui/icons";
import type { AdvertiserGeoPayout, AdvertiserPayoutType } from "@leadxmedia/db";
import { submitCampaignAction, testPostbackAction, uploadCreativeAction } from "../actions";
import {
  buttonDark,
  buttonPrimary,
  buttonSecondary,
  card,
  ErrorBanner,
  help,
  input,
  label,
  money,
  textarea,
} from "./ui";

type CreativeView = { id: string; slot: string; filename: string; width: number; height: number };
type TestView = {
  ok: boolean;
  status: number | null;
  body: string;
  error: string | null;
  durationMs: number;
  target: string;
  logId: string;
};

const STEPS = [
  "Offer Info",
  "Payout",
  "Targeting",
  "Landing",
  "Tracking",
  "Review",
] as const;

const SLOTS = [
  { slot: "300x250", label: "300 × 250 banner", rule: "Exact size required", w: 300, h: 250 },
  { slot: "728x90", label: "728 × 90 banner", rule: "Exact size required", w: 728, h: 90 },
  { slot: "logo", label: "Logo", rule: "Square, 64–512 px", w: 200, h: 200 },
] as const;

const COMMON_GEOS = ["US", "GB", "CA", "AU", "DE", "FR", "BD", "IN", "PK", "ID", "PH", "NG", "BR", "MX", "AE", "SA"];

const validUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

export function CampaignWizard({
  draftKey,
  secretKey,
  verticals,
  companyName,
  verified,
  adminStatus,
  balance,
  initialCreatives,
}: {
  draftKey: string;
  secretKey: string;
  verticals: readonly string[];
  companyName: string;
  verified: boolean;
  adminStatus: "pending" | "approved" | "rejected";
  balance: number;
  initialCreatives: CreativeView[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [maxStep, setMaxStep] = useState(1);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState("");
  const [vertical, setVertical] = useState("Finance");
  const [description, setDescription] = useState("");
  const [allowedTraffic, setAllowedTraffic] = useState("");
  const [disallowedTraffic, setDisallowedTraffic] = useState("");

  const [payoutType, setPayoutType] = useState<AdvertiserPayoutType>("CPL");
  const [basePayout, setBasePayout] = useState("");
  const [geos, setGeos] = useState<Array<{ country: string; payout: string }>>([{ country: "US", payout: "" }]);

  const [targetGeos, setTargetGeos] = useState<string[]>(["US"]);
  const [device, setDevice] = useState<"All" | "Mobile" | "Desktop">("All");
  const [os, setOs] = useState<"All" | "Android" | "iOS">("All");
  const [dailyCap, setDailyCap] = useState("");
  const [totalCap, setTotalCap] = useState("");
  const [totalBudget, setTotalBudget] = useState("");

  const [landingUrl, setLandingUrl] = useState("");
  const [backupLandingUrl, setBackupLandingUrl] = useState("");
  const [files, setFiles] = useState<Record<string, CreativeView>>(
    Object.fromEntries(initialCreatives.map((creative) => [creative.slot, creative])),
  );

  const [postbackUrl, setPostbackUrl] = useState("");
  const [test, setTest] = useState<TestView | null>(null);
  const [logs, setLogs] = useState<TestView[]>([]);

  const [terms, setTerms] = useState(false);

  const geoCountries = useMemo(
    () => [...new Set(geos.map((row) => row.country.trim().toUpperCase()).filter(Boolean))],
    [geos],
  );

  const setGeo = (index: number, patch: Partial<{ country: string; payout: string }>) => {
    setGeos((current) => {
      const next = current.map((row, i) => (i === index ? { ...row, ...patch } : row));
      if (patch.country != null) {
        const old = current[index]?.country.trim().toUpperCase();
        const updated = patch.country.trim().toUpperCase();
        setTargetGeos((selected) =>
          selected.map((value) => (value === old ? updated : value)).filter((value) => value.length === 2),
        );
      }
      return next;
    });
  };

  const addGeo = () => {
    const used = new Set(geos.map((row) => row.country.trim().toUpperCase()));
    const next = COMMON_GEOS.find((code) => !used.has(code)) ?? "";
    setGeos((current) => [...current, { country: next, payout: basePayout }]);
    if (next) setTargetGeos((selected) => [...new Set([...selected, next])]);
  };

  const removeGeo = (index: number) => {
    const country = geos[index]?.country.trim().toUpperCase();
    setGeos((current) => current.filter((_, i) => i !== index));
    if (country) setTargetGeos((selected) => selected.filter((value) => value !== country));
  };

  const toggleGeo = (country: string) => {
    setTargetGeos((selected) =>
      selected.includes(country) ? selected.filter((value) => value !== country) : [...selected, country],
    );
  };

  const stepProblem = (target: number): string => {
    if (target === 1) {
      if (name.trim().length < 2) return "Give the offer a name.";
      if (!vertical) return "Choose a vertical.";
      if (description.trim().length < 10) return "Describe the offer in at least 10 characters.";
      if (allowedTraffic.trim().length < 3) return "Describe the traffic you allow.";
      if (disallowedTraffic.trim().length < 3) return "Describe the traffic you do not allow.";
    }
    if (target === 2) {
      if (!(Number(basePayout) > 0)) return "Set a base payout greater than $0.";
      if (!geos.length) return "Add at least one GEO payout.";
      const seen = new Set<string>();
      for (const row of geos) {
        const country = row.country.trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(country)) return "Every GEO must be a two-letter country code, for example US.";
        if (seen.has(country)) return `${country} appears more than once in the GEO payout table.`;
        seen.add(country);
        if (!(Number(row.payout) > 0)) return `Set a payout for ${country}.`;
      }
    }
    if (target === 3) {
      if (!targetGeos.length) return "Select at least one GEO for this campaign.";
      if (!(Number(totalBudget) > 0)) return "Set a total budget greater than $0.";
      if (Number(totalBudget) < Number(basePayout)) return "The budget must be at least one base payout.";
      if (dailyCap && (!Number.isInteger(Number(dailyCap)) || Number(dailyCap) < 0)) return "Daily cap must be a whole number.";
      if (totalCap && (!Number.isInteger(Number(totalCap)) || Number(totalCap) < 0)) return "Total cap must be a whole number.";
      if (Number(totalBudget) > balance) return `Your available balance is ${money(balance)}. Add funds before reserving this budget.`;
    }
    if (target === 4) {
      if (!validUrl(landingUrl)) return "Enter a valid http or https landing page URL.";
      if (backupLandingUrl && !validUrl(backupLandingUrl)) return "Backup landing page must be http or https.";
      if (!files["300x250"]) return "Upload the 300 × 250 banner.";
      if (!files["728x90"]) return "Upload the 728 × 90 banner.";
      if (!files.logo) return "Upload the logo.";
    }
    if (target === 5) {
      if (!validUrl(postbackUrl)) return "Enter a valid http or https postback URL.";
      if (!test?.ok) return "Run a successful postback test before continuing.";
    }
    if (target === 6 && !terms) return "Accept the Terms, Refund and Fraud Policy.";
    return "";
  };

  const next = () => {
    const problem = stepProblem(step);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    const upcoming = Math.min(6, step + 1);
    setStep(upcoming);
    setMaxStep((current) => Math.max(current, upcoming));
  };

  const back = () => {
    setError("");
    setStep((current) => Math.max(1, current - 1));
  };

  const upload = async (slot: string, file: File | undefined) => {
    if (!file) return;
    setError("");
    setUploading(slot);
    try {
      const form = new FormData();
      form.set("file", file);
      const result = await uploadCreativeAction(draftKey, slot, form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setFiles((current) => ({ ...current, [slot]: result.creative }));
    } finally {
      setUploading(null);
    }
  };

  const runTest = async () => {
    setError("");
    if (!validUrl(postbackUrl)) {
      setError("Enter a valid http or https postback URL.");
      return;
    }
    setTesting(true);
    try {
      const result = await testPostbackAction({
        url: postbackUrl,
        secret: secretKey,
        payout: Number(basePayout) || 0,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setTest(result.test);
      setLogs((current) => [result.test, ...current].slice(0, 6));
      if (!result.test.ok) {
        setError(`The postback endpoint returned ${result.test.status ?? "no response"}. A 2xx response is required.`);
      }
    } finally {
      setTesting(false);
    }
  };

  const submit = async () => {
    const problem = stepProblem(6);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const result = await submitCampaignAction({
        draftKey,
        secretKey,
        name: name.trim(),
        vertical,
        description: description.trim(),
        allowedTraffic: allowedTraffic.trim(),
        disallowedTraffic: disallowedTraffic.trim(),
        payoutType,
        basePayout: Number(basePayout),
        geoPayouts: geos.map((row) => ({
          country: row.country.trim().toUpperCase(),
          payout: Number(row.payout),
        })) as AdvertiserGeoPayout[],
        targetGeos,
        device,
        os,
        dailyCap: dailyCap ? Number(dailyCap) : null,
        totalCap: totalCap ? Number(totalCap) : null,
        totalBudget: Number(totalBudget),
        landingUrl: landingUrl.trim(),
        backupLandingUrl: backupLandingUrl.trim(),
        postbackUrl: postbackUrl.trim(),
        termsAccepted: true,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/advertiser/campaigns?submitted=1");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(secretKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const ready = verified && adminStatus === "approved" && companyName.trim().length > 0;

  return (
    <div>
      {!verified ? (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[12px] font-semibold text-[#B42318]">Verify Website first to create Campaign</p>
            <p className="mt-0.5 text-[11px] leading-4 text-[#6B7280]">
              Publish the TXT record on your company domain, then check verification.
            </p>
          </div>
          <Link href="/advertiser/settings/verification" className={`${buttonPrimary} shrink-0`}>
            Go to Verify
          </Link>
        </div>
      ) : adminStatus !== "approved" ? (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[12px] font-semibold text-[#B54708]">Awaiting Admin Approval. We review in 24-48h.</p>
            <p className="mt-0.5 text-[11px] leading-4 text-[#6B7280]">
              Your website is verified. An administrator must approve the account before offers can be submitted.
            </p>
          </div>
          <a href="mailto:support@leadxmedia.com" className={`${buttonSecondary} shrink-0`}>
            Contact Support
          </a>
        </div>
      ) : null}
      <div className={`${card} mb-4 overflow-x-auto p-2`}>
        <ol className="flex min-w-[680px] items-center">
          {STEPS.map((label, index) => {
            const number = index + 1;
            const active = step === number;
            const done = number < step;
            const unlocked = number <= maxStep;
            return (
              <li key={label} className="flex flex-1 items-center">
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    if (!unlocked) return;
                    setError("");
                    setStep(number);
                  }}
                  className="flex items-center gap-2 px-2 py-1.5 disabled:cursor-not-allowed"
                >
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                      active
                        ? "bg-[#2563EB] text-white"
                        : done
                          ? "bg-[#EFF6FF] text-[#2563EB]"
                          : "bg-[#F3F4F6] text-[#9CA3AF]"
                    }`}
                  >
                    {done ? <Check size={12} aria-hidden /> : number}
                  </span>
                  <span
                    className={`text-[11px] font-semibold whitespace-nowrap ${
                      active ? "text-[#0F2340]" : done ? "text-[#2563EB]" : "text-[#9CA3AF]"
                    }`}
                  >
                    {label}
                  </span>
                </button>
                {index < STEPS.length - 1 ? <span className="h-px flex-1 bg-[#E5E7EB]" /> : null}
              </li>
            );
          })}
        </ol>
      </div>

      {!ready ? (
        <div className="mb-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[12px] leading-5 text-[#92400E]">
          Company verification is required before submission. Add your company name and website, then verify the TXT
          record in{" "}
          <Link href="/advertiser/settings" className="font-semibold underline underline-offset-2">
            Settings
          </Link>
          .
        </div>
      ) : null}

      <div className={`${card} p-4 sm:p-5`}>
        {error ? (
          <div className="mb-4">
            <ErrorBanner>{error}</ErrorBanner>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F2340]">Offer information</h2>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">What publishers will see in the network.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={label} htmlFor="offer-name">
                  Offer name
                </label>
                <input
                  id="offer-name"
                  className={input}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="US Auto Insurance Quote"
                  maxLength={120}
                />
              </div>
              <div>
                <label className={label} htmlFor="offer-vertical">
                  Vertical
                </label>
                <select
                  id="offer-vertical"
                  className={input}
                  value={vertical}
                  onChange={(event) => setVertical(event.target.value)}
                >
                  {verticals.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={label} htmlFor="offer-description">
                Description
              </label>
              <textarea
                id="offer-description"
                className={textarea}
                rows={4}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe the customer journey, qualifying criteria and what counts as a lead."
                maxLength={4000}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={label} htmlFor="offer-allowed">
                  Allowed traffic
                </label>
                <textarea
                  id="offer-allowed"
                  className={textarea}
                  rows={3}
                  value={allowedTraffic}
                  onChange={(event) => setAllowedTraffic(event.target.value)}
                  placeholder="Search, social, display, email opt-in"
                />
              </div>
              <div>
                <label className={label} htmlFor="offer-blocked">
                  Not allowed
                </label>
                <textarea
                  id="offer-blocked"
                  className={textarea}
                  rows={3}
                  value={disallowedTraffic}
                  onChange={(event) => setDisallowedTraffic(event.target.value)}
                  placeholder="Incentive, adult, misleading claims, brand bidding"
                />
              </div>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F2340]">Payout</h2>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">
                Set the base payout and a payout for every GEO. Traffic from a GEO not listed here is rejected.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={label} htmlFor="payout-type">
                  Payout type
                </label>
                <select
                  id="payout-type"
                  className={input}
                  value={payoutType}
                  onChange={(event) => setPayoutType(event.target.value as AdvertiserPayoutType)}
                >
                  {(["CPL", "CPS", "CPI", "CPA"] as const).map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label} htmlFor="base-payout">
                  Base payout (USD)
                </label>
                <input
                  id="base-payout"
                  className={input}
                  inputMode="decimal"
                  value={basePayout}
                  onChange={(event) => setBasePayout(event.target.value)}
                  placeholder="2.50"
                />
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-[#E5E7EB]">
              <div className="grid grid-cols-[1fr_1fr_auto] gap-2 border-b border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-[10px] font-semibold tracking-[0.07em] text-[#6B7280] uppercase">
                <span>GEO</span>
                <span>Payout (USD)</span>
                <span className="w-8" />
              </div>
              <div className="divide-y divide-[#F3F4F6]">
                {geos.map((row, index) => (
                  <div key={index} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 px-3 py-2">
                    <input
                      className={`${input} h-9 uppercase`}
                      value={row.country}
                      maxLength={2}
                      onChange={(event) => setGeo(index, { country: event.target.value.toUpperCase() })}
                      placeholder="US"
                      aria-label={`GEO ${index + 1}`}
                    />
                    <input
                      className={`${input} h-9`}
                      inputMode="decimal"
                      value={row.payout}
                      onChange={(event) => setGeo(index, { payout: event.target.value })}
                      placeholder="2.50"
                      aria-label={`Payout for GEO ${index + 1}`}
                    />
                    <button
                      type="button"
                      onClick={() => removeGeo(index)}
                      disabled={geos.length === 1}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#6B7280] hover:bg-[#F3F4F6] disabled:opacity-30"
                      aria-label="Remove GEO"
                    >
                      <X size={14} aria-hidden />
                    </button>
                  </div>
                ))}
              </div>
              <div className="border-t border-[#E5E7EB] px-3 py-2">
                <button type="button" onClick={addGeo} className={buttonSecondary}>
                  Add GEO
                </button>
              </div>
            </div>
            <p className={help}>If a visitor&apos;s country is not in this table, the click is auto-rejected.</p>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F2340]">Targeting, caps and budget</h2>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">
                The budget is reserved from your available balance when you submit.
              </p>
            </div>
            <div>
              <span className={label}>GEO targeting</span>
              <div className="flex flex-wrap gap-2">
                {geoCountries.map((country) => {
                  const active = targetGeos.includes(country);
                  return (
                    <button
                      key={country}
                      type="button"
                      onClick={() => toggleGeo(country)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold ${
                        active
                          ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                          : "border-[#D1D5DB] bg-white text-[#4B5563]"
                      }`}
                    >
                      {active ? <Check size={12} aria-hidden /> : null}
                      {country}
                    </button>
                  );
                })}
                {!geoCountries.length ? (
                  <p className="text-[11px] text-[#B42318]">Add GEO payouts in step 2 first.</p>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className={label}>Device</span>
                <div className="inline-flex w-full rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] p-0.5">
                  {(["All", "Mobile", "Desktop"] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setDevice(item)}
                      className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-semibold ${
                        device === item ? "bg-white text-[#0F2340] shadow-sm" : "text-[#6B7280]"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className={label}>Operating system</span>
                <div className="inline-flex w-full rounded-lg border border-[#D1D5DB] bg-[#F9FAFB] p-0.5">
                  {(["All", "Android", "iOS"] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setOs(item)}
                      className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-semibold ${
                        os === item ? "bg-white text-[#0F2340] shadow-sm" : "text-[#6B7280]"
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className={label} htmlFor="daily-cap">
                  Daily cap
                </label>
                <input
                  id="daily-cap"
                  className={input}
                  inputMode="numeric"
                  value={dailyCap}
                  onChange={(event) => setDailyCap(event.target.value)}
                  placeholder="Unlimited"
                />
              </div>
              <div>
                <label className={label} htmlFor="total-cap">
                  Total cap
                </label>
                <input
                  id="total-cap"
                  className={input}
                  inputMode="numeric"
                  value={totalCap}
                  onChange={(event) => setTotalCap(event.target.value)}
                  placeholder="Unlimited"
                />
              </div>
              <div>
                <label className={label} htmlFor="total-budget">
                  Total budget (USD)
                </label>
                <input
                  id="total-budget"
                  className={input}
                  inputMode="decimal"
                  value={totalBudget}
                  onChange={(event) => setTotalBudget(event.target.value)}
                  placeholder="1000.00"
                />
              </div>
            </div>

            <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2.5 text-[11px] leading-5 text-[#6B7280]">
              Available balance: <span className="font-semibold text-[#0F2340]">{money(balance)}</span>. Budget
              reserved: <span className="font-semibold text-[#0F2340]">{money(Number(totalBudget) || 0)}</span>.
              Remaining after submit:{" "}
              <span className="font-semibold text-[#0F2340]">
                {money(Math.max(0, balance - (Number(totalBudget) || 0)))}
              </span>
              .
            </div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F2340]">Landing page and creatives</h2>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">
                Uploads are validated on the server. A wrong size is rejected, never resized.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={label} htmlFor="landing-url">
                  Landing URL
                </label>
                <input
                  id="landing-url"
                  className={input}
                  value={landingUrl}
                  onChange={(event) => setLandingUrl(event.target.value)}
                  placeholder="https://advertiser.com/offer"
                />
              </div>
              <div>
                <label className={label} htmlFor="backup-url">
                  Backup landing URL
                </label>
                <input
                  id="backup-url"
                  className={input}
                  value={backupLandingUrl}
                  onChange={(event) => setBackupLandingUrl(event.target.value)}
                  placeholder="https://advertiser.com/backup"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {SLOTS.map((slot) => {
                const creative = files[slot.slot];
                return (
                  <div key={slot.slot} className="rounded-lg border border-[#E5E7EB] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[12px] font-semibold text-[#0F2340]">{slot.label}</p>
                        <p className="mt-0.5 text-[10px] text-[#6B7280]">{slot.rule}</p>
                      </div>
                      {creative ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2 py-0.5 text-[10px] font-semibold text-[#067647]">
                          <Check size={10} aria-hidden /> Valid
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-3 flex min-h-[104px] items-center justify-center rounded-md border border-dashed border-[#D1D5DB] bg-[#FCFCFD] p-2">
                      {creative ? (
                        <img
                          src={`/advertiser/creative/${creative.id}`}
                          alt={slot.label}
                          className="max-h-[96px] max-w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-[#9CA3AF]">PNG or JPEG</span>
                      )}
                    </div>
                    {creative ? (
                      <p className="mt-2 truncate text-[10px] text-[#6B7280]">
                        {creative.width} × {creative.height} · {creative.filename}
                      </p>
                    ) : null}
                    <label
                      className={`${buttonSecondary} mt-2 w-full cursor-pointer ${
                        uploading === slot.slot ? "pointer-events-none opacity-60" : ""
                      }`}
                    >
                      <Upload size={13} aria-hidden />
                      {uploading === slot.slot ? "Validating" : creative ? "Replace" : "Upload"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg"
                        className="sr-only"
                        onChange={(event) => {
                          void upload(slot.slot, event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                );
              })}
            </div>
            <p className={help}>Maximum 900 KB per file. The logo must be square, between 64 × 64 and 512 × 512.</p>
          </div>
        ) : null}

        {step === 5 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F2340]">Tracking and postback</h2>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">
                The test sends a real request to your endpoint. A 2xx response is required before submission.
              </p>
            </div>
            <div>
              <label className={label} htmlFor="postback-url">
                Postback URL
              </label>
              <input
                id="postback-url"
                className={input}
                value={postbackUrl}
                onChange={(event) => {
                  setPostbackUrl(event.target.value);
                  setTest(null);
                }}
                placeholder="https://advertiser.com/postback?click_id={click_id}&payout={payout}&secret={secret}"
              />
              <p className={help}>Macros: {"{click_id}"}, {"{payout}"}, {"{secret}"}, {"{status}"}, {"{subid}"}.</p>
            </div>
            <div>
              <label className={label} htmlFor="secret-key">
                Per-offer secret key
              </label>
              <div className="flex gap-2">
                <input id="secret-key" className={`${input} font-mono`} value={secretKey} readOnly />
                <button type="button" className={buttonSecondary} onClick={copySecret}>
                  <Copy size={13} aria-hidden /> {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <p className={help}>Generated by the server. It is sent with every postback and checked on receipt.</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={buttonPrimary} onClick={runTest} disabled={testing}>
                {testing ? "Testing" : "Test Postback"}
              </button>
              <span className="text-[11px] text-[#6B7280]">
                {test ? (test.ok ? "Last test passed." : "Last test failed.") : "No test run in this session."}
              </span>
            </div>

            {test ? (
              <div
                className={`rounded-lg border px-3 py-3 text-[11px] leading-5 ${
                  test.ok
                    ? "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
                    : "border-[#FECDCA] bg-[#FEF3F2] text-[#B42318]"
                }`}
              >
                <p className="font-semibold">
                  {test.ok ? "Postback accepted" : "Postback failed"} · HTTP {test.status ?? "no response"} ·{" "}
                  {test.durationMs}ms
                </p>
                {test.error ? <p className="mt-1 break-words">{test.error}</p> : null}
                {test.body ? <p className="mt-1 line-clamp-3 break-all opacity-80">{test.body}</p> : null}
              </div>
            ) : null}

            <div className="overflow-hidden rounded-lg border border-[#E5E7EB]">
              <div className="border-b border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-[10px] font-semibold tracking-[0.07em] text-[#6B7280] uppercase">
                Postback log
              </div>
              {logs.length ? (
                <ul className="divide-y divide-[#F3F4F6]">
                  {logs.map((log) => (
                    <li key={log.logId} className="flex items-center justify-between gap-3 px-3 py-2 text-[11px]">
                      <span className={log.ok ? "font-semibold text-[#067647]" : "font-semibold text-[#B42318]"}>
                        {log.ok ? "Passed" : "Failed"} · HTTP {log.status ?? "none"}
                      </span>
                      <span className="truncate text-[#6B7280]">{log.target}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-3 py-3 text-[11px] text-[#6B7280]">No tests yet.</p>
              )}
            </div>
          </div>
        ) : null}

        {step === 6 ? (
          <div className="space-y-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#0F2340]">Review and submit</h2>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">
                Submission moves {money(Number(totalBudget) || 0)} into escrow. The offer stays pending until the
                network approves it.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ReviewBlock title="Offer">
                <ReviewRow label="Name" value={name || "Not set"} />
                <ReviewRow label="Vertical" value={vertical} />
                <ReviewRow label="Payout" value={`${payoutType} · ${money(Number(basePayout) || 0)}`} />
                <ReviewRow label="GEOs" value={targetGeos.join(", ") || "None"} />
                <ReviewRow label="Device / OS" value={`${device} / ${os}`} />
              </ReviewBlock>
              <ReviewBlock title="Budget and caps">
                <ReviewRow label="Total budget" value={money(Number(totalBudget) || 0)} />
                <ReviewRow label="Daily cap" value={dailyCap || "Unlimited"} />
                <ReviewRow label="Total cap" value={totalCap || "Unlimited"} />
                <ReviewRow label="Landing" value={landingUrl || "Not set"} />
                <ReviewRow label="Postback" value={postbackUrl || "Not set"} />
              </ReviewBlock>
            </div>
            <ReviewBlock title="GEO payouts">
              <div className="flex flex-wrap gap-2">
                {geos.map((row) => (
                  <span
                    key={row.country}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-1 text-[11px] font-medium text-[#0F2340]"
                  >
                    {row.country.toUpperCase()} · {money(Number(row.payout) || 0)}
                  </span>
                ))}
              </div>
            </ReviewBlock>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <ReviewBlock title="Company verification">
                <p className={`text-[12px] font-semibold ${verified ? "text-[#067647]" : "text-[#B42318]"}`}>
                  {verified ? "Verified" : "Not verified"}
                </p>
                <p className="mt-1 text-[11px] text-[#6B7280]">{companyName || "Company name missing"}</p>
              </ReviewBlock>
              <ReviewBlock title="Postback test">
                <p className={`text-[12px] font-semibold ${test?.ok ? "text-[#067647]" : "text-[#B42318]"}`}>
                  {test?.ok ? "Passed" : "Not passed"}
                </p>
                <p className="mt-1 text-[11px] text-[#6B7280]">
                  {test?.ok ? `HTTP ${test.status} · ${test.durationMs}ms` : "Return to step 5 and run a test."}
                </p>
              </ReviewBlock>
            </div>

            <label className="flex items-start gap-2.5 rounded-lg border border-[#E5E7EB] bg-[#FCFCFD] px-3 py-3">
              <input
                type="checkbox"
                checked={terms}
                onChange={(event) => setTerms(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#D1D5DB] text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span className="text-[12px] leading-5 text-[#374151]">
                I agree to the Terms, Refund and Fraud Policy. I understand the budget is reserved in escrow, rejected
                traffic is not charged, and reversed conversions are refunded to escrow.
              </span>
            </label>

            <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2.5 text-[11px] leading-5 text-[#6B7280]">
              Balance after submit:{" "}
              <span className="font-semibold text-[#0F2340]">
                {money(Math.max(0, balance - (Number(totalBudget) || 0)))}
              </span>
              . Escrow after submit:{" "}
              <span className="font-semibold text-[#0F2340]">{money(Number(totalBudget) || 0)}</span>.
            </div>
            {!ready ? (
              <p className="text-[11px] font-medium text-[#B42318]">
                {!verified
                  ? "Verify Website first to create Campaign"
                  : "Awaiting Admin Approval. We review in 24-48h."}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-5 flex flex-col-reverse gap-2 border-t border-[#F3F4F6] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <button type="button" className={buttonSecondary} onClick={back} disabled={step === 1 || submitting}>
            <ChevronLeft size={14} aria-hidden /> Back
          </button>
          <div className="flex items-center gap-2">
            <span className="mr-2 hidden text-[11px] text-[#9CA3AF] sm:inline">Step {step} of 6</span>
            {step < 6 ? (
              <button type="button" className={step === 5 ? buttonDark : buttonPrimary} onClick={next}>
                Continue <ChevronRight size={14} aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                className={buttonPrimary}
                onClick={submit}
                disabled={submitting || !ready}
              >
                {submitting ? "Submitting" : "Submit for Review"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReviewBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-[#E5E7EB] p-3">
      <p className="text-[10px] font-semibold tracking-[0.07em] text-[#6B7280] uppercase">{title}</p>
      <div className="mt-2 space-y-1.5">{children}</div>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 text-[11px]">
      <span className="text-[#6B7280]">{label}</span>
      <span className="max-w-[65%] text-right font-medium break-words text-[#0F2340]">{value}</span>
    </div>
  );
}
