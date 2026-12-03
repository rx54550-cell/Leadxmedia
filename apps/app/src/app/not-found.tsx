import { ArrowRight } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/marketing/site";

export const metadata: Metadata = {
  title: "Page Not Found",
  description: "The page you are looking for does not exist. Go back to the LeadXMedia homepage.",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="marketing min-h-dvh bg-white">
      <SiteHeader />
      <main
        id="main"
        className="mx-auto flex max-w-[760px] flex-col items-center px-5 pt-20 pb-24 text-center sm:px-8 lg:pt-28"
      >
        <span className="inline-flex items-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-[#1D4ED8] uppercase">
          404
        </span>
        <h1 className="mt-6 text-[40px] leading-[1.05] font-semibold tracking-[-0.045em] text-[#0B1A33] sm:text-[56px]">
          Page Not Found
        </h1>
        <p className="mt-4 max-w-[480px] text-[15px] leading-7 text-[#475569]">
          The page you are looking for does not exist or has moved. Your next payout is still on
          Monday — head back home and keep earning.
        </p>
        <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-6 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#1E40AF]"
          >
            Go Home
            <ArrowRight size={16} aria-hidden />
          </Link>
          <Link
            href="/#offers"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-6 text-[13.5px] font-semibold text-[#0B1A33] transition-colors hover:bg-[#F8FAFC]"
          >
            Browse Offers
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
