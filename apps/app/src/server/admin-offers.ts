import "server-only";

import { cpaOffer, offerAccessRequest, user } from "@leadxmedia/db";
import { and, asc, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db } from "./db";

export type OfferFilters = {
  q?: string;
  status?: string;
  visibility?: string;
  model?: string;
  geo?: string;
  advertiser?: string;
  type?: string;
  device?: string;
};

export type OfferListRow = {
  id: string;
  name: string;
  slug: string;
  advertiserName: string;
  advertiserId: string | null;
  category: string;
  payout: number;
  advertiserRevenue: number;
  margin: number;
  payoutModel: string;
  type: string;
  country: string;
  geos: string[];
  device: string;
  os: string;
  carrier: string;
  cap: number | null;
  totalCap: number | null;
  perPublisherCap: number | null;
  budget: number;
  visibility: string;
  status: string;
  isActive: boolean;
  isApproved: boolean;
  smartLink: boolean;
  isTop: boolean;
  isTrending: boolean;
  isLockerOnly: boolean;
  isFastPay: boolean;
  trackingUrl: string;
  postbackUrl: string | null;
  allowedTraffic: string;
  prohibitedTraffic: string;
  goals: { name: string; payout: number; revenue: number }[];
  creatives: { type: string; name: string; url: string }[];
  dayParting: string[];
  scheduleStart: Date | null;
  scheduleEnd: Date | null;
  notes: string;
  managerId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const clean = (v: string | undefined) => v?.trim() || undefined;

export async function listOffers(f: OfferFilters = {}): Promise<OfferListRow[]> {
  const q = clean(f.q);
  const status = clean(f.status);
  const visibility = clean(f.visibility);
  const model = clean(f.model);
  const geo = clean(f.geo);
  const advertiser = clean(f.advertiser);
  const type = clean(f.type);
  const device = clean(f.device);

  const where: SQL[] = [];
  if (q) {
    const like = `%${q}%`;
    where.push(or(ilike(cpaOffer.name, like), ilike(cpaOffer.advertiserName, like), ilike(cpaOffer.category, like))!);
  }
  if (status) where.push(eq(cpaOffer.status, status as "DRAFT" | "PENDING" | "APPROVED" | "PAUSED" | "ARCHIVED" | "REJECTED"));
  if (visibility) where.push(eq(cpaOffer.visibility, visibility as "PUBLIC" | "PRIVATE" | "REQUEST"));
  if (model) where.push(eq(cpaOffer.payoutModel, model as "CPA" | "CPL" | "CPI" | "CPS" | "CPC" | "REVSHARE" | "HYBRID"));
  if (geo) where.push(eq(cpaOffer.country, geo.toUpperCase()));
  if (advertiser) where.push(eq(cpaOffer.advertiserName, advertiser));
  if (type) where.push(eq(cpaOffer.type, type as "Mobile App" | "SOI" | "DOI" | "CPS"));
  if (device) where.push(eq(cpaOffer.device, device as "iOS" | "Android" | "Desktop" | "All"));

  const rows = await db()
    .select()
    .from(cpaOffer)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(cpaOffer.createdAt))
    .limit(1000);

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    advertiserName: r.advertiserName,
    advertiserId: r.advertiserId,
    category: r.category,
    payout: r.payout,
    advertiserRevenue: r.advertiserRevenue,
    margin: r.advertiserRevenue > 0 ? r.advertiserRevenue - r.payout : 0,
    payoutModel: r.payoutModel,
    type: r.type,
    country: r.country,
    geos: r.geos ?? [],
    device: r.device,
    os: r.os,
    carrier: r.carrier,
    cap: r.cap,
    totalCap: r.totalCap,
    perPublisherCap: r.perPublisherCap,
    budget: r.budget,
    visibility: r.visibility,
    status: r.status,
    isActive: r.isActive,
    isApproved: r.isApproved,
    smartLink: r.smartLink,
    isTop: r.isTop,
    isTrending: r.isTrending,
    isLockerOnly: r.isLockerOnly,
    isFastPay: r.isFastPay,
    trackingUrl: r.trackingUrl,
    postbackUrl: r.postbackUrl,
    allowedTraffic: r.allowedTraffic,
    prohibitedTraffic: r.prohibitedTraffic,
    goals: (r.goals ?? []) as { name: string; payout: number; revenue: number }[],
    creatives: (r.creatives ?? []) as { type: string; name: string; url: string }[],
    dayParting: r.dayParting ?? [],
    scheduleStart: r.scheduleStart,
    scheduleEnd: r.scheduleEnd,
    notes: r.notes,
    managerId: r.managerId,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

export async function offerFacets() {
  const [countries, advertisers, categories] = await Promise.all([
    db().selectDistinct({ value: cpaOffer.country }).from(cpaOffer).orderBy(asc(cpaOffer.country)),
    db().selectDistinct({ value: cpaOffer.advertiserName }).from(cpaOffer).orderBy(asc(cpaOffer.advertiserName)),
    db().selectDistinct({ value: cpaOffer.category }).from(cpaOffer).orderBy(asc(cpaOffer.category)),
  ]);
  return {
    countries: countries.map((r) => r.value).filter(Boolean),
    advertisers: advertisers.map((r) => r.value).filter(Boolean),
    categories: categories.map((r) => r.value).filter(Boolean),
  };
}

export type OfferAccessRequestRow = {
  id: string;
  offerId: string;
  offerName: string;
  publisherId: string;
  publisherEmail: string;
  publisherName: string | null;
  status: string;
  note: string;
  createdAt: Date;
};

export async function listOfferAccessRequests(status = "PENDING"): Promise<OfferAccessRequestRow[]> {
  const rows = await db()
    .select({
      id: offerAccessRequest.id,
      offerId: offerAccessRequest.offerId,
      offerName: cpaOffer.name,
      publisherId: offerAccessRequest.publisherId,
      publisherEmail: user.email,
      publisherName: user.name,
      status: offerAccessRequest.status,
      note: offerAccessRequest.note,
      createdAt: offerAccessRequest.createdAt,
    })
    .from(offerAccessRequest)
    .innerJoin(cpaOffer, eq(cpaOffer.id, offerAccessRequest.offerId))
    .innerJoin(user, eq(user.id, offerAccessRequest.publisherId))
    .where(eq(offerAccessRequest.status, status as "PENDING" | "APPROVED" | "REJECTED"))
    .orderBy(desc(offerAccessRequest.createdAt))
    .limit(200);
  return rows;
}
