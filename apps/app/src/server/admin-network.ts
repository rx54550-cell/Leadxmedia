import "server-only";

import { sql } from "drizzle-orm";
import { query } from "./db";

const DAY = 86_400_000;

export const startOfUtcDay = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

export type PeriodFigures = {
  revenue: number;
  payout: number;
  margin: number;
  clicks: number;
  conversions: number;
  cr: number;
  epc: number;
};

export type NetworkDashboard = {
  today: PeriodFigures;
  week: PeriodFigures;
  month: PeriodFigures;
  pending: { advertisers: number; publishers: number; offers: number; payouts: number };
  fraud24h: number;
  chart: { hour: string; clicks: number; conversions: number; revenue: number }[];
  topOffers: { id: string; name: string; conversions: number; revenue: number; payout: number }[];
  topPublishers: { id: string; name: string; email: string; conversions: number; payout: number }[];
  topAdvertisers: { id: string; name: string; conversions: number; revenue: number }[];
  generatedAt: Date;
};

const n = (v: unknown) => (v == null ? 0 : Number(v));

const figures = (clicks: number, conv: number, revenue: number, payout: number): PeriodFigures => ({
  revenue,
  payout,
  margin: revenue - payout,
  clicks,
  conversions: conv,
  cr: clicks > 0 ? conv / clicks : 0,
  epc: clicks > 0 ? revenue / clicks : 0,
});

