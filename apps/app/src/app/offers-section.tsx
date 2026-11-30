"use client";

import React from "react";
import { recordClick } from "@/app/dashboard/tracking/actions";

// Offer type for marketplace listings
type Offer = {
  id: string;
  mark: string;
  category: string;
  name: string;
  description: string;
  payout: string;
  epc: string;
  cr: string;
  trackingUrl: string;
  createdAt: Date;
};

const OFFERS: Offer[] = [
  {
    id: "bc",
    mark: "BC",
    category: "Finance",
    name: "Premium Business Card",
    description: "Verified applications from small-business owners. US & CA traffic.",
    payout: "$64.00",
    epc: "$2.18",
    cr: "3.2%",
    trackingUrl: "https://leadxmedia.com/track/bc",
    createdAt: new Date(),
  },
  {
    id: "hi",
    mark: "HI",
    category: "Health",
    name: "Home Insurance Quote",
    description: "High-intent homeowners comparing cover. Email and native traffic.",
    payout: "$48.00",
    epc: "$1.74",
    cr: "2.8%",
    trackingUrl: "https://leadxmedia.com/track/hi",
    createdAt: new Date(),
  },
  {
    id: "sp",
    mark: "SP",
    category: "Mobile App",
    name: "Solar Savings Plan",
    description: "Qualified solar appointments in 14 states. Warm-transfer friendly.",
    payout: "$92.00",
    epc: "$3.06",
    cr: "4.1%",
    trackingUrl: "https://leadxmedia.com/track/sp",
    createdAt: new Date(),
  },
  {
    id: "em",
    mark: "EM",
    category: "Email Submit",
    name: "Lead Generation Form",
    description: "Email submit offers for global traffic.",
    payout: "$2.50",
    epc: "$0.87",
    cr: "1.9%",
    trackingUrl: "https://leadxmedia.com/track/em",
    createdAt: new Date(),
  },
  {
    id: "gn",
    mark: "GN",
    category: "Gaming",
    name: "Mobile Game Install",
    description: "CPI mobile game installs tier-1 countries.",
    payout: "$3.20",
    epc: "$1.12",
    cr: "3.5%",
    trackingUrl: "https://leadxmedia.com/track/gn",
    createdAt: new Date(),
  },
];

// ── sort helpers ──────────────────────────────────────────────────────
type SortKey = "highest-payout" | "epc" | "newest";

function sortOffers(
  items: Offer[],
  key: SortKey,
  direction: "asc" | "desc" = "desc"
) {
  const sorted = [...items];
  const cmp =
    key === "highest-payout"
      ? (a: Offer, b: Offer) => parseFloat(a.payout) - parseFloat(b.payout)
      : key === "epc"
      ? (a: Offer, b: Offer) => parseFloat(a.epc) - parseFloat(b.epc)
      : (a: Offer, b: Offer) => +new Date(a.createdAt) - +new Date(b.createdAt);
  sorted.sort((a, b) => (direction === "desc" ? cmp(b, a) : cmp(a, b)));
  return sorted;
}

