import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/marketing/site";
import { CONTACT_EMAIL, FRAUD_EMAIL, SITE_URL } from "@/lib/site";
import { ContactForm } from "./form";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Talk to the LeadXMedia team about publishing, advertising, payouts or fraud. Real humans reply, usually within one business day.",
  alternates: { canonical: `${SITE_URL}/contact` },
  openGraph: { title: "Contact Us · LeadXMedia", url: `${SITE_URL}/contact` },
};

export default function ContactPage() {
  return (
    <div className="marketing min-h-dvh bg-white">
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[1000px] px-5 pt-14 pb-16 sm:px-8 lg:pt-20">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#1D4ED8] uppercase">Contact</p>
        <h1 className="mt-3 text-[32px] leading-[1.1] font-semibold tracking-[-0.04em] text-[#0B1A33] sm:text-[44px]">
          Talk to a real human
        </h1>
        <p className="mt-4 max-w-[58ch] text-[14.5px] leading-7 text-[#475569]">
          Questions about an offer, a payout or your account? Send us a message and a member of the team will
          reply, usually within one business day.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-[#CBD5E1]"
          >
            <p className="text-[11px] font-semibold tracking-[0.1em] text-[#94A3B8] uppercase">Support</p>
            <p className="mt-1.5 text-[14.5px] font-semibold text-[#0B1A33]">{CONTACT_EMAIL}</p>
            <p className="mt-1 text-[12.5px] text-[#64748B]">
              Accounts, offers, payouts and general questions.
            </p>
          </a>
          <a
            href={`mailto:${FRAUD_EMAIL}`}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-[#CBD5E1]"
          >
            <p className="text-[11px] font-semibold tracking-[0.1em] text-[#94A3B8] uppercase">
              Report fraud
            </p>
            <p className="mt-1.5 text-[14.5px] font-semibold text-[#0B1A33]">{FRAUD_EMAIL}</p>
            <p className="mt-1 text-[12.5px] text-[#64748B]">
              Bots, fake clicks and suspicious traffic. Treated confidentially.
            </p>
          </a>
        </div>

        <div className="mt-8">
          <ContactForm />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
