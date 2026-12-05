import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page";
import { requireAdminPermission } from "@/server/admin-rbac";
import { createOfferForm, offerAdvertiserOptions, offerManagerOptions } from "../actions";
import { OfferForm, type OfferFormValues } from "../form";

export const metadata: Metadata = { title: "New offer · Admin" };
export const dynamic = "force-dynamic";

const defaults: OfferFormValues = {
  name: "",
  description: "",
  advertiserName: "",
  advertiserId: "",
  category: "General",
  type: "SOI",
  payoutModel: "CPA",
  payout: 0,
  advertiserRevenue: 0,
  budget: 0,
  country: "All",
  geos: [],
  device: "All",
  os: "All",
  carrier: "All",
  cap: null,
  totalCap: null,
  perPublisherCap: null,
  trackingUrl: "",
  postbackUrl: "",
  status: "DRAFT",
  visibility: "PUBLIC",
  managerId: "",
  scheduleStart: null,
  scheduleEnd: null,
  dayParting: [],
  smartLink: false,
  isTop: false,
  isTrending: false,
  isLockerOnly: false,
  isFastPay: false,
  allowedTraffic: "",
  prohibitedTraffic: "",
  goals: [],
  creatives: [],
  notes: "",
};

export default async function NewOfferPage() {
  await requireAdminPermission("offer.write");
  const [managers, advertisers] = await Promise.all([offerManagerOptions(), offerAdvertiserOptions()]);
  return (
    <div className="max-w-5xl">
      <PageHeader
        title="New offer"
        description="Create an offer for the network. It starts as a draft until you approve it."
        actions={<Link href="/admin/offers" className="text-[13px] text-muted hover:text-fg">Back to offers</Link>}
      />
      <OfferForm action={createOfferForm} values={defaults} managers={managers} advertisers={advertisers} submit="Create offer" />
    </div>
  );
}
