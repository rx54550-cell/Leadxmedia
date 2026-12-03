import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  MessageSquare as Headset,
  MessageSquare,
  Send as Phone,
  Ticket,
  UsersRound,
} from "@leadxmedia/ui/icons";
import { getSession } from "@/server/auth";
import { getFaqs, getNotifications, getTickets, listCallbacks, unreadNotificationCount } from "@/server/publisher";
import { createTicketAction, markNotificationReadFormAction, requestCallbackAction } from "../sniper-actions";

export const metadata: Metadata = { title: "Support" };
export const dynamic = "force-dynamic";

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
const inputClass = "h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB]";
const labelClass = "text-[10px] font-semibold tracking-[0.06em] text-[#64748B] uppercase";

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Fsupport");
  const sp = await searchParams;
  const error = one(sp.error);
  const callbackSent = one(sp.callback);
  const ticketCreated = one(sp.ticket);

  let tickets: Awaited<ReturnType<typeof getTickets>> = [];
  let faqs: Awaited<ReturnType<typeof getFaqs>> = [];
  let notifications: Awaited<ReturnType<typeof getNotifications>> = [];
  let callbacks: Awaited<ReturnType<typeof listCallbacks>> = [];
  let unread = 0;
  let loadError = "";
  try {
    [tickets, faqs, notifications, callbacks, unread] = await Promise.all([
      getTickets(session.user.id),
      getFaqs(),
      getNotifications(session.user.id, 10),
      listCallbacks(session.user.id),
      unreadNotificationCount(session.user.id),
    ]);
  } catch (cause) {
    console.error("[support] load failed", cause);
    loadError = "Could not load support data from the database. Please retry.";
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">Support</h1>
          <p className="text-[12px] text-[#64748B]">Your manager, notifications, tickets and FAQ — all database-backed.</p>
        </div>
        <Link href="/dashboard/settings" className="inline-flex h-9 items-center rounded-lg bg-white px-3 text-[12px] font-semibold text-[#475569] ring-1 ring-[#E2E8F0]">Account settings</Link>
      </div>

      {error ? <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">{error}</div> : null}
      {loadError ? <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">{loadError}</div> : null}
      {callbackSent ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">Request Sent. Alex will call the number saved in callback_requests.</div> : null}
      {ticketCreated ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">Ticket created. It is listed below with status Open.</div> : null}

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        {/* Manager card */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#EFF6FF] text-[16px] font-bold text-[#2563EB]">AR</span>
            <div>
              <p className="flex items-center gap-1.5 text-[15px] font-semibold text-[#0F172A]">Alex R. <Headset size={14} className="text-[#2563EB]" aria-hidden /></p>
              <p className="text-[11px] text-[#64748B]">Affiliate Manager · LeadXMedia</p>
            </div>
            <span className="ml-auto inline-flex items-center gap-1 rounded-md bg-[#DCFCE7] px-2 py-1 text-[10px] font-semibold text-[#166534]"><span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" /> Online</span>
          </div>
          <form action={requestCallbackAction} className="mt-4 space-y-2 border-t border-[#F1F5F9] pt-3">
            <p className="text-[12px] font-semibold text-[#0F172A]">Request a callback</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className={labelClass}>Phone / Telegram</span>
                <input name="phone" required maxLength={40} placeholder="+8801XXXXXXXXX" className={inputClass} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={labelClass}>Note (optional)</span>
                <input name="note" maxLength={500} placeholder="Best time to call" className={inputClass} />
              </label>
            </div>
            <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]">
              <Phone size={13} aria-hidden /> Request Callback
            </button>
          </form>
          {callbacks.length ? (
            <p className="mt-2 text-[10px] text-[#94A3B8]">Last callback: {new Date(callbacks[0]!.createdAt).toLocaleString("en-GB")} · {callbacks[0]!.status}</p>
          ) : null}
        </div>

        {/* Notifications */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white">
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] p-4">
            <Bell size={15} className="text-[#2563EB]" aria-hidden />
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Notifications</h2>
            <span className="ml-auto rounded-full bg-[#FEE2E2] px-1.5 py-0.5 text-[10px] font-bold text-[#991B1B]">{unread} unread</span>
          </div>
          <ul className="divide-y divide-[#F1F5F9]">
            {notifications.map((item) => (
              <li key={item.id} className="flex items-start gap-2 px-4 py-2.5">
                <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${item.read ? "bg-[#E2E8F0]" : "bg-[#2563EB]"}`} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-[12px] ${item.read ? "font-medium text-[#475569]" : "font-semibold text-[#0F172A]"}`}>{item.title}</p>
                  <p className="line-clamp-1 text-[10px] text-[#64748B]">{item.body}</p>
                </div>
                {item.read ? null : (
                  <form action={markNotificationReadFormAction}>
                    <input type="hidden" name="id" value={item.id} />
                    <button type="submit" className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-[#2563EB] hover:bg-[#EFF6FF]">Mark read</button>
                  </form>
                )}
              </li>
            ))}
            {notifications.length === 0 ? <li className="px-4 py-6 text-center text-[12px] text-[#64748B]">No notifications yet.</li> : null}
          </ul>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Tickets */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><Ticket size={15} aria-hidden /> Support tickets</h2>
          <form action={createTicketAction} className="mt-3 space-y-2">
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Title</span>
              <input name="subject" required maxLength={160} placeholder="Payout question" className={inputClass} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Message</span>
              <textarea name="message" required maxLength={4000} rows={3} placeholder="Describe the issue" className="w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB]" />
            </label>
            <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 text-[12px] font-semibold text-white">Create ticket</button>
          </form>

          <ul className="mt-4 divide-y divide-[#F1F5F9]">
            {tickets.map((ticket) => (
              <li key={ticket.id} className="py-2">
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[#0F172A]">{ticket.subject}</p>
                  <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${ticket.status === "Open" ? "bg-[#FEF3C7] text-[#92400E]" : "bg-[#DCFCE7] text-[#166534]"}`}>{ticket.status}</span>
                </div>
                <p className="line-clamp-2 text-[10px] text-[#64748B]">{ticket.message}</p>
              </li>
            ))}
            {tickets.length === 0 ? <li className="py-3 text-[11px] text-[#64748B]">No tickets yet.</li> : null}
          </ul>
        </div>

        {/* FAQ */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><MessageSquare size={15} aria-hidden /> FAQ</h2>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Read from the faqs table.</p>
          <div className="mt-3 divide-y divide-[#F1F5F9]">
            {faqs.map((faq) => (
              <details key={faq.id} className="group py-2">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-[12px] font-semibold text-[#0F172A]">
                  <CheckCircle2 size={13} className="shrink-0 text-[#16A34A]" aria-hidden />
                  <span className="flex-1">{faq.question}</span>
                  <span className="text-[10px] text-[#94A3B8] group-open:hidden">+</span>
                </summary>
                <p className="mt-1 pl-5 text-[11px] leading-5 text-[#64748B]">{faq.answer}</p>
              </details>
            ))}
            {faqs.length === 0 ? <p className="py-3 text-[11px] text-[#64748B]">No FAQ rows yet.</p> : null}
          </div>
        </div>
      </div>

      {/* Community */}
      <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center">
        <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#2563EB] ring-1 ring-[#E2E8F0]"><UsersRound size={18} aria-hidden /></span>
        <h2 className="mt-2 text-[15px] font-semibold text-[#0F172A]">Publisher community</h2>
        <p className="text-[12px] text-[#64748B]">Live chat room is coming soon. No messages are shown until the room is real.</p>
        <span className="mt-2 inline-flex rounded-full bg-[#EFF6FF] px-3 py-1 text-[11px] font-semibold text-[#2563EB]">Coming Soon</span>
      </div>
    </div>
  );
}
