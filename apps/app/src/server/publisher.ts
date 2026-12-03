import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import {
  auditLogs,
  callbackRequests,
  cpaClick,
  cpaConversion,
  cpaOffer,
  cpaPayoutRequest,
  faqs,
  fraudLogs,
  kvStore,
  landingPages,
  notifications,
  offerBookmarks,
  postbackLogs,
  publisherApiKeys,
  publisherLinks,
  publisherLockers,
  publisherPostbacks,
  publisherReferrals,
  publisherSettings,
  publisherWebhookLogs,
  publisherWebhooks,
  smartLinks,
  supportTickets,
  user,
  type CpaPayoutMethod,
  type LockerType,
} from "@leadxmedia/db";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { appUrl } from "@/lib/app-url";
import { createCode, createId, slugify } from "@/lib/id";
import { roundMoney } from "@/lib/payout-methods";
import { CoreError, getWalletSnapshot, writeAudit, type WalletSnapshot } from "./cpa-core";
import { db, query } from "./db";

/* ------------------------------------------------------------------ time and periods */

export const TIMEZONES = [
  "Asia/Dhaka",
  "UTC",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Tokyo",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "Australia/Sydney",
] as const;
export type ReportTimezone = (typeof TIMEZONES)[number];

export const PERIODS = ["today", "7d", "30d", "custom"] as const;
export type ReportPeriod = (typeof PERIODS)[number];

export const GROUPS = ["sub", "geo", "device", "hour", "offer"] as const;
export type ReportGroup = (typeof GROUPS)[number];

export function reportTimezone(value: string | null | undefined): ReportTimezone {
  return (TIMEZONES as readonly string[]).includes(value ?? "") ? (value as ReportTimezone) : "Asia/Dhaka";
}

export function reportPeriod(value: string | null | undefined): ReportPeriod {
  return value === "7d" || value === "30d" || value === "custom" ? value : "today";
}

export function reportGroup(value: string | null | undefined): ReportGroup {
  return (GROUPS as readonly string[]).includes(value ?? "") ? (value as ReportGroup) : "sub";
}

const partsIn = (date: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
};

const offsetMinutes = (date: Date, timeZone: string) => {
  const p = partsIn(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return (asUtc - date.getTime()) / 60_000;
};

/** UTC instant that is local midnight in `timeZone`. */
export function startOfDay(date: Date, timeZone: string): Date {
  const p = partsIn(date, timeZone);
  const utcMidnight = Date.UTC(p.year, p.month - 1, p.day);
  let stamp = utcMidnight - offsetMinutes(new Date(utcMidnight), timeZone) * 60_000;
  stamp = utcMidnight - offsetMinutes(new Date(stamp), timeZone) * 60_000;
  return new Date(stamp);
}

export function startOfMonth(date: Date, timeZone: string): Date {
  const p = partsIn(date, timeZone);
  const utcMidnight = Date.UTC(p.year, p.month - 1, 1);
  let stamp = utcMidnight - offsetMinutes(new Date(utcMidnight), timeZone) * 60_000;
  stamp = utcMidnight - offsetMinutes(new Date(stamp), timeZone) * 60_000;
  return new Date(stamp);
}

const parseDay = (value: string | null | undefined, timeZone: string): Date | null => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  const utcMidnight = Date.UTC(year, month - 1, day);
  let stamp = utcMidnight - offsetMinutes(new Date(utcMidnight), timeZone) * 60_000;
  stamp = utcMidnight - offsetMinutes(new Date(stamp), timeZone) * 60_000;
  return new Date(stamp);
};

export type ReportRange = { from: Date; to: Date; label: string; period: ReportPeriod; timezone: ReportTimezone };

export function reportRange(input: {
  period?: string | null;
  timezone?: string | null;
  from?: string | null;
  to?: string | null;
  now?: Date;
}): ReportRange {
  const timezone = reportTimezone(input.timezone);
  const period = reportPeriod(input.period);
  const now = input.now ?? new Date();
  const today = startOfDay(now, timezone);
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

  if (period === "custom") {
    const from = parseDay(input.from, timezone) ?? new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000);
    const toDay = parseDay(input.to, timezone) ?? today;
    const to = new Date(toDay.getTime() + 24 * 60 * 60 * 1000);
    return { from, to, label: `${from.toISOString().slice(0, 10)} → ${toDay.toISOString().slice(0, 10)}`, period, timezone };
  }

  if (period === "7d") {
    return {
      from: new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000),
      to: tomorrow,
      label: "Last 7 days",
      period,
      timezone,
    };
  }
  if (period === "30d") {
    return {
      from: new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000),
      to: tomorrow,
      label: "Last 30 days",
      period,
      timezone,
    };
  }
  return { from: today, to: tomorrow, label: "Today", period, timezone };
}

/* ------------------------------------------------------------------ settings */

export async function getPublisherSettings(userId: string) {
  await db()
    .insert(publisherSettings)
    .values({ userId })
    .onConflictDoNothing();
  const [row] = await db().select().from(publisherSettings).where(eq(publisherSettings.userId, userId)).limit(1);
  return row ?? null;
}

export async function updatePublisherSettings(
  userId: string,
  patch: Partial<Omit<typeof publisherSettings.$inferInsert, "userId">>,
) {
  await getPublisherSettings(userId);
  await db()
    .update(publisherSettings)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(publisherSettings.userId, userId));
}

/* ------------------------------------------------------------------ dashboard */

