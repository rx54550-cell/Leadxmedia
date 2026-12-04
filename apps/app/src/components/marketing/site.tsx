import { ArrowRight, Menu } from "@leadxmedia/ui/icons-marketing";
import Link from "next/link";
import { CookieBanner } from "./cookie-banner";

/**
 * Shared marketing chrome (header + footer) for the public site.
 *
 * The homepage and the legal pages must look identical, so both render these
 * components. Colours are literal (not the dashboard's theme tokens) because the
 * public site is always white, whatever theme cookie the logged-in app set.
 */

export const NAV = [
  { href: "/network", label: "Offers" },
  { href: "/advertiser/signup", label: "Advertisers" },
  { href: "/#payouts", label: "Payouts" },
  { href: "/login", label: "Login" },
] as const;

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
      { href: "/contact", label: "Contact us" },
      { href: "/advertiser/signup", label: "Advertise with us" },
      { href: "/network", label: "Browse offers" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms of Service" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/cookies", label: "Cookie Policy" },
      { href: "/anti-fraud", label: "Anti-Fraud Policy" },
    ],
  },
] as const;

export function Wordmark() {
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

export function SiteHeader() {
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
            aria-label="Join LeadXMedia free"
            data-track="join-free"
            className="inline-flex h-10 items-center rounded-xl bg-[#1D4ED8] px-5 text-[13px] font-semibold text-white shadow-[0_8px_20px_-12px_rgba(29,78,216,0.9)] transition-colors hover:bg-[#1E40AF]"
          >
            Join Free
          </Link>

          <details className="relative md:hidden">
            <summary
              aria-label="Open navigation menu"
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

export function SiteFooter() {
  return (
    <>
      <footer className="border-t border-[#EEF2F7] bg-white">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.5fr_repeat(4,1fr)]">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" aria-label="LeadXMedia home">
              <Wordmark />
            </Link>
            <p className="mt-4 max-w-[34ch] text-[13px] leading-6 text-[#64748B]">
              A premium CPA network for publishers and advertisers who care about clean traffic, real
              payouts and same-day reporting.
            </p>
            <Link
              href="/signup"
              className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
            >
              Start earning today
              <ArrowRight size={14} />
            </Link>

            <div className="mt-6 space-y-1.5 text-[12.5px] text-[#64748B]">
              <p>
                Contact us:{" "}
                <a
                  href="mailto:support@leadxmedia.com"
                  className="font-medium text-[#0B1A33] hover:text-[#1D4ED8]"
                >
                  support@leadxmedia.com
                </a>
              </p>
              <p>
                Report fraud:{" "}
                <a
                  href="mailto:report@leadxmedia.com"
                  className="font-medium text-[#0B1A33] hover:text-[#1D4ED8]"
                >
                  report@leadxmedia.com
                </a>
              </p>
            </div>
          </div>

          {FOOTER_COLS.map((col) => (
            <div key={col.title}>
              <p className="text-[11px] font-semibold tracking-[0.08em] text-[#0B1A33] uppercase">
                {col.title}
              </p>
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
          <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-5 py-6 text-[12px] text-[#64748B] sm:px-8">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p>© 2026 LeadXMedia. All Rights Reserved.</p>
              <p className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-[#1D4ED8]" aria-hidden />
                Built for performance marketers
              </p>
            </div>
            <p className="flex items-center gap-1.5 text-[11.5px]">
              <span aria-hidden>🔒</span>
              We never ask for your password — not by email, chat or phone.
            </p>
          </div>
        </div>
      </footer>
      <CookieBanner />
    </>
  );
}