/** One read of the network's money, volume and queue depth. Every figure is a SQL aggregate. */
export async function networkDashboard(): Promise<NetworkDashboard> {
  const now = new Date();
  const today = startOfUtcDay(now);
  const week = new Date(today.getTime() - 6 * DAY);
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [clicksRow] = await query<{ today: unknown; week: unknown; month: unknown }>(sql`
    select
      count(*) filter (where created_at >= ${today}) as today,
      count(*) filter (where created_at >= ${week}) as week,
      count(*) filter (where created_at >= ${month}) as month
    from cpa_click
  `);

  const [convRow] = await query<Record<string, unknown>>(sql`
    select
      count(*) filter (where c.created_at >= ${today}) as conv_today,
      count(*) filter (where c.created_at >= ${week}) as conv_week,
      count(*) filter (where c.created_at >= ${month}) as conv_month,
      coalesce(sum(case when c.created_at >= ${today} then c.payout else 0 end), 0) as payout_today,
      coalesce(sum(case when c.created_at >= ${week} then c.payout else 0 end), 0) as payout_week,
      coalesce(sum(case when c.created_at >= ${month} then c.payout else 0 end), 0) as payout_month,
      coalesce(sum(case when c.created_at >= ${today} then coalesce(nullif(o.advertiser_revenue, 0), c.payout) else 0 end), 0) as rev_today,
      coalesce(sum(case when c.created_at >= ${week} then coalesce(nullif(o.advertiser_revenue, 0), c.payout) else 0 end), 0) as rev_week,
      coalesce(sum(case when c.created_at >= ${month} then coalesce(nullif(o.advertiser_revenue, 0), c.payout) else 0 end), 0) as rev_month
    from cpa_conversion c
    join cpa_offer o on o.id = c.offer_id
    where c.status = 'APPROVED'
  `);

  const [pending] = await query<Record<string, unknown>>(sql`
    select
      (select count(*) from advertiser_account a
        where not exists (
          select 1 from advertiser_activity v
          where v.advertiser_id = a.user_id and v.kind in ('admin.approved', 'admin.rejected')
        )) as advertisers,
      (select count(*) from "user" u
        where u.role = 'PUBLISHER'
          and u.email_verified = true
          and u.created_at >= ${new Date(today.getTime() - 30 * DAY)}
          and not exists (
            select 1 from publisher_account p where p.user_id = u.id and p.approved_at is not null
          )) as publishers,
      (select count(*) from cpa_offer where status = 'PENDING') as offers,
      (select count(*) from cpa_payout_request where status = 'PENDING') as payouts
  `);

  const [fraud] = await query<{ n: unknown }>(sql`
    select count(*) as n from fraud_logs where created_at >= now() - interval '24 hours'
  `);

  const clickHours = await query<{ hour: string; n: unknown }>(sql`
    select to_char(date_trunc('hour', created_at), 'YYYY-MM-DD"T"HH24:00:00"Z"') as hour, count(*) as n
    from cpa_click
    where created_at >= now() - interval '24 hours'
    group by 1 order by 1
  `);
  const convHours = await query<{ hour: string; n: unknown; revenue: unknown }>(sql`
    select to_char(date_trunc('hour', c.created_at), 'YYYY-MM-DD"T"HH24:00:00"Z"') as hour,
      count(*) as n,
      coalesce(sum(coalesce(nullif(o.advertiser_revenue, 0), c.payout)), 0) as revenue
    from cpa_conversion c
    join cpa_offer o on o.id = c.offer_id
    where c.status = 'APPROVED' and c.created_at >= now() - interval '24 hours'
    group by 1 order by 1
  `);

  const topOffers = await query<{ id: string; name: string; conversions: unknown; revenue: unknown; payout: unknown }>(sql`
    select o.id, o.name, count(c.id) as conversions,
      coalesce(sum(coalesce(nullif(o.advertiser_revenue, 0), c.payout)), 0) as revenue,
      coalesce(sum(c.payout), 0) as payout
    from cpa_conversion c join cpa_offer o on o.id = c.offer_id
    where c.status = 'APPROVED' and c.created_at >= ${month}
    group by o.id, o.name order by revenue desc limit 10
  `);

  const topPublishers = await query<{ id: string; name: string; email: string; conversions: unknown; payout: unknown }>(sql`
    select u.id, u.name, u.email, count(c.id) as conversions, coalesce(sum(c.payout), 0) as payout
    from cpa_conversion c join "user" u on u.id = c.user_id
    where c.status = 'APPROVED' and c.created_at >= ${month}
    group by u.id, u.name, u.email order by payout desc limit 10
  `);

  const topAdvertisers = await query<{ id: string; name: string; conversions: unknown; revenue: unknown }>(sql`
    select coalesce(nullif(o.advertiser_id, ''), o.advertiser_name) as id, o.advertiser_name as name,
      count(c.id) as conversions,
      coalesce(sum(coalesce(nullif(o.advertiser_revenue, 0), c.payout)), 0) as revenue
    from cpa_conversion c join cpa_offer o on o.id = c.offer_id
    where c.status = 'APPROVED' and c.created_at >= ${month}
    group by 1, 2 order by revenue desc limit 10
  `);

  const clickMap = new Map(clickHours.map((r) => [r.hour, n(r.n)]));
  const convMap = new Map(convHours.map((r) => [r.hour, { n: n(r.n), revenue: n(r.revenue) }]));
  const chart: NetworkDashboard["chart"] = [];
  const hourStart = new Date(now.getTime() - 23 * 3_600_000);
  hourStart.setUTCMinutes(0, 0, 0);
  for (let i = 0; i < 24; i++) {
    const at = new Date(hourStart.getTime() + i * 3_600_000);
    const key = `${at.toISOString().slice(0, 13)}:00:00Z`;
    chart.push({
      hour: key,
      clicks: clickMap.get(key) ?? 0,
      conversions: convMap.get(key)?.n ?? 0,
      revenue: convMap.get(key)?.revenue ?? 0,
    });
  }

  return {
    today: figures(n(clicksRow?.today), n(convRow?.conv_today), n(convRow?.rev_today), n(convRow?.payout_today)),
    week: figures(n(clicksRow?.week), n(convRow?.conv_week), n(convRow?.rev_week), n(convRow?.payout_week)),
    month: figures(n(clicksRow?.month), n(convRow?.conv_month), n(convRow?.rev_month), n(convRow?.payout_month)),
    pending: {
      advertisers: n(pending?.advertisers),
      publishers: n(pending?.publishers),
      offers: n(pending?.offers),
      payouts: n(pending?.payouts),
    },
    fraud24h: n(fraud?.n),
    chart,
    topOffers: topOffers.map((r) => ({
      id: r.id,
      name: r.name,
      conversions: n(r.conversions),
      revenue: n(r.revenue),
      payout: n(r.payout),
    })),
    topPublishers: topPublishers.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      conversions: n(r.conversions),
      payout: n(r.payout),
    })),
    topAdvertisers: topAdvertisers.map((r) => ({
      id: r.id,
      name: r.name,
      conversions: n(r.conversions),
      revenue: n(r.revenue),
    })),
    generatedAt: now,
  };
}