export type DashboardFilters = {
  period?: string | null;
  timezone?: string | null;
  from?: string | null;
  to?: string | null;
  group?: string | null;
  geo?: string | null;
  device?: string | null;
};

export type ConversionCounts = {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
};

export type GroupRow = {
  label: string;
  clicks: number;
  leads: number;
  approved: number;
  pending: number;
  rejected: number;
  revenue: number;
  cr: number;
  epc: number;
};

export type Pacer = {
  monthLabel: string;
  revenue: number;
  daysPassed: number;
  daysInMonth: number;
  projected: number;
  percentOfGoal: number;
  goal: number;
};

export type DashboardData = {
  range: { from: string; to: string; label: string; period: ReportPeriod; timezone: ReportTimezone };
  wallet: WalletSnapshot;
  validClicks: number;
  fraudBlocked: number;
  conversions: ConversionCounts;
  approvedEarnings: number;
  pendingEarnings: number;
  epc: number;
  cr: number;
  qualityScore: number;
  group: ReportGroup;
  groups: GroupRow[];
  pacer: Pacer;
  audit: (typeof auditLogs.$inferSelect)[];
  facets: { countries: string[]; devices: string[]; categories: string[]; types: string[] };
  error?: string;
};

const geoCondition = (geo: string | null): SQL[] =>
  geo ? [or(eq(cpaClick.country, geo), eq(cpaOffer.country, geo))!] : [];

const deviceCondition = (device: string | null): SQL[] =>
  device ? [or(eq(cpaOffer.device, device as "iOS" | "Android" | "Desktop" | "All"), eq(cpaOffer.device, "All"))!] : [];

function groupExpression(group: ReportGroup, timezone: ReportTimezone): SQL {
  switch (group) {
    case "geo":
      return sql`coalesce(${cpaClick.country}, 'Unknown')`;
    case "device":
      return sql`coalesce(${cpaOffer.device}, 'Unknown')`;
    case "hour":
      return sql`to_char(${cpaClick.createdAt} AT TIME ZONE ${timezone}, 'YYYY-MM-DD HH24:00')`;
    case "offer":
      return sql`${cpaOffer.name}`;
    default:
      return sql`coalesce(${cpaClick.sub1}, ${cpaClick.subId}, 'direct')`;
  }
}

async function groupRows(
  userId: string,
  range: ReportRange,
  group: ReportGroup,
  geo: string | null,
  device: string | null,
): Promise<GroupRow[]> {
  const geoWhere = geo ? sql`and (${cpaClick.country} = ${geo} or ${cpaOffer.country} = ${geo})` : sql``;
  const deviceWhere = device
    ? sql`and (${cpaOffer.device} = ${device} or ${cpaOffer.device} = 'All')`
    : sql``;
  const rows = await query<{
    label: string;
    clicks: number;
    leads: number;
    approved: number;
    pending: number;
    rejected: number;
    revenue: number;
  }>(sql`
    select ${groupExpression(group, range.timezone)} as label,
      count(*)::int as clicks,
      count(${cpaConversion.id})::int as leads,
      (count(${cpaConversion.id}) filter (where ${cpaConversion.status} = 'APPROVED'))::int as approved,
      (count(${cpaConversion.id}) filter (where ${cpaConversion.status} = 'PENDING'))::int as pending,
      (count(${cpaConversion.id}) filter (where ${cpaConversion.status} = 'REJECTED'))::int as rejected,
      coalesce(sum(${cpaConversion.payout}) filter (where ${cpaConversion.status} = 'APPROVED'), 0)::float8 as revenue
    from ${cpaClick}
    inner join ${cpaOffer} on ${cpaClick.offerId} = ${cpaOffer.id}
    left join ${cpaConversion} on ${cpaConversion.clickId} = ${cpaClick.id}
    where ${cpaClick.userId} = ${userId}
      and ${cpaClick.createdAt} >= ${range.from.toISOString()}::timestamptz
      and ${cpaClick.createdAt} < ${range.to.toISOString()}::timestamptz
      ${geoWhere}
      ${deviceWhere}
    group by 1
    order by clicks desc, revenue desc
    limit 100
  `);
  return rows.map((row) => {
    const clicks = Number(row.clicks ?? 0);
    const leads = Number(row.leads ?? 0);
    const approved = Number(row.approved ?? 0);
    const revenue = Number(row.revenue ?? 0);
    return {
      label: String(row.label ?? "direct"),
      clicks,
      leads,
      approved,
      pending: Number(row.pending ?? 0),
      rejected: Number(row.rejected ?? 0),
      revenue,
      cr: clicks ? (leads / clicks) * 100 : 0,
      epc: clicks ? revenue / clicks : 0,
    };
  });
}

async function getPacer(userId: string, timezone: ReportTimezone, now: Date): Promise<Pacer> {
  const monthStart = startOfMonth(now, timezone);
  const parts = partsIn(now, timezone);
  const daysInMonth = new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate();
  const [row] = await query<{ revenue: number }>(sql`
    select coalesce(sum(${cpaConversion.payout}), 0)::float8 as revenue
    from ${cpaConversion}
    where ${cpaConversion.userId} = ${userId}
      and ${cpaConversion.status} = 'APPROVED'
      and ${cpaConversion.createdAt} >= ${monthStart.toISOString()}::timestamptz
  `);
  const revenue = Number(row?.revenue ?? 0);
  const daysPassed = Math.max(1, parts.day);
  const projected = (revenue / daysPassed) * daysInMonth;
  const goal = 100;
  return {
    monthLabel: new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: timezone }).format(now),
    revenue,
    daysPassed,
    daysInMonth,
    projected,
    percentOfGoal: goal ? (projected / goal) * 100 : 0,
    goal,
  };
}

export async function getDashboardData(userId: string, filters: DashboardFilters = {}): Promise<DashboardData> {
  const range = reportRange(filters);
  const group = reportGroup(filters.group);
  const geo = filters.geo?.trim().toUpperCase() || null;
  const device = filters.device?.trim() || null;

  const clickWhere = [
    eq(cpaClick.userId, userId),
    gte(cpaClick.createdAt, range.from),
    lt(cpaClick.createdAt, range.to),
    ...geoCondition(geo),
    ...deviceCondition(device),
  ];
  const conversionWhere = [
    eq(cpaConversion.userId, userId),
    gte(cpaConversion.createdAt, range.from),
    lt(cpaConversion.createdAt, range.to),
  ];

  const [wallet, pacer, groups, audit, countries, devices, categories, types] = await Promise.all([
    getWalletSnapshot(userId),
    getPacer(userId, range.timezone, new Date()),
    groupRows(userId, range, group, geo, device),
    db().select().from(auditLogs).where(eq(auditLogs.userId, userId)).orderBy(desc(auditLogs.createdAt)).limit(20),
    db().selectDistinct({ value: cpaClick.country }).from(cpaClick).where(and(eq(cpaClick.userId, userId), sql`${cpaClick.country} is not null`)).orderBy(asc(cpaClick.country)),
    db().selectDistinct({ value: cpaOffer.device }).from(cpaOffer).where(eq(cpaOffer.isActive, true)).orderBy(asc(cpaOffer.device)),
    db().selectDistinct({ value: cpaOffer.category }).from(cpaOffer).where(eq(cpaOffer.isActive, true)).orderBy(asc(cpaOffer.category)),
    db().selectDistinct({ value: cpaOffer.type }).from(cpaOffer).where(eq(cpaOffer.isActive, true)).orderBy(asc(cpaOffer.type)),
  ]);

  const [clicksRow] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(cpaClick)
    .innerJoin(cpaOffer, eq(cpaClick.offerId, cpaOffer.id))
    .where(and(...clickWhere));

  const [fraud] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(fraudLogs)
    .innerJoin(cpaOffer, eq(fraudLogs.offerId, cpaOffer.id))
    .where(
      and(
        eq(fraudLogs.userId, userId),
        gte(fraudLogs.createdAt, range.from),
        lt(fraudLogs.createdAt, range.to),
        ...(geo ? [or(eq(cpaOffer.country, geo), eq(cpaOffer.country, "All"))!] : []),
        ...deviceCondition(device),
      ),
    );

  const [conv] = await db()
    .select({
      pending: sql<number>`(count(*) filter (where ${cpaConversion.status} = 'PENDING'))::int`,
      approved: sql<number>`(count(*) filter (where ${cpaConversion.status} = 'APPROVED'))::int`,
      rejected: sql<number>`(count(*) filter (where ${cpaConversion.status} = 'REJECTED'))::int`,
      total: sql<number>`count(*)::int`,
      approvedEarnings: sql<number>`coalesce(sum(case when ${cpaConversion.status} = 'APPROVED' then ${cpaConversion.payout} else 0 end), 0)::float8`,
      pendingEarnings: sql<number>`coalesce(sum(case when ${cpaConversion.status} = 'PENDING' then ${cpaConversion.payout} else 0 end), 0)::float8`,
    })
    .from(cpaConversion)
    .innerJoin(cpaClick, eq(cpaConversion.clickId, cpaClick.id))
    .innerJoin(cpaOffer, eq(cpaConversion.offerId, cpaOffer.id))
    .where(and(...conversionWhere, ...geoCondition(geo), ...deviceCondition(device)));

  const validClicks = Number(clicksRow?.n ?? 0);
  const approved = Number(conv?.approved ?? 0);
  const total = Number(conv?.total ?? 0);
  const approvedEarnings = Number(conv?.approvedEarnings ?? 0);

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString(), label: range.label, period: range.period, timezone: range.timezone },
    wallet,
    validClicks,
    fraudBlocked: Number(fraud?.n ?? 0),
    conversions: {
      pending: Number(conv?.pending ?? 0),
      approved,
      rejected: Number(conv?.rejected ?? 0),
      total,
    },
    approvedEarnings,
    pendingEarnings: Number(conv?.pendingEarnings ?? 0),
    epc: validClicks ? approvedEarnings / validClicks : 0,
    cr: validClicks ? (total / validClicks) * 100 : 0,
    qualityScore: total ? (approved / total) * 100 : 0,
    group,
    groups,
    pacer,
    audit,
    facets: {
      countries: countries.map((r) => r.value).filter(Boolean) as string[],
      devices: devices.map((r) => r.value),
      categories: categories.map((r) => r.value),
      types: types.map((r) => r.value),
    },
  };
}

/** CSV of the grouped report rows, generated from the same DB aggregates as the page. */
export async function reportCsv(userId: string, filters: DashboardFilters = {}): Promise<string> {
  const range = reportRange(filters);
  const group = reportGroup(filters.group);
  const geo = filters.geo?.trim().toUpperCase() || null;
  const device = filters.device?.trim() || null;
  const rows = await groupRows(userId, range, group, geo, device);
  const header = ["group", "clicks", "leads", "approved", "pending", "rejected", "revenue_usd", "cr_percent", "epc_usd"];
  const escape = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
  return [
    header.join(","),
    ...rows.map((row) =>
      [row.label, row.clicks, row.leads, row.approved, row.pending, row.rejected, row.revenue.toFixed(2), row.cr.toFixed(2), row.epc.toFixed(4)]
        .map(escape)
        .join(","),
    ),
  ].join("\n");
}

