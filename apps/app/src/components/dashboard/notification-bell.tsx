"use client";

import { Bell } from "@leadxmedia/ui/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markNotificationReadAction } from "@/app/dashboard/sniper-actions";

export type BellItem = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
};

export function NotificationBell({ items, unread }: { items: BellItem[]; unread: number }) {
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();

  function markRead(id: string) {
    startTransition(async () => {
      await markNotificationReadAction(id);
      router.refresh();
    });
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        aria-expanded={open}
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F8FAFC] text-[#475569] ring-1 ring-[#E2E8F0] hover:bg-[#F1F5F9]"
      >
        <Bell size={15} aria-hidden />
        {unread > 0 ? <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#DC2626]" /> : null}
      </button>

      {open ? (
        <>
          <button type="button" aria-label="Close notifications" onClick={() => setOpen(false)} className="fixed inset-0 z-40 cursor-default" />
          <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] px-3 py-2">
              <p className="text-[12px] font-semibold text-[#0F172A]">Notifications</p>
              <span className="text-[10px] font-semibold text-[#64748B]">{unread} unread</span>
            </div>
            <ul className="max-h-80 divide-y divide-[#F1F5F9] overflow-y-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => markRead(item.id)}
                    className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-[#F8FAFC]"
                  >
                    <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${item.read ? "bg-[#E2E8F0]" : "bg-[#2563EB]"}`} />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[12px] ${item.read ? "font-medium text-[#475569]" : "font-semibold text-[#0F172A]"}`}>{item.title}</span>
                      <span className="line-clamp-1 block text-[10px] text-[#64748B]">{item.body}</span>
                    </span>
                  </button>
                </li>
              ))}
              {items.length === 0 ? <li className="px-3 py-6 text-center text-[11px] text-[#64748B]">No notifications yet.</li> : null}
            </ul>
            <Link href="/dashboard/support" onClick={() => setOpen(false)} className="block border-t border-[#F1F5F9] px-3 py-2 text-center text-[11px] font-semibold text-[#2563EB] hover:bg-[#F8FAFC]">
              Open support center
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}
