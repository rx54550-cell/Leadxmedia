import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { appUrl } from "@/lib/app-url";
import { getSession } from "@/server/auth";
import { listOffers } from "@/server/network";
import { CopyButton } from "../copy-button";
import { TrackButton } from "./track-button";

export const metadata: Metadata = { title: "Tracking" };
export const dynamic = "force-dynamic";

export default async function TrackingPage() {
  let user: { id: string } | null = null;
  try {
    const session = await getSession();
    user = session?.user ?? null;
  } catch (error) {
    console.error("[tracking] session failed", error);
  }
  if (!user) redirect("/login?next=%2Fdashboard%2Ftracking");

  const offers = await listOffers({}, 50).catch((error) => {
    console.error("[tracking] offers failed", error);
    return [];
  });
  const safeOffers = offers ?? [];
  const origin = appUrl().replace(/\/+$/, "");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">
          My Tracking Links
        </h1>
        <p className="mt-1 text-[13px] text-[#64748B]">
          Every link carries your publisher id. Append <code className="text-[#2563EB]">?sub=source</code> to
          label a traffic source.
        </p>
      </div>

      {safeOffers.length ? (
        <div className="space-y-2">
          {safeOffers.map((offer) => {
            const link = `${origin}/r/${user.id}?offer=${encodeURIComponent(offer.id)}`;
            return (
              <div
                key={offer.id}
                className="flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3 sm:flex-col sm:flex-row sm:items-center sm:gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[13px] font-semibold text-[#0F172A]">{offer.name}</p>
                    <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#2563EB]">
                      {offer.country} · {offer.device}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[11px] text-[#64748B]">
                    {link}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <CopyButton value={link} />
                  <TrackButton offerId={offer.id} affiliate={user.id} />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-[13px] text-[#64748B]">
          No clicks yet — promote an offer to see clicks here.
        </div>
      )}
    </div>
  );
}