/* ------------------------------------------------------------------ offers */

export const OFFER_TABS = ["top", "trending", "new", "bookmarked", "approved"] as const;
export type OfferTab = (typeof OFFER_TABS)[number];

export type OfferFilters = {
  tab?: string | null;
  geo?: string | null;
  device?: string | null;
  category?: string | null;
  type?: string | null;
  minPayout?: string | null;
  maxPayout?: string | null;
};

export type BrowserOffer = typeof cpaOffer.$inferSelect & { bookmarked: boolean };

export function offerTab(value: string | null | undefined): OfferTab {
  return (OFFER_TABS as readonly string[]).includes(value ?? "") ? (value as OfferTab) : "top";
}

export async function browseOffers(userId: string, filters: OfferFilters = {}): Promise<BrowserOffer[]> {
  const tab = offerTab(filters.tab);
  const geo = filters.geo?.trim().toUpperCase() || null;
  const device = filters.device?.trim() || null;
  const category = filters.category?.trim() || null;
  const type = filters.type?.trim() || null;
  const minPayout = filters.minPayout == null || filters.minPayout === "" ? null : Number(filters.minPayout);
  const maxPayout = filters.maxPayout == null || filters.maxPayout === "" ? null : Number(filters.maxPayout);

  const where: SQL[] = [eq(cpaOffer.isActive, true)];
  if (geo) where.push(or(eq(cpaOffer.country, geo), eq(cpaOffer.country, "All"))!);
  if (device) where.push(or(eq(cpaOffer.device, device as "iOS" | "Android" | "Desktop" | "All"), eq(cpaOffer.device, "All"))!);
  if (category) where.push(eq(cpaOffer.category, category));
  if (type) where.push(eq(cpaOffer.type, type as "Mobile App" | "SOI" | "DOI" | "CPS"));
  if (minPayout != null && Number.isFinite(minPayout)) where.push(gte(cpaOffer.payout, minPayout));
  if (maxPayout != null && Number.isFinite(maxPayout)) where.push(lte(cpaOffer.payout, maxPayout));
  if (tab === "approved") where.push(eq(cpaOffer.isApproved, true));

  const bookmarked = sql<boolean>`(${offerBookmarks.userId} is not null)`;
  const columns = { offer: cpaOffer, bookmarked };
  const queryBuilder =
    tab === "bookmarked"
      ? db()
          .select(columns)
          .from(cpaOffer)
          .innerJoin(offerBookmarks, and(eq(offerBookmarks.offerId, cpaOffer.id), eq(offerBookmarks.userId, userId)))
      : db()
          .select(columns)
          .from(cpaOffer)
          .leftJoin(offerBookmarks, and(eq(offerBookmarks.offerId, cpaOffer.id), eq(offerBookmarks.userId, userId)));

  const order =
    tab === "new"
      ? [desc(cpaOffer.createdAt)]
      : tab === "trending"
        ? [desc(cpaOffer.isTrending), desc(cpaOffer.payout), desc(cpaOffer.createdAt)]
        : tab === "bookmarked"
          ? [desc(offerBookmarks.createdAt)]
          : [desc(cpaOffer.isTop), desc(cpaOffer.isTrending), desc(cpaOffer.payout), desc(cpaOffer.createdAt)];

  const rows = await queryBuilder.where(and(...where)).orderBy(...order).limit(100);
  return rows.map((row) => ({ ...row.offer, bookmarked: Boolean(row.bookmarked) }));
}

export async function offerFacets() {
  const [countries, devices, categories, types, money] = await Promise.all([
    db().selectDistinct({ value: cpaOffer.country }).from(cpaOffer).where(eq(cpaOffer.isActive, true)).orderBy(asc(cpaOffer.country)),
    db().selectDistinct({ value: cpaOffer.device }).from(cpaOffer).where(eq(cpaOffer.isActive, true)).orderBy(asc(cpaOffer.device)),
    db().selectDistinct({ value: cpaOffer.category }).from(cpaOffer).where(eq(cpaOffer.isActive, true)).orderBy(asc(cpaOffer.category)),
    db().selectDistinct({ value: cpaOffer.type }).from(cpaOffer).where(eq(cpaOffer.isActive, true)).orderBy(asc(cpaOffer.type)),
    db().select({ min: sql<number>`coalesce(min(${cpaOffer.payout}), 0)::float8`, max: sql<number>`coalesce(max(${cpaOffer.payout}), 0)::float8` }).from(cpaOffer).where(eq(cpaOffer.isActive, true)),
  ]);
  return {
    countries: countries.map((r) => r.value).filter(Boolean) as string[],
    devices: devices.map((r) => r.value),
    categories: categories.map((r) => r.value),
    types: types.map((r) => r.value),
    payout: { min: Number(money[0]?.min ?? 0), max: Number(money[0]?.max ?? 0) },
  };
}

