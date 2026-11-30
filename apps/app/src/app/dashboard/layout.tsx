import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BottomNav, TopNav } from "@/components/dashboard/dashboard-nav";
import { DashboardSignOut } from "@/components/dashboard/sign-out";
import { getSession } from "@/server/auth";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · LeadXMedia" },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard");

  // Advertisers and publishers share this shell; the page below renders the role's workspace.
  const role = session.user.role ?? "PUBLISHER";
  const name = session.user.name?.trim() || session.user.email || "Publisher";
  const firstName = name.split(" ")[0] || name;
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <div className="min-h-dvh bg-white text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2" aria-label="LeadXMedia dashboard">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-[11px] font-bold tracking-[-0.06em] text-white">
              LX
            </span>
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#0F172A]">
              LeadX<span className="font-normal text-[#64748B]">Media</span>
            </span>
          </Link>

          <div className="ml-3 min-w-0 flex-1">
            <TopNav role={role} />
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <p className="max-w-[160px] truncate text-[12px] font-semibold text-[#0F172A]">{firstName}</p>
              <p className="text-[10px] font-semibold tracking-[0.08em] text-[#64748B] uppercase">
                {role === "ADVERTISER" ? "Advertiser" : role === "ADMIN" ? "Admin" : "Publisher"}
              </p>
            </div>
            <span
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EFF6FF] text-[11px] font-bold text-[#2563EB]"
              aria-hidden
            >
              {initials || "LX"}
            </span>
            <DashboardSignOut />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 pb-24 sm:px-6 md:pb-10 lg:py-8">{children}</main>

      <BottomNav role={role} />
    </div>
  );
}
