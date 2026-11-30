import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { advertiserOffers, offerStats } from "@/server/network";
import { appUrl } from "@/lib/app-url";
import { CopyButton } from "../copy-button";

export const metadata: Metadata = { title: "SmartLink" };
export const dynamic = "force-dynamic";

export default async function SmartLinkPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Fsmartlink");
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN")
    redirect("/dashboard/offers");

  const offers = await advertiserOffers(session.user.id);
  const offerIds = offers.map((o) => o.id);
  const stats = await offerStats(offerIds);

  // Find the best offer based on EPC (earnings per click)
  let bestOffer: typeof offers[number] | undefined = undefined;
  let bestEPC = 0;
  for (const offer of offers) {
    const stat = stats[offer.id] || { clicks: 0, conversions: 0, earnings: 0 };
    const epc = stat.clicks > 0 ? stat.earnings / stat.clicks : 0;
    if (epc > bestEPC) {
      bestEPC = epc;
      bestOffer = offer;
    }
  }

  // Handle case when no offers exist
  if (!bestOffer) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">
            SmartLink
          </h1>
          <p className="mt-1 text-[13px] text-[#64748B]">
            One link that automatically shows the best-performing offer for your traffic.
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
          <p className="text-[13px] text-[#64748B]">
            No offers available yet. Create an offer so publishers can start sending traffic.
          </p>
        </div>
      </div>
    );
  }

  const aff = session.user.id;
  const link = `${appUrl()}/track/${bestOffer.id}?aff=${aff}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">
          SmartLink
        </h1>
        <p className="mt-1 text-[13px] text-[#64748B]">
          One link that automatically shows the best-performing offer for your traffic.
        </p>
      </div>

      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <div className="mb-4">
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Your SmartLink</h2>
          <p className="mt-2 text-[12px] text-[#64748B]">
            Share this single link and let the system optimize which offer to show.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={link}
            readOnly
            className="flex-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[12px] font-mono text-[#334155] focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <CopyButton value={link} />
        </div>

        <div className="mt-4 pt-4 border-t border-[#E2E8F0]">
          <h3 className="text-[13px] font-medium text-[#64748B]">
            Best Offer: {bestOffer.name}
          </h3>
          <p className="mt-1 text-[12px] text-[#64748B]">
            EPC: <span className="font-semibold text-[#0F172A]">
              {bestEPC.toFixed(2)}
            </span> · Clicks: {stats[bestOffer.id]?.clicks || 0} · Leads: {
      stats[bestOffer.id]?.conversions || 0
            }
          </p>

          <div className="mt-3">
            <button
              onClick={() => navigator.clipboard.writeText(link)}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-primary bg-primary text-[12px] font-semibold text-white hover:bg-primary-hover"
            >
              Copy SmartLink
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}