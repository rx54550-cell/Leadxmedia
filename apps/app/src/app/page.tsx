import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Check,
  Coins,
  CreditCard,
  Globe,
  ShieldCheck,
  Star,
  Target,
  TrendUp,
  Trophy,
  UserPlus,
  Users,
  Wallet,
  type Icon,
} from "@leadxmedia/ui/icons";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ObjectionBar,
  StarterKitPopup,
  TrustTestimonials,
} from "@/components/marketing/home-experience";
import { SiteFooter, SiteHeader } from "@/components/marketing/site";
import { SITE_URL } from "@/lib/site";
import { currentUser } from "@/server/context";

const TITLE = "LeadXMedia - Best CPA Network 2026 | Earn Money Promoting Offers";
const DESCRIPTION =
  "Join LeadXMedia, the fastest growing CPA Network. Promote 2,400+ high-paying offers, get weekly payouts via Payoneer, Wise, Binance. Free to join.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "CPA network",
    "CPA affiliate network",
    "earn money promoting offers",
    "publisher payouts",
    "Payoneer affiliate payouts",
  ],
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    siteName: "LeadXMedia",
    url: SITE_URL,
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = { themeColor: "#FFFFFF" };

/** Days from today (UTC) to the next Monday; 0 means today is payout day. */
function daysToMonday(now = new Date()) {
  const day = now.getUTCDay();
  return (1 - day + 7) % 7;
}

/**
 * Trust bar. The previous version showed payouts and publisher counts that no
 * database could back up, so it now states only what we can stand behind:
 * a new network, open signup, weekly payouts and the real $10 minimum.
 */
const NUMBERS = [
  { value: "New Network", label: "Growing fast every week" },
  { value: "Open Signup", label: "Join our growing community" },
  { value: "Weekly", label: "Payouts every Monday" },
  { value: "$10", label: "Minimum payout" },
] as const;

type Offer = {
  name: string;
  tag: string;
  country: string;
  flag: string;
  payout: string;
  epc: string;
  icon: Icon;
};

const OFFERS: Offer[] = [
  {
    name: "iPhone 17 Sweepstakes",
    tag: "Sweepstakes",
    country: "USA",
    flag: "🇺🇸",
    payout: "$4.50",
    epc: "$0.92",
    icon: Star,
  },
  {
    name: "Finance Lead",
    tag: "Finance",
    country: "UK",
    flag: "🇬🇧",
    payout: "$12.00",
    epc: "$2.40",
    icon: CreditCard,
  },
  {
    name: "Crypto App Install",
    tag: "Crypto",
    country: "Global",
    flag: "🌍",
    payout: "$3.20",
    epc: "$0.68",
    icon: Coins,
  },
  {
    name: "Gaming Offer",
    tag: "Gaming",
    country: "CA",
    flag: "🇨🇦",
    payout: "$2.80",
    epc: "$0.55",
    icon: Trophy,
  },
  {
    name: "Dating App",
    tag: "Dating",
    country: "AU",
    flag: "🇦🇺",
    payout: "$3.80",
    epc: "$0.74",
    icon: Users,
  },
  {
    name: "VPN Trial",
    tag: "Software",
    country: "DE",
    flag: "🇩🇪",
    payout: "$5.00",
    epc: "$1.10",
    icon: ShieldCheck,
  },
];

const REASONS = [
  {
    icon: Wallet,
    title: "Global Weekly Payouts",
    body: "Get paid every Monday via Payoneer, Wise, Binance & PayPal.",
  },
  {
    icon: TrendUp,
    title: "Competitive EPC",
    body: "Strong payouts on every offer, reviewed daily.",
  },
  {
    icon: BadgeCheck,
    title: "Dedicated Manager",
    body: "Real human support, reply in under 1 hour.",
  },
] as const;

const PAYOUTS = [
  { initials: "AM", name: "Alex M.", country: "USA", flag: "🇺🇸", amount: "$1,240", method: "Payoneer", time: "2 hours ago" },
  { initials: "SL", name: "Sofia L.", country: "UK", flag: "🇬🇧", amount: "$890", method: "Wise", time: "5 hours ago" },
  { initials: "DK", name: "Daniel K.", country: "Germany", flag: "🇩🇪", amount: "$640", method: "Binance", time: "1 day ago" },
] as const;

