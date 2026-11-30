import React from "react";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  Coins,
  Globe,
  MousePointerClick,
  ShieldCheck,
  Sparkles,
  TrendUp,
  Users,
  Wallet,
} from "@leadxmedia/ui/icons";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MarketingFooter, MarketingNav } from "@/components/marketing/chrome";
import { currentUser } from "@/server/context";
import { useTheme } from "@/components/theme";
import { recordClick } from "@/app/dashboard/tracking/actions";

export const metadata: Metadata = {
  title: "Earn More From Every Click",
  description:
    "Join 12,000+ publishers earning daily from 4,800+ premium CPA offers. No experience needed. Get paid in 24 hours.",
};

// The public site uses our custom dark theme variables so mobile chrome matches.
export const viewport: Viewport = { themeColor: "#0F172A" };

const { resolvedTheme } = useTheme();

const primaryBtn =
  "inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-primary-fg hover:bg-primary-hover shadow-sm";
const secondaryBtn =
  "inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card text-fg hover:border-primary hover:bg-primary-subtle";

const STATS = [
  { value: "12,000+", label: "Active publishers" },
  { value: "4,800+", label: "Premium CPA offers" },
  { value: "$4.2M", label: "Paid out every month" },
  { value: "24 hrs", label: "Average payout speed" },
];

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

