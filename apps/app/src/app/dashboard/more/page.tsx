import { ArrowRight, Coins, Link2, Settings2, Wallet } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DashboardSignOut } from "@/components/dashboard/sign-out";
import { getSession } from "@/server/auth";

export const metadata: Metadata = { title: "More" };
export const dynamic = "force-dynamic";

export default async function MorePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Fmore");

  const role = session.user.role ?? "PUBLISHER";
  const name = session.user.name?.trim() || session.user.email || "Publisher";
  const links = [
    { href: "/dashboard/offers", label: "Browse Offers", icon: Coins },
    ...(role === "ADVERTISER"
      ? [{ href: "/dashboard/my-offers", label: "My Offers", icon: Coins }]
      : []),
    { href: "/dashboard/payouts", label: "Payouts", icon: Wallet },
    { href: "/dashboard/tracking", label: "Tracking Links", icon: Link2 },
    { href: "/dashboard/statistics", label: "Statistics", icon: Settings2 },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">More</h1>
        <p className="mt-1 text-[13px] text-[#64748B]">Account, links and session.</p>
      </div>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-[#64748B] uppercase">
          {role === "ADVERTISER" ? "Advertiser" : role === "ADMIN" ? "Admin" : "Publisher"}
        </p>
        <p className="mt-1 text-[16px] font-semibold text-[#0F172A]">{name}</p>
        <p className="text-[12px] text-[#64748B]">{session.user.email}</p>
      </section>

      <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <ul className="divide-y divide-[#E2E8F0]">
          {links.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex items-center gap-3 px-4 py-3 text-[13px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                  <Icon size={16} aria-hidden />
                </span>
                <span className="flex-1">{label}</span>
                <ArrowRight size={15} className="text-[#94A3B8]" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex justify-end">
        <DashboardSignOut />
      </div>
    </div>
  );
}
