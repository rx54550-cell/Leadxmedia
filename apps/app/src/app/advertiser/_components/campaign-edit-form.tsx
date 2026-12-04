"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateCampaignAction } from "../actions";
import { buttonDark, buttonSecondary, card, ErrorBanner, input, label, textarea } from "./ui";

type GeoRow = { country: string; payout: string };

export function CampaignEditForm({
  campaignId,
  verticals,
  initial,
}: {
  campaignId: string;
  verticals: readonly string[];
  initial: {
    name: string;
    vertical: string;
    description: string;
    allowedTraffic: string;
    disallowedTraffic: string;
    payoutType: string;
    basePayout: number;
    geoPayouts: Array<{ country: string; payout: number }>;
    device: string;
    os: string;
    dailyCap: number | null;
    totalCap: number | null;
    totalBudget: number;
    landingUrl: string;
    backupLandingUrl: string;
    postbackUrl: string;
  };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const [name, setName] = useState(initial.name);
  const [vertical, setVertical] = useState(initial.vertical);
  const [description, setDescription] = useState(initial.description);
  const [allowedTraffic, setAllowedTraffic] = useState(initial.allowedTraffic);
  const [disallowedTraffic, setDisallowedTraffic] = useState(initial.disallowedTraffic);
  const [payoutType, setPayoutType] = useState(initial.payoutType);
  const [basePayout, setBasePayout] = useState(String(initial.basePayout));
  const [geos, setGeos] = useState<GeoRow[]>(
    initial.geoPayouts.length
      ? initial.geoPayouts.map((row) => ({ country: row.country, payout: String(row.payout) }))
      : [{ country: "US", payout: String(initial.basePayout) }],
  );
  const [device, setDevice] = useState(initial.device);
  const [os, setOs] = useState(initial.os);
  const [dailyCap, setDailyCap] = useState(initial.dailyCap == null ? "" : String(initial.dailyCap));
  const [totalCap, setTotalCap] = useState(initial.totalCap == null ? "" : String(initial.totalCap));
  const [totalBudget, setTotalBudget] = useState(String(initial.totalBudget));
  const [landingUrl, setLandingUrl] = useState(initial.landingUrl);
  const [backupLandingUrl, setBackupLandingUrl] = useState(initial.backupLandingUrl);
  const [postbackUrl, setPostbackUrl] = useState(initial.postbackUrl);

  const setGeo = (index: number, patch: Partial<GeoRow>) => {
    setGeos((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const save = () => {
    setError("");
    const cleanGeos = geos
      .map((row) => ({ country: row.country.trim().toUpperCase(), payout: Number(row.payout) }))
      .filter((row) => /^[A-Z]{2}$/.test(row.country) && Number.isFinite(row.payout) && row.payout > 0);

    startTransition(async () => {
      const result = await updateCampaignAction(campaignId, {
        name: name.trim(),
        vertical,
        description: description.trim(),
        allowedTraffic: allowedTraffic.trim(),
        disallowedTraffic: disallowedTraffic.trim(),
        payoutType: payoutType as "CPL" | "CPS" | "CPI" | "CPA",
        basePayout: Number(basePayout),
        geoPayouts: cleanGeos,
        targetGeos: [...new Set(cleanGeos.map((row) => row.country))],
        device: device as "All" | "Mobile" | "Desktop",
        os: os as "All" | "Android" | "iOS",
        dailyCap: dailyCap.trim() ? Number(dailyCap) : null,
        totalCap: totalCap.trim() ? Number(totalCap) : null,
        totalBudget: Number(totalBudget),
        landingUrl: landingUrl.trim(),
        backupLandingUrl: backupLandingUrl.trim(),
        postbackUrl: postbackUrl.trim(),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(`/advertiser/campaigns/${campaignId}`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {error ? <ErrorBanner>{error}</ErrorBanner> : null}

      <section className={`${card} p-4`}>
        <h2 className="text-[13px] font-semibold text-[#0F2340]">Offer</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="edit-name" className={label}>
              Name
            </label>
            <input id="edit-name" className={input} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          </div>
          <div>
            <label htmlFor="edit-vertical" className={label}>
              Vertical
            </label>
            <select id="edit-vertical" className={input} value={vertical} onChange={(e) => setVertical(e.target.value)}>
              {verticals.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="edit-payout-type" className={label}>
              Payout type
            </label>
            <select id="edit-payout-type" className={input} value={payoutType} onChange={(e) => setPayoutType(e.target.value)}>
              {["CPL", "CPS", "CPI", "CPA"].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="edit-description" className={label}>
              Description
            </label>
            <textarea
              id="edit-description"
              className={textarea}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={4000}
            />
          </div>
          <div>
            <label htmlFor="edit-allowed" className={label}>
              Allowed traffic
            </label>
            <textarea
              id="edit-allowed"
              className={textarea}
              rows={3}
              value={allowedTraffic}
              onChange={(e) => setAllowedTraffic(e.target.value)}
              maxLength={2000}
            />
          </div>
          <div>
            <label htmlFor="edit-disallowed" className={label}>
              Disallowed traffic
            </label>
            <textarea
              id="edit-disallowed"
              className={textarea}
              rows={3}
              value={disallowedTraffic}
              onChange={(e) => setDisallowedTraffic(e.target.value)}
              maxLength={2000}
            />
          </div>
        </div>
      </section>

      <section className={`${card} p-4`}>
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-[#0F2340]">Payout and GEO</h2>
          <button
            type="button"
            className={buttonSecondary}
            onClick={() => setGeos((rows) => [...rows, { country: "", payout: basePayout }])}
          >
            Add GEO
          </button>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-base-payout" className={label}>
              Base payout (USD)
            </label>
            <input
              id="edit-base-payout"
              className={input}
              inputMode="decimal"
              value={basePayout}
              onChange={(e) => setBasePayout(e.target.value)}
            />
          </div>
        </div>
        <div className="mt-3 space-y-2">
          {geos.map((row, index) => (
            <div key={index} className="flex items-end gap-2">
              <div className="w-24">
                <label className={label} htmlFor={`geo-${index}`}>
                  GEO
                </label>
                <input
                  id={`geo-${index}`}
                  className={input}
                  maxLength={2}
                  value={row.country}
                  onChange={(e) => setGeo(index, { country: e.target.value.toUpperCase() })}
                />
              </div>
              <div className="w-36">
                <label className={label} htmlFor={`geo-payout-${index}`}>
                  Payout
                </label>
                <input
                  id={`geo-payout-${index}`}
                  className={input}
                  inputMode="decimal"
                  value={row.payout}
                  onChange={(e) => setGeo(index, { payout: e.target.value })}
                />
              </div>
              <button
                type="button"
                className={buttonSecondary}
                onClick={() => setGeos((rows) => rows.filter((_, i) => i !== index))}
                disabled={geos.length <= 1}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className={`${card} p-4`}>
        <h2 className="text-[13px] font-semibold text-[#0F2340]">Budget and caps</h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="edit-budget" className={label}>
              Total budget (USD)
            </label>
            <input
              id="edit-budget"
              className={input}
              inputMode="decimal"
              value={totalBudget}
              onChange={(e) => setTotalBudget(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="edit-daily-cap" className={label}>
              Daily cap (conversions)
            </label>
            <input
              id="edit-daily-cap"
              className={input}
              inputMode="numeric"
              value={dailyCap}
              onChange={(e) => setDailyCap(e.target.value)}
              placeholder="Unlimited"
            />
          </div>
          <div>
            <label htmlFor="edit-total-cap" className={label}>
              Total cap (conversions)
            </label>
            <input
              id="edit-total-cap"
              className={input}
              inputMode="numeric"
              value={totalCap}
              onChange={(e) => setTotalCap(e.target.value)}
              placeholder="Unlimited"
            />
          </div>
          <div>
            <label htmlFor="edit-device" className={label}>
              Device
            </label>
            <select id="edit-device" className={input} value={device} onChange={(e) => setDevice(e.target.value)}>
              {["All", "Mobile", "Desktop"].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="edit-os" className={label}>
              OS
            </label>
            <select id="edit-os" className={input} value={os} onChange={(e) => setOs(e.target.value)}>
              {["All", "Android", "iOS"].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-4 text-[#6B7280]">
          Increasing the budget reserves the difference from your available balance. Reducing it releases unused escrow.
        </p>
      </section>

      <section className={`${card} p-4`}>
        <h2 className="text-[13px] font-semibold text-[#0F2340]">Destinations</h2>
        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="edit-landing" className={label}>
              Landing URL
            </label>
            <input id="edit-landing" className={input} value={landingUrl} onChange={(e) => setLandingUrl(e.target.value)} />
          </div>
          <div>
            <label htmlFor="edit-backup" className={label}>
              Backup landing URL
            </label>
            <input
              id="edit-backup"
              className={input}
              value={backupLandingUrl}
              onChange={(e) => setBackupLandingUrl(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div>
            <label htmlFor="edit-postback" className={label}>
              Postback URL
            </label>
            <input id="edit-postback" className={input} value={postbackUrl} onChange={(e) => setPostbackUrl(e.target.value)} />
          </div>
        </div>
      </section>

      <div className="flex items-center justify-end gap-2">
        <Link href={`/advertiser/campaigns/${campaignId}`} className={buttonSecondary}>
          Cancel
        </Link>
        <button type="button" onClick={save} disabled={pending} className={buttonDark}>
          {pending ? "Saving" : "Save changes"}
        </button>
      </div>
    </div>
  );
}
