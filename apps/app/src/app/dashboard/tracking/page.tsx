import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { appUrl } from "@/lib/app-url";
import { getSession } from "@/server/auth";
import { listOffers } from "@/server/network";
import { CopyButton } from "../copy-button";
import { recordClick } from "./actions";

export const metadata: Metadata = { title: "Tracking" };
export const dynamic = "force-dynamic";

export default async function TrackingPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Ftracking");

  const offers = await listOffers({}, 50).catch((error) => {
    console.error("[tracking] offers failed", error);
    return [];
  });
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

      {offers.length ? (
        <div className="space-y-2">
          {offers.map((offer) => {
            const link = `${origin}/track/${offer.id}?aff=${session.user.id}`;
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
                  <button
                    onClick={() => recordClick({ offerId: offer.id, affiliate: session.user.id })}
                    className="inline-flex h-8 items-center justify-center rounded-lg border border-primary bg-primary text-[11px] font-semibold text-white hover:bg-primary-hover"
                    aria-label="Track click"
                  >
                    <small>Track</small>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center text-[13px] text-[#64748B]">
          No live offers yet. Tracking links appear here once offers are available.
        </div>
      )}
    </div>
  );
}