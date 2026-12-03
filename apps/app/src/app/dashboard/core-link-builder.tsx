"use client";

import { Link2 } from "@leadxmedia/ui/icons";
import { useState } from "react";
import { usd } from "@/lib/network-format";
import { CopyButton } from "./copy-button";

export type LinkOffer = {
  id: string;
  name: string;
  payout: number;
  country: string;
  device: string;
};

const inputClass =
  "h-10 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-[12px] text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]";

/**
 * Builds the public tracking URL the publisher will send traffic to. The sub-id is the
 * publisher's own label (source, campaign, creative) and is stored with the click.
 */
export function CoreLinkBuilder({
  userId,
  origin,
  offers,
}: {
  userId: string;
  origin: string;
  offers: LinkOffer[];
}) {
  const [offerId, setOfferId] = useState(offers[0]?.id ?? "");
  const [subId, setSubId] = useState("");
  const [link, setLink] = useState("");

  const selected = offers.find((offer) => offer.id === offerId);

  if (!offers.length) {
    return (
      <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-[13px] text-[#64748B]">
        No live offers are available right now. A tracking link can be generated as soon as an offer
        is active.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!offerId) return;
          const params = new URLSearchParams({ p: userId, offer: offerId });
          const sub = subId.trim();
          if (sub) params.set("sub", sub);
          setLink(`${origin}/api/track?${params.toString()}`);
        }}
        className="grid gap-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto] sm:items-end"
      >
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-[11px] font-semibold tracking-[0.04em] text-[#475569] uppercase">Offer</span>
          <select
            name="offer"
            value={offerId}
            onChange={(event) => {
              setOfferId(event.target.value);
              setLink("");
            }}
            className={inputClass}
          >
            {offers.map((offer) => (
              <option key={offer.id} value={offer.id}>
                {offer.name} · {usd(offer.payout)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-[11px] font-semibold tracking-[0.04em] text-[#475569] uppercase">
            Sub-ID <span className="font-normal normal-case text-[#94A3B8]">(optional)</span>
          </span>
          <input
            name="sub"
            value={subId}
            onChange={(event) => {
              setSubId(event.target.value);
              setLink("");
            }}
            maxLength={120}
            placeholder="facebook-us-01"
            className={inputClass}
          />
        </label>

        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#1E293B]"
        >
          <Link2 size={14} aria-hidden /> Get Link
        </button>
      </form>

      <div className="mt-3 flex flex-col gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:flex-row sm:items-center">
        {link ? (
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#1D4ED8] underline decoration-[#BFDBFE] underline-offset-2 hover:text-[#1E40AF]"
          >
            {link}
          </a>
        ) : (
          <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#94A3B8]">
            Choose an offer and press Get Link to generate your tracking URL.
          </span>
        )}
        {link ? (
          <CopyButton value={link} label="Copy Link" />
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#94A3B8]">
            Copy Link
          </span>
        )}
      </div>

      {selected ? (
        <p className="mt-2 text-[11px] text-[#64748B]">
          {selected.name} pays <strong className="font-semibold text-[#0F172A]">{usd(selected.payout)}</strong>{" "}
          per approved conversion · {selected.country} · {selected.device}
        </p>
      ) : null}
    </div>
  );
}
