"use client";

import {
  Coins,
  MessageSquare as Headset,
  LayoutDashboard,
  Link2,
  MoreHorizontal,
  Settings2,
  Sparkles,
  Wallet,
  type Icon,
} from "@leadxmedia/ui/icons";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = { href: string; label: string; icon: Icon; exact?: boolean };

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** Desktop menu: the five places a network account lives. */
export function TopNav({ role }: { role: string }) {
  const pathname = usePathname();
  const items: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/dashboard/offers", label: "Offers", icon: Coins },
    ...(role === "ADVERTISER"
      ? [{ href: "/dashboard/my-offers", label: "My Offers", icon: Coins }]
      : []),
    ...(role === "ADVERTISER" ? [] : [{ href: "/dashboard/tools", label: "Tools", icon: Sparkles }]),
    { href: "/dashboard/payouts", label: "Payouts", icon: Wallet },
    { href: "/dashboard/tracking", label: "Tracking", icon: Link2 },
    ...(role === "ADVERTISER"
      ? []
      : [
          { href: "/dashboard/support", label: "Support", icon: Headset },
          { href: "/dashboard/settings", label: "Settings", icon: Settings2 },
        ]),
  ];

  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="Dashboard">
      {items.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
              active ? "bg-[#EFF6FF] text-[#2563EB]" : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phone tab bar: the same account, reachable with a thumb. */
export function BottomNav({ role }: { role: string }) {
  const pathname = usePathname();
  const items: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/dashboard/offers", label: "Offers", icon: Coins },
    { href: "/dashboard/payouts", label: "Payouts", icon: Wallet },
    { href: "/dashboard/tracking", label: "Tracking", icon: Link2 },
    { href: "/dashboard/more", label: "More", icon: MoreHorizontal },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="Dashboard"
      data-role={role}
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-2">
        {items.map((item) => {
          const active = isActive(pathname, item);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[10px] font-semibold ${
                  active ? "text-[#2563EB]" : "text-[#64748B]"
                }`}
              >
                <item.icon size={19} weight={active ? "fill" : "regular"} aria-hidden />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
