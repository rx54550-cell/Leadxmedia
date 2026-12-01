import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Check,
  Coins,
  CreditCard,
  Globe,
  Menu,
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
import { currentUser } from "@/server/context";

export const metadata: Metadata = {
  title: "LeadXMedia — Turn Your Traffic Into Real Revenue",
  description:
    "Join 48,000+ publishers worldwide. 2,400+ global CPA offers, $8.2M+ paid out, and weekly global payouts via Payoneer, Wise, Binance and PayPal.",
};

export const viewport: Viewport = { themeColor: "#FFFFFF" };

const NAV = [
  { href: "/network", label: "Offers" },
  { href: "/signup", label: "Advertisers" },
  { href: "/#payouts", label: "Payouts" },
  { href: "/login", label: "Login" },
] as const;

const NUMBERS = [
  { value: "$8.2M+", label: "Paid out to publishers" },
  { value: "48,000+", label: "Active publishers" },
  { value: "2,400+", label: "Global offers" },
  { value: "4.9/5", label: "Publisher rating" },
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
    title: "Highest EPC",
    body: "Same offer, higher payout than other networks.",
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

function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-[10px] bg-[#1D4ED8] text-[17px] font-bold text-white shadow-[0_6px_16px_-8px_rgba(29,78,216,0.9)]">
        L
      </span>
      <span className="text-[19px] font-semibold tracking-[-0.03em] text-[#0B1A33]">
        Lead<span className="text-[#1D4ED8]">XMedia</span>
      </span>
    </span>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#EEF2F7] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" aria-label="LeadXMedia home" className="shrink-0">
          <Wordmark />
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-[13.5px] font-medium text-[#475569] transition-colors hover:text-[#0B1A33]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/signup"
            className="inline-flex h-10 items-center rounded-xl bg-[#1D4ED8] px-5 text-[13px] font-semibold text-white shadow-[0_8px_20px_-12px_rgba(29,78,216,0.9)] transition-colors hover:bg-[#1E40AF]"
          >
            Join Free
          </Link>

          <details className="relative md:hidden">
            <summary
              aria-label="Open menu"
              className="flex size-10 cursor-pointer list-none items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0B1A33] hover:bg-[#F8FAFC] [&::-webkit-details-marker]:hidden"
            >
              <Menu size={18} />
            </summary>
            <div className="absolute top-12 right-0 z-50 w-56 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-[0_24px_50px_-24px_rgba(11,26,51,0.35)]">
              {NAV.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="block rounded-lg px-3 py-2.5 text-[13px] font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0B1A33]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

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
    <div className="relative overflow-hidden border-b border-[#1E40AF] bg-[#1D4ED8]">
      <div className="mx-auto flex h-9 max-w-[1200px] items-center gap-3 px-5 sm:px-8">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2 py-0.5 text-[9.5px] font-bold tracking-[0.12em] text-white uppercase">
          <span className="size-1.5 animate-pulse rounded-full bg-[#4ADE80]" aria-hidden />
          Live
        </span>
        <div className="relative min-w-0 flex-1 overflow-hidden">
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
            Live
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
            Trusted by 48,000+ publishers worldwide. $8.2M+ paid out. Weekly global payouts.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-7 text-[14px] font-semibold text-white shadow-[0_18px_36px_-18px_rgba(29,78,216,0.75)] transition-colors hover:bg-[#1E40AF]"
            >
              Start Earning Free
              <ArrowRight size={16} />
            </Link>
            <Link
              href="/network"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-7 text-[14px] font-semibold text-[#0B1A33] transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
            >
              Explore Offers
            </Link>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] font-medium text-[#64748B]">
            <span className="inline-flex items-center gap-1.5">
              <Check size={14} className="text-[#16A34A]" />
              Free to join
            </span>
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
            <p className="text-[26px] font-semibold tracking-[-0.03em] tabular-nums text-[#0B1A33] sm:text-[30px]">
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
                  <OfferIcon className="relative size-11 text-white" strokeWidth={1.6} />
                  <span className="absolute top-4 left-4 rounded-full bg-white/10 px-2.5 py-1 text-[9.5px] font-semibold tracking-[0.12em] text-white/75 uppercase backdrop-blur">
                    {offer.tag}
                  </span>
                  <span className="absolute top-4 right-4 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-semibold text-[#0B1A33] shadow-sm">
                    <span aria-hidden>{offer.flag}</span>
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
    body: "Choose from 2,400+ high-paying offers from USA, UK, CA, AU.",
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
              A live look at publishers getting paid this week.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#DCFCE7] bg-[#F0FDF4] px-3 py-1.5 text-[11px] font-semibold text-[#15803D]">
            <span className="size-1.5 rounded-full bg-[#22C55E]" />
            Verified payouts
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
    a: "Depends on your traffic. Top publishers earn $5,000+ per month.",
  },
] as const;

const ADVERTISER_STATS = [
  { value: "48,000+", label: "Active publishers" },
  { value: "190+", label: "Countries reached" },
  { value: "Real-time", label: "Conversion reporting" },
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
                Get high-quality traffic from 48,000+ publishers worldwide. Only pay for real
                results.
              </p>
              <Link
                href="/signup"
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
            Ready To Start Earning? Join 48,000+ Publishers Today
          </h2>
          <p className="relative mx-auto mt-4 max-w-[520px] text-[14px] leading-7 text-white/70">
            Free to join. Pick your offers, grab your links, and get paid every week.
          </p>
          <Link
            href="/signup"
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

const FOOTER_COLS = [
  {
    title: "Network",
    links: [
      { href: "/network", label: "Offers" },
      { href: "/#why", label: "Why LeadXMedia" },
      { href: "/#payouts", label: "Recent payouts" },
      { href: "/blog", label: "Blog" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/signup", label: "Create account" },
      { href: "/login", label: "Log in" },
      { href: "/partners", label: "Partner portal" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "mailto:hello@leadx.media", label: "Contact" },
      { href: "/network", label: "Browse offers" },
      { href: "/signup", label: "Advertise with us" },
    ],
  },
] as const;

function Footer() {
  return (
    <footer className="border-t border-[#EEF2F7] bg-white">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Link href="/" aria-label="LeadXMedia home">
            <Wordmark />
          </Link>
          <p className="mt-4 max-w-[34ch] text-[13px] leading-6 text-[#64748B]">
            A premium CPA network for publishers and advertisers who care about clean traffic, real payouts
            and same-day reporting.
          </p>
          <Link
            href="/signup"
            className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
          >
            Start earning today
            <ArrowRight size={14} />
          </Link>
        </div>
        {FOOTER_COLS.map((col) => (
          <div key={col.title}>
            <p className="text-[11px] font-semibold tracking-[0.08em] text-[#0B1A33] uppercase">{col.title}</p>
            <ul className="mt-4 space-y-2.5">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-[13px] text-[#64748B] hover:text-[#0B1A33]">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-[#EEF2F7]">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-5 py-6 text-[12px] text-[#94A3B8] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© 2026 LeadXMedia. All Rights Reserved.</p>
          <p className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-[#1D4ED8]" aria-hidden />
            Built for performance marketers
          </p>
        </div>
      </div>
    </footer>
  );
}

export default async function Home() {
  if (await currentUser()) redirect("/app");

  return (
    <div className="marketing min-h-dvh bg-white">
      <Header />
      <LiveTicker />
      <main>
        <Hero />
        <TrustBar />
        <Offers />
        <HowItWorks />
        <PayoutMethods />
        <WhyUs />
        <RecentPayouts />
        <Advertisers />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