export async function toggleBookmark(userId: string, offerId: string): Promise<boolean> {
  const [existing] = await db()
    .select({ offerId: offerBookmarks.offerId })
    .from(offerBookmarks)
    .where(and(eq(offerBookmarks.userId, userId), eq(offerBookmarks.offerId, offerId)))
    .limit(1);
  if (existing) {
    await db().delete(offerBookmarks).where(and(eq(offerBookmarks.userId, userId), eq(offerBookmarks.offerId, offerId)));
    return false;
  }
  await db().insert(offerBookmarks).values({ userId, offerId });
  await writeAudit(userId, "offer_bookmarked", { offerId });
  return true;
}

/* ------------------------------------------------------------------ tracking links */

export type CreateLinkInput = {
  offerId: string;
  trafficSource?: string | null;
  creative?: string | null;
  landingPage?: string | null;
  sub1?: string | null;
  sub2?: string | null;
  sub3?: string | null;
  sub4?: string | null;
  sub5?: string | null;
  short?: boolean;
};

export type CreatedLink = {
  id: string;
  offerId: string;
  url: string;
  shortUrl: string;
  qrUrl: string;
  shortCode: string;
};

export async function createTrackingLink(userId: string, input: CreateLinkInput): Promise<CreatedLink> {
  const [offer] = await db()
    .select()
    .from(cpaOffer)
    .where(and(eq(cpaOffer.id, input.offerId), eq(cpaOffer.isActive, true)))
    .limit(1);
  if (!offer) throw new CoreError("That offer is not active.", 404, "offer_not_found");

  const id = createId("clk");
  const shortCode = createCode(8);
  const clean = (value: string | null | undefined, max = 120) => value?.trim().slice(0, max) || null;

  await db().insert(publisherLinks).values({
    id,
    userId,
    offerId: offer.id,
    shortCode,
    trafficSource: clean(input.trafficSource, 40),
    creative: clean(input.creative, 80),
    landingPage: clean(input.landingPage, 200),
    sub1: clean(input.sub1),
    sub2: clean(input.sub2),
    sub3: clean(input.sub3),
    sub4: clean(input.sub4),
    sub5: clean(input.sub5),
  });

  const params = new URLSearchParams({ offer: offer.id });
  for (const [index, value] of [input.sub1, input.sub2, input.sub3, input.sub4, input.sub5].entries()) {
    const v = clean(value);
    if (v) params.set(`sub${index + 1}`, v);
  }
  const origin = appUrl().replace(/\/+$/, "");
  const url = `${origin}/r/${id}?${params.toString()}`;
  const shortUrl = `${origin}/s/${shortCode}`;
  const qrUrl = `${origin}/api/qr?url=${encodeURIComponent(shortUrl)}`;

  await writeAudit(userId, "link_created", {
    linkId: id,
    offerId: offer.id,
    offerName: offer.name,
    shortCode,
    trafficSource: input.trafficSource ?? null,
    sub1: input.sub1 ?? null,
  });

  return { id, offerId: offer.id, url, shortUrl, qrUrl, shortCode };
}

/** Rebuild the canonical /r/<id> URL from a stored link row. */
export function trackingUrlFor(link: {
  id: string;
  offerId: string;
  sub1?: string | null;
  sub2?: string | null;
  sub3?: string | null;
  sub4?: string | null;
  sub5?: string | null;
}) {
  const params = new URLSearchParams({ offer: link.offerId });
  for (const [index, value] of [link.sub1, link.sub2, link.sub3, link.sub4, link.sub5].entries()) {
    if (value) params.set(`sub${index + 1}`, value);
  }
  return `${appUrl().replace(/\/+$/, "")}/r/${link.id}?${params.toString()}`;
}

export async function publisherLink(id: string) {
  const [row] = await db()
    .select({ link: publisherLinks, offer: cpaOffer })
    .from(publisherLinks)
    .innerJoin(cpaOffer, eq(publisherLinks.offerId, cpaOffer.id))
    .where(eq(publisherLinks.id, id))
    .limit(1);
  return row ?? null;
}

export async function incrementLinkClicks(id: string) {
  await db().update(publisherLinks).set({ clicks: sql`${publisherLinks.clicks} + 1` }).where(eq(publisherLinks.id, id));
}

