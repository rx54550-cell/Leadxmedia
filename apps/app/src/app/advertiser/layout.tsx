import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { ensureAdvertiserAccount, runAdvertiserMaintenance } from "@/server/advertiser";
import { AddFundsButton } from "./_components/add-funds";
import { AdvertiserNav } from "./_components/nav";
import { AdvertiserSignOut } from "./_components/sign-out";
import { buttonPrimary, money } from "./_components/ui";

export const metadata: Metadata = {
  title: { default: "Advertiser", template: "%s · LeadXMedia Advertiser" },
};

export const dynamic = "force-dynamic";

export default async function AdvertiserLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fadvertiser%2Fdashboard");
  const role = session.user.role ?? "PUBLISHER";
  if (role !== "ADVERTISER" && role !== "ADMIN") redirect("/dashboard");

  let account: Awaited<ReturnType<typeof ensureAdvertiserAccount>> | null = null;
  try {
    account = await runAdvertiserMaintenance(session.user.id);
  } catch (error) {
    console.error("[advertiser] layout maintenance failed", error);
    try {
      account = await ensureAdvertiserAccount(session.user.id);
    } catch {
      account = null;
    }
  }

  const name = session.user.name?.trim() || session.user.email || "Advertiser";
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "AD";
  const verified = Boolean(account?.domainVerifiedAt && account?.companyName);

  return (
    <div className="min-h-dvh bg-white text-[#0F2340] [font-family:var(--font-inter),Inter,system-ui,sans-serif]">
      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white">
        <div className="flex h-16 items-center gap-3 px-3 sm:px-5">
          <Link href="/advertiser/dashboard" className="flex shrink-0 items-center gap-2.5" aria-label="Advertiser dashboard">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F2340] text-[10px] font-bold tracking-[-0.04em] text-white">
              LX
            </span>
            <span className="leading-tight">
              <span className="block text-[14px] font-semibold tracking-[-0.02em] text-[#0F2340]">LeadXMedia</span>
              <span className="block text-[9px] font-semibold tracking-[0.14em] text-[#6B7280] uppercase">
                Advertiser
              </span>
            </span>
          </Link>

          <div className="ml-auto flex items-center gap-2">
            <div className="mr-1 hidden items-center gap-4 rounded-lg border border-[#E5E7EB] bg-[#FCFCFD] px-3 py-1.5 md:flex">
              <div>
                <p className="text-[9px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">Balance</p>
                <p className="text-[13px] font-semibold tabular-nums text-[#0F2340]">
                  {account ? money(account.balance) : "Unavailable"}
                </p>
              </div>
              <span className="h-7 w-px bg-[#E5E7EB]" />
              <div>
                <p className="text-[9px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">Escrow</p>
                <p className="text-[13px] font-semibold tabular-nums text-[#0F2340]">
                  {account ? money(account.escrow) : "Unavailable"}
                </p>
              </div>
            </div>

            <AddFundsButton />
            <Link href="/advertiser/campaigns/new" className={buttonPrimary}>
              Create Offer
            </Link>

            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[10px] font-bold text-[#2563EB] ring-1 ring-[#DBEAFE]"
              title={name}
              aria-label={name}
            >
              {initials}
            </span>
            <div className="hidden sm:block">
              <AdvertiserSignOut />
            </div>
          </div>
        </div>
      </header>

      <AdvertiserNav />
      <AdvertiserNav mobile />

      <div className="lg:pl-60">
        <main className="mx-auto w-full max-w-[1440px] px-3 py-5 pb-20 sm:px-5 lg:px-7 lg:py-7">
          {!verified && role === "ADVERTISER" ? (
            <div className="mb-5 flex flex-col gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[12px] leading-5 text-[#92400E] sm:flex-row sm:items-center sm:justify-between">
              <span>
                Company verification is required before an offer can go live. Add your website and verify the TXT
                record.
              </span>
              <Link href="/advertiser/settings" className="shrink-0 font-semibold text-[#92400E] underline underline-offset-2">
                Open settings
              </Link>
            </div>
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
