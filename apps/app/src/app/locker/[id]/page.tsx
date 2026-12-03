import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck } from "@leadxmedia/ui/icons";
import { appUrl } from "@/lib/app-url";
import { activeOffers, getLocker } from "@/server/publisher";
import { unlockLockerAction } from "./action";

export const metadata: Metadata = { title: "Unlock offer" };
export const dynamic = "force-dynamic";

const TEMPLATE_STYLE: Record<string, string> = {
  clean: "from-[#0F172A] to-[#1E293B]",
  dark: "from-[#111827] to-[#312E81]",
  light: "from-[#EFF6FF] to-[#DBEAFE]",
};

export default async function LockerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const locker = await getLocker(id);
  if (!locker) notFound();

  const offers = await activeOffers();
  const isLight = locker.template === "light";
  const duration = locker.unlockDuration === "0h" ? "every visit" : locker.unlockDuration;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#0F172A] px-4 py-10">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-white shadow-2xl">
        <div className={`bg-gradient-to-br ${TEMPLATE_STYLE[locker.template] ?? TEMPLATE_STYLE.clean} p-6 text-center ${isLight ? "text-[#0F172A]" : "text-white"}`}>
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-white/15">
            <ShieldCheck size={22} aria-hidden />
          </span>
          <h1 className="mt-3 text-[20px] font-semibold tracking-[-0.02em]">{locker.title || locker.name}</h1>
          <p className="mt-1 text-[12px] opacity-80">{locker.unlockCondition} · unlocks for {duration}</p>
        </div>

        <div className="p-5">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[#64748B] uppercase">Live offers from the network</p>
          <ul className="mt-3 space-y-2">
            {offers.slice(0, 4).map((offer) => (
              <li key={offer.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[#0F172A]">{offer.name}</p>
                  <p className="text-[11px] text-[#64748B]">{offer.country} · {offer.device} · {offer.category}</p>
                </div>
                <span className="shrink-0 text-[12px] font-semibold tabular-nums text-[#166534]">${Number(offer.payout).toFixed(2)}</span>
              </li>
            ))}
            {offers.length === 0 ? <li className="text-[12px] text-[#991B1B]">No active offers available right now.</li> : null}
          </ul>

          <form action={unlockLockerAction} className="mt-5">
            <input type="hidden" name="id" value={locker.id} />
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#2563EB] text-[13px] font-semibold text-white hover:bg-[#1D4ED8]"
            >
              {locker.lockedUrl ? "Complete offer & unlock URL" : "Unlock content"}
            </button>
          </form>
          <p className="mt-3 text-center text-[10px] text-[#94A3B8]">
            Powered by <Link href={appUrl()} className="font-semibold text-[#2563EB]">LeadXMedia</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
