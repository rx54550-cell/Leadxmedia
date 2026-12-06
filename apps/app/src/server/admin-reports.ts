import "server-only";

import { cpaClick, cpaConversion, cpaOffer, fraudLogs, publisherAccount, user } from "@leadxmedia/db";
import { and, asc, eq, gte, sql, type SQL } from "drizzle-orm";
import { db, query } from "./db";
import { startOfUtcDay } from "./admin-network";

export const REPORT_RANGES = ["today", "7d", "30d", "90d", "all"] as const;
export type ReportRange = (typeof REPORT_RANGES)[number];

export const REPORT_GROUPS = ["offer", "publisher", "advertiser", "geo", "device", "date"] as const;
export type ReportGroup = (typeof REPORT_GROUPS)[number];

export type ReportFilters = {
  q?: string;
  range?: string;
  group?: string;
  offer?: string;
  advertiser?: string;
  publisher?: string;
  country?: string;
};

const clean = (v?: string) => v?.trim() || undefined;

export const rangeFrom = (range: string | undefined): Date => {
  const now = new Date();
  switch (range) {
    case "today":
      return startOfUtcDay(now);
    case "7d":
      return new Date(now.getTime() - 7 * 86_400_000);
    case "30d":
      return new Date(now.getTime() - 30 * 86_400_000);
    case "90d":
      return new Date(now.getTime() - 90 * 86_400_000);
    default:
      return new Date("2000-01-01T00:00:00.000Z");
  }
};

const GROUP_EXPR: Record<ReportGroup, SQL> = {
  offer: sql`coalesce(nullif(${cpaOffer.name}, ''), 'Unknown offer')`,
  publisher: sql`coalesce(nullif(${user.email}, ''), 'Unknown publisher')`,
  advertiser: sql`coalesce(nullif(${cpaOffer.advertiserName}, ''), 'Unassigned')`,
  geo: sql`coalesce(nullif(${cpaClick.country}, ''), 'Unknown')`,
  device: sql`case when ${cpaClick.userAgent} ~* 'iphone|ipad|ipod' then 'iOS' when ${cpaClick.userAgent} ~* 'android' then 'Android' else 'Desktop' end`,
  date: sql`to_char(${cpaClick.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`,
};

export type ReportRow = {
  label: string;
  clicks: number;
  conversions: number;
  approved: number;
  pending: number;
  rejected: number;
  payout: number;
  revenue: number;
  cr: number;
  epc: number;
  margin: number;
};

function whereClause(f: ReportFilters, start: Date): SQL {
  const conds: SQL[] = [sql`${cpaClick.createdAt} >= ${start}`];
  if (clean(f.offer)) conds.push(sql`${cpaOffer.id} = ${f.offer}`);
  if (clean(f.advertiser)) conds.push(sql`${cpaOffer.advertiserId} = ${f.advertiser}`);
  if (clean(f.publisher)) conds.push(sql`${cpaClick.userId} = ${f.publisher}`);
  if (clean(f.country)) conds.push(sql`${cpaClick.country} = ${f.country}`);
  return sql.join(conds, sql` and `);
}

export type ReportTotals = {
  clicks: number;
  conversions: number;
  approved: number;
  pending: number;
  rejected: number;
  payout: number;
  revenue: number;
  margin: number;
  cr: number;
  epc: number;
  fraud: number;
};

export async function reportTotals(f: ReportFilters = {}): Promise<ReportTotals> {
  const start = rangeFrom(f.range);
  const where = whereClause(f, start);
  const rows = await query<{
    clicks: number;
    conversions: number;
    approved: number;
    pending: number;
    rejected: number;
    payout: number;
    revenue: number;
  }>(sql`
    select
      count(${cpaClick.id})::int as clicks,
      count(${cpaConversion.id}) filter (where ${cpaConversion.status} <> 'REJECTED')::int as conversions,
      count(${cpaConversion.id}) filter (where ${cpaConversion.status} = 'APPROVED')::int as approved,
      count(${cpaConversion.id}) filter (where ${cpaConversion.status} = 'PENDING')::int as pending,
      count(${cpaConversion.id}) filter (where ${cpaConversion.status} = 'REJECTED')::int as rejected,
      coalesce(sum(${cpaConversion.payout}) filter (where ${cpaConversion.status} = 'APPROVED'), 0)::float8 as payout,
      coalesce(sum(
        (case when ${cpaOffer.payout} > 0 then ${cpaConversion.payout} / ${cpaOffer.payout} else 1 end)
        * ${cpaOffer.advertiserRevenue}
      ) filter (where ${cpaConversion.status} = 'APPROVED'), 0)::float8 as revenue
    from ${cpaClick}
    join ${cpaOffer} on ${cpaOffer.id} = ${cpaClick.offerId}
    left join ${cpaConversion} on ${cpaConversion.clickId} = ${cpaClick.id}
    where ${where}
  `);

  const fraudConds: SQL[] = [gte(fraudLogs.createdAt, start)];
  if (clean(f.offer)) fraudConds.push(eq(fraudLogs.offerId, f.offer!));
  if (clean(f.publisher)) fraudConds.push(eq(fraudLogs.userId, f.publisher!));
  const [fraud] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(fraudLogs)
    .innerJoin(cpaOffer, eq(cpaOffer.id, fraudLogs.offerId))
    .where(
      and(
        ...fraudConds,
        ...(clean(f.advertiser) ? [eq(cpaOffer.advertiserId, f.advertiser!)] : []),
        ...(clean(f.country) ? [sql`false`] : []),
      ),
    );

  const r = rows[0];
  const clicks = Number(r?.clicks ?? 0);
  const conversions = Number(r?.conversions ?? 0);
  const revenue = Number(r?.revenue ?? 0);
  const payout = Number(r?.payout ?? 0);
  return {
    clicks,
    conversions,
    approved: Number(r?.approved ?? 0),
    pending: Number(r?.pending ?? 0),
    rejected: Number(r?.rejected ?? 0),
    payout,
    revenue,
    margin: revenue - payout,
    cr: clicks > 0 ? (conversions / clicks) * 100 : 0,
    epc: clicks > 0 ? revenue / clicks : 0,
    fraud: Number(fraud?.n ?? 0),
  };
}