export async function shortLink(code: string) {
  const [row] = await db().select().from(publisherLinks).where(eq(publisherLinks.shortCode, code)).limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------------ lockers */

export type CreateLockerInput = {
  type: LockerType;
  name: string;
  title?: string | null;
  template?: string | null;
  unlockCondition?: string | null;
  lockedUrl?: string | null;
  unlockDuration?: string | null;
  videoUrl?: string | null;
  overlayText?: string | null;
  pointsPerDollar?: string | number | null;
};

export async function createLocker(userId: string, input: CreateLockerInput) {
  const name = input.name.trim().slice(0, 120);
  if (name.length < 2) throw new CoreError("Give the locker a name.", 400, "name_required");
  const id = createId("lck");
  const parseUrl = (value: string | null | undefined) => {
    try {
      const url = new URL(value ?? "");
      return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
    } catch {
      return null;
    }
  };
  const lockedUrl = input.type === "url" || input.type === "file" ? parseUrl(input.lockedUrl) : null;
  if ((input.type === "url" || input.type === "file") && !lockedUrl) {
    throw new CoreError("Paste a valid locked URL.", 400, "invalid_url");
  }
  const videoUrl = input.type === "video" ? parseUrl(input.videoUrl) : null;
  if (input.type === "video" && !videoUrl) throw new CoreError("Paste a valid video URL.", 400, "invalid_url");

  const points = Number(input.pointsPerDollar ?? 100);
  if (input.type === "offer_wall" && (!Number.isFinite(points) || points <= 0)) {
    throw new CoreError("Points per $1 must be greater than zero.", 400, "invalid_points");
  }

  await db().insert(publisherLockers).values({
    id,
    userId,
    type: input.type,
    name,
    title: (input.title ?? "").trim().slice(0, 160),
    template: (input.template ?? "clean").trim().slice(0, 40) || "clean",
    unlockCondition: (input.unlockCondition ?? "Complete 1 Offer").trim().slice(0, 120),
    lockedUrl,
    unlockDuration: ["24h", "720h", "0h"].includes(input.unlockDuration ?? "") ? input.unlockDuration! : "24h",
    videoUrl,
    overlayText: (input.overlayText ?? "").trim().slice(0, 300),
    pointsPerDollar: Number.isFinite(points) ? points : 100,
  });

  await writeAudit(userId, "locker_created", { lockerId: id, type: input.type, name });
  return { id, name, type: input.type };
}

export async function listLockers(userId: string) {
  return db().select().from(publisherLockers).where(eq(publisherLockers.userId, userId)).orderBy(desc(publisherLockers.createdAt)).limit(50);
}

export async function getLocker(id: string) {
  const [row] = await db().select().from(publisherLockers).where(eq(publisherLockers.id, id)).limit(1);
  return row ?? null;
}

export function lockerEmbed(lockerId: string): string {
  const origin = appUrl().replace(/\/+$/, "");
  return `<script src="${origin}/api/locker/script?id=${lockerId}" async></script>`;
}

export function lockerLink(lockerId: string): string {
  return `${appUrl().replace(/\/+$/, "")}/locker/${lockerId}`;
}

/* ------------------------------------------------------------------ smartlinks and landing pages */

export async function createSmartLink(userId: string, name: string) {
  const id = createId("sml");
  const slug = `${slugify(name || "smartlink") || "smartlink"}-${createCode(5)}`;
  await db().insert(smartLinks).values({ id, userId, name: (name || "SmartLink").trim().slice(0, 100), slug });
  await writeAudit(userId, "smartlink_created", { smartLinkId: id, slug });
  return { id, slug, url: `${appUrl().replace(/\/+$/, "")}/smart/${slug}` };
}

export async function getSmartLink(slug: string) {
  const [row] = await db().select().from(smartLinks).where(eq(smartLinks.slug, slug)).limit(1);
  return row ?? null;
}

export async function listSmartLinks(userId: string) {
  return db()
    .select()
    .from(smartLinks)
    .where(eq(smartLinks.userId, userId))
    .orderBy(desc(smartLinks.createdAt))
    .limit(20);
}

export async function bestOfferForTraffic(geo: string | null, device: string | null) {
  const country = (geo ?? "").toUpperCase() || "All";
  const normalizedDevice = device === "iOS" || device === "Android" || device === "Desktop" ? device : "Desktop";
  const rows = await query<typeof cpaOffer.$inferSelect>(sql`
    select o.*,
      case when o.country = ${country} then 1 else 0 end as geo_rank,
      case when o.device = ${normalizedDevice} then 1 when o.device = 'All' then 0 else -1 end as device_rank,
      coalesce(conv.epc, 0) as epc
    from ${cpaOffer} o
    left join (
      select c.offer_id,
        case when count(c.id) > 0 then coalesce(sum(v.payout) filter (where v.status = 'APPROVED'), 0) / count(c.id) else 0 end as epc
      from ${cpaClick} c
      left join ${cpaConversion} v on v.click_id = c.id
      group by c.offer_id
    ) conv on conv.offer_id = o.id
    where o.is_active = true and o.is_approved = true
      and (o.country = ${country} or o.country = 'All')
    order by geo_rank desc, device_rank desc, epc desc, o.payout desc, o.created_at desc
    limit 1
  `);
  return rows[0] ?? null;
}

export async function listLandingPages(userId: string) {
  return db()
    .select()
    .from(landingPages)
    .where(or(isNull(landingPages.userId), eq(landingPages.userId, userId)))
    .orderBy(desc(landingPages.createdAt))
    .limit(50);
}

export async function getLandingPage(slug: string) {
  const [row] = await db()
    .select({ page: landingPages, offer: cpaOffer })
    .from(landingPages)
    .leftJoin(cpaOffer, eq(landingPages.offerId, cpaOffer.id))
    .where(eq(landingPages.slug, slug))
    .limit(1);
  return row ?? null;
}

/* ------------------------------------------------------------------ postbacks and webhooks */

export async function getPublisherPostback(userId: string) {
  const [row] = await db()
    .select()
    .from(publisherPostbacks)
    .where(eq(publisherPostbacks.userId, userId))
    .orderBy(desc(publisherPostbacks.createdAt))
    .limit(1);
  return row ?? null;
}

export async function savePublisherPostback(userId: string, rawUrl: string) {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new CoreError("Enter a valid postback URL.", 400, "invalid_url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new CoreError("The postback URL must be http or https.", 400, "invalid_url");
  }
  const id = createId("pst");
  await db().insert(publisherPostbacks).values({ id, userId, url: url.toString() });
  await writeAudit(userId, "postback_created", { postbackId: id, url: url.toString() });
  return { id, url: url.toString() };
}

export function expandPostbackMacros(url: string, values: Record<string, string>) {
  let out = url;
  for (const [key, value] of Object.entries(values)) {
    out = out.replaceAll(`{${key}}`, encodeURIComponent(value));
  }
  return out;
}

export async function testPublisherPostback(userId: string, rawUrl: string) {
  const values = {
    clickid: `test_${createCode(10)}`,
    click_id: `test_${createCode(10)}`,
    payout: "1.00",
    status: "approved",
    sub1: "postback-test",
    offer_id: "offer-test",
    source: "leadxmedia",
  };
  const expanded = expandPostbackMacros(rawUrl.trim(), values);
  const id = createId("pbl");
  let responseStatus: number | null = null;
  let responseBody = "";
  let status = "tested";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(expanded, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": "LeadXMedia-Postback-Test/1.0" },
      body: JSON.stringify(values),
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    responseStatus = response.status;
    responseBody = (await response.text()).slice(0, 1000);
    status = response.ok ? "200" : String(response.status);
  } catch (error) {
    status = "failed";
    responseBody = error instanceof Error ? error.message.slice(0, 500) : "Request failed";
  }
  await db().insert(postbackLogs).values({
    id,
    clickId: values.clickid,
    userId,
    rawData: { ...values, url: expanded },
    status,
    url: expanded,
    responseStatus,
    responseBody,
    source: "test",
  });
  await writeAudit(userId, "postback_tested", { postbackId: id, url: expanded, responseStatus });
  return { id, status, responseStatus, responseBody };
}

export async function getPostbackLogs(userId: string, limit = 20) {
  return db()
    .select()
    .from(postbackLogs)
    .where(eq(postbackLogs.userId, userId))
    .orderBy(desc(postbackLogs.createdAt))
    .limit(Math.max(1, Math.min(100, limit)));
}

export async function getPublisherWebhook(userId: string) {
  const [row] = await db()
    .select()
    .from(publisherWebhooks)
    .where(eq(publisherWebhooks.userId, userId))
    .orderBy(desc(publisherWebhooks.createdAt))
    .limit(1);
  return row ?? null;
}

export async function savePublisherWebhook(userId: string, rawUrl: string) {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new CoreError("Enter a valid webhook URL.", 400, "invalid_url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new CoreError("The webhook URL must be http or https.", 400, "invalid_url");
  }
  const id = createId("pwh");
  await db().insert(publisherWebhooks).values({
    id,
    userId,
    url: url.toString(),
    secret: randomBytes(24).toString("hex"),
  });
  await writeAudit(userId, "webhook_saved", { webhookId: id, url: url.toString() });
  return { id, url: url.toString() };
}

/** Fire-and-log conversion webhook. Failures never undo the conversion. */
export async function sendConversionWebhook(userId: string, payload: Record<string, unknown>) {
  const webhook = await getPublisherWebhook(userId).catch(() => null);
  if (!webhook || !webhook.enabled) return;
  let status = "failed";
  let responseStatus: number | null = null;
  let responseBody = "";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const body = JSON.stringify(payload);
    const signature = createHmac("sha256", webhook.secret).update(body).digest("hex");
    const response = await fetch(webhook.url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-leadxmedia-signature": signature },
      body,
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    responseStatus = response.status;
    responseBody = (await response.text()).slice(0, 1000);
    status = response.ok ? "succeeded" : "failed";
  } catch (error) {
    responseBody = error instanceof Error ? error.message.slice(0, 500) : "Request failed";
  }
  await db()
    .insert(publisherWebhookLogs)
    .values({
      id: createId("whl"),
      webhookId: webhook.id,
      event: "conversion",
      payload,
      status,
      responseStatus,
      responseBody,
    })
    .catch(() => undefined);
}

export async function getWebhookLogs(userId: string, limit = 10) {
  const webhook = await getPublisherWebhook(userId).catch(() => null);
  if (!webhook) return [];
  return db()
    .select()
    .from(publisherWebhookLogs)
    .where(eq(publisherWebhookLogs.webhookId, webhook.id))
    .orderBy(desc(publisherWebhookLogs.createdAt))
    .limit(limit);
}

/* ------------------------------------------------------------------ API keys and feed */

export async function listApiKeys(userId: string) {
  return db()
    .select()
    .from(publisherApiKeys)
    .where(eq(publisherApiKeys.userId, userId))
    .orderBy(desc(publisherApiKeys.createdAt))
    .limit(20);
}

export async function createApiKey(userId: string, name: string) {
  const plaintext = `lxm_${randomBytes(24).toString("base64url")}`;
  const prefix = plaintext.slice(0, 12);
  const hash = createHash("sha256").update(plaintext).digest("hex");
  const id = createId("pak");
  await db().insert(publisherApiKeys).values({ id, userId, name: name.trim().slice(0, 80) || "Feed key", prefix, hash });
  await db()
    .insert(kvStore)
    .values({ key: `apikey_reveal:${id}`, value: { plaintext, userId } })
    .onConflictDoUpdate({ target: kvStore.key, set: { value: { plaintext, userId } } });
  await writeAudit(userId, "api_key_created", { apiKeyId: id, prefix });
  return { id, plaintext, prefix };
}

/** Read a freshly generated key for the one-time reveal on the tracking page. */
export async function revealApiKey(userId: string, id: string) {
  const [row] = await db().select().from(kvStore).where(eq(kvStore.key, `apikey_reveal:${id}`)).limit(1);
  const value = row?.value as { plaintext?: string; userId?: string } | undefined;
  if (!value || value.userId !== userId) return null;
  const [key] = await db()
    .select({ id: publisherApiKeys.id })
    .from(publisherApiKeys)
    .where(and(eq(publisherApiKeys.id, id), eq(publisherApiKeys.userId, userId)))
    .limit(1);
  if (!key) return null;
  // Shown once: the plaintext is removed from kv as soon as the page reveals it.
  await db().delete(kvStore).where(eq(kvStore.key, `apikey_reveal:${id}`)).catch(() => undefined);
  return value.plaintext ?? null;
}

export async function revokeApiKey(userId: string, id: string) {
  await db()
    .update(publisherApiKeys)
    .set({ revokedAt: new Date() })
    .where(and(eq(publisherApiKeys.id, id), eq(publisherApiKeys.userId, userId)));
  await writeAudit(userId, "api_key_revoked", { apiKeyId: id });
}

export async function findApiKey(plaintext: string) {
  const hash = createHash("sha256").update(plaintext).digest("hex");
  const [row] = await db()
    .select()
    .from(publisherApiKeys)
    .where(and(eq(publisherApiKeys.hash, hash), isNull(publisherApiKeys.revokedAt)))
    .limit(1);
  if (row) {
    await db().update(publisherApiKeys).set({ lastUsedAt: new Date() }).where(eq(publisherApiKeys.id, row.id));
  }
  return row ?? null;
}

export async function activeOffers() {
  return db().select().from(cpaOffer).where(eq(cpaOffer.isActive, true)).orderBy(desc(cpaOffer.payout));
}

/* ------------------------------------------------------------------ notifications, tickets, FAQs, callbacks */

export async function getNotifications(userId: string, limit = 12) {
  return db()
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function unreadNotificationCount(userId: string) {
  const [row] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));
  return Number(row?.n ?? 0);
}

