import { Pencil, Plus } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { int, usd } from "@/lib/network-format";
import { getSession } from "@/server/auth";
import { advertiserOffers, offerStats } from "@/server/network";

type EpcCrProps = { 
  epc: string; 
  cr: string; 
  clicks: number; 
  conversions: number; 
};

function EpcCr({ epc, cr, clicks, conversions }: EpcCrProps) { 
  return ( 
    <div className="flex items-baseline gap-2"> 
      <span className="text-[12px] font-medium text-[#0F172A]">EPC</span> 
      <span className="font-medium text-fg">${epc}</span> 
      <span className="text-[10px] text-muted mx-2">|</span> 
      <span className="text-[12px] font-medium text-[#0F172A]">CR%</span> 
      <span className="font-medium text-fg">{cr}%</span> 
    </div> 
  ); 
}

export const metadata: Metadata = { title: "My Offers" };
export const dynamic = "force-dynamic";

export default async function MyOffersPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; updated?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Fmy-offers");
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN")
    redirect("/dashboard/offers");

  const sp = await searchParams;
  const offers = await advertiserOffers(session.user.id).catch((error) => {
    console.error("[my-offers] query failed", error);
    return [];
  });
  const offerIds = offers.map((o) => o.id);
  const stats = await offerStats(offerIds);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">My Offers</h1>
          <p className="mt-1 text-[13px] text-[#64748B]">
            {offers.length} {offers.length === 1 ? "offer" : "offers"} in your account.
          </p>
        </div>
        <Link
          href="/dashboard#create-offer"
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#2563EB] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
        >
          <Plus size={14} aria-hidden /> Create New Offer
        </Link>
      </div>

      {sp.created ? (
        <p className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] font-medium text-[#15803D]">
          Offer created and live for publishers.
        </p>
      ) : null}
      {sp.updated ? (
        <p className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] font-medium text-[#15803D]">
          Offer updated.
        </p>
      ) : null}

      {offers.length ? (
        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="bg-[#F8FAFC] text-[11px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
                <th className="px-3 py-3">Offer Name</th>
                <th className="px-3 py-3 text-right">Payout</th>
                <th className="px-3 py-3 text-right">Clicks</th>
                <th className="px-3 py-3 text-right">Leads</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white">
              {offers.map((offer) => {
                const stat = stats[offer.id] || { clicks: 0, conversions: 0, earnings: 0 };
                const epc = stat.clicks > 0 ? (stat.earnings / stat.clicks).toFixed(2) : "0.00";
                const cr = stat.clicks > 0 ? ((stat.conversions / stat.clicks) * 100).toFixed(2) : "0.00";
                return (
                  <tr key={offer.id} className="align-middle hover:bg-[#F8FAFC]">
                    <td className="px-3 py-3">
                      <p className="text-[13px] font-semibold text-[#0F172A]">{offer.name}</p>
                      <p className="mt-0.5 max-w-[320px] truncate text-[11px] text-[#64748B]">
                        {offer.country} · {offer.type}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right text-[13px] font-semibold tabular-nums text-[#0F172A]">
                      {usd(offer.payout)}
                    </td>
                    <td className="px-3 py-3 text-right text-[12px] tabular-nums text-[#334155]">
                      {int(offer.clicks)}
                    </td>
                    <td className="px-3 py-3 text-right text-[12px] tabular-nums text-[#334155]">
                      {int(offer.leads)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          offer.isActive ? "bg-[#DCFCE7] text-[#166534]" : "bg-[#F1F5F9] text-[#475569]"
                        }`}
                      >
                        {offer.isActive ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <EpcCr
                        epc={epc}
                        cr={cr}
                        clicks={stat.clicks}
                        conversions={stat.conversions}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-8 text-center">
          <p className="text-[13px] font-medium text-[#334155]">No offers yet</p>
          <p className="mt-1 text-[12px] text-[#64748B]">
            Add your first offer so publishers can start sending traffic.
          </p>
          <Link
            href="/dashboard#create-offer"
            className="mt-4 inline-flex h-9 items-center justify-center rounded-lg bg-[#2563EB] px-4 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]"
          >
            Create Your First Offer
          </Link>
        </div>
      )}
    </div>
  );
}