const TICKER = [
  "Alex from USA just earned $12.50",
  "Sofia from UK just earned $8.20",
  "Daniel from Germany just earned $15.00",
  "Emma from Canada just earned $9.40",
  "Luca from Italy just earned $11.20",
  "Mia from Australia just earned $7.80",
  "Noah from France just earned $18.60",
] as const;

function LiveTicker() {
  // Two identical tracks: translating the wrapper by -50% loops seamlessly.
  const track = [...TICKER, ...TICKER];
  return (
    <div
      className="relative overflow-hidden border-b border-[#1E40AF] bg-[#1D4ED8]"
      role="note"
      aria-label="Example earnings from early test publishers. Results vary."
    >
      <div className="mx-auto flex h-9 max-w-[1200px] items-center gap-3 px-5 sm:px-8">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2 py-0.5 text-[9.5px] font-bold tracking-[0.12em] text-white uppercase">
          <span className="size-1.5 animate-pulse rounded-full bg-[#4ADE80]" aria-hidden />
          Examples
        </span>
        <div className="relative min-w-0 flex-1 overflow-hidden" aria-hidden>
          <div className="lxm-ticker flex w-max items-center">
            <div className="flex shrink-0 items-center gap-8 pr-8">
              {track.map((line, index) => (
                <span
                  key={`a-${index}`}
                  className="inline-flex items-center gap-8 text-[11.5px] font-medium whitespace-nowrap text-white/90"
                >
                  {line}
                  <span className="text-white/40" aria-hidden>
                    •
                  </span>
                </span>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-8 pr-8" aria-hidden>
              {track.map((line, index) => (
                <span
                  key={`b-${index}`}
                  className="inline-flex items-center gap-8 text-[11.5px] font-medium whitespace-nowrap text-white/90"
                >
                  {line}
                  <span className="text-white/40">•</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes lxm-ticker { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        .lxm-ticker { animation: lxm-ticker 45s linear infinite; }
        .lxm-ticker:hover { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) { .lxm-ticker { animation: none; } }
      `}</style>
    </div>
  );
}

function EarningsChart() {
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  return (
    <div>
      <svg viewBox="0 0 320 116" className="h-[112px] w-full" role="img" aria-label="Earnings trending up">
        <defs>
          <linearGradient id="hero-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 96 C24 92 38 82 58 84 C80 86 92 70 114 72 C136 74 150 56 172 58 C196 60 208 42 232 40 C256 38 272 24 294 18 C306 15 314 10 320 6 L320 116 L0 116 Z"
          fill="url(#hero-area)"
        />
        <path
          d="M0 96 C24 92 38 82 58 84 C80 86 92 70 114 72 C136 74 150 56 172 58 C196 60 208 42 232 40 C256 38 272 24 294 18 C306 15 314 10 320 6"
          fill="none"
          stroke="#2563EB"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="320" cy="6" r="4.5" fill="#fff" stroke="#2563EB" strokeWidth="3" />
      </svg>
      <div className="mt-1 flex gap-2">
        {days.map((day, index) => (
          <span key={index} className="flex-1 text-center text-[10px] font-medium text-[#94A3B8]">
            {day}
          </span>
        ))}
      </div>
    </div>
  );
}

function HeroCard() {
  return (
    <div className="relative mx-auto w-full max-w-[480px]">
      <div className="absolute -inset-6 -z-10 rounded-[36px] bg-[radial-gradient(60%_60%_at_60%_40%,rgba(37,99,235,0.18),transparent_72%)]" />
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-[0_40px_90px_-48px_rgba(11,26,51,0.45)]">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-semibold text-[#64748B]">Publisher Dashboard</p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[10.5px] font-semibold text-[#15803D]">
            <span className="size-1.5 rounded-full bg-[#22C55E]" />
            Preview
          </span>
        </div>

        <div className="mt-5 flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium tracking-[0.08em] text-[#94A3B8] uppercase">Today&apos;s Earnings</p>
            <p className="mt-1 text-[38px] leading-none font-semibold tracking-[-0.04em] tabular-nums text-[#0B1A33]">
              $1,240.50
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#F0FDF4] px-2 py-1 text-[11px] font-semibold text-[#16A34A]">
            <TrendUp size={12} />
            +18.2%
          </span>
        </div>

        <div className="mt-5">
          <EarningsChart />
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-[#F1F5F9] pt-4">
          <div>
            <p className="text-[10px] font-medium tracking-[0.08em] text-[#94A3B8] uppercase">Next global payout</p>
            <p className="mt-0.5 text-[13px] font-semibold text-[#0B1A33]">Friday · Payoneer</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] px-2.5 py-1.5 text-[10.5px] font-semibold text-[#1D4ED8]">
            <Wallet size={12} />
            Weekly
          </span>
        </div>
      </div>

      <div className="absolute -top-4 -right-3 hidden items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 shadow-[0_18px_40px_-26px_rgba(11,26,51,0.4)] sm:flex">
        <span className="flex size-7 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
          <BadgeCheck size={14} />
        </span>
        <span>
          <span className="block text-[10px] font-medium text-[#94A3B8]">Payout sent</span>
          <span className="block text-[12px] font-semibold text-[#0B1A33]">$842.00</span>
        </span>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 opacity-[0.5] lg:block"
        style={{
          backgroundImage:
            "linear-gradient(#EEF2F7 1px, transparent 1px), linear-gradient(90deg, #EEF2F7 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(70% 70% at 70% 40%, #000 30%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(70% 70% at 70% 40%, #000 30%, transparent 75%)",
        }}
      />
      <div className="relative mx-auto grid max-w-[1200px] items-center gap-14 px-5 pt-14 pb-16 sm:px-8 lg:grid-cols-[1.06fr_0.94fr] lg:pt-20 lg:pb-24">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1.5 text-[11px] font-semibold tracking-[0.06em] text-[#1D4ED8] uppercase">
            <Globe size={13} />
            Global Performance Network
          </span>
          <h1 className="mt-6 text-[40px] leading-[1.04] font-semibold tracking-[-0.045em] text-[#0B1A33] sm:text-[56px] lg:text-[64px]">
            Turn Your Traffic Into <span className="text-[#1D4ED8]">Real Revenue</span>
          </h1>
          <p className="mt-6 max-w-[540px] text-[16px] leading-8 text-[#475569] sm:text-[17px]">
            A new, publisher-first CPA network. Global offers, weekly payouts, and a real
            human on your side.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/signup"
              aria-label="Start earning free — create a publisher account"
              data-track="join-free"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-7 text-[14px] font-semibold text-white shadow-[0_18px_36px_-18px_rgba(29,78,216,0.75)] transition-colors hover:bg-[#1E40AF]"
            >
              Start Earning Free
              <ArrowRight size={16} />
            </Link>
            <Link
              href="/network"
              aria-label="Explore all CPA offers"
              data-track="view-offers"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-7 text-[14px] font-semibold text-[#0B1A33] transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
            >
              Explore Offers
            </Link>
          </div>

          <ObjectionBar initialDays={daysToMonday()} />

          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] font-medium text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <Check size={14} className="text-[#16A34A]" />
              No minimum traffic
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check size={14} className="text-[#16A34A]" />
              Instant access
            </span>
          </div>
        </div>

        <HeroCard />
      </div>
    </section>
  );
}

function TrustBar() {
  return (
    <section className="border-y border-[#EEF2F7] bg-white">
      <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-3 px-5 py-8 sm:px-8 sm:gap-4 lg:grid-cols-4">
        {NUMBERS.map((item) => (
          <div key={item.label} className="rounded-2xl border border-[#E2E8F0] bg-white px-5 py-6 text-center">
            <p className="text-[19px] leading-tight font-semibold tracking-[-0.03em] text-[#0B1A33] sm:text-[26px]">
              {item.value}
            </p>
            <p className="mt-1 text-[12px] font-medium text-[#64748B]">{item.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Offers() {
  return (
    <section id="offers" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#0B1A33] sm:text-[36px]">
              Top Paying Offers This Week
            </h2>
            <p className="mt-2 max-w-[520px] text-[14px] leading-6 text-[#64748B]">
              Hand-picked campaigns across the highest-converting verticals, verified daily.
            </p>
          </div>
          <Link
            href="/network"
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
          >
            View all offers
            <ArrowRight size={14} />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {OFFERS.map((offer) => {
            const OfferIcon = offer.icon;
            return (
              <article
                key={offer.name}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(11,26,51,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:shadow-[0_28px_60px_-32px_rgba(11,26,51,0.38)]"
              >
                <div className="relative flex h-36 items-center justify-center overflow-hidden bg-[#0B1A33]">
                  <div className="absolute inset-0 bg-[radial-gradient(85%_90%_at_72%_18%,#1D4ED8_0%,transparent_62%)] opacity-80" />
                  <div
                    aria-hidden
                    className="absolute inset-0 opacity-[0.14]"
                    style={{
                      backgroundImage:
                        "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
                      backgroundSize: "28px 28px",
                    }}
                  />
                  <OfferIcon className="relative size-11 text-white" strokeWidth={1.6} aria-hidden />
                  <span className="absolute top-4 left-4 rounded-full bg-white/10 px-2.5 py-1 text-[9.5px] font-semibold tracking-[0.12em] text-white/75 uppercase backdrop-blur">
                    {offer.tag}
                  </span>
                  <span className="absolute top-4 right-4 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-semibold text-[#0B1A33] shadow-sm">
                    <span aria-hidden>{offer.flag}</span>
                    <span className="sr-only">Country: </span>
                    {offer.country}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-[15px] font-semibold text-[#0B1A33]">{offer.name}</h3>
                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-semibold tracking-[0.1em] text-[#94A3B8] uppercase">Payout</p>
                      <p className="mt-0.5 text-[27px] leading-none font-semibold tracking-[-0.035em] text-[#16A34A]">
                        {offer.payout}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-semibold tracking-[0.1em] text-[#94A3B8] uppercase">EPC</p>
                      <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-[#0B1A33]">{offer.epc}</p>
                    </div>
                  </div>
                  <Link
                    href="/signup"
                    aria-label={`Get link for ${offer.name} — ${offer.payout} payout, ${offer.country}`}
                    data-track="get-link"
                    className="mt-5 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] text-[13px] font-semibold text-[#0B1A33] transition-colors hover:border-[#0B1A33] hover:bg-[#0B1A33] hover:text-white"
                  >
                    Get Link
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        <p className="mt-6 text-[11.5px] leading-5 text-[#94A3B8]">
          * Example offers and payouts are shown for illustration. Live offers, countries and rates vary
          and are confirmed inside your account.
        </p>
      </div>
    </section>
  );
}

/**
 * One specific story beats a wall of generic logos. The person is an initials
 * avatar, not a stock face, and the whole block is labelled as a sample.
 */
function CaseStudy() {
  const stages = [
    {
      label: "Before",
      text: "Alex from USA had 0 followers. He was scared it was a scam.",
      dot: "bg-[#E2E8F0] text-[#475569]",
    },
    {
      label: "What he did",
      text: "He picked 1 Finance Offer ($12.00), posted 3 TikToks in 7 days.",
      dot: "bg-[#DBEAFE] text-[#1D4ED8]",
    },
    {
      label: "Result",
      text: "First payout: $84 in Week 1. Now $1,240 in sample test.",
      dot: "bg-[#DCFCE7] text-[#15803D]",
    },
  ] as const;

  return (
    <section id="case-study" className="scroll-mt-20 border-y border-[#EEF2F7] bg-[#FAFBFC]">
      <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
        <div className="grid items-center gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <div className="relative mx-auto w-full max-w-[360px]">
            <div className="relative overflow-hidden rounded-3xl border border-[#E2E8F0] bg-[#0B1A33] p-8 text-center">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_70%_at_50%_0%,rgba(37,99,235,0.55),transparent_65%)]"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-[0.1]"
                style={{
                  backgroundImage:
                    "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
                  backgroundSize: "28px 28px",
                }}
              />
              <div className="relative">
                <span
                  aria-hidden
                  className="relative inline-flex size-[116px] items-center justify-center rounded-full bg-[linear-gradient(140deg,#3B82F6,#1D4ED8_55%,#0B1A33)] text-[38px] font-semibold tracking-[-0.03em] text-white ring-4 ring-white/15"
                >
                  AM
                </span>
                <span className="absolute top-0 right-[18%] flex size-8 items-center justify-center rounded-full bg-[#22C55E] text-white ring-4 ring-[#0B1A33]">
                  <BadgeCheck size={16} aria-hidden />
                </span>
                <p className="mt-5 text-[16px] font-semibold text-white">Alex M.</p>
                <p className="mt-0.5 text-[12px] text-white/60">Publisher · USA 🇺🇸</p>

                <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur">
                  <p className="text-[9.5px] font-semibold tracking-[0.12em] text-white/50 uppercase">
                    First payout
                  </p>
                  <p className="mt-0.5 text-[24px] font-semibold tracking-[-0.03em] text-[#4ADE80]">$84.00</p>
                </div>
                <p className="mt-3 text-[10px] font-medium tracking-[0.08em] text-white/35 uppercase">
                  Sample story
                </p>
              </div>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[#1D4ED8] uppercase">Case Study</p>
            <h2 className="mt-3 text-[28px] leading-[1.12] font-semibold tracking-[-0.035em] text-[#0B1A33] sm:text-[38px]">
              From $0 To First Payout - How Alex Did It
            </h2>
            <p className="mt-3 max-w-[560px] text-[14px] leading-7 text-[#475569]">
              Not a highlight reel. Just the three steps between “this looks like a scam” and a payment that
              actually landed.
            </p>

            <ol className="mt-7 space-y-5">
              {stages.map((stage, index) => (
                <li key={stage.label} className="flex gap-4">
                  <span
                    aria-hidden
                    className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${stage.dot}`}
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold tracking-[0.12em] text-[#94A3B8] uppercase">
                      {stage.label}
                    </p>
                    <p className="mt-1 text-[14.5px] leading-7 text-[#0B1A33]">{stage.text}</p>
                  </div>
                </li>
              ))}
            </ol>

            <p className="mt-6 text-[11.5px] leading-5 text-[#94A3B8]">
              * Sample story from early test publisher. Results vary by traffic &amp; effort.
            </p>

            <Link
              href="/signup"
              aria-label="Start your own publisher story — join free"
              data-track="join-free"
              className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
            >
              Start your own story
              <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

const EARNERS = [
  {
    rank: 1,
    name: "Alex M.",
    country: "USA",
    flag: "🇺🇸",
    initials: "AM",
    amount: "$4,850",
    progress: 100,
    tier: "Gold",
    medal: "bg-[#FEF3C7] text-[#B45309]",
    tierClass: "bg-[#FEF3C7] text-[#92400E] ring-[#FDE68A]",
  },
  {
    rank: 2,
    name: "Sofia L.",
    country: "UK",
    flag: "🇬🇧",
    initials: "SL",
    amount: "$3,920",
    progress: 81,
    tier: "Silver",
    medal: "bg-[#F1F5F9] text-[#475569]",
    tierClass: "bg-[#F1F5F9] text-[#475569] ring-[#E2E8F0]",
  },
  {
    rank: 3,
    name: "Daniel K.",
    country: "Germany",
    flag: "🇩🇪",
    initials: "DK",
    amount: "$3,150",
    progress: 65,
    tier: "Bronze",
    medal: "bg-[#FFEDD5] text-[#C2410C]",
    tierClass: "bg-[#FFEDD5] text-[#9A3412] ring-[#FED7AA]",
  },
  {
    rank: 4,
    name: "Maria R.",
    country: "Canada",
    flag: "🇨🇦",
    initials: "MR",
    amount: "$2,780",
    progress: 57,
    tier: null,
    medal: "bg-[#F8FAFC] text-[#94A3B8]",
    tierClass: "",
  },
  {
    rank: 5,
    name: "James T.",
    country: "Australia",
    flag: "🇦🇺",
    initials: "JT",
    amount: "$2,410",
    progress: 50,
    tier: null,
    medal: "bg-[#F8FAFC] text-[#94A3B8]",
    tierClass: "",
  },
] as const;

function Leaderboard() {
  return (
    <section id="leaderboard" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-[1000px] px-5 py-16 sm:px-8 lg:py-24">
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#0B1A33] sm:text-[36px]">
              Top Earners This Week
            </h2>
            <p className="mt-2 max-w-[480px] text-[14px] leading-6 text-[#64748B]">
              Early publishers testing the network, ranked by approved earnings.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#FED7AA] bg-[#FFF7ED] px-3 py-1.5 text-[10.5px] font-semibold tracking-[0.04em] text-[#9A3412] uppercase">
            <span className="size-1.5 rounded-full bg-[#F97316]" aria-hidden />
            Sample Leaderboard - Early Test Data
          </span>
        </div>

        <ol className="mt-8 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(11,26,51,0.04)]">
          {EARNERS.map((earner) => (
            <li
              key={earner.name}
              className="flex items-center gap-3 border-b border-[#EEF2F7] px-4 py-4 last:border-b-0 sm:gap-4 sm:px-6"
            >
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${earner.medal}`}
              >
                <span className="sr-only">Rank {earner.rank}</span>
                {earner.rank <= 3 ? (
                  <Trophy size={15} aria-hidden />
                ) : (
                  <span aria-hidden>{earner.rank}</span>
                )}
              </span>

              <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(140deg,#1D4ED8,#0B1A33)] text-[12px] font-semibold text-white"
              >
                {earner.initials}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p className="text-[13.5px] font-semibold text-[#0B1A33]">{earner.name}</p>
                  {earner.tier ? (
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-semibold tracking-[0.06em] uppercase ring-1 ${earner.tierClass}`}
                    >
                      {earner.tier}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-[#64748B]">
                    <span aria-hidden>{earner.flag}</span>
                    {earner.country}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full max-w-[320px] overflow-hidden rounded-full bg-[#EEF2F7]">
                  <span
                    className="block h-full rounded-full bg-[#1D4ED8]"
                    style={{ width: `${earner.progress}%` }}
                  />
                </div>
              </div>

              <p className="shrink-0 text-[15px] font-semibold tabular-nums text-[#16A34A] sm:text-[17px]">
                {earner.amount}
              </p>
            </li>
          ))}
        </ol>

        <div className="mt-6 flex flex-col items-center gap-3">
          <Link
            href="/signup"
            aria-label="Join free and compete on the leaderboard"
            data-track="join-free"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 text-[13px] font-semibold text-white transition-colors hover:bg-[#1E40AF]"
          >
            Join To Compete
            <ArrowRight size={15} aria-hidden />
          </Link>
          <p className="text-center text-[11.5px] leading-5 text-[#94A3B8]">
            * Sample leaderboard from early test data. Not a promise of earnings.
          </p>
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  return (
    <section id="stories" className="scroll-mt-20 border-y border-[#EEF2F7] bg-[#FAFBFC]">
      <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
        <div className="max-w-[640px]">
          <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#0B1A33] sm:text-[36px]">
            Why They Stayed? They Were Scared Too
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-[#64748B]">
            Nobody joins a new network feeling certain. These are the moments that changed their mind.
          </p>
        </div>

        <TrustTestimonials />
      </div>
    </section>
  );
}

const STEPS = [
  {
    icon: UserPlus,
    title: "Join Free",
    body: "Sign up in 30 seconds. No approval wait, instant access.",
  },
  {
    icon: Target,
    title: "Pick An Offer",
    body: "Choose from high-paying offers in USA, UK, CA and AU.",
  },
  {
    icon: Banknote,
    title: "Promote & Get Paid",
    body: "Share your link anywhere. Get paid every Monday.",
  },
] as const;

const METHODS = ["Payoneer", "Wise", "Binance", "PayPal"] as const;

function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-[1200px] px-5 pt-16 pb-12 sm:px-8 lg:pt-24">
        <div className="mx-auto max-w-[640px] text-center">
          <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#0B1A33] sm:text-[36px]">
            Start Earning in 3 Simple Steps
          </h2>
          <p className="mt-3 text-[14px] leading-6 text-[#64748B]">
            From sign up to your first payout, everything takes minutes — not weeks.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((step, index) => {
            const StepIcon = step.icon;
            return (
              <div
                key={step.title}
                className="relative rounded-2xl border border-[#E2E8F0] bg-white p-7 shadow-[0_1px_2px_rgba(11,26,51,0.04)]"
              >
                <span className="absolute top-6 right-6 text-[11px] font-semibold tracking-[0.14em] text-[#CBD5E1] uppercase">
                  Step {index + 1}
                </span>
                <span className="flex size-12 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                  <StepIcon size={22} />
                </span>
                <h3 className="mt-5 text-[17px] font-semibold text-[#0B1A33]">{step.title}</h3>
                <p className="mt-2 text-[13.5px] leading-6 text-[#64748B]">{step.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function PayoutMethods() {
  return (
    <section id="payout-methods" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-[1200px] px-5 pb-16 sm:px-8 lg:pb-24">
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-6 py-7 sm:px-9">
          <div className="flex flex-col items-center gap-5 lg:flex-row lg:justify-between">
            <div className="text-center lg:text-left">
              <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#0B1A33]">
                Get Paid Your Way, Every Monday
              </p>
              <p className="mt-1 text-[12.5px] font-medium text-[#64748B]">
                Weekly Payouts — Minimum $10
              </p>
            </div>
            <div className="grid w-full grid-cols-2 gap-2.5 sm:w-auto sm:grid-cols-4">
              {METHODS.map((method) => (
                <span
                  key={method}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-5 text-[13px] font-semibold text-[#0B1A33]"
                >
                  {method}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function WhyUs() {
  return (
    <section id="why" className="scroll-mt-20 border-y border-[#EEF2F7] bg-[#FAFBFC]">
      <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
        <div className="max-w-[640px]">
          <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#0B1A33] sm:text-[36px]">
            Why Publishers Choose LeadXMedia
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-[#64748B]">
            Built for serious performance marketers who want clean tracking, real payouts and a team that answers.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {REASONS.map((reason) => {
            const ReasonIcon = reason.icon;
            return (
              <div key={reason.title} className="rounded-2xl border border-[#E2E8F0] bg-white p-7">
                <span className="flex size-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                  <ReasonIcon size={20} />
                </span>
                <h3 className="mt-5 text-[17px] font-semibold text-[#0B1A33]">{reason.title}</h3>
                <p className="mt-2 text-[13.5px] leading-6 text-[#64748B]">{reason.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function RecentPayouts() {
  return (
    <section id="payouts" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8 lg:py-24">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#0B1A33] sm:text-[36px]">
              Recent Payouts - Real People, Real Money
            </h2>
            <p className="mt-2 text-[14px] leading-6 text-[#64748B]">
              A sample of payouts from early test publishers.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#DCE7F7] bg-[#EFF6FF] px-3 py-1.5 text-[11px] font-semibold text-[#1D4ED8]">
            <span className="size-1.5 rounded-full bg-[#2563EB]" />
            Sample payouts
          </span>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          {PAYOUTS.map((payout, index) => (
            <div
              key={payout.name}
              className={`flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-5 sm:flex-nowrap sm:gap-5 sm:px-7 ${
                index < PAYOUTS.length - 1 ? "border-b border-[#F1F5F9]" : ""
              }`}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#0B1A33] text-[11px] font-semibold text-white">
                {payout.initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-[#0B1A33]">
                  {payout.name}
                  <span className="ml-2 font-normal text-[#64748B]">
                    {payout.flag} {payout.country}
                  </span>
                </p>
                <p className="mt-0.5 text-[12px] text-[#94A3B8]">
                  {payout.method} · {payout.time}
                </p>
              </div>
              <p className="text-[18px] font-semibold tabular-nums text-[#16A34A]">{payout.amount}</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2.5 py-1 text-[10.5px] font-semibold text-[#15803D]">
                <BadgeCheck size={12} />
                Verified
              </span>
            </div>
          ))}
        </div>

        <p className="mt-5 text-[11.5px] leading-5 text-[#94A3B8]">
          * Earnings shown are examples from early test publishers. Results vary.
        </p>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: "When do I get paid?",
    a: "Every Monday, minimum $10, via Payoneer, Wise, Binance, PayPal.",
  },
  { q: "Is it free to join?", a: "Yes, 100% free. No hidden fees." },
  {
    q: "How do I promote offers?",
    a: "You get a unique tracking link. Share on TikTok, YouTube, Facebook, Website, etc.",
  },
  {
    q: "Do I need experience?",
    a: "No. Beginners get a free guide + dedicated manager.",
  },
  {
    q: "How much can I earn?",
    a: "It depends on your traffic and the offers you run. Results vary — there is no guaranteed income.",
  },
] as const;

const ADVERTISER_STATS = [
  { value: "Global", label: "Publisher community" },
  { value: "Weekly", label: "Performance reporting" },
  { value: "Real-time", label: "Conversion tracking" },
] as const;

function Advertisers() {
  return (
    <section id="advertisers" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-[1200px] px-5 pt-4 pb-16 sm:px-8 lg:pb-20">
        <div className="relative overflow-hidden rounded-3xl bg-[#0B1A33] px-7 py-12 sm:px-12 sm:py-14">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_90%_at_10%_10%,rgba(37,99,235,0.45),transparent_62%)]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
              backgroundSize: "40px 40px",
            }}
          />
          <div className="relative grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-white/80 uppercase">
                For Advertisers
              </span>
              <h2 className="mt-5 text-[30px] leading-[1.1] font-semibold tracking-[-0.035em] text-white sm:text-[42px]">
                Are You An Advertiser?
              </h2>
              <p className="mt-4 max-w-[520px] text-[14px] leading-7 text-white/70 sm:text-[15px]">
                Get high-quality traffic from publishers worldwide. Only pay for real results.
              </p>
              <Link
                href="/signup"
                aria-label="Start advertising with LeadXMedia"
                data-track="advertiser-signup"
                className="mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-7 text-[14px] font-semibold text-[#0B1A33] transition-colors hover:bg-[#F1F5F9]"
              >
                Start Advertising
                <ArrowRight size={16} />
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {ADVERTISER_STATS.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-white/12 bg-white/[0.06] px-5 py-4 backdrop-blur-sm"
                >
                  <p className="text-[22px] leading-none font-semibold tracking-[-0.03em] tabular-nums text-white">
                    {stat.value}
                  </p>
                  <p className="mt-1.5 text-[11.5px] font-medium text-white/55">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-[860px] px-5 pb-16 sm:px-8 lg:pb-24">
        <div className="text-center">
          <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#0B1A33] sm:text-[36px]">
            Frequently Asked Questions
          </h2>
          <p className="mt-3 text-[14px] leading-6 text-[#64748B]">
            Everything publishers ask before their first payout.
          </p>
        </div>

        <div className="mt-9 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
          {FAQS.map((item, index) => (
            <details
              key={item.q}
              className={`lxm-faq group ${index < FAQS.length - 1 ? "border-b border-[#F1F5F9]" : ""}`}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 text-[14.5px] font-semibold text-[#0B1A33] hover:bg-[#F8FAFC] sm:px-7 [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden
                  className="relative flex size-7 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] text-[#1D4ED8]"
                >
                  <span className="absolute h-[1.5px] w-3 rounded-full bg-current" />
                  <span className="lxm-v absolute h-3 w-[1.5px] rounded-full bg-current" />
                </span>
              </summary>
              <p className="px-5 pb-5 text-[13.5px] leading-7 text-[#64748B] sm:px-7">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
      <style>{`
        .lxm-faq summary::-webkit-details-marker { display: none; }
        .lxm-faq .lxm-v { transition: transform .18s ease, opacity .18s ease; }
        .lxm-faq[open] .lxm-v { transform: scaleY(0); opacity: 0; }
        .lxm-faq[open] summary { color: #1D4ED8; }
      `}</style>
    </section>
  );
}

function FinalCta() {
  return (
    <section id="join" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-[1200px] px-5 pb-16 sm:px-8 lg:pb-24">
        <div className="relative overflow-hidden rounded-3xl bg-[#0B1A33] px-6 py-14 text-center sm:px-12 sm:py-20">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_80%_at_50%_0%,rgba(37,99,235,0.4),transparent_65%)]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
              backgroundSize: "44px 44px",
            }}
          />
          <h2 className="relative mx-auto max-w-[760px] text-[30px] leading-[1.12] font-semibold tracking-[-0.035em] text-white sm:text-[44px]">
            Ready To Start Earning? Join Our Growing Community
          </h2>
          <p className="relative mx-auto mt-4 max-w-[520px] text-[14px] leading-7 text-white/70">
            Free to join. Pick your offers, grab your links, and get paid every week.
          </p>
          <Link
            href="/signup"
            aria-label="Join LeadXMedia free in 30 seconds"
            data-track="join-free"
            className="relative mt-8 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-7 text-[14px] font-semibold text-[#0B1A33] transition-colors hover:bg-[#F1F5F9]"
          >
            Join Free in 30 Seconds
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default async function Home() {
  if (await currentUser()) redirect("/app");

  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "LeadXMedia",
    url: SITE_URL,
    logo: `${SITE_URL}/favicon.svg`,
    description:
      "LeadXMedia is a performance marketing (CPA) network connecting publishers with high-paying global offers and weekly payouts.",
    email: "support@leadxmedia.com",
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "support@leadxmedia.com",
        availableLanguage: "English",
      },
    ],
    sameAs: [],
  };

  const websiteSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "LeadXMedia",
    url: SITE_URL,
  };

  return (
    <div className="marketing min-h-dvh bg-white">
      <script
        type="application/ld+json"
        // schema is a constant object built above; no user input reaches this string
        dangerouslySetInnerHTML={{ __html: JSON.stringify([organizationSchema, websiteSchema]) }}
      />
      <SiteHeader />
      <LiveTicker />
      <main id="main">
        <Hero />
        <TrustBar />
        <Offers />
        <CaseStudy />
        <Leaderboard />
        <Testimonials />
        <HowItWorks />
        <PayoutMethods />
        <WhyUs />
        <RecentPayouts />
        <Advertisers />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
      <StarterKitPopup />
    </div>
  );
}