export async function markNotificationRead(userId: string, id: string) {
  await db()
    .update(notifications)
    .set({ read: true })
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
  await writeAudit(userId, "notification_read", { notificationId: id });
}

export async function getTickets(userId: string) {
  return db()
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, userId))
    .orderBy(desc(supportTickets.createdAt))
    .limit(50);
}

export async function createTicket(userId: string, subject: string, message: string) {
  const cleanSubject = subject.trim().slice(0, 160);
  const cleanMessage = message.trim().slice(0, 4000);
  if (cleanSubject.length < 3) throw new CoreError("Write a ticket title.", 400, "subject_required");
  if (cleanMessage.length < 5) throw new CoreError("Write a message for support.", 400, "message_required");
  const id = createId("tkt");
  await db().insert(supportTickets).values({ id, userId, subject: cleanSubject, message: cleanMessage });
  await writeAudit(userId, "ticket_created", { ticketId: id, subject: cleanSubject });
  return { id };
}

export async function listCallbacks(userId: string) {
  return db()
    .select()
    .from(callbackRequests)
    .where(eq(callbackRequests.userId, userId))
    .orderBy(desc(callbackRequests.createdAt))
    .limit(10);
}

export async function getFaqs() {
  return db().select().from(faqs).where(eq(faqs.isActive, true)).orderBy(asc(faqs.sortOrder), asc(faqs.createdAt));
}

