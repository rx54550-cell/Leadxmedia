import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, Link2 } from "@leadxmedia/ui/icons";
import { BottomNav, OfferSearch, SideNav } from "@/components/dashboard/dashboard-nav";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { DashboardSignOut } from "@/components/dashboard/sign-out";
import { getSession } from "@/server/auth";
import { getNotifications, unreadNotificationCount } from "@/server/publisher";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · LeadXMedia" },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard");

  // Advertisers and publishers share this shell; the page below renders the role's workspace.
  const role = session.user.role ?? "PUBLISHER";
  const isPublisher = role !== "ADVERTISER";
  const name = session.user.name?.trim() || session.user.email || "Publisher";
  const firstName = name.split(" ")[0] || name;
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  let notifications: Awaited<ReturnType<typeof getNotifications>> = [];
  let unread = 0;
  if (isPublisher) {
    try {
      [notifications, unread] = await Promise.all([
        getNotifications(session.user.id, 8),
        unreadNotificationCount(session.user.id),
      ]);
    } catch {
      notifications = [];
      unread = 0;
    }
  }

  return (
    <div className="min-h-dvh bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center gap-3 px-3 sm:px-4 md:h-16 md:px-6">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2" aria-label="LeadXMedia dashboard">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-[11px] font-bold tracking-[-0.06em] text-white">
              LX
            </span>
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#0F172A]">
              LeadX<span className="font-normal text-[#64748B]">Media</span>
            </span>
          </Link>

          <div className="hidden min-w-0 flex-1 justify-center px-4 md:flex">
            <OfferSearch />
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Link
              href="/dashboard/offers#builder"
              className="hidden h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8] md:inline-flex"
            >
              <Link2 size={15} aria-hidden /> Get Link
            </Link>
            <Link
              href="/api/reports/export"
              prefetch={false}
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-[12px] font-semibold text-[#475569] hover:bg-[#F8FAFC] md:inline-flex"
            >
              <Download size={14} aria-hidden /> Export CSV
            </Link>

            {isPublisher ? (
              <NotificationBell
                items={notifications.map((item) => ({
                  id: item.id,
                  title: item.title,
                  body: item.body,
                  read: item.read,
                  createdAt: item.createdAt.toISOString(),
                }))}
                unread={unread}
              />
            ) : null}

            <div className="hidden text-right lg:block">
              <p className="max-w-[160px] truncate text-[12px] font-semibold text-[#0F172A]">{firstName}</p>
              <p className="text-[10px] font-semibold tracking-[0.08em] text-[#64748B] uppercase">
                {role === "ADVERTISER" ? "Advertiser" : role === "ADMIN" ? "Admin" : "Publisher"}
              </p>
            </div>
            <span
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EFF6FF] text-[11px] font-bold text-[#2563EB] ring-1 ring-[#DBEAFE]"
              aria-label={firstName}
              title={firstName}
            >
              {initials || "LX"}
            </span>
            <div className="hidden md:block">
              <DashboardSignOut />
            </div>
          </div>
        </div>
      </header>

      <SideNav role={role} />

      <div className="md:pl-56">
        <main className="mx-auto w-full max-w-7xl px-3 py-5 pb-28 sm:px-4 md:px-6 md:pb-10 lg:py-7">{children}</main>
      </div>

      <BottomNav role={role} />
    </div>
  );
}
