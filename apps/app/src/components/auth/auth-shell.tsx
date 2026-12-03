import Link from "next/link";
import { Wordmark } from "@/components/marketing/site";
import { AuthProofPanel } from "./auth-proof-panel";

/**
 * Shared frame for the public signup and login pages. The headline sits above both columns so it
 * is the first thing seen on a phone; the proof panel comes before the form on mobile and beside
 * it on desktop. Colours are literal because these pages stay white even when the app theme is dark.
 */
export function AuthShell({
  children,
  switchLabel,
  switchHref,
  notice,
}: {
  children: React.ReactNode;
  switchLabel: string;
  switchHref: string;
  notice?: string | null;
}) {
  return (
    <div className="marketing min-h-dvh overflow-x-hidden bg-[#F7F9FC] text-[#0B1A33]">
      <header className="border-b border-[#EEF2F7] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="LeadXMedia home" className="shrink-0">
            <Wordmark />
          </Link>
          <Link
            href={switchHref}
            className="inline-flex h-9 items-center rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-[12.5px] font-semibold text-[#0B1A33] transition-colors hover:border-[#CBD5E1] hover:bg-[#F8FAFC]"
          >
            {switchLabel}
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1180px] px-4 pb-12 sm:px-6 sm:pb-16">
        <div className="mx-auto max-w-[820px] pt-8 text-center sm:pt-11">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1.5 text-[10px] font-semibold tracking-[0.12em] text-[#15803D] uppercase">
            <span className="size-1.5 rounded-full bg-[#22C55E]" aria-hidden />
            Free to join • No card needed
          </span>
          <h1 className="mt-4 text-[31px] leading-[1.06] font-semibold tracking-[-0.045em] text-balance text-[#0B1A33] sm:text-[42px] lg:text-[48px]">
            Your First Commission Is Closer Than You Think.
          </h1>
          <p className="mx-auto mt-3.5 max-w-[680px] text-[13.5px] leading-6 text-pretty text-[#475569] sm:mt-4 sm:text-[16px] sm:leading-7">
            Join Free. Pick an Offer. Share Your Link. Get Paid Weekly. No Card. No Experience
            Needed.
          </p>
        </div>

        {notice ? (
          <div
            role="status"
            className="mx-auto mt-5 flex max-w-[680px] items-center justify-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-center text-[12.5px] leading-5 font-semibold text-[#15803D] sm:mt-6"
          >
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#16A34A] text-[11px] text-white">
              ✓
            </span>
            {notice}
          </div>
        ) : null}

        <div className="mt-6 grid items-start gap-5 sm:mt-8 lg:grid-cols-[0.92fr_1.08fr] lg:gap-7">
          <AuthProofPanel />
          <div className="rounded-[24px] border border-[#E2E8F0] bg-white p-5 shadow-[0_28px_80px_-48px_rgba(11,26,51,0.45)] sm:p-7 lg:p-8">
            {children}
          </div>
        </div>
      </main>

      <footer className="border-t border-[#EEF2F7] bg-white">
        <div className="mx-auto flex max-w-[1180px] flex-col items-center justify-between gap-2 px-4 py-5 text-center text-[11px] text-[#94A3B8] sm:flex-row sm:px-6 sm:text-left">
          <p>© {new Date().getFullYear()} LeadXMedia. All rights reserved.</p>
          <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <Link href="/terms" className="hover:text-[#475569]">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-[#475569]">
              Privacy
            </Link>
            <Link href="/anti-fraud" className="hover:text-[#475569]">
              Anti-Fraud
            </Link>
            <span>18+ Only</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