export async function createCallback(userId: string, phone: string, note: string) {
  const cleanPhone = phone.trim().slice(0, 40);
  if (cleanPhone.length < 6) throw new CoreError("Enter a phone number or Telegram handle.", 400, "phone_required");
  await db().insert(callbackRequests).values({ id: createId("cbr"), userId, phone: cleanPhone, note: note.trim().slice(0, 500) });
  await writeAudit(userId, "callback_requested", { phone: cleanPhone });
}

/* ------------------------------------------------------------------ referral and bonus */

export async function getReferralSummary(userId: string) {
  const [row] = await db()
    .select({
      count: sql<number>`count(*)::int`,
      earnings: sql<number>`coalesce(sum(${publisherReferrals.earnings}), 0)::float8`,
    })
    .from(publisherReferrals)
    .where(eq(publisherReferrals.referrerUserId, userId));
  const [wallet] = await db().select({ totalEarned: user.totalEarned }).from(user).where(eq(user.id, userId)).limit(1);
  return {
    count: Number(row?.count ?? 0),
    earnings: Number(row?.earnings ?? 0),
    lifetime: Number(wallet?.totalEarned ?? 0),
    bonusUnlocked: Number(wallet?.totalEarned ?? 0) >= 100,
  };
}

export async function saveReferralLink(userId: string, link: string) {
  const key = `referral_link:${userId}`;
  await db()
    .insert(kvStore)
    .values({ key, value: { link } })
    .onConflictDoUpdate({ target: kvStore.key, set: { value: { link } } });
  return link;
}

export async function claimReferral(referredUserId: string, referrerUserId: string) {
  if (!referrerUserId || referrerUserId === referredUserId) return;
  const [referrer] = await db().select({ id: user.id }).from(user).where(eq(user.id, referrerUserId)).limit(1);
  if (!referrer) return;
  await db()
    .insert(publisherReferrals)
    .values({ id: createId("prf"), referrerUserId, referredUserId })
    .onConflictDoNothing();
  await writeAudit(referrerUserId, "referral_created", { referredUserId });
}

/* ------------------------------------------------------------------ payout helpers */

export async function payoutHistory(userId: string, limit = 20) {
  return db()
    .select()
    .from(cpaPayoutRequest)
    .where(eq(cpaPayoutRequest.userId, userId))
    .orderBy(desc(cpaPayoutRequest.createdAt))
    .limit(limit);
}

export function payoutMethodLabel(method: string) {
  return method as CpaPayoutMethod;
}
