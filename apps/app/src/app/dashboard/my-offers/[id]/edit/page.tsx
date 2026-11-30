import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { advertiserOffer } from "@/server/network";
import { updateOfferAction } from "@/app/dashboard/actions";
import { OfferForm } from "@/app/dashboard/offer-form";
import { categoryForType } from "@/app/dashboard/offer-constants";

export const metadata: Metadata = { title: "Edit Offer" };
export const dynamic = "force-dynamic";

export default async function EditOfferPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Fmy-offers");
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN")
    redirect("/dashboard/offers");

  const { id } = await params;
  const offer = await advertiserOffer(session.user.id, id).catch((error) => {
    console.error("[edit-offer] query failed", error);
    return null;
  });
  if (!offer) notFound();

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          href="/dashboard/my-offers"
          className="text-[12px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
        >
          ← Back to My Offers
        </Link>
        <h1 className="mt-2 text-[22px] leading-7 font-semibold tracking-[-0.02em] text-[#0F172A]">
          Edit Offer
        </h1>
        <p className="mt-1 text-[13px] text-[#64748B]">Changes apply to new traffic immediately.</p>
      </div>

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 sm:p-6">
        <OfferForm
          action={updateOfferAction}
          submitLabel="Save Changes"
          defaults={{
            id: offer.id,
            name: offer.name,
            payout: offer.payout,
            category: categoryForType(offer.type),
            country: offer.country,
            trackingUrl: offer.trackingUrl,
            description: offer.description,
          }}
          footer={
            <Link
              href="/dashboard/my-offers"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E2E8F0] px-4 text-[13px] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
            >
              Cancel
            </Link>
          }
        />
      </section>
    </div>
  );
}
