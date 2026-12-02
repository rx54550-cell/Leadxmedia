import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "./site";

/**
 * Shared shell for the public legal pages. Same white + navy design as the
 * homepage, so /terms and /privacy never look like a different website.
 */
export function LegalShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="marketing min-h-dvh bg-white">
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[860px] px-5 pt-14 pb-16 sm:px-8 lg:pt-20">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#1D4ED8] uppercase">Legal</p>
        <h1 className="mt-3 text-[32px] leading-[1.1] font-semibold tracking-[-0.04em] text-[#0B1A33] sm:text-[44px]">
          {title}
        </h1>
        <p className="mt-4 max-w-[62ch] text-[14.5px] leading-7 text-[#475569]">{intro}</p>
        <p className="mt-3 text-[12px] font-medium text-[#64748B]">Last Updated: December 2026</p>

        <div className="mt-10 space-y-9 border-t border-[#EEF2F7] pt-9">{children}</div>

        <div className="mt-12 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6">
          <p className="text-[14px] font-semibold text-[#0B1A33]">Questions about this page?</p>
          <p className="mt-1.5 text-[13px] leading-6 text-[#64748B]">
            Email{" "}
            <a
              href="mailto:support@leadxmedia.com"
              className="font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
            >
              support@leadxmedia.com
            </a>{" "}
            and a human will reply. To report abuse or fraudulent traffic, contact{" "}
            <a
              href="mailto:report@leadxmedia.com"
              className="font-semibold text-[#1D4ED8] hover:text-[#1E40AF]"
            >
              report@leadxmedia.com
            </a>
            .
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0B1A33] sm:text-[21px]">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-[14px] leading-7 text-[#475569]">{children}</div>
    </section>
  );
}

export function LegalList({ items }: { items: readonly ReactNode[] }) {
  return (
    <ul className="space-y-2 pl-1">
      {items.map((item, index) => (
        <li key={index} className="flex gap-2.5">
          <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-[#1D4ED8]" />
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ul>
  );
}
