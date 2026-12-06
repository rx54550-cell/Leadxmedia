"use client";

import {
  Coins,
  MessageSquare as Headset,
  LayoutDashboard,
  Link2,
  Search,
  Settings2,
  ShieldAlert,
  Sparkles,
  Wallet,
  type Icon,
} from "@leadxmedia/ui/icons";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";

type NavItem = { href: string; label: string; icon: Icon; exact?: boolean };

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function navItems(role: string): NavItem[] {
  return [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/dashboard/offers", label: "Offers", icon: Coins },
    ...(role === "ADVERTISER"
      ? [{ href: "/dashboard/my-offers", label: "My Offers", icon: Coins }]
      : [{ href: "/dashboard/tools", label: "Tools", icon: Sparkles }]),
    { href: "/dashboard/payouts", label: "Payouts", icon: Wallet },
    { href: "/dashboard/tracking", label: "Tracking", icon: Link2 },
    ...(role === "ADVERTISER"
      ? []
      : [
          { href: "/dashboard/fraud", label: "Fraud review", icon: ShieldAlert },
          { href: "/dashboard/support", label: "Support", icon: Headset },
          { href: "/dashboard/settings", label: "Settings", icon: Settings2 },
        ]),
  ];
}

type SearchOffer = {
  id: string;
  name: string;
  country: string;
  device: string;
  category: string;
  payout: number;
  advertiser_name: string;
};

/** Desktop-only offer search. Reads the public DB feed, so results are real offers. */
export function OfferSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [offers, setOffers] = useState<SearchOffer[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const timer = useRef<number | null>(null);

  async function load() {
    if (status !== "idle") return;
    setStatus("loading");
    try {
      const res = await fetch("/api/offers?format=json", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { offers?: SearchOffer[] };
      setOffers(body.offers ?? []);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }

  const needle = query.trim().toLowerCase();
  const matches = needle
    ? offers
        .filter((offer) =>
          [offer.name, offer.country, offer.category, offer.advertiser_name, offer.device]
            .join(" ")
            .toLowerCase()
            .includes(needle),
        )
        .slice(0, 6)
    : [];

  function go(id: string) {
    setOpen(false);
    router.push(`/dashboard/offers?offer=${encodeURIComponent(id)}#builder`);
  }

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (matches[0]) go(matches[0].id);
        else if (needle) router.push("/dashboard/offers?tab=top");
      }}
      className="relative hidden w-full max-w-md md:block"
    >
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" aria-hidden />
      <input
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          if (timer.current) window.clearTimeout(timer.current);
          setOpen(true);
          void load();
        }}
        onBlur={() => {
          timer.current = window.setTimeout(() => setOpen(false), 150);
        }}
        placeholder="Search offers by name, GEO, category"
        aria-label="Search offers"
        className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-[12px] text-[#0F172A] outline-none placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white"
      />
      {open && needle ? (
        <div
          onMouseDown={(event) => event.preventDefault()}
          className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl"
        >
          {status === "error" ? (
            <p className="px-3 py-3 text-[11px] text-[#991B1B]">Search unavailable. Retry in a moment.</p>
          ) : matches.length === 0 ? (
            <p className="px-3 py-3 text-[11px] text-[#64748B]">
              {status === "loading" ? "Searching offers…" : "No offers match that search."}
            </p>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {matches.map((offer) => (
                <li key={offer.id}>
                  <button
                    type="button"
                    onClick={() => go(offer.id)}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#F8FAFC]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold text-[#0F172A]">{offer.name}</span>
                      <span className="block text-[10px] text-[#64748B]">
                        {offer.country} · {offer.device} · {offer.category}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold tabular-nums text-[#166534]">${Number(offer.payout).toFixed(2)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </form>
  );
}

/** Desktop left rail. Active item is a solid blue block with an icon and label. */
export function SideNav({ role }: { role: string }) {
  const pathname = usePathname();
  const items = navItems(role);

  return (
    <aside className="fixed bottom-0 left-0 top-16 z-20 hidden w-56 border-r border-[#E2E8F0] bg-white md:flex md:flex-col">
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Dashboard">
        {items.map((item) => {
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-semibold transition-colors ${
                active ? "bg-[#2563EB] text-white" : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
              }`}
            >
              <item.icon size={17} weight={active ? "fill" : "regular"} aria-hidden />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

/**
 * Phone thumb bar: five slots with the Get Link action raised in the centre.
 * The top bar stays logo + bell + avatar on phones, so this is the only menu.
 */
export function BottomNav({ role }: { role: string }) {
  const pathname = usePathname();
  const items: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/dashboard/offers", label: "Offers", icon: Coins },
    { href: role === "ADVERTISER" ? "/dashboard/my-offers" : "/dashboard/tools", label: role === "ADVERTISER" ? "Offers" : "Tools", icon: Sparkles },
    { href: "/dashboard/payouts", label: "Payouts", icon: Wallet },
  ];

  const links = items.map((item) => {
    const active = isActive(pathname, item);
    return (
      <li key={item.href} className="flex-1">
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold ${
            active ? "text-[#2563EB]" : "text-[#64748B]"
          }`}
        >
          <item.icon size={19} weight={active ? "fill" : "regular"} aria-hidden />
          {item.label}
        </Link>
      </li>
    );
  });

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="Dashboard"
      data-role={role}
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-1">
        {links.slice(0, 2)}
        <li className="relative flex w-16 shrink-0 justify-center">
          <Link
            href="/dashboard/offers#builder"
            className="-mt-6 inline-flex h-16 w-16 flex-col items-center justify-center gap-0.5 rounded-full bg-[#2563EB] text-white shadow-lg shadow-blue-600/30 ring-4 ring-white"
            aria-label="Get a tracking link"
          >
            <Link2 size={21} weight="fill" aria-hidden />
            <span className="text-[9px] font-bold leading-none">Get Link</span>
          </Link>
        </li>
        {links.slice(2)}
      </ul>
    </nav>
  );
}