// ── hero visual (dark-themed) ─────────────────────────────────────────
function HeroVisual() {
  const bars = [38, 52, 44, 66, 58, 82, 100];
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const rows = [
    { id: "bc",
    mark: "BC", name: "Business Card", geo: "US · Finance", payout: "$64.00" },
    { id: "hi",
    mark: "HI", name: "Home Insurance", geo: "US · Health", payout: "$48.00" },
    { id: "sp",
    mark: "SP", name: "Solar Savings", geo: "CA · Mobile App", payout: "$92.00" },
  ];

  return (
    <div
      className="relative mx-auto w-full max-w-[500px] lg:max-w-none overflow-hidden bg-card text-fg aria-hidden"
    >
      <div
        className="absolute -inset-8 -z-10 rounded-[40px] bg-[radial-gradient(60%_60%_at_55%_40%,#3B82F6_0%,rgba(255,255,255,0)_72%)]"
      />

      <div
        className="relative rounded-2xl border border-border bg-card p-5 shadow-[0_36px_80px_-36px_rgba(15,23,42,0.32)] sm:p-6"
      >
        <div className="flex items-center justify-between">
          <p className="text-[12.5px] font-semibold text-muted">Publisher dashboard</p>
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-primary-subtle text-primary"
          >
            <span className="size-1.5 rounded-full bg-primary" />
            Live
          </span>
        </div>

        <div className="mt-4">
          <p className="text-[12px] text-muted">Today's earnings</p>
          <div className="mt-1 flex items-end gap-2.5">
            <p className="text-[30px] leading-10 font-semibold tracking-[-0.04em] text-fg">
              $1,284.50
            </p>
            <span className="mb-1 inline-flex items-center gap-0.5 rounded-md bg-primary-subtle text-primary">
              <TrendUp size={11} />
              18.2%
            </span>
          </div>
        </div>

        <div className="mt-5 flex h-24 items-end gap-2">
          {bars.map((height, index) => (
            <div key={index} className="flex h-full flex-1 flex-col justify-end">
              <div
                className="w-full rounded-t-[4px]"
                style={{
                  height: `${height}%`,
                  background:
                    index === bars.length - 1
                      ? "linear-gradient(180deg,#3B82F6,#2563EB)"
                      : "#3B82F6",
                }}
              />
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          {days.map((day, index) => (
            <span key={index} className="flex-1 text-center text-[10px] font-medium text-muted">
              {day}
            </span>
          ))}
        </div>

        <div className="mt-5 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">Top offers</p>
            <p className="text-[11px] font-medium text-primary">This week</p>
          </div>
          <ul className="mt-2.5 space-y-2">
            {rows.map((row) => (
              <li key={row.name} className="flex items-center gap-3">
                <span
                  className="flex size-8 items-center justify-center rounded-lg bg-primary-subtle text-primary"
                >
                  {row.mark}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold text-fg">
                    {row.name}
                  </span>
                  <span className="block truncate text-[10.5px] text-muted">{row.geo}</span>
                </span>
                <span className="text-[12px] font-semibold text-fg">{row.payout}</span>
              </li>
            ))}
          </ul>
        </div>

        <div
          className="mt-4 flex items-center justify-between rounded-xl bg-primary-subtle px-3.5 py-2.5"
        >
          <span className="text-[11px] font-medium text-muted">Next payout · Tomorrow</span>
          <span className="rounded-lg bg-primary px-3 py-1.5 text-[10.5px] font-semibold text-primary">
            Withdraw
          </span>
        </div>

        <div
          className="absolute -top-5 -right-2 z-10 hidden w-[172px] rounded-xl border-border bg-card p-3.5 shadow-[0_20px_44px_-22px_rgba(15,23,42,0.32)] sm:block"
        >
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-full bg-primary-subtle text-primary">
              <BadgeCheck size={14} />
            </span>
            <span className="text-[10.5px] font-semibold text-muted">Payout sent</span>
          </div>
          <p className="mt-1.5 text-[19px] font-semibold tracking-[-0.02em] text-fg">$842.00</p>
          <p className="text-[10.5px] text-muted">Arrived in 22 hours</p>
        </div>

        <div
          className="absolute -bottom-6 -left-2 z-10 hidden items-center gap-3 rounded-xl border-border bg-card px-4 py-3 shadow-[0_20px_44px_-22px_rgba(15,23,42,0.32)] sm:flex"
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary-subtle text-primary">
            <TrendUp size={16} />
          </span>
          <span>
            <span className="block text-[10.5px] font-medium text-muted">
              Avg. EPC this week
            </span>
            <span className="block text-[14px] font-semibold text-fg">
              $1.84 <span className="text-[10.5px] font-semibold text-primary">+12.4%</span>
            </span>
          </span>
        </div>
      </div>

      <div
        className="absolute -bottom-5 -right-5 z-10 hidden rounded-lg border-border bg-card p-4 text-sm shadow-[0_20px_44px_-22px_rgba(15,23,42,0.32)] sm:flex items-center gap-2"
      >
        <span className="rounded-full bg-primary-subtle text-primary size-6">
          <BadgeCheck size={14} />
        </span>
        <span>
          <span className="block text-[10.5px] font-medium text-muted">
            Payout sent
          </span>
          <span className="block text-[13px] font-semibold text-fg">$842.00</span>
        </span>
      </div>
    </div>
  );
}

// ── Offers section with search, filters, sort and cards ─────────────────
function OffersSection() {
  const [search, setSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortKey>("highest-payout");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [selectedCategory, setSelectedCategory] = React.useState<string>("all");
  const filtered = OFFERS.filter(
    (o) =>
      o.category === selectedCategory &&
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

// ── Dashboard section ───────────────────────────────────────────────────
function DashboardSection() {
  const stats = [
    { label: "Total Clicks", value: "1,234", icon: MousePointerClick, bg: "primary" },
    { label: "Total Leads", value: "456", icon: Check, bg: "primary" },
    { label: "Earnings", value: "$4,200.00", icon: Coins, bg: "primary" },
    { label: "EPC", value: "$3.42", icon: Sparkles, bg: "primary" },
  ];

  return (
    <section className="mx-auto max-w-[1200px] px-5 py-12 sm:px-8 lg:py-20">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl bg-card border border-muted p-4 flex flex-col items-start gap-2"
          >
            <div className="w-8 h-8 rounded-lg bg-primary-subtle text-primary flex items-center justify-center">
              <stat.icon className="size-4" />
            </div>
            <h3 className="text-[12px] font-medium text-muted uppercase">{stat.label}</h3>
            <p className="text-[24px] font-semibold text-fg">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="rounded-2xl bg-card border border-muted p-6">
          <h3 className="text-[14px] font-semibold text-fg mb-3">Niche Earnings Chart</h3>
          <div className="h-32 rounded-xl bg-primary-subtle overflow-hidden">
            <div
              className="absolute inset-0 bg-gradient-to-b from-primary via-primary-400 to-primary-200"
              style={{ height: "50%" }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-card border border-muted p-6">
          <h3 className="text-[14px] font-semibold text-fg mb-3">Top Offers This Week</h3>
          <ul className="space-y-2 text-[12px] text-muted">
            <li className="flex items-center gap-2">
              <span className="size-5 rounded-full bg-primary-subtle text-primary" />
              Premium Business Card - $64.00 payout
            </li>
            <li className="flex items-center gap-2">
              <span className="size-5 rounded-full bg-primary-subtle text-primary" />
              Home Insurance Quote - $48.00 payout
            </li>
            <li className="flex items-center gap-2">
              <span className="size-5 rounded-full bg-primary-subtle text-primary" />
              Solar Savings Plan - $92.00 payout
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

// ── steps, points ───────────────────────────────────────────────────────
const STEPS = [
  {
    icon: Users,
    title: "Create your free account",
    body: "Two minutes, no credit card and no experience needed. Tell us how you drive traffic and you're in.",
  },
  {
    icon: MousePointerClick,
    title: "Grab your affiliate link",
    body: "Pick from 4,800+ direct offers, generate a tracked link in one click and start sending traffic today.",
  },
  {
    icon: Wallet,
    title: "Get paid in 24 hours",
    body: "Choose daily, weekly or on-demand payouts. Withdraw to bank, PayPal, Wise or crypto with no hidden fees.",
  },
];

const PUBLISHER_POINTS = [
  "4,800+ direct offers across 12 verticals",
  "Instant approval on most offers",
  "Daily, weekly or on-demand payouts",
  "Real-time clicks, conversions and EPC",
];

const ADVERTISER_POINTS = [
  "Fraud-screened, verified publisher network",
  "CPA, CPL and revshare models",
  "Real-time conversion postbacks",
  "Dedicated affiliate manager",
];

// ── main ────────────────────────────────────────────────────────────────
export default async function Home() {
  // Signed-in users keep the existing behaviour: straight to the dashboard.
  if (await currentUser()) redirect("/app");

  const { resolvedTheme } = useTheme();

  return (
    <div className="mark-hack min-h-dvh bg-card text-fg">
      <MarketingNav />

      <main>
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden">
          <div className="mx-auto grid max-w-[1200px] items-center gap-16 px-5 pt-16 pb-20 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:pt-24 lg:pb-28">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-primary-subtle bg-primary-subtle px-3 py-1.5 text-[12px] font-semibold text-primary">
                <Sparkles size={13} />
                Premium CPA network · 4,800+ live offers
              </span>

              <h1 className="mt-6 text-[44px] leading-[1.04] font-semibold tracking-[-0.045em] text-fg sm:text-[58px] lg:text-[64px]">
                Earn More From
                <br />
                <span className="underline decoration-primary decoration-[6px] underline-offset-[10px]">
                  Every Click
                </span>
                .
              </h1>

              <p className="mt-7 max-w-[54ch] text-[15px] leading-7 text-muted sm:text-[16px]">
                Join 12,000+ publishers earning daily from 4,800+ premium CPA offers. No experience needed. Get
                paid in 24 hours.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href="/signup" className={primaryBtn}>
                  Start Earning — It's Free
                  <ArrowRight size={16} />
                </Link>
                <Link href="/network" className={secondaryBtn}>
                  Browse Offers
                </Link>
              </div>

              <ul className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-muted">
                {["Free to join", "No experience needed", "Paid in 24 hours"].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check size={14} className="text-primary" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <HeroVisual />
          </div>
        </section>

        {/* ── Offers ───────────────────────────────────────────────────── */}
        <OffersSection />

        {/* ── How it works ─────────────────────────────────────────────── */}
        <section className="border-y border-border bg-card">
          <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 lg:py-24">
            <div className="max-w-[52ch]">
              <p className="text-[12px] font-semibold tracking-[0.14em] text-primary uppercase">How it works</p>
              <h2 className="mt-3 text-[32px] leading-[1.1] font-semibold tracking-[-0.04em] text-fg sm:text-[40px]">
                From sign-up to payout in three steps
              </h2>
            </div>
            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step.title} className="rounded-2xl border border-border bg-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-primary-subtle text-primary">
                      <step.icon size={19} />
                    </span>
                    <span className="text-[13px] font-semibold text-primary">0{index + 1}</span>
                  </div>
                  <h3 className="mt-5 text-[16px] font-semibold text-fg">{step.title}</h3>
                  <p className="mt-2 text-[13.5px] leading-6 text-muted">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Two audiences ────────────────────────────────────────────── */}
        <section className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 lg:py-24">
          <div className="grid gap-6 lg:grid-cols-2">
            <article
              id="publishers"
              className="scroll-mt-24 rounded-3xl border border-border bg-card p-8 sm:p-10"
            >
              <span className="flex size-11 items-center justify-center rounded-xl bg-primary-subtle text-primary">
                <Globe size={20} />
              </span>
              <p className="mt-6 text-[12px] font-semibold tracking-[0.14em] text-primary uppercase">
                For publishers
              </p>
              <h2 className="mt-2 text-[28px] leading-[1.15] font-semibold tracking-[-0.035em] text-fg sm:text-[32px]">
                Turn your traffic into daily income
              </h2>
              <p className="mt-3 text-[14.5px] leading-6 text-muted">
                Whether you run a newsletter, a review site or paid social, there's a high-converting offer waiting
                for your audience.
              </p>
              <ul className="mt-6 space-y-3">
                {PUBLISHER_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-[14px] text-[334155]">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-primary">
                      <Check size={12} />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
              <Link href="/signup" className={`${primaryBtn} mt-8 w-full sm:w-auto`}>
                Start earning free
                <ArrowRight size={16} />
              </Link>
            </article>

            <article
              id="advertisers"
              className="scroll-mt-24 rounded-3xl border border-border bg-[#F8FAFC] p-8 sm:p-10"
            >
              <span className="flex size-11 items-center justify-center rounded-xl bg-white text-primary shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
                <ShieldCheck size={20} />
              </span>
              <p className="mt-6 text-[12px] font-semibold tracking-[0.14em] text-primary uppercase">
                For advertisers
              </p>
              <h2 className="mt-2 text-[28px] leading-[1.15] font-semibold tracking-[-0.035em] text-fg sm:text-[32px]">
                Performance you can measure, at scale
              </h2>
              <p className="mt-3 text-[14.5px] leading-6 text-muted">
                Launch a CPA campaign in minutes and only pay for results. Every publisher is vetted, every
                conversion is tracked.
              </p>
              <ul className="mt-6 space-y-3">
                {ADVERTISER_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-[14px] text-[334155]">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-white text-primary">
                      <Check size={12} />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
              <Link href="/signup" className={`${secondaryBtn} mt-8 w-full bg-white sm:w-auto`}>
                Launch a campaign
                <ArrowRight size={16} />
              </Link>
            </article>
          </div>
        </section>

        {/* ── Final CTA ────────────────────────────────────────────────── */}
        <section className="mx-auto max-w-[1200px] px-5 pb-20 sm:px-8 lg:pb-24">
          <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center sm:px-12 sm:py-16">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-primary-subtle/20"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-primary-subtle/10"
            />
            <h2 className="relative mx-auto max-w-[22ch] text-[32px] leading-[1.1] font-semibold tracking-[-0.04em] text-white sm:text-[44px]">
              Your next payout starts with one click.
            </h2>
            <p className="relative mx-auto mt-4 max-w-[52ch] text-[15px] leading-6 text-primary-subtle">
              Join 12,000+ publishers already earning with LeadXMedia. Free to join, paid in 24 hours.
            </p>
            <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                href="/signup"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-[15px] font-semibold text-primary hover:bg-primary-subtle"
              >
                Start Earning — It's Free
                <ArrowRight size={16} />
              </Link>
              <Link
                href="/network"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/30 px-6 text-[15px] font-semibold text-white hover:bg-white/10"
              >
                Browse Offers
              </Link>
            </div>
            <p className="relative mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12.5px] text-primary-subtle">
              <span className="inline-flex items-center gap-1.5">
                <Clock size={13} />
                24-hour payouts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Coins size={13} />
                No hidden fees
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck size={13} />
                Verified offers only
              </span>
            </p>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}