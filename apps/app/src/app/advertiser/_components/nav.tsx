"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChartLine,
  LayoutDashboard,
  Megaphone,
  Receipt,
  Settings2,
  Users,
} from "@leadxmedia/ui/icons";

const ITEMS = [
  { href: "/advertiser/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/advertiser/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/advertiser/reports", label: "Reports", icon: ChartLine },
  { href: "/advertiser/publishers", label: "Publishers", icon: Users },
  { href: "/advertiser/billing", label: "Billing", icon: Receipt },
  { href: "/advertiser/settings", label: "Settings", icon: Settings2 },
];

function isActive(pathname: string, href: string) {
  if (href === "/advertiser/campaigns") return pathname.startsWith("/advertiser/campaigns");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdvertiserNav({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  if (mobile) {
    return (
      <nav className="flex items-center gap-1 overflow-x-auto border-b border-[#E5E7EB] bg-white px-3 py-2 lg:hidden">
        {ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-medium ${
                active ? "bg-[#EFF6FF] text-[#2563EB]" : "text-[#4B5563] hover:bg-[#F9FAFB]"
              }`}
            >
              <item.icon size={15} aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <aside className="fixed top-16 bottom-0 left-0 z-20 hidden w-60 flex-col border-r border-[#E5E7EB] bg-white lg:flex">
      <nav className="flex-1 space-y-1 px-3 py-4">
        {ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors ${
                active
                  ? "bg-[#EFF6FF] text-[#2563EB]"
                  : "text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#0F2340]"
              }`}
            >
              <item.icon size={17} aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-[#F3F4F6] px-4 py-4">
        <p className="text-[10px] leading-4 font-medium tracking-[0.05em] text-[#9CA3AF] uppercase">
          Advertiser workspace
        </p>
        <p className="mt-1 text-[11px] leading-4 text-[#6B7280]">
          Prepaid campaigns. Escrow protected. Every movement logged.
        </p>
      </div>
    </aside>
  );
}