export async function reportRows(f: ReportFilters = {}, limit = 500): Promise<ReportRow[]> {
  const group = (REPORT_GROUPS.includes(f.group as ReportGroup) ? f.group : "offer") as ReportGroup;
  const start = rangeFrom(f.range);
  const where = whereClause(f, start);
  const order = group === "date" ? sql`1 asc` : sql`8 desc, 2 desc`;

  const rows = await query<{
    label: string;
    clicks: number;
    conversions: number;
    approved: number;
    pending: number;
    rejected: number;
    payout: number;
    revenue: number;
  }>(sql`
    select
      ${GROUP_EXPR[group]} as label,
      count(${cpaClick.id})::int as clicks,
      count(${cpaConversion.id}) filter (where ${cpaConversion.status} <> 'REJECTED')::int as conversions,
      count(${cpaConversion.id}) filter (where ${cpaConversion.status} = 'APPROVED')::int as approved,
      count(${cpaConversion.id}) filter (where ${cpaConversion.status} = 'PENDING')::int as pending,
      count(${cpaConversion.id}) filter (where ${cpaConversion.status} = 'REJECTED')::int as rejected,
      coalesce(sum(${cpaConversion.payout}) filter (where ${cpaConversion.status} = 'APPROVED'), 0)::float8 as payout,
      coalesce(sum(
        (case when ${cpaOffer.payout} > 0 then ${cpaConversion.payout} / ${cpaOffer.payout} else 1 end)
        * ${cpaOffer.advertiserRevenue}
      ) filter (where ${cpaConversion.status} = 'APPROVED'), 0)::float8 as revenue
    from ${cpaClick}
    join ${cpaOffer} on ${cpaOffer.id} = ${cpaClick.offerId}
    left join ${cpaConversion} on ${cpaConversion.clickId} = ${cpaClick.id}
    join ${user} on ${user.id} = ${cpaClick.userId}
    where ${where}
    group by 1
    order by ${order}
    limit ${limit}
  `);

  const q = clean(f.q)?.toLowerCase();
  return rows
    .map((r) => {
      const clicks = Number(r.clicks ?? 0);
      const conversions = Number(r.conversions ?? 0);
      const revenue = Number(r.revenue ?? 0);
      const payout = Number(r.payout ?? 0);
      return {
        label: r.label,
        clicks,
        conversions,
        approved: Number(r.approved ?? 0),
        pending: Number(r.pending ?? 0),
        rejected: Number(r.rejected ?? 0),
        payout,
        revenue,
        margin: revenue - payout,
        cr: clicks > 0 ? (conversions / clicks) * 100 : 0,
        epc: clicks > 0 ? revenue / clicks : 0,
      };
    })
    .filter((r) => !q || r.label.toLowerCase().includes(q));
}

export async function reportFacets() {
  const [offers, advertisers, countries, publishers] = await Promise.all([
    db()
      .select({ id: cpaOffer.id, name: cpaOffer.name })
      .from(cpaOffer)
      .orderBy(asc(cpaOffer.name))
      .limit(2000),
    db()
      .selectDistinct({ id: cpaOffer.advertiserId, name: cpaOffer.advertiserName })
      .from(cpaOffer)
      .where(sql`${cpaOffer.advertiserId} is not null`)
      .orderBy(asc(cpaOffer.advertiserName)),
    db()
      .selectDistinct({ value: cpaClick.country })
      .from(cpaClick)
      .where(sql`${cpaClick.country} is not null`)
      .orderBy(asc(cpaClick.country)),
    db()
      .select({ id: user.id, email: user.email, name: user.name })
      .from(publisherAccount)
      .innerJoin(user, eq(user.id, publisherAccount.userId))
      .orderBy(asc(user.email))
      .limit(2000),
  ]);
  return {
    offers,
    advertisers: advertisers
      .filter((a): a is { id: string; name: string } => !!a.id && !!a.name)
      .map((a) => ({ id: a.id, name: a.name })),
    countries: countries.map((c) => c.value).filter((v): v is string => !!v),
    publishers,
  };
}