// ── offer card component ──────────────────────────────────────────────
function OfferCard({
  offer,
  onPromote,
}: {
  offer: Offer;
  onPromote: () => void;
}) {
  const handlePromote = async () => {
    // Generate tracking link: /track/offer-id?aff=user123
    const link = `/track/${offer.id}?aff=${window.location.hostname}`;
    // Record the click in the database
    await recordClick({ offerId: offer.id, affiliate: window.location.hostname });
    // Copy to clipboard and show feedback
    try {
      await navigator.clipboard.writeText(link);
      alert(`Tracking link for "${offer.name}" copied to clipboard!`);
    } catch {
      fallbackCopy(link);
    }
  };

  return (
    <article
      className="group flex flex-col rounded-2xl border border-border bg-card p-6 hover:border-primary hover:shadow-[0_24px_48px_-28px_rgba(59,130,246,0.3)]"
    >
      <div className="flex items-start justify-between gap-3">
        {/* Logo / mark badge */}
        <span
          className="flex size-11 items-center justify-center rounded-xl bg-primary-subtle text-primary"
        >
          {offer.mark}
        </span>
        <span
          className="rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-muted"
        >
          {offer.category}
        </span>
      </div>
      <h3 className="mt-2 text-[15px] font-semibold text-fg">{offer.name}</h3>
      <p className="mt-1.5 text-[12px] leading-5 text-muted">{offer.description}</p>
      <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-border pt-4">
        <div>
          <dt className="text-[10px] font-medium tracking-wide text-muted uppercase">Payout</dt>
          <dd className="mt-0.5 text-[18px] font-semibold text-fg">{offer.payout}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-medium tracking-wide text-muted uppercase">EPC</dt>
          <dd className="mt-0.5 text-[18px] font-semibold text-fg">{offer.epc}</dd>
        </div>
        <div>
          <dt className="text-[10px] font-medium tracking-wide text-muted uppercase">CR%</dt>
          <dd className="mt-0.5 text-[18px] font-semibold text-fg">{offer.cr}</dd>
        </div>
      </dl>
      <div className="mt-5 flex justify-end">
        <button
          onClick={handlePromote}
          className="inline-flex h-10 items-center justify-center rounded-lg border border-primary bg-primary text-[13px] font-semibold text-white group-hover:bg-primary-hover"
          aria-label="Promote offer"
        >
          Promote
        </button>
      </div>
    </article>
  );
}

function fallbackCopy(text: string) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
  alert("Tracking link copied!");
}

// ── Offers section with search, filters, sort and cards ─────────────────
export function OffersSection() {
  const [search, setSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortKey>("highest-payout");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [selectedCategory, setSelectedCategory] = React.useState<string>("all");
  const filtered = OFFERS.filter(
    (o) =>
      (selectedCategory === "all" || o.category === selectedCategory) &&
      (o.name.toLowerCase().includes(search.toLowerCase()) ||
        o.category.toLowerCase().includes(search.toLowerCase()))
  );

  // Apply sorting after filtering
  const sorted = sortOffers(filtered, sortBy, sortDir);

  const categoryFilterOptions = [
    { value: "all", label: "All" },
    { value: "Email Submit", label: "Email Submit" },
    { value: "Finance", label: "Finance" },
    { value: "Health", label: "Health" },
    { value: "Gaming", label: "Gaming" },
    { value: "Mobile App", label: "Mobile App" },
  ];

  return (
    <section
      id="offers"
      className="mx-auto max-w-[1200px] scroll-mt-20 px-5 py-20 sm:px-8 lg:py-24"
    >
      <div className="flex flex-col sm:flex-row items-end justify-between gap-4">
        {/* Search box */}
        <div className="flex flex-1 sm:w-auto gap-2">
          <input
            type="text"
            placeholder="Search offer name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 rounded-xl border border-border bg-card p-2 text-sm text-fg placeholder-text-subtle focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        {/* Category filter */}
        <div className="flex items-center gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-border bg-card p-2 text-sm text-fg"
          >
            {categoryFilterOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Sort selector */}
        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => {
              const key = e.target.value as SortKey;
              setSortBy(key);
              setSortDir("desc");
            }}
            className="rounded-xl border border-border bg-card p-2 text-sm text-fg"
          >
            <option value="highest-payout">Highest Payout</option>
            <option value="epc">EPC</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3 lg:grid-cols-4">
        {sorted.map((offer) => {
          const msg = `Tracking link for "${offer.name}" copied to clipboard!`;
          return (
            <OfferCard
              key={offer.name}
              offer={offer}
              onPromote={() => {
                navigator.clipboard.writeText(offer.trackingUrl).then(() => alert(msg)).catch(() => alert("Failed to copy tracking link"));
              }}
            />
          );
        })}
      </div>
    </section>
  );
}
