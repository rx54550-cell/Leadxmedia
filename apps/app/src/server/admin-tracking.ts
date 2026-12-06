import "server-only";

import {
  cpaClick,
  cpaConversion,
  cpaOffer,
  fraudLogs,
  postbackLogs,
  publisherAccount,
  user,
} from "@leadxmedia/db";
import { and, asc, desc, eq, gte, ilike, lt, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { db } from "./db";
import { startOfUtcDay } from "./admin-network";

const DAY = 86_400_000;

export const TRACKING_TABS = ["overview", "clicks", "conversions", "postbacks", "fraud"] as const;
export type TrackingTab = (typeof TRACKING_TABS)[number];

export type TrackingFilters = {
  q?: string;
  status?: string;
  offer?: string;
  publisher?: string;
  from?: string;
  to?: string;
};

const clean = (v?: string) => v?.trim() || undefined;

const asDate = (value: string | undefined, endOfDay = false): Date | undefined => {
  const raw = clean(value);
  if (!raw) return undefined;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return undefined;
  if (endOfDay) d.setTime(d.getTime() + DAY);
  return d;
};

function dateConds(column: AnyColumn, f: TrackingFilters): SQL[] {
  const from = asDate(f.from);
  const to = asDate(f.to, true);
  const out: SQL[] = [];
  if (from) out.push(gte(column, from));
  if (to) out.push(lt(column, to));
  return out;
}

const like = (q: string) => `%${q}%`;
const publisherSearch = (q: string) => or(ilike(user.email, like(q)), ilike(user.name, like(q)));

/* ------------------------------------------------------------------ summary */

export type TrackingSummary = {
  clicks: { today: number; period: number };
  conversions: { approved: number; pending: number; rejected: number; payout: number; revenue: number };
  fraud: { total: number; bot: number; duplicate: number; vpn: number; proxy: number };
  postbacks: { total: number; accepted: number; failed: number };
};

export async function trackingSummary(): Promise<TrackingSummary> {
  const since = new Date(Date.now() - 30 * DAY);
  const today = startOfUtcDay();

  const [clicks, conversions, fraud, postbacks, todayClicks] = await Promise.all([
    db()
      .select({ period: sql<number>`count(*)::int` })
      .from(cpaClick)
      .where(gte(cpaClick.createdAt, since)),
    db()
      .select({
        approved: sql<number>`count(*) filter (where ${cpaConversion.status} = 'APPROVED')::int`,
        pending: sql<number>`count(*) filter (where ${cpaConversion.status} = 'PENDING')::int`,
        rejected: sql<number>`count(*) filter (where ${cpaConversion.status} = 'REJECTED')::int`,
        payout: sql<number>`coalesce(sum(${cpaConversion.payout}) filter (where ${cpaConversion.status} = 'APPROVED'), 0)::float8`,
        revenue: sql<number>`coalesce(sum(${cpaOffer.advertiserRevenue}) filter (where ${cpaConversion.status} = 'APPROVED'), 0)::float8`,
      })
      .from(cpaConversion)
      .innerJoin(cpaOffer, eq(cpaOffer.id, cpaConversion.offerId))
      .where(gte(cpaConversion.createdAt, since)),
    db()
      .select({
        total: sql<number>`count(*)::int`,
        bot: sql<number>`count(*) filter (where ${fraudLogs.reason} = 'bot')::int`,
        duplicate: sql<number>`count(*) filter (where ${fraudLogs.reason} = 'duplicate')::int`,
        vpn: sql<number>`count(*) filter (where ${fraudLogs.reason} = 'vpn')::int`,
        proxy: sql<number>`count(*) filter (where ${fraudLogs.reason} = 'proxy')::int`,
      })
      .from(fraudLogs)
      .where(gte(fraudLogs.createdAt, since)),
    db()
      .select({
        total: sql<number>`count(*)::int`,
        accepted: sql<number>`count(*) filter (where ${postbackLogs.status} in ('accepted','approved','pending'))::int`,
        failed: sql<number>`count(*) filter (where ${postbackLogs.status} not in ('accepted','approved','pending'))::int`,
      })
      .from(postbackLogs)
      .where(gte(postbackLogs.createdAt, since)),
    db()
      .select({ n: sql<number>`count(*)::int` })
      .from(cpaClick)
      .where(gte(cpaClick.createdAt, today)),
  ]);

  return {
    clicks: { today: Number(todayClicks[0]?.n ?? 0), period: Number(clicks[0]?.period ?? 0) },
    conversions: {
      approved: Number(conversions[0]?.approved ?? 0),
      pending: Number(conversions[0]?.pending ?? 0),
      rejected: Number(conversions[0]?.rejected ?? 0),
      payout: Number(conversions[0]?.payout ?? 0),
      revenue: Number(conversions[0]?.revenue ?? 0),
    },
    fraud: {
      total: Number(fraud[0]?.total ?? 0),
      bot: Number(fraud[0]?.bot ?? 0),
      duplicate: Number(fraud[0]?.duplicate ?? 0),
      vpn: Number(fraud[0]?.vpn ?? 0),
      proxy: Number(fraud[0]?.proxy ?? 0),
    },
    postbacks: {
      total: Number(postbacks[0]?.total ?? 0),
      accepted: Number(postbacks[0]?.accepted ?? 0),
      failed: Number(postbacks[0]?.failed ?? 0),
    },
  };
}

/* ------------------------------------------------------------------ clicks */

export type ClickRow = {
  id: string;
  offerId: string;
  offerName: string;
  publisherId: string;
  publisherEmail: string;
  publisherName: string | null;
  ip: string | null;
  country: string | null;
  subId: string | null;
  trafficSource: string | null;
  creative: string | null;
  landingPage: string | null;
  userAgent: string | null;
  createdAt: Date;
};

export async function listClicks(f: TrackingFilters = {}, limit = 500): Promise<ClickRow[]> {
  const q = clean(f.q);
  const where: SQL[] = [];
  if (q) {
    where.push(
      or(
        ilike(cpaClick.id, like(q)),
        ilike(cpaClick.subId, like(q)),
        ilike(cpaClick.ip, like(q)),
        ilike(cpaOffer.name, like(q)),
        publisherSearch(q),
      )!,
    );
  }
  if (clean(f.offer)) where.push(eq(cpaClick.offerId, f.offer!));
  if (clean(f.publisher)) where.push(eq(cpaClick.userId, f.publisher!));
  where.push(...dateConds(cpaClick.createdAt, f));

  return db()
    .select({
      id: cpaClick.id,
      offerId: cpaClick.offerId,
      offerName: cpaOffer.name,
      publisherId: cpaClick.userId,
      publisherEmail: user.email,
      publisherName: user.name,
      ip: cpaClick.ip,
      country: cpaClick.country,
      subId: cpaClick.subId,
      trafficSource: cpaClick.trafficSource,
      creative: cpaClick.creative,
      landingPage: cpaClick.landingPage,
      userAgent: cpaClick.userAgent,
      createdAt: cpaClick.createdAt,
    })
    .from(cpaClick)
    .innerJoin(cpaOffer, eq(cpaOffer.id, cpaClick.offerId))
    .innerJoin(user, eq(user.id, cpaClick.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(cpaClick.createdAt))
    .limit(limit);
}

/* ------------------------------------------------------------------ conversions */

export type ConversionRow = {
  id: string;
  clickId: string;
  offerId: string;
  offerName: string;
  advertiserName: string;
  publisherId: string;
  publisherEmail: string;
  publisherName: string | null;
  payout: number;
  revenue: number;
  status: string;
  country: string | null;
  subId: string | null;
  postbackData: Record<string, unknown> | null;
  createdAt: Date;
};

export async function listConversions(f: TrackingFilters = {}, limit = 500): Promise<ConversionRow[]> {
  const q = clean(f.q);
  const status = clean(f.status);
  const where: SQL[] = [];
  if (q) {
    where.push(
      or(
        ilike(cpaConversion.id, like(q)),
        ilike(cpaConversion.clickId, like(q)),
        ilike(cpaOffer.name, like(q)),
        ilike(cpaOffer.advertiserName, like(q)),
        publisherSearch(q),
      )!,
    );
  }
  if (status) where.push(eq(cpaConversion.status, status as "PENDING" | "APPROVED" | "REJECTED"));
  if (clean(f.offer)) where.push(eq(cpaConversion.offerId, f.offer!));
  if (clean(f.publisher)) where.push(eq(cpaConversion.userId, f.publisher!));
  where.push(...dateConds(cpaConversion.createdAt, f));

  const rows = await db()
    .select({
      id: cpaConversion.id,
      clickId: cpaConversion.clickId,
      offerId: cpaConversion.offerId,
      offerName: cpaOffer.name,
      advertiserName: cpaOffer.advertiserName,
      publisherId: cpaConversion.userId,
      publisherEmail: user.email,
      publisherName: user.name,
      payout: cpaConversion.payout,
      revenue: cpaOffer.advertiserRevenue,
      status: cpaConversion.status,
      country: cpaClick.country,
      subId: cpaClick.subId,
      postbackData: cpaConversion.postbackData,
      createdAt: cpaConversion.createdAt,
    })
    .from(cpaConversion)
    .innerJoin(cpaOffer, eq(cpaOffer.id, cpaConversion.offerId))
    .innerJoin(user, eq(user.id, cpaConversion.userId))
    .innerJoin(cpaClick, eq(cpaClick.id, cpaConversion.clickId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(cpaConversion.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    postbackData: (r.postbackData ?? null) as Record<string, unknown> | null,
  }));
}

/* ------------------------------------------------------------------ postbacks */

export type PostbackRow = {
  id: string;
  clickId: string;
  offerName: string | null;
  publisherEmail: string | null;
  status: string;
  source: string;
  responseStatus: number | null;
  createdAt: Date;
};

export async function listPostbacks(f: TrackingFilters = {}, limit = 500): Promise<PostbackRow[]> {
  const q = clean(f.q);
  const status = clean(f.status);
  const where: SQL[] = [];
  if (q) {
    where.push(
      or(
        ilike(postbackLogs.id, like(q)),
        ilike(postbackLogs.clickId, like(q)),
        ilike(cpaOffer.name, like(q)),
        ilike(user.email, like(q)),
        ilike(user.name, like(q)),
      )!,
    );
  }
  if (status) where.push(eq(postbackLogs.status, status));
  if (clean(f.offer)) where.push(eq(postbackLogs.offerId, f.offer!));
  if (clean(f.publisher)) where.push(eq(postbackLogs.userId, f.publisher!));
  where.push(...dateConds(postbackLogs.createdAt, f));

  return db()
    .select({
      id: postbackLogs.id,
      clickId: postbackLogs.clickId,
      offerName: cpaOffer.name,
      publisherEmail: user.email,
      status: postbackLogs.status,
      source: postbackLogs.source,
      responseStatus: postbackLogs.responseStatus,
      createdAt: postbackLogs.createdAt,
    })
    .from(postbackLogs)
    .leftJoin(cpaOffer, eq(cpaOffer.id, postbackLogs.offerId))
    .leftJoin(user, eq(user.id, postbackLogs.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(postbackLogs.createdAt))
    .limit(limit);
}

/* ------------------------------------------------------------------ fraud logs */

export type FraudRow = {
  id: string;
  clickId: string;
  offerName: string | null;
  publisherEmail: string | null;
  reason: string;
  ip: string | null;
  createdAt: Date;
};

export async function listFraudLogs(f: TrackingFilters = {}, limit = 500): Promise<FraudRow[]> {
  const q = clean(f.q);
  const reason = clean(f.status);
  const where: SQL[] = [];
  if (q) {
    where.push(
      or(
        ilike(fraudLogs.id, like(q)),
        ilike(fraudLogs.clickId, like(q)),
        ilike(fraudLogs.ip, like(q)),
        ilike(cpaOffer.name, like(q)),
        ilike(user.email, like(q)),
        ilike(user.name, like(q)),
      )!,
    );
  }
  if (reason) where.push(eq(fraudLogs.reason, reason as "bot" | "duplicate" | "vpn" | "proxy"));
  if (clean(f.offer)) where.push(eq(fraudLogs.offerId, f.offer!));
  if (clean(f.publisher)) where.push(eq(fraudLogs.userId, f.publisher!));
  where.push(...dateConds(fraudLogs.createdAt, f));

  return db()
    .select({
      id: fraudLogs.id,
      clickId: fraudLogs.clickId,
      offerName: cpaOffer.name,
      publisherEmail: user.email,
      reason: fraudLogs.reason,
      ip: fraudLogs.ip,
      createdAt: fraudLogs.createdAt,
    })
    .from(fraudLogs)
    .leftJoin(cpaOffer, eq(cpaOffer.id, fraudLogs.offerId))
    .leftJoin(user, eq(user.id, fraudLogs.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(fraudLogs.createdAt))
    .limit(limit);
}

/* ------------------------------------------------------------------ facets */

export async function trackingFacets() {
  const [offers, publishers] = await Promise.all([
    db()
      .select({ id: cpaOffer.id, name: cpaOffer.name })
      .from(cpaOffer)
      .orderBy(asc(cpaOffer.name))
      .limit(2000),
    db()
      .select({ id: user.id, email: user.email, name: user.name })
      .from(publisherAccount)
      .innerJoin(user, eq(user.id, publisherAccount.userId))
      .orderBy(asc(user.email))
      .limit(2000),
  ]);
  return { offers, publishers };
}
