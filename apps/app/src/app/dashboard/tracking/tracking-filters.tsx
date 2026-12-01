"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

const selectClass =
  "h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB] disabled:opacity-60";

const RANGES = [
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 Days" },
  { value: "all", label: "All Time" },
];

/**
 * Offer + date filters for the click history. The page is a Server Component, so every change is
 * written to the URL and re-fetched on the server — no clicks data is filtered in the browser.
 */
export function TrackingFilters({
  offers,
  offerId,
  range,
}: {
  offers: { id: string; name: string; clicks: number }[];
  offerId: string;
  range: string;
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, startTransition] = useTransition();

  const update = (key: "offer" | "range", value: string) => {
    const params = new URLSearchParams(sp.toString());
    const isDefault = !value || (key === "range" && value === "all");
    if (isDefault) params.delete(key);
    else params.set(key, value);
    // A new filter starts the table from the first page again.
    params.delete("limit");
    const qs = params.toString();
    startTransition(() => router.push(qs ? `/dashboard/tracking?${qs}` : "/dashboard/tracking", { scroll: false }));
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
      <label className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
        Offer
        <select
          value={offerId}
          disabled={pending}
          onChange={(e) => update("offer", e.target.value)}
          className={selectClass}
        >
          <option value="">All offers</option>
          {offers.map((offer) => (
            <option key={offer.id} value={offer.id}>
              {offer.name} ({offer.clicks})
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-2 text-[12px] font-medium text-[#64748B]">
        Date
        <select
          value={range}
          disabled={pending}
          onChange={(e) => update("range", e.target.value)}
          className={selectClass}
        >
          {RANGES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** Server-side paging: each press asks the page for 50 more rows. */
export function LoadMore({ shown, total, limit }: { shown: number; total: number; limit: number }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, startTransition] = useTransition();

  if (shown >= total) return null;

  const next = Math.min(total, limit + 50);

  return (
    <div className="flex items-center justify-between gap-3 pt-1">
      <p className="text-[12px] text-[#64748B]">
        Showing {shown} of {total} clicks
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          const params = new URLSearchParams(sp.toString());
          params.set("limit", String(next));
          startTransition(() =>
            router.push(`/dashboard/tracking?${params.toString()}`, { scroll: false }),
          );
        }}
        className="inline-flex h-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-3 text-[12px] font-semibold text-[#2563EB] hover:border-[#2563EB] hover:bg-[#EFF6FF] disabled:opacity-60"
      >
        {pending ? "Loading…" : "Load more"}
      </button>
    </div>
  );
}
