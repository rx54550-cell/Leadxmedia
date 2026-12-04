import {
  advertiserAccount,
  advertiserActivity,
  advertiserCampaign,
  advertiserCreative,
  advertiserInvoice,
  advertiserLedger,
  advertiserPostbackTest,
  advertiserPublisherAgreement,
  advertiserReversal,
  cpaClick,
  cpaConversion,
  cpaOffer,
  user,
  type AdvertiserCampaignStatus,
  type AdvertiserCreativeSlot,
  type AdvertiserDepositMethod,
  type AdvertiserGeoPayout,
  type AdvertiserInvoiceStatus,
  type AdvertiserLedgerKind,
  type AdvertiserPayoutType,
  type AdvertiserPublisherStatus,
  type CpaDevice,
  type CpaOfferType,
} from "@leadxmedia/db";
import { and, desc, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import { resolveTxt } from "node:dns/promises";
import { createId, randomString } from "@/lib/id";
import { db, query } from "./db";
import { sendMail } from "./email";

export const LOW_BALANCE_THRESHOLD = 20;
const MIN_DEPOSIT = 10;
const MAX_DEPOSIT = 1_000_000;
const POSTBACK_TEST_TTL_MS = 24 * 60 * 60 * 1000;

export const ADVERTISER_VERTICALS = [
  "Finance",
  "Insurance",
  "Health",
  "E-commerce",
  "Travel",
  "Education",
  "Sweepstakes",
  "Gaming",
  "Mobile Apps",
  "Technology",
  "General",
] as const;

export class AdvertiserError extends Error {
  constructor(
    message: string,
    readonly code = "invalid",
  ) {
    super(message);
    this.name = "AdvertiserError";
  }
}

const money = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

const startOfUtcDay = (d = new Date()) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const addUtcDays = (d: Date, days: number) => {
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
};
const iso = (d: Date) => d.toISOString();

const mapDevice = (device: string): CpaDevice => {
  if (device === "Desktop") return "Desktop";
  if (device === "iOS") return "iOS";
  if (device === "Android") return "Android";
  return "All";
};

const mapOfferType = (type: AdvertiserPayoutType): CpaOfferType => {
  if (type === "CPS") return "CPS";
  if (type === "CPI") return "Mobile App";
  return "SOI";
};

export const publisherCode = (userId: string) =>
  `PUB-${userId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;

export async function ensureAdvertiserAccount(userId: string) {
  const [existing] = await db()
    .select()
    .from(advertiserAccount)
    .where(eq(advertiserAccount.userId, userId))
    .limit(1);
  if (existing) return existing;

  const [created] = await db()
    .insert(advertiserAccount)
    .values({
      id: createId("acn"),
      userId,
      domainToken: `leadx-verify=${randomString(32)}`,
    })
    .onConflictDoNothing()
    .returning();
  if (created) return created;

  const [again] = await db()
    .select()
    .from(advertiserAccount)
    .where(eq(advertiserAccount.userId, userId))
    .limit(1);
  if (!again) throw new AdvertiserError("Could not open your advertiser account.", "account");
  return again;
}

async function activity(input: {
  advertiserId: string;
  kind: string;
  title: string;
  detail?: string;
  amount?: number | null;
  campaignId?: string | null;
}) {
  await db()
    .insert(advertiserActivity)
    .values({
      id: createId("avt"),
      advertiserId: input.advertiserId,
      kind: input.kind,
      title: input.title,
      detail: input.detail ?? "",
      amount: input.amount ?? null,
      campaignId: input.campaignId ?? null,
    })
    .catch((error) => console.error("[advertiser] activity write failed", error));
}

/* ------------------------------------------------------------------ money reconciliation */

/**
 * Charges approved conversions against the campaign escrow. Each conversion has a ledger
 * reference, so a page reload or a retried request can never charge the same conversion twice.
 */
export async function reconcileConversionSpend(advertiserId: string): Promise<number> {
  const rows = await query<{
    id: string;
    offer_id: string;
    user_id: string;
    payout: number;
    cost: number;
    campaign_id: string;
    status: AdvertiserCampaignStatus;
    escrow_held: number;
  }>(sql`
    select v.id, v.offer_id, v.user_id, v.payout::float8 as payout,
      coalesce(pa.private_payout, v.payout)::float8 as cost,
      ac.id as campaign_id, ac.status, ac.escrow_held::float8 as escrow_held
    from cpa_conversion v
    join advertiser_campaign ac on ac.offer_id = v.offer_id and ac.advertiser_id = ${advertiserId}
    left join advertiser_publisher_agreement pa
      on pa.advertiser_id = ${advertiserId} and pa.publisher_id = v.user_id and pa.status = 'APPROVED'
    where v.status = 'APPROVED'
      and not exists (
        select 1 from advertiser_ledger l
        where l.advertiser_id = ${advertiserId} and l.reference = 'conv:' || v.id
      )
    order by v.created_at asc
    limit 300
  `);

  let charged = 0;
  for (const row of rows) {
    try {
      const done = await db().transaction(async (tx) => {
        const [duplicate] = await tx
          .select({ id: advertiserLedger.id })
          .from(advertiserLedger)
          .where(
            and(
              eq(advertiserLedger.advertiserId, advertiserId),
              eq(advertiserLedger.reference, `conv:${row.id}`),
            ),
          )
          .limit(1);
        if (duplicate) return 0;

        const [account] = await tx
          .select()
          .from(advertiserAccount)
          .where(eq(advertiserAccount.userId, advertiserId))
          .for("update");
        const [campaign] = await tx
          .select()
          .from(advertiserCampaign)
          .where(eq(advertiserCampaign.id, row.campaign_id))
          .for("update");
        if (!account || !campaign) return 0;

        const cost = money(Number(row.cost));
        if (cost <= 0) return 0;

        const escrowAvailable = campaign.status === "CLOSED" ? 0 : Math.max(0, campaign.escrowHeld);
        const fromEscrow = money(Math.min(cost, escrowAvailable));
        const fromBalance = money(Math.min(cost - fromEscrow, Math.max(0, account.balance)));
        const amount = money(fromEscrow + fromBalance);
        if (amount <= 0) {
          if (campaign.status === "LIVE") {
            await tx
              .update(advertiserCampaign)
              .set({ status: "PAUSED", updatedAt: new Date() })
              .where(eq(advertiserCampaign.id, campaign.id));
            if (campaign.offerId)
              await tx.update(cpaOffer).set({ isActive: false }).where(eq(cpaOffer.id, campaign.offerId));
            await tx.insert(advertiserActivity).values({
              id: createId("avt"),
              advertiserId,
              kind: "campaign.paused",
              title: "Campaign paused: funds exhausted",
              detail: `${campaign.name} has no escrow or available balance left.`,
              campaignId: campaign.id,
            });
          }
          return 0;
        }

        const nextBalance = money(account.balance - fromBalance);
        const nextEscrow = money(account.escrow - fromEscrow);
        const nextHeld = money(campaign.escrowHeld - fromEscrow);
        const exhausted = nextHeld <= 0.009 || amount < cost;

        await tx
          .update(advertiserAccount)
          .set({ balance: nextBalance, escrow: nextEscrow, updatedAt: new Date() })
          .where(eq(advertiserAccount.userId, advertiserId));
        await tx
          .update(advertiserCampaign)
          .set({
            spent: sql`${advertiserCampaign.spent} + ${amount}`,
            escrowHeld: sql`greatest(${advertiserCampaign.escrowHeld} - ${fromEscrow}, 0)`,
            status: campaign.status === "LIVE" && exhausted ? "PAUSED" : campaign.status,
            updatedAt: new Date(),
          })
          .where(eq(advertiserCampaign.id, campaign.id));

        await tx.insert(advertiserLedger).values({
          id: createId("ldg"),
          advertiserId,
          kind: "CONVERSION_SPEND",
          amount,
          balanceAfter: nextBalance,
          escrowAfter: nextEscrow,
          campaignId: campaign.id,
          reference: `conv:${row.id}`,
          note: exhausted ? "Conversion spend; campaign funds exhausted" : "Approved conversion",
        });
        await tx.insert(advertiserActivity).values({
          id: createId("avt"),
          advertiserId,
          kind: "conversion.spend",
          title: "Conversion charged",
          detail: `${campaign.name} · ${publisherCode(row.user_id)}`,
          amount,
          campaignId: campaign.id,
        });

        if (campaign.status === "LIVE" && exhausted) {
          if (campaign.offerId)
            await tx.update(cpaOffer).set({ isActive: false }).where(eq(cpaOffer.id, campaign.offerId));
          await tx.insert(advertiserActivity).values({
            id: createId("avt"),
            advertiserId,
            kind: "campaign.paused",
            title: "Campaign paused: escrow exhausted",
            detail: `${campaign.name} used its remaining budget. Add funds or close the campaign.`,
            campaignId: campaign.id,
          });
        }

        return amount;
      });
      charged += done;
    } catch (error) {
      const message = (error as Error).message;
      if (!message.includes("advertiser_ledger_reference") && !message.includes("duplicate key")) {
        console.error("[advertiser] conversion reconciliation failed", error);
      }
    }
  }
  return money(charged);
}

/** Pending-review campaigns whose offer an admin approved become live automatically. */
export async function syncCampaignApprovals(advertiserId: string): Promise<number> {
  const rows = await query<{ id: string; name: string }>(sql`
    update advertiser_campaign ac
    set status = 'LIVE', live_at = now(), updated_at = now()
    where ac.advertiser_id = ${advertiserId}
      and ac.status = 'PENDING_REVIEW'
      and exists (
        select 1 from advertiser_account aa
        where aa.user_id = ac.advertiser_id and aa.domain_verified_at is not null
      )
      and exists (
        select 1 from cpa_offer o
        where o.id = ac.offer_id and o.is_approved = true and o.is_active = true
      )
    returning ac.id, ac.name
  `);
  if (rows.length) {
    await db().insert(advertiserActivity).values(
      rows.map((row) => ({
        id: createId("avt"),
        advertiserId,
        kind: "campaign.live",
        title: "Campaign approved and live",
        detail: `${row.name} is now receiving publisher traffic.`,
        campaignId: row.id,
      })),
    );
  }
  return rows.length;
}

/** The documented safety rule: below $20 available, every live campaign is paused and the owner emailed. */
export async function autoPauseLowBalance(advertiserId: string): Promise<number> {
  const [account] = await db()
    .select()
    .from(advertiserAccount)
    .where(eq(advertiserAccount.userId, advertiserId))
    .limit(1);
  if (!account || account.balance >= LOW_BALANCE_THRESHOLD) return 0;

  const rows = await query<{ id: string; name: string; offer_id: string | null }>(sql`
    update advertiser_campaign
    set status = 'PAUSED', updated_at = now()
    where advertiser_id = ${advertiserId} and status = 'LIVE'
    returning id, name, offer_id
  `);
  if (!rows.length) return 0;

  const offerIds = rows.map((row) => row.offer_id).filter((id): id is string => Boolean(id));
  if (offerIds.length) {
    await db().update(cpaOffer).set({ isActive: false }).where(inArray(cpaOffer.id, offerIds));
  }
  await db().insert(advertiserActivity).values(
    rows.map((row) => ({
      id: createId("avt"),
      advertiserId,
      kind: "campaign.paused",
      title: "Campaign paused: low balance",
      detail: `${row.name} paused automatically because the available balance is below $20.`,
      campaignId: row.id,
    })),
  );

  const stale =
    !account.lowBalanceNotifiedAt ||
    Date.now() - new Date(account.lowBalanceNotifiedAt).getTime() > 24 * 60 * 60 * 1000;
  if (stale) {
    const [owner] = await db()
      .select({ email: user.email, name: user.name })
      .from(user)
      .where(eq(user.id, advertiserId))
      .limit(1);
    if (owner?.email) {
      await sendMail({
        to: owner.email,
        subject: "Live campaigns paused: advertiser balance below $20",
        text: `Hello ${owner.name || "there"},\n\nYour LeadXMedia advertiser balance is below $20, so ${rows.length} live campaign${rows.length === 1 ? "" : "s"} ${rows.length === 1 ? "has" : "have"} been paused to prevent overspend.\n\nAdd funds in Billing to resume. Escrow already reserved for campaign budgets is unaffected.\n\nLeadXMedia`,
        html: `<p>Hello ${owner.name || "there"},</p><p>Your LeadXMedia advertiser balance is below <strong>$20</strong>, so ${rows.length} live campaign${rows.length === 1 ? "" : "s"} ${rows.length === 1 ? "has" : "have"} been paused to prevent overspend.</p><p>Add funds in Billing to resume. Escrow already reserved for campaign budgets is unaffected.</p><p>LeadXMedia</p>`,
        account: true,
      }).catch((error) => console.error("[advertiser] low balance email failed", error));
    }
    await db()
      .update(advertiserAccount)
      .set({ lowBalanceNotifiedAt: new Date(), updatedAt: new Date() })
      .where(eq(advertiserAccount.userId, advertiserId));
  }
  return rows.length;
}

/** Runs on every advertiser page load: approvals, conversion charges and the low-balance rule. */
export async function runAdvertiserMaintenance(advertiserId: string) {
  await ensureAdvertiserAccount(advertiserId);
  await syncCampaignApprovals(advertiserId);
  await reconcileConversionSpend(advertiserId);
  await autoPauseLowBalance(advertiserId);
  return ensureAdvertiserAccount(advertiserId);
}

/* ------------------------------------------------------------------ dashboard */

export type AdvertiserSeriesPoint = { day: string; label: string; clicks: number; leads: number; cost: number };

export type AdvertiserDashboard = {
  account: Awaited<ReturnType<typeof ensureAdvertiserAccount>>;
  spentToday: number;
  spentMtd: number;
  series7: AdvertiserSeriesPoint[];
  series30: AdvertiserSeriesPoint[];
  pacing: {
    budget: number;
    spent: number;
    remaining: number;
    percent: number;
    daysLeft: number;
    dailyToFinish: number;
    campaigns: Array<{
      id: string;
      name: string;
      status: AdvertiserCampaignStatus;
      budget: number;
      spent: number;
      percent: number;
      escrowHeld: number;
    }>;
  };
  activity: Array<{
    id: string;
    kind: string;
    title: string;
    detail: string;
    amount: number | null;
    createdAt: Date;
  }>;
};

async function series(advertiserId: string, days: number): Promise<AdvertiserSeriesPoint[]> {
  const end = addUtcDays(startOfUtcDay(), 1);
  const start = addUtcDays(end, -days);
  const campaigns = await db()
    .select({ offerId: advertiserCampaign.offerId })
    .from(advertiserCampaign)
    .where(and(eq(advertiserCampaign.advertiserId, advertiserId), isNotNull(advertiserCampaign.offerId)));
  const offerIds = campaigns.map((row) => row.offerId).filter((id): id is string => Boolean(id));

  const clicks = new Map<string, number>();
  const leads = new Map<string, number>();
  const costs = new Map<string, number>();

  if (offerIds.length) {
    const [clickRows, leadRows, costRows] = await Promise.all([
      db()
        .select({
          day: sql<string>`to_char((${cpaClick.createdAt} at time zone 'UTC')::date, 'YYYY-MM-DD')`,
          n: sql<number>`count(*)::int`,
        })
        .from(cpaClick)
        .where(and(inArray(cpaClick.offerId, offerIds), gte(cpaClick.createdAt, start)))
        .groupBy(sql`1`),
      db()
        .select({
          day: sql<string>`to_char((${cpaConversion.createdAt} at time zone 'UTC')::date, 'YYYY-MM-DD')`,
          n: sql<number>`count(*)::int`,
        })
        .from(cpaConversion)
        .where(
          and(
            inArray(cpaConversion.offerId, offerIds),
            gte(cpaConversion.createdAt, start),
            sql`${cpaConversion.status} <> 'REJECTED'`,
          ),
        )
        .groupBy(sql`1`),
      db()
        .select({
          day: sql<string>`to_char((${advertiserLedger.createdAt} at time zone 'UTC')::date, 'YYYY-MM-DD')`,
          n: sql<number>`sum(case when ${advertiserLedger.kind} = 'CONVERSION_SPEND' then ${advertiserLedger.amount} else -${advertiserLedger.amount} end)::float8`,
        })
        .from(advertiserLedger)
        .where(
          and(
            eq(advertiserLedger.advertiserId, advertiserId),
            gte(advertiserLedger.createdAt, start),
            inArray(advertiserLedger.kind, ["CONVERSION_SPEND", "REVERSAL_REFUND"]),
          ),
        )
        .groupBy(sql`1`),
    ]);
    for (const row of clickRows) clicks.set(row.day, Number(row.n));
    for (const row of leadRows) leads.set(row.day, Number(row.n));
    for (const row of costRows) costs.set(row.day, Number(row.n));
  }

  const out: AdvertiserSeriesPoint[] = [];
  for (let i = 0; i < days; i++) {
    const day = addUtcDays(start, i);
    const key = day.toISOString().slice(0, 10);
    out.push({
      day: key,
      label: new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(day),
      clicks: clicks.get(key) ?? 0,
      leads: leads.get(key) ?? 0,
      cost: money(costs.get(key) ?? 0),
    });
  }
  return out;
}

export async function getAdvertiserDashboard(advertiserId: string): Promise<AdvertiserDashboard> {
  const account = await runAdvertiserMaintenance(advertiserId);
  const today = startOfUtcDay();
  const month = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));

  const [spendRow] = await query<{ today: number; mtd: number }>(sql`
    select
      coalesce(sum(case when kind = 'CONVERSION_SPEND' and created_at >= ${iso(today)}::timestamptz then amount
                        when kind = 'REVERSAL_REFUND' and created_at >= ${iso(today)}::timestamptz then -amount
                        else 0 end), 0)::float8 as today,
      coalesce(sum(case when kind = 'CONVERSION_SPEND' and created_at >= ${iso(month)}::timestamptz then amount
                        when kind = 'REVERSAL_REFUND' and created_at >= ${iso(month)}::timestamptz then -amount
                        else 0 end), 0)::float8 as mtd
    from advertiser_ledger
    where advertiser_id = ${advertiserId}
  `);

  const campaigns = await db()
    .select()
    .from(advertiserCampaign)
    .where(eq(advertiserCampaign.advertiserId, advertiserId))
    .orderBy(desc(advertiserCampaign.createdAt));

  const pacingCampaigns = campaigns.filter(
    (row) => row.status === "LIVE" || row.status === "PAUSED" || row.status === "PENDING_REVIEW",
  );
  const budget = money(pacingCampaigns.reduce((sum, row) => sum + row.totalBudget, 0));
  const spent = money(pacingCampaigns.reduce((sum, row) => sum + row.spent, 0));
  const remaining = money(Math.max(0, budget - spent));
  const lastOfMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0));
  const daysLeft = Math.max(1, lastOfMonth.getUTCDate() - today.getUTCDate() + 1);

  const activityRows = await db()
    .select({
      id: advertiserActivity.id,
      kind: advertiserActivity.kind,
      title: advertiserActivity.title,
      detail: advertiserActivity.detail,
      amount: advertiserActivity.amount,
      createdAt: advertiserActivity.createdAt,
    })
    .from(advertiserActivity)
    .where(eq(advertiserActivity.advertiserId, advertiserId))
    .orderBy(desc(advertiserActivity.createdAt))
    .limit(10);

  const [series7, series30] = await Promise.all([series(advertiserId, 7), series(advertiserId, 30)]);

  return {
    account,
    spentToday: money(Number(spendRow?.today ?? 0)),
    spentMtd: money(Number(spendRow?.mtd ?? 0)),
    series7,
    series30,
    pacing: {
      budget,
      spent,
      remaining,
      percent: budget > 0 ? Math.min(100, (spent / budget) * 100) : 0,
      daysLeft,
      dailyToFinish: remaining / daysLeft,
      campaigns: pacingCampaigns.slice(0, 5).map((row) => ({
        id: row.id,
        name: row.name,
        status: row.status,
        budget: row.totalBudget,
        spent: row.spent,
        percent: row.totalBudget > 0 ? Math.min(100, (row.spent / row.totalBudget) * 100) : 0,
        escrowHeld: row.escrowHeld,
      })),
    },
    activity: activityRows,
  };
}

/* ------------------------------------------------------------------ campaigns */

export type AdvertiserCampaignRow = Awaited<ReturnType<typeof listCampaigns>>[number];

export async function listCampaigns(advertiserId: string, status?: string) {
  await runAdvertiserMaintenance(advertiserId);
  const rows = await db()
    .select()
    .from(advertiserCampaign)
    .where(
      status
        ? and(
            eq(advertiserCampaign.advertiserId, advertiserId),
            eq(advertiserCampaign.status, status as AdvertiserCampaignStatus),
          )
        : eq(advertiserCampaign.advertiserId, advertiserId),
    )
    .orderBy(desc(advertiserCampaign.createdAt));

  const offerIds = rows.map((row) => row.offerId).filter((id): id is string => Boolean(id));
  const clicks = new Map<string, number>();
  const leads = new Map<string, number>();
  if (offerIds.length) {
    const [clickRows, leadRows] = await Promise.all([
      db()
        .select({ offerId: cpaClick.offerId, n: sql<number>`count(*)::int` })
        .from(cpaClick)
        .where(inArray(cpaClick.offerId, offerIds))
        .groupBy(cpaClick.offerId),
      db()
        .select({ offerId: cpaConversion.offerId, n: sql<number>`count(*)::int` })
        .from(cpaConversion)
        .where(and(inArray(cpaConversion.offerId, offerIds), sql`${cpaConversion.status} <> 'REJECTED'`))
        .groupBy(cpaConversion.offerId),
    ]);
    for (const row of clickRows) clicks.set(row.offerId, Number(row.n));
    for (const row of leadRows) leads.set(row.offerId, Number(row.n));
  }

  return rows.map((row) => ({
    ...row,
    clicks: row.offerId ? (clicks.get(row.offerId) ?? 0) : 0,
    leads: row.offerId ? (leads.get(row.offerId) ?? 0) : 0,
  }));
}

export async function getAdvertiserCampaign(advertiserId: string, campaignId: string) {
  await runAdvertiserMaintenance(advertiserId);
  const [campaign] = await db()
    .select()
    .from(advertiserCampaign)
    .where(and(eq(advertiserCampaign.id, campaignId), eq(advertiserCampaign.advertiserId, advertiserId)))
    .limit(1);
  if (!campaign) return null;

  const [creatives, tests, ledger, events] = await Promise.all([
    db()
      .select({
        id: advertiserCreative.id,
        slot: advertiserCreative.slot,
        filename: advertiserCreative.filename,
        width: advertiserCreative.width,
        height: advertiserCreative.height,
        createdAt: advertiserCreative.createdAt,
      })
      .from(advertiserCreative)
      .where(eq(advertiserCreative.campaignId, campaignId))
      .orderBy(advertiserCreative.slot),
    db()
      .select()
      .from(advertiserPostbackTest)
      .where(eq(advertiserPostbackTest.advertiserId, advertiserId))
      .orderBy(desc(advertiserPostbackTest.createdAt))
      .limit(8),
    db()
      .select()
      .from(advertiserLedger)
      .where(and(eq(advertiserLedger.advertiserId, advertiserId), eq(advertiserLedger.campaignId, campaignId)))
      .orderBy(desc(advertiserLedger.createdAt))
      .limit(30),
    db()
      .select()
      .from(advertiserActivity)
      .where(and(eq(advertiserActivity.advertiserId, advertiserId), eq(advertiserActivity.campaignId, campaignId)))
      .orderBy(desc(advertiserActivity.createdAt))
      .limit(20),
  ]);

  const [clicks] = campaign.offerId
    ? await db()
        .select({ n: sql<number>`count(*)::int` })
        .from(cpaClick)
        .where(eq(cpaClick.offerId, campaign.offerId))
    : [{ n: 0 }];
  const [leads] = campaign.offerId
    ? await db()
        .select({ n: sql<number>`count(*)::int` })
        .from(cpaConversion)
        .where(and(eq(cpaConversion.offerId, campaign.offerId), sql`${cpaConversion.status} <> 'REJECTED'`))
    : [{ n: 0 }];

  return {
    campaign,
    creatives,
    tests,
    ledger,
    events,
    clicks: Number(clicks?.n ?? 0),
    leads: Number(leads?.n ?? 0),
  };
}

export type NewCampaignInput = {
  draftKey: string;
  name: string;
  vertical: string;
  description: string;
  allowedTraffic: string;
  disallowedTraffic: string;
  payoutType: AdvertiserPayoutType;
  basePayout: number;
  geoPayouts: AdvertiserGeoPayout[];
  targetGeos: string[];
  device: string;
  os: string;
  dailyCap: number | null;
  totalCap: number | null;
  totalBudget: number;
  landingUrl: string;
  backupLandingUrl: string;
  postbackUrl: string;
  secretKey: string;
  termsAccepted: boolean;
};

export async function createAdvertiserCampaign(advertiserId: string, input: NewCampaignInput) {
  const account = await ensureAdvertiserAccount(advertiserId);
  if (!account.companyName.trim()) {
    throw new AdvertiserError("Add your company details in Settings before submitting an offer.", "company");
  }
  if (!account.domainVerifiedAt) {
    throw new AdvertiserError("Verify your company domain before submitting an offer.", "domain");
  }
  if (!input.termsAccepted) throw new AdvertiserError("Accept the Terms, Refund and Fraud Policy.", "terms");
  if (!input.targetGeos.length) throw new AdvertiserError("Select at least one GEO.", "geo");
  if (!input.geoPayouts.length) throw new AdvertiserError("Add a payout for every GEO you target.", "geo");
  if (input.totalBudget <= 0) throw new AdvertiserError("Set a campaign budget greater than $0.", "budget");
  if (input.basePayout <= 0) throw new AdvertiserError("Set a base payout greater than $0.", "payout");
  if (input.totalBudget < input.basePayout) {
    throw new AdvertiserError("The campaign budget must be at least one base payout.", "budget");
  }

  const creatives = await db()
    .select({ id: advertiserCreative.id, slot: advertiserCreative.slot })
    .from(advertiserCreative)
    .where(
      and(
        eq(advertiserCreative.advertiserId, advertiserId),
        eq(advertiserCreative.draftKey, input.draftKey),
        sql`${advertiserCreative.campaignId} is null`,
      ),
    );
  const slots = new Set(creatives.map((row) => row.slot));
  for (const slot of ["300x250", "728x90", "logo"] as const) {
    if (!slots.has(slot)) {
      throw new AdvertiserError(
        `Upload the ${slot === "logo" ? "logo" : `${slot} banner`} before submitting.`,
        "creative",
      );
    }
  }

  const [recentTest] = await db()
    .select({ id: advertiserPostbackTest.id })
    .from(advertiserPostbackTest)
    .where(
      and(
        eq(advertiserPostbackTest.advertiserId, advertiserId),
        eq(advertiserPostbackTest.url, input.postbackUrl),
        eq(advertiserPostbackTest.secret, input.secretKey),
        eq(advertiserPostbackTest.ok, true),
        gte(advertiserPostbackTest.createdAt, new Date(Date.now() - POSTBACK_TEST_TTL_MS)),
      ),
    )
    .limit(1);
  if (!recentTest) {
    throw new AdvertiserError("Run a successful postback test before submitting. It is valid for 24 hours.", "postback");
  }

  const budget = money(input.totalBudget);
  return db().transaction(async (tx) => {
    const [locked] = await tx
      .select()
      .from(advertiserAccount)
      .where(eq(advertiserAccount.userId, advertiserId))
      .for("update");
    if (!locked) throw new AdvertiserError("Advertiser account not found.", "account");
    if (locked.balance + 0.001 < budget) {
      throw new AdvertiserError(
        `Insufficient available balance. You need ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(budget)} but have ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(locked.balance)}.`,
        "balance",
      );
    }

    const campaignId = createId("cmp");
    const offerId = createId("off");
    const firstGeo = input.targetGeos[0] ?? "All";
    const offerDevice = mapDevice(input.device);

    await tx.insert(cpaOffer).values({
      id: offerId,
      name: input.name,
      description: input.description,
      payout: money(input.basePayout),
      cap: input.dailyCap,
      country: firstGeo,
      device: offerDevice,
      type: mapOfferType(input.payoutType),
      advertiserName: locked.companyName,
      advertiserId,
      category: input.vertical,
      trackingUrl: input.landingUrl,
      postbackUrl: input.postbackUrl,
      isApproved: false,
      isActive: false,
    });

    await tx.insert(advertiserCampaign).values({
      id: campaignId,
      advertiserId,
      offerId,
      name: input.name,
      vertical: input.vertical,
      description: input.description,
      allowedTraffic: input.allowedTraffic,
      disallowedTraffic: input.disallowedTraffic,
      payoutType: input.payoutType,
      basePayout: money(input.basePayout),
      geoPayouts: input.geoPayouts.map((geo) => ({ country: geo.country, payout: money(geo.payout) })),
      targetGeos: input.targetGeos,
      device: input.device,
      os: input.os,
      dailyCap: input.dailyCap,
      totalCap: input.totalCap,
      totalBudget: budget,
      escrowHeld: budget,
      landingUrl: input.landingUrl,
      backupLandingUrl: input.backupLandingUrl,
      postbackUrl: input.postbackUrl,
      secretKey: input.secretKey,
      status: "PENDING_REVIEW",
      termsAcceptedAt: new Date(),
      submittedAt: new Date(),
    });

    const attached = await tx
      .update(advertiserCreative)
      .set({ campaignId })
      .where(
        and(
          eq(advertiserCreative.advertiserId, advertiserId),
          eq(advertiserCreative.draftKey, input.draftKey),
          sql`${advertiserCreative.campaignId} is null`,
        ),
      )
      .returning({ id: advertiserCreative.id });
    if (attached.length < 3) {
      throw new AdvertiserError(
        "This draft was already submitted or its creatives expired. Start a new offer.",
        "draft",
      );
    }

    const nextBalance = money(locked.balance - budget);
    const nextEscrow = money(locked.escrow + budget);
    await tx
      .update(advertiserAccount)
      .set({ balance: nextBalance, escrow: nextEscrow, updatedAt: new Date() })
      .where(eq(advertiserAccount.userId, advertiserId));

    await tx.insert(advertiserLedger).values({
      id: createId("ldg"),
      advertiserId,
      kind: "ESCROW_RESERVE",
      amount: budget,
      balanceAfter: nextBalance,
      escrowAfter: nextEscrow,
      campaignId,
      reference: `reserve:${campaignId}:${randomString(6)}`,
      note: "Campaign budget moved to escrow",
    });
    await tx.insert(advertiserActivity).values({
      id: createId("avt"),
      advertiserId,
      kind: "campaign.submitted",
      title: "Offer submitted for review",
      detail: `${input.name} · ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(budget)} moved to escrow.`,
      amount: budget,
      campaignId,
    });

    return { campaignId, offerId };
  });
}

export type CampaignUpdateInput = Omit<
  NewCampaignInput,
  "draftKey" | "secretKey" | "termsAccepted" | "geoPayouts" | "targetGeos"
> & {
  geoPayouts: AdvertiserGeoPayout[];
  targetGeos: string[];
  postbackUrl: string;
};

export async function updateAdvertiserCampaign(
  advertiserId: string,
  campaignId: string,
  input: CampaignUpdateInput,
) {
  const account = await ensureAdvertiserAccount(advertiserId);
  if (!account.domainVerifiedAt) throw new AdvertiserError("Verify your domain before editing a campaign.", "domain");
  if (input.totalBudget <= 0) throw new AdvertiserError("Set a campaign budget greater than $0.", "budget");
  if (input.basePayout <= 0) throw new AdvertiserError("Set a base payout greater than $0.", "payout");
  if (!input.targetGeos.length) throw new AdvertiserError("Select at least one GEO.", "geo");

  const budget = money(input.totalBudget);
  return db().transaction(async (tx) => {
    const [campaign] = await tx
      .select()
      .from(advertiserCampaign)
      .where(and(eq(advertiserCampaign.id, campaignId), eq(advertiserCampaign.advertiserId, advertiserId)))
      .for("update");
    if (!campaign) throw new AdvertiserError("Campaign not found.", "not_found");
    if (campaign.status === "CLOSED" || campaign.status === "REJECTED") {
      throw new AdvertiserError("Closed or rejected campaigns cannot be edited.", "status");
    }
    if (budget + 0.001 < campaign.spent) {
      throw new AdvertiserError("The budget cannot be lower than what has already been spent.", "budget");
    }

    const [locked] = await tx
      .select()
      .from(advertiserAccount)
      .where(eq(advertiserAccount.userId, advertiserId))
      .for("update");
    if (!locked) throw new AdvertiserError("Advertiser account not found.", "account");

    const delta = money(budget - campaign.totalBudget);
    let nextBalance = locked.balance;
    let nextEscrow = locked.escrow;
    let nextHeld = campaign.escrowHeld;

    if (delta > 0) {
      if (locked.balance + 0.001 < delta) {
        throw new AdvertiserError("Insufficient available balance for the higher budget.", "balance");
      }
      nextBalance = money(locked.balance - delta);
      nextEscrow = money(locked.escrow + delta);
      nextHeld = money(campaign.escrowHeld + delta);
    } else if (delta < 0) {
      const release = money(Math.min(-delta, campaign.escrowHeld));
      nextBalance = money(locked.balance + release);
      nextEscrow = money(locked.escrow - release);
      nextHeld = money(campaign.escrowHeld - release);
    }

    await tx
      .update(advertiserCampaign)
      .set({
        name: input.name,
        vertical: input.vertical,
        description: input.description,
        allowedTraffic: input.allowedTraffic,
        disallowedTraffic: input.disallowedTraffic,
        payoutType: input.payoutType,
        basePayout: money(input.basePayout),
        geoPayouts: input.geoPayouts.map((geo) => ({ country: geo.country, payout: money(geo.payout) })),
        targetGeos: input.targetGeos,
        device: input.device,
        os: input.os,
        dailyCap: input.dailyCap,
        totalCap: input.totalCap,
        totalBudget: budget,
        escrowHeld: nextHeld,
        landingUrl: input.landingUrl,
        backupLandingUrl: input.backupLandingUrl,
        postbackUrl: input.postbackUrl,
        updatedAt: new Date(),
      })
      .where(eq(advertiserCampaign.id, campaignId));

    if (delta !== 0) {
      await tx
        .update(advertiserAccount)
        .set({ balance: nextBalance, escrow: nextEscrow, updatedAt: new Date() })
        .where(eq(advertiserAccount.userId, advertiserId));
      await tx.insert(advertiserLedger).values({
        id: createId("ldg"),
        advertiserId,
        kind: delta > 0 ? "ESCROW_RESERVE" : "ESCROW_RELEASE",
        amount: Math.abs(delta),
        balanceAfter: nextBalance,
        escrowAfter: nextEscrow,
        campaignId,
        reference: `budget:${campaignId}:${randomString(6)}`,
        note: delta > 0 ? "Campaign budget increased" : "Campaign budget reduced",
      });
    }

    if (campaign.offerId) {
      await tx
        .update(cpaOffer)
        .set({
          name: input.name,
          description: input.description,
          payout: money(input.basePayout),
          cap: input.dailyCap,
          country: input.targetGeos[0] ?? "All",
          device: mapDevice(input.device),
          type: mapOfferType(input.payoutType),
          category: input.vertical,
          trackingUrl: input.landingUrl,
          postbackUrl: input.postbackUrl,
        })
        .where(eq(cpaOffer.id, campaign.offerId));
    }

    await tx.insert(advertiserActivity).values({
      id: createId("avt"),
      advertiserId,
      kind: "campaign.updated",
      title: "Campaign updated",
      detail: input.name,
      campaignId,
    });

    return { campaignId };
  });
}

export async function pauseAdvertiserCampaign(advertiserId: string, campaignId: string) {
  return db().transaction(async (tx) => {
    const [campaign] = await tx
      .select()
      .from(advertiserCampaign)
      .where(and(eq(advertiserCampaign.id, campaignId), eq(advertiserCampaign.advertiserId, advertiserId)))
      .for("update");
    if (!campaign) throw new AdvertiserError("Campaign not found.", "not_found");
    if (campaign.status !== "LIVE") throw new AdvertiserError("Only live campaigns can be paused.", "status");
    await tx
      .update(advertiserCampaign)
      .set({ status: "PAUSED", updatedAt: new Date() })
      .where(eq(advertiserCampaign.id, campaignId));
    if (campaign.offerId)
      await tx.update(cpaOffer).set({ isActive: false }).where(eq(cpaOffer.id, campaign.offerId));
    await tx.insert(advertiserActivity).values({
      id: createId("avt"),
      advertiserId,
      kind: "campaign.paused",
      title: "Campaign paused",
      detail: `${campaign.name} stopped receiving traffic.`,
      campaignId,
    });
    return { ok: true as const };
  });
}

export async function resumeAdvertiserCampaign(advertiserId: string, campaignId: string) {
  const account = await ensureAdvertiserAccount(advertiserId);
  if (!account.domainVerifiedAt) throw new AdvertiserError("Verify your domain before resuming.", "domain");
  if (account.balance < LOW_BALANCE_THRESHOLD) {
    throw new AdvertiserError(
      `Add funds first. The available balance is below $${LOW_BALANCE_THRESHOLD}, so the campaign would pause again.`,
      "balance",
    );
  }
  return db().transaction(async (tx) => {
    const [campaign] = await tx
      .select()
      .from(advertiserCampaign)
      .where(and(eq(advertiserCampaign.id, campaignId), eq(advertiserCampaign.advertiserId, advertiserId)))
      .for("update");
    if (!campaign) throw new AdvertiserError("Campaign not found.", "not_found");
    if (campaign.status !== "PAUSED") throw new AdvertiserError("Only paused campaigns can be resumed.", "status");
    if (campaign.escrowHeld <= 0)
      throw new AdvertiserError("This campaign has no escrow left. Increase the budget.", "escrow");
    if (!campaign.offerId) throw new AdvertiserError("Campaign has no linked offer.", "offer");
    const [offer] = await tx.select().from(cpaOffer).where(eq(cpaOffer.id, campaign.offerId)).limit(1);
    if (!offer?.isApproved) throw new AdvertiserError("The network has not approved this offer yet.", "review");

    await tx
      .update(advertiserCampaign)
      .set({ status: "LIVE", liveAt: campaign.liveAt ?? new Date(), updatedAt: new Date() })
      .where(eq(advertiserCampaign.id, campaignId));
    await tx.update(cpaOffer).set({ isActive: true }).where(eq(cpaOffer.id, campaign.offerId));
    await tx.insert(advertiserActivity).values({
      id: createId("avt"),
      advertiserId,
      kind: "campaign.live",
      title: "Campaign resumed",
      detail: `${campaign.name} is receiving traffic again.`,
      campaignId,
    });
    return { ok: true as const };
  });
}

export async function closeAdvertiserCampaign(advertiserId: string, campaignId: string) {
  return db().transaction(async (tx) => {
    const [campaign] = await tx
      .select()
      .from(advertiserCampaign)
      .where(and(eq(advertiserCampaign.id, campaignId), eq(advertiserCampaign.advertiserId, advertiserId)))
      .for("update");
    if (!campaign) throw new AdvertiserError("Campaign not found.", "not_found");
    if (campaign.status === "CLOSED") throw new AdvertiserError("Campaign is already closed.", "status");

    const [locked] = await tx
      .select()
      .from(advertiserAccount)
      .where(eq(advertiserAccount.userId, advertiserId))
      .for("update");
    if (!locked) throw new AdvertiserError("Advertiser account not found.", "account");

    const release = money(Math.max(0, campaign.escrowHeld));
    const nextBalance = money(locked.balance + release);
    const nextEscrow = money(locked.escrow - release);
    await tx
      .update(advertiserCampaign)
      .set({ status: "CLOSED", escrowHeld: 0, closedAt: new Date(), updatedAt: new Date() })
      .where(eq(advertiserCampaign.id, campaignId));
    await tx
      .update(advertiserAccount)
      .set({ balance: nextBalance, escrow: nextEscrow, updatedAt: new Date() })
      .where(eq(advertiserAccount.userId, advertiserId));
    if (campaign.offerId)
      await tx.update(cpaOffer).set({ isActive: false }).where(eq(cpaOffer.id, campaign.offerId));
    if (release > 0) {
      await tx.insert(advertiserLedger).values({
        id: createId("ldg"),
        advertiserId,
        kind: "ESCROW_RELEASE",
        amount: release,
        balanceAfter: nextBalance,
        escrowAfter: nextEscrow,
        campaignId,
        reference: `close:${campaignId}:${randomString(6)}`,
        note: "Unused campaign escrow returned",
      });
    }
    await tx.insert(advertiserActivity).values({
      id: createId("avt"),
      advertiserId,
      kind: "campaign.closed",
      title: "Campaign closed",
      detail: `${campaign.name} closed. ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(release)} returned to balance.`,
      amount: release,
      campaignId,
    });
    return { ok: true as const, released: release };
  });
}

/* ------------------------------------------------------------------ postback tests and creatives */

export async function testAdvertiserPostback(
  advertiserId: string,
  input: { url: string; secret: string; payout: number },
) {
  let parsed: URL;
  try {
    parsed = new URL(input.url);
  } catch {
    throw new AdvertiserError("Enter a valid postback URL.", "url");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new AdvertiserError("Postback URL must use http or https.", "url");
  }
  if (input.secret.length < 16) throw new AdvertiserError("The secret key is invalid. Reload the page.", "secret");

  const testClick = `test_${randomString(16)}`;
  let target = input.url
    .replaceAll("{click_id}", testClick)
    .replaceAll("{payout}", String(money(input.payout)))
    .replaceAll("{secret}", input.secret)
    .replaceAll("{status}", "test")
    .replaceAll("{subid}", "leadx_test");
  if (!input.url.includes("{click_id}")) {
    const u = new URL(target);
    u.searchParams.set("click_id", testClick);
    u.searchParams.set("payout", String(money(input.payout)));
    u.searchParams.set("secret", input.secret);
    u.searchParams.set("status", "test");
    target = u.toString();
  }

  const started = Date.now();
  let ok = false;
  let status: number | null = null;
  let body = "";
  let error: string | null = null;
  try {
    const response = await fetch(target, {
      method: "GET",
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      headers: { "user-agent": "LeadXMedia-Postback-Test/1.0" },
    });
    status = response.status;
    ok = response.ok;
    body = (await response.text()).slice(0, 2000);
  } catch (e) {
    error = (e as Error).message.slice(0, 500);
  }

  const [log] = await db()
    .insert(advertiserPostbackTest)
    .values({
      id: createId("pbt"),
      advertiserId,
      url: input.url,
      secret: input.secret,
      ok,
      responseStatus: status,
      responseBody: body || null,
      error,
    })
    .returning();
  if (!log) throw new AdvertiserError("Could not record the postback test.", "log");

  await activity({
    advertiserId,
    kind: ok ? "postback.test.ok" : "postback.test.failed",
    title: ok ? "Postback test passed" : "Postback test failed",
    detail: `${parsed.host} · ${status ?? "no response"} · ${Date.now() - started}ms`,
  });

  return {
    ok,
    status,
    body,
    error,
    logId: log.id,
    durationMs: Date.now() - started,
    target: target.replace(input.secret, "***"),
  };
}

export async function recentPostbackTests(advertiserId: string, url: string, secret: string) {
  return db()
    .select()
    .from(advertiserPostbackTest)
    .where(
      and(
        eq(advertiserPostbackTest.advertiserId, advertiserId),
        eq(advertiserPostbackTest.url, url),
        eq(advertiserPostbackTest.secret, secret),
      ),
    )
    .orderBy(desc(advertiserPostbackTest.createdAt))
    .limit(10);
}

function pngSize(bytes: Buffer) {
  if (bytes.length < 24) return null;
  if (bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e || bytes[3] !== 0x47) return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function jpegSize(bytes: Buffer) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    const length = bytes.readUInt16BE(offset + 2);
    if (length < 2) return null;
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof) {
      return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

const SLOT_RULES: Record<
  AdvertiserCreativeSlot,
  { width?: number; height?: number; square?: boolean; label: string }
> = {
  "300x250": { width: 300, height: 250, label: "300×250 banner" },
  "728x90": { width: 728, height: 90, label: "728×90 banner" },
  logo: { square: true, label: "logo" },
};

export async function saveAdvertiserCreative(
  advertiserId: string,
  draftKey: string,
  slot: string,
  file: File,
) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(draftKey)) throw new AdvertiserError("Invalid draft.", "draft");
  if (!(slot in SLOT_RULES)) throw new AdvertiserError("Unknown creative slot.", "slot");
  const typedSlot = slot as AdvertiserCreativeSlot;
  const rule = SLOT_RULES[typedSlot];

  if (!file || file.size === 0) throw new AdvertiserError("Choose an image file.", "file");
  if (file.size > 900_000) throw new AdvertiserError("Images must be smaller than 900 KB.", "file");

  const bytes = Buffer.from(await file.arrayBuffer());
  const isPng =
    bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isJpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8;
  if (!isPng && !isJpeg) throw new AdvertiserError("Upload a PNG or JPEG image.", "file");

  const size = isPng ? pngSize(bytes) : jpegSize(bytes);
  if (!size) throw new AdvertiserError("Could not read the image dimensions. Re-export the file.", "file");
  if (rule.width && rule.height) {
    if (size.width !== rule.width || size.height !== rule.height) {
      throw new AdvertiserError(
        `${rule.label} must be exactly ${rule.width}×${rule.height}. Uploaded file is ${size.width}×${size.height}.`,
        "dimensions",
      );
    }
  } else if (rule.square) {
    if (size.width !== size.height || size.width < 64 || size.width > 512) {
      throw new AdvertiserError(
        `Logo must be square, between 64×64 and 512×512. Uploaded file is ${size.width}×${size.height}.`,
        "dimensions",
      );
    }
  }

  const mime = isPng ? "image/png" : "image/jpeg";
  const filename = file.name.slice(0, 160) || `${typedSlot}.${isPng ? "png" : "jpg"}`;
  const [saved] = await db()
    .insert(advertiserCreative)
    .values({
      id: createId("crv"),
      advertiserId,
      draftKey,
      slot: typedSlot,
      filename,
      mime,
      width: size.width,
      height: size.height,
      bytes,
    })
    .onConflictDoUpdate({
      target: [advertiserCreative.draftKey, advertiserCreative.slot],
      set: {
        filename,
        mime,
        width: size.width,
        height: size.height,
        bytes,
        createdAt: new Date(),
      },
    })
    .returning({
      id: advertiserCreative.id,
      slot: advertiserCreative.slot,
      filename: advertiserCreative.filename,
      width: advertiserCreative.width,
      height: advertiserCreative.height,
    });

  if (!saved) throw new AdvertiserError("Could not save the creative. Try again.");
  return saved;
}

export async function getAdvertiserCreative(advertiserId: string, creativeId: string) {
  const [row] = await db()
    .select()
    .from(advertiserCreative)
    .where(and(eq(advertiserCreative.id, creativeId), eq(advertiserCreative.advertiserId, advertiserId)))
    .limit(1);
  return row ?? null;
}

export async function listDraftCreatives(advertiserId: string, draftKey: string) {
  return db()
    .select({
      id: advertiserCreative.id,
      slot: advertiserCreative.slot,
      filename: advertiserCreative.filename,
      width: advertiserCreative.width,
      height: advertiserCreative.height,
    })
    .from(advertiserCreative)
    .where(and(eq(advertiserCreative.advertiserId, advertiserId), eq(advertiserCreative.draftKey, draftKey)))
    .orderBy(advertiserCreative.slot);
}

/* ------------------------------------------------------------------ reports */

export type ReportRange = "today" | "7d" | "30d";
export type ReportGroup = "offer" | "publisher" | "geo" | "device";

export type ReportConversion = {
  id: string;
  createdAt: string;
  amount: number;
  publisher: string;
  geo: string;
};

export type ReportRow = {
  key: string;
  label: string;
  clicks: number;
  leads: number;
  cr: number;
  ecpa: number;
  cost: number;
  fraud: number;
  fraudScore: number;
  conversions: ReportConversion[];
};

export type AdvertiserReport = {
  range: ReportRange;
  group: ReportGroup;
  rows: ReportRow[];
  totals: { clicks: number; leads: number; cost: number; cr: number; ecpa: number; fraud: number; fraudScore: number };
  start: string;
  end: string;
};

const reportWindow = (range: ReportRange) => {
  const end = addUtcDays(startOfUtcDay(), 1);
  const days = range === "today" ? 1 : range === "7d" ? 7 : 30;
  return { start: addUtcDays(end, -days), end };
};

export async function getAdvertiserReport(
  advertiserId: string,
  range: ReportRange = "7d",
  group: ReportGroup = "offer",
): Promise<AdvertiserReport> {
  await runAdvertiserMaintenance(advertiserId);
  const { start, end } = reportWindow(range);
  const startIso = iso(start);
  const endIso = iso(end);

  const clickKey = {
    offer: sql`ac.id`,
    publisher: sql`coalesce(c.user_id, 'unknown')`,
    geo: sql`coalesce(nullif(c.country, ''), 'Unknown')`,
    device: sql`o.device`,
  }[group];
  const clickLabel = {
    offer: sql`ac.name`,
    publisher: sql`'PUB-' || upper(substr(replace(coalesce(c.user_id, 'unknown'), '-', ''), 1, 8))`,
    geo: sql`coalesce(nullif(c.country, ''), 'Unknown')`,
    device: sql`o.device`,
  }[group];
  const convKey = {
    offer: sql`ac.id`,
    publisher: sql`coalesce(v.user_id, 'unknown')`,
    geo: sql`coalesce(nullif(vc.country, ''), 'Unknown')`,
    device: sql`o.device`,
  }[group];
  const convLabel = {
    offer: sql`ac.name`,
    publisher: sql`'PUB-' || upper(substr(replace(coalesce(v.user_id, 'unknown'), '-', ''), 1, 8))`,
    geo: sql`coalesce(nullif(vc.country, ''), 'Unknown')`,
    device: sql`o.device`,
  }[group];
  const fraudKey = {
    offer: sql`ac.id`,
    publisher: sql`coalesce(f.user_id, 'unknown')`,
    geo: sql`coalesce(nullif(fc.country, ''), 'Unknown')`,
    device: sql`o.device`,
  }[group];
  const fraudLabel = {
    offer: sql`ac.name`,
    publisher: sql`'PUB-' || upper(substr(replace(coalesce(f.user_id, 'unknown'), '-', ''), 1, 8))`,
    geo: sql`coalesce(nullif(fc.country, ''), 'Unknown')`,
    device: sql`o.device`,
  }[group];

  const [clickRows, convRows, fraudRows, detailRows] = await Promise.all([
    query<{ k: string; label: string; n: number }>(sql`
      select ${clickKey}::text as k, ${clickLabel}::text as label, count(*)::int as n
      from cpa_click c
      join cpa_offer o on o.id = c.offer_id
      join advertiser_campaign ac on ac.offer_id = o.id and ac.advertiser_id = ${advertiserId}
      where c.created_at >= ${startIso}::timestamptz and c.created_at < ${endIso}::timestamptz
      group by 1, 2
    `),
    query<{ k: string; label: string; n: number; cost: number }>(sql`
      select ${convKey}::text as k, ${convLabel}::text as label,
        count(*)::int as n,
        coalesce(sum(case when v.status = 'APPROVED' then coalesce(pa.private_payout, v.payout) else 0 end), 0)::float8 as cost
      from cpa_conversion v
      join cpa_click vc on vc.id = v.click_id
      join cpa_offer o on o.id = v.offer_id
      join advertiser_campaign ac on ac.offer_id = o.id and ac.advertiser_id = ${advertiserId}
      left join advertiser_publisher_agreement pa
        on pa.advertiser_id = ${advertiserId} and pa.publisher_id = v.user_id and pa.status = 'APPROVED'
      where v.created_at >= ${startIso}::timestamptz and v.created_at < ${endIso}::timestamptz
        and v.status <> 'REJECTED'
      group by 1, 2
    `),
    query<{ k: string; label: string; n: number }>(sql`
      select ${fraudKey}::text as k, ${fraudLabel}::text as label, count(*)::int as n
      from fraud_logs f
      left join cpa_click fc on fc.id = f.click_id
      join cpa_offer o on o.id = f.offer_id
      join advertiser_campaign ac on ac.offer_id = o.id and ac.advertiser_id = ${advertiserId}
      where f.created_at >= ${startIso}::timestamptz and f.created_at < ${endIso}::timestamptz
      group by 1, 2
    `),
    query<{
      id: string;
      k: string;
      created_at: string | Date;
      amount: number;
      publisher: string;
      geo: string;
    }>(sql`
      select v.id, ${convKey}::text as k, v.created_at,
        coalesce(pa.private_payout, v.payout)::float8 as amount,
        'PUB-' || upper(substr(replace(coalesce(v.user_id, 'unknown'), '-', ''), 1, 8)) as publisher,
        coalesce(nullif(vc.country, ''), 'Unknown') as geo
      from cpa_conversion v
      join cpa_click vc on vc.id = v.click_id
      join cpa_offer o on o.id = v.offer_id
      join advertiser_campaign ac on ac.offer_id = o.id and ac.advertiser_id = ${advertiserId}
      left join advertiser_publisher_agreement pa
        on pa.advertiser_id = ${advertiserId} and pa.publisher_id = v.user_id and pa.status = 'APPROVED'
      where v.created_at >= ${startIso}::timestamptz and v.created_at < ${endIso}::timestamptz
        and v.status <> 'REJECTED'
      order by v.created_at desc
      limit 1200
    `),
  ]);

  const map = new Map<
    string,
    { key: string; label: string; clicks: number; leads: number; cost: number; fraud: number }
  >();
  const ensure = (key: string, label: string) => {
    const existing = map.get(key);
    if (existing) return existing;
    const created = { key, label: label || key, clicks: 0, leads: 0, cost: 0, fraud: 0 };
    map.set(key, created);
    return created;
  };
  for (const row of clickRows) ensure(row.k, row.label).clicks = Number(row.n);
  for (const row of convRows) {
    const item = ensure(row.k, row.label);
    item.leads = Number(row.n);
    item.cost = money(Number(row.cost));
  }
  for (const row of fraudRows) ensure(row.k, row.label).fraud = Number(row.n);

  const details = new Map<string, ReportConversion[]>();
  for (const row of detailRows) {
    const list = details.get(row.k) ?? [];
    if (list.length < 12) {
      list.push({
        id: row.id,
        createdAt: new Date(row.created_at).toISOString(),
        amount: money(Number(row.amount)),
        publisher: row.publisher,
        geo: row.geo,
      });
    }
    details.set(row.k, list);
  }

  const rows: ReportRow[] = [...map.values()]
    .map((row) => {
      const cr = row.clicks > 0 ? (row.leads / row.clicks) * 100 : 0;
      const fraudBase = row.clicks + row.fraud;
      return {
        ...row,
        cr,
        ecpa: row.leads > 0 ? row.cost / row.leads : 0,
        fraudScore: fraudBase > 0 ? (row.fraud / fraudBase) * 100 : 0,
        conversions: details.get(row.key) ?? [],
      };
    })
    .sort((a, b) => b.cost - a.cost || b.leads - a.leads || b.clicks - a.clicks);

  const totals = rows.reduce(
    (acc, row) => ({
      clicks: acc.clicks + row.clicks,
      leads: acc.leads + row.leads,
      cost: money(acc.cost + row.cost),
      fraud: acc.fraud + row.fraud,
    }),
    { clicks: 0, leads: 0, cost: 0, fraud: 0 },
  );
  const fraudBase = totals.clicks + totals.fraud;

  return {
    range,
    group,
    rows,
    totals: {
      ...totals,
      cr: totals.clicks > 0 ? (totals.leads / totals.clicks) * 100 : 0,
      ecpa: totals.leads > 0 ? totals.cost / totals.leads : 0,
      fraudScore: fraudBase > 0 ? (totals.fraud / fraudBase) * 100 : 0,
    },
    start: startIso,
    end: endIso,
  };
}

export async function reverseAdvertiserConversion(advertiserId: string, conversionId: string, reason: string) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 5) throw new AdvertiserError("Give a reversal reason of at least 5 characters.", "reason");
  if (cleanReason.length > 500) throw new AdvertiserError("Reversal reason is too long.", "reason");

  await reconcileConversionSpend(advertiserId);

  return db().transaction(async (tx) => {
    const rows = await tx
      .select({ conversion: cpaConversion, campaign: advertiserCampaign })
      .from(cpaConversion)
      .innerJoin(advertiserCampaign, eq(advertiserCampaign.offerId, cpaConversion.offerId))
      .where(and(eq(cpaConversion.id, conversionId), eq(advertiserCampaign.advertiserId, advertiserId)))
      .for("update");
    const row = rows[0];
    if (!row) throw new AdvertiserError("Conversion not found for this advertiser.", "not_found");
    if (row.conversion.status === "REJECTED")
      throw new AdvertiserError("This conversion is already reversed.", "reversed");

    const [existing] = await tx
      .select({ id: advertiserReversal.id })
      .from(advertiserReversal)
      .where(eq(advertiserReversal.conversionId, conversionId))
      .limit(1);
    if (existing) throw new AdvertiserError("This conversion is already reversed.", "reversed");

    const [spend] = await tx
      .select({ amount: advertiserLedger.amount })
      .from(advertiserLedger)
      .where(
        and(
          eq(advertiserLedger.advertiserId, advertiserId),
          eq(advertiserLedger.reference, `conv:${conversionId}`),
          eq(advertiserLedger.kind, "CONVERSION_SPEND"),
        ),
      )
      .limit(1);
    const refund = money(Number(spend?.amount ?? 0));

    const [account] = await tx
      .select()
      .from(advertiserAccount)
      .where(eq(advertiserAccount.userId, advertiserId))
      .for("update");
    if (!account) throw new AdvertiserError("Advertiser account not found.", "account");

    let nextBalance = account.balance;
    let nextEscrow = account.escrow;
    if (refund > 0) {
      if (row.campaign.status === "CLOSED") nextBalance = money(account.balance + refund);
      else nextEscrow = money(account.escrow + refund);
      await tx
        .update(advertiserAccount)
        .set({ balance: nextBalance, escrow: nextEscrow, updatedAt: new Date() })
        .where(eq(advertiserAccount.userId, advertiserId));
    }

    await tx
      .update(cpaConversion)
      .set({
        status: "REJECTED",
        postbackData: sql`coalesce(${cpaConversion.postbackData}, '{}'::jsonb) || jsonb_build_object('reversal_reason', ${cleanReason}::text)`,
      })
      .where(eq(cpaConversion.id, conversionId));

    // Claw back what the publisher was credited. Never below zero.
    await tx
      .update(user)
      .set({ balance: sql`greatest(${user.balance} - ${row.conversion.payout}, 0)` })
      .where(eq(user.id, row.conversion.userId));

    if (refund > 0) {
      await tx
        .update(advertiserCampaign)
        .set({
          spent: sql`greatest(${advertiserCampaign.spent} - ${refund}, 0)`,
          escrowHeld:
            row.campaign.status === "CLOSED"
              ? row.campaign.escrowHeld
              : sql`${advertiserCampaign.escrowHeld} + ${refund}`,
          updatedAt: new Date(),
        })
        .where(eq(advertiserCampaign.id, row.campaign.id));
      await tx.insert(advertiserLedger).values({
        id: createId("ldg"),
        advertiserId,
        kind: "REVERSAL_REFUND",
        amount: refund,
        balanceAfter: nextBalance,
        escrowAfter: nextEscrow,
        campaignId: row.campaign.id,
        reference: `rev:${conversionId}`,
        note: cleanReason,
      });
    }

    await tx.insert(advertiserReversal).values({
      id: createId("rvl"),
      advertiserId,
      campaignId: row.campaign.id,
      conversionId,
      amount: refund,
      reason: cleanReason,
    });
    await tx.insert(advertiserActivity).values({
      id: createId("avt"),
      advertiserId,
      kind: "conversion.reversed",
      title: "Conversion reversed",
      detail: `${row.campaign.name} · ${publisherCode(row.conversion.userId)} · ${cleanReason}`,
      amount: refund,
      campaignId: row.campaign.id,
    });

    return { ok: true as const, refund };
  });
}

/* ------------------------------------------------------------------ publishers */

export type AdvertiserPublisherRow = {
  publisherId: string;
  code: string;
  trafficSource: string;
  clicks: number;
  leads: number;
  cr: number;
  fraud: number;
  fraudScore: number;
  status: AdvertiserPublisherStatus;
  privatePayout: number | null;
  lastSeen: string | null;
  note: string;
};

export async function listAdvertiserPublishers(advertiserId: string): Promise<AdvertiserPublisherRow[]> {
  await runAdvertiserMaintenance(advertiserId);
  const rows = await query<{
    publisher_id: string;
    clicks: number;
    leads: number;
    fraud: number;
    last_seen: string | Date | null;
    traffic_source: string | null;
  }>(sql`
    with traffic as (
      select c.user_id as publisher_id, count(*)::int as clicks, max(c.created_at) as last_seen
      from cpa_click c
      join advertiser_campaign ac on ac.offer_id = c.offer_id and ac.advertiser_id = ${advertiserId}
      group by 1
    ), leads as (
      select v.user_id as publisher_id, count(*)::int as leads
      from cpa_conversion v
      join advertiser_campaign ac on ac.offer_id = v.offer_id and ac.advertiser_id = ${advertiserId}
      where v.status <> 'REJECTED'
      group by 1
    ), fraud as (
      select f.user_id as publisher_id, count(*)::int as fraud
      from fraud_logs f
      join advertiser_campaign ac on ac.offer_id = f.offer_id and ac.advertiser_id = ${advertiserId}
      where f.user_id is not null
      group by 1
    ), sources as (
      select c.user_id as publisher_id, c.traffic_source,
        row_number() over (partition by c.user_id order by count(*) desc) as rn
      from cpa_click c
      join advertiser_campaign ac on ac.offer_id = c.offer_id and ac.advertiser_id = ${advertiserId}
      group by c.user_id, c.traffic_source
    )
    select coalesce(t.publisher_id, l.publisher_id, f.publisher_id) as publisher_id,
      coalesce(t.clicks, 0)::int as clicks,
      coalesce(l.leads, 0)::int as leads,
      coalesce(f.fraud, 0)::int as fraud,
      t.last_seen,
      (select s.traffic_source from sources s
        where s.publisher_id = coalesce(t.publisher_id, l.publisher_id, f.publisher_id) and s.rn = 1) as traffic_source
    from traffic t
    full outer join leads l on l.publisher_id = t.publisher_id
    full outer join fraud f on f.publisher_id = coalesce(t.publisher_id, l.publisher_id)
    order by coalesce(t.clicks, 0) desc
  `);

  const agreements = await db()
    .select()
    .from(advertiserPublisherAgreement)
    .where(eq(advertiserPublisherAgreement.advertiserId, advertiserId));
  const byPublisher = new Map(agreements.map((row) => [row.publisherId, row]));

  const result: AdvertiserPublisherRow[] = rows
    .filter((row) => Boolean(row.publisher_id))
    .map((row) => {
      const agreement = byPublisher.get(row.publisher_id);
      const clicks = Number(row.clicks);
      const leads = Number(row.leads);
      const fraud = Number(row.fraud);
      const base = clicks + fraud;
      return {
        publisherId: row.publisher_id,
        code: publisherCode(row.publisher_id),
        trafficSource: row.traffic_source || "Unspecified",
        clicks,
        leads,
        cr: clicks > 0 ? (leads / clicks) * 100 : 0,
        fraud,
        fraudScore: base > 0 ? (fraud / base) * 100 : 0,
        status: agreement?.status ?? "PENDING",
        privatePayout: agreement?.privatePayout ?? null,
        lastSeen: row.last_seen ? new Date(row.last_seen).toISOString() : null,
        note: agreement?.note ?? "",
      };
    });

  for (const agreement of agreements) {
    if (!result.some((row) => row.publisherId === agreement.publisherId)) {
      result.push({
        publisherId: agreement.publisherId,
        code: publisherCode(agreement.publisherId),
        trafficSource: "No traffic yet",
        clicks: 0,
        leads: 0,
        cr: 0,
        fraud: 0,
        fraudScore: 0,
        status: agreement.status,
        privatePayout: agreement.privatePayout ?? null,
        lastSeen: null,
        note: agreement.note,
      });
    }
  }

  return result;
}

export async function setAdvertiserPublisherStatus(
  advertiserId: string,
  publisherId: string,
  status: AdvertiserPublisherStatus,
  note = "",
) {
  if (!["PENDING", "APPROVED", "REJECTED", "PAUSED"].includes(status)) {
    throw new AdvertiserError("Unknown publisher status.", "status");
  }
  const [existing] = await db()
    .select()
    .from(advertiserPublisherAgreement)
    .where(
      and(
        eq(advertiserPublisherAgreement.advertiserId, advertiserId),
        eq(advertiserPublisherAgreement.publisherId, publisherId),
      ),
    )
    .limit(1);
  if (existing) {
    await db()
      .update(advertiserPublisherAgreement)
      .set({ status, note: note.slice(0, 300), updatedAt: new Date() })
      .where(eq(advertiserPublisherAgreement.id, existing.id));
  } else {
    await db().insert(advertiserPublisherAgreement).values({
      id: createId("pag"),
      advertiserId,
      publisherId,
      status,
      note: note.slice(0, 300),
    });
  }
  await activity({
    advertiserId,
    kind: `publisher.${status.toLowerCase()}`,
    title: `Publisher ${status === "APPROVED" ? "approved" : status === "REJECTED" ? "rejected" : status === "PAUSED" ? "paused" : "updated"}`,
    detail: publisherCode(publisherId),
  });
  return { ok: true as const };
}

export async function setAdvertiserPrivatePayout(
  advertiserId: string,
  publisherId: string,
  amount: number | null,
) {
  if (amount != null && (!Number.isFinite(amount) || amount < 0 || amount > 100_000)) {
    throw new AdvertiserError("Enter a private payout between $0 and $100,000, or leave it blank.", "payout");
  }
  const [existing] = await db()
    .select()
    .from(advertiserPublisherAgreement)
    .where(
      and(
        eq(advertiserPublisherAgreement.advertiserId, advertiserId),
        eq(advertiserPublisherAgreement.publisherId, publisherId),
      ),
    )
    .limit(1);
  const privatePayout = amount == null ? null : money(amount);
  if (existing) {
    await db()
      .update(advertiserPublisherAgreement)
      .set({ privatePayout, updatedAt: new Date() })
      .where(eq(advertiserPublisherAgreement.id, existing.id));
  } else {
    await db().insert(advertiserPublisherAgreement).values({
      id: createId("pag"),
      advertiserId,
      publisherId,
      status: "APPROVED",
      privatePayout,
    });
  }
  await activity({
    advertiserId,
    kind: "publisher.private_payout",
    title: privatePayout == null ? "Private payout removed" : "Private payout set",
    detail: `${publisherCode(publisherId)}${privatePayout == null ? "" : ` · $${privatePayout.toFixed(2)} per conversion`}`,
    amount: privatePayout,
  });
  return { ok: true as const };
}

/* ------------------------------------------------------------------ billing */

export async function listAdvertiserInvoices(advertiserId: string) {
  return db()
    .select()
    .from(advertiserInvoice)
    .where(eq(advertiserInvoice.advertiserId, advertiserId))
    .orderBy(desc(advertiserInvoice.createdAt));
}

export async function createAdvertiserDeposit(
  advertiserId: string,
  input: { amount: number; method: AdvertiserDepositMethod; txnId: string },
) {
  const amount = money(input.amount);
  if (!Number.isFinite(amount) || amount < MIN_DEPOSIT) {
    throw new AdvertiserError(`The minimum deposit is $${MIN_DEPOSIT}.`, "amount");
  }
  if (amount > MAX_DEPOSIT) throw new AdvertiserError("The maximum single deposit is $1,000,000.", "amount");
  const txnId = input.txnId.trim();
  if (txnId.length < 4) throw new AdvertiserError("Enter the transaction ID from your payment.", "txn");
  if (txnId.length > 120) throw new AdvertiserError("Transaction ID is too long.", "txn");
  if (!["bKash", "Nagad", "USDT", "Payoneer", "Wise", "Bank"].includes(input.method)) {
    throw new AdvertiserError("Choose a deposit method.", "method");
  }

  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const [invoice] = await db()
    .insert(advertiserInvoice)
    .values({
      id: createId("ivc"),
      advertiserId,
      number: `INV-${stamp}-${randomString(6).toUpperCase()}`,
      amount,
      method: input.method,
      txnId,
      status: "PENDING",
    })
    .returning();
  if (!invoice) throw new AdvertiserError("Could not record the deposit.", "invoice");

  await activity({
    advertiserId,
    kind: "billing.deposit_submitted",
    title: "Deposit submitted for verification",
    detail: `${input.method} · ${txnId}`,
    amount,
  });
  return invoice;
}

export async function getAdvertiserInvoice(advertiserId: string, invoiceId: string) {
  const [row] = await db()
    .select()
    .from(advertiserInvoice)
    .where(and(eq(advertiserInvoice.id, invoiceId), eq(advertiserInvoice.advertiserId, advertiserId)))
    .limit(1);
  return row ?? null;
}

export async function listPendingDeposits() {
  return query<{
    id: string;
    number: string;
    amount: number;
    method: string;
    txn_id: string;
    created_at: string | Date;
    email: string;
    company_name: string;
    advertiser_id: string;
  }>(sql`
    select i.id, i.number, i.amount::float8 as amount, i.method, i.txn_id, i.created_at,
      u.email, coalesce(nullif(a.company_name, ''), u.name) as company_name, i.advertiser_id
    from advertiser_invoice i
    join "user" u on u.id = i.advertiser_id
    left join advertiser_account a on a.user_id = i.advertiser_id
    where i.status = 'PENDING'
    order by i.created_at asc
    limit 100
  `);
}

export async function confirmAdvertiserDeposit(adminId: string, invoiceId: string) {
  return db().transaction(async (tx) => {
    const [invoice] = await tx
      .select()
      .from(advertiserInvoice)
      .where(eq(advertiserInvoice.id, invoiceId))
      .for("update");
    if (!invoice) throw new AdvertiserError("Invoice not found.", "not_found");
    if (invoice.status === "PAID") throw new AdvertiserError("Invoice is already paid.", "paid");
    if (invoice.status === "FAILED") throw new AdvertiserError("Invoice was marked failed.", "failed");

    const [account] = await tx
      .select()
      .from(advertiserAccount)
      .where(eq(advertiserAccount.userId, invoice.advertiserId))
      .for("update");
    if (!account) throw new AdvertiserError("Advertiser account not found.", "account");

    const nextBalance = money(account.balance + invoice.amount);
    await tx
      .update(advertiserInvoice)
      .set({ status: "PAID", reviewedBy: adminId, reviewedAt: new Date() })
      .where(eq(advertiserInvoice.id, invoiceId));
    await tx
      .update(advertiserAccount)
      .set({ balance: nextBalance, updatedAt: new Date() })
      .where(eq(advertiserAccount.userId, invoice.advertiserId));
    await tx.insert(advertiserLedger).values({
      id: createId("ldg"),
      advertiserId: invoice.advertiserId,
      kind: "DEPOSIT",
      amount: invoice.amount,
      balanceAfter: nextBalance,
      escrowAfter: account.escrow,
      invoiceId: invoice.id,
      reference: `dep:${invoice.id}`,
      note: `${invoice.method} deposit confirmed`,
    });
    await tx.insert(advertiserActivity).values({
      id: createId("avt"),
      advertiserId: invoice.advertiserId,
      kind: "billing.deposit_paid",
      title: "Deposit credited",
      detail: `${invoice.method} · ${invoice.number}`,
      amount: invoice.amount,
    });
    return { ok: true as const, balance: nextBalance };
  });
}

export async function failAdvertiserDeposit(adminId: string, invoiceId: string) {
  const [invoice] = await db()
    .select()
    .from(advertiserInvoice)
    .where(eq(advertiserInvoice.id, invoiceId))
    .limit(1);
  if (!invoice) throw new AdvertiserError("Invoice not found.", "not_found");
  if (invoice.status !== "PENDING") throw new AdvertiserError("Only pending invoices can be failed.", "status");
  await db()
    .update(advertiserInvoice)
    .set({ status: "FAILED", reviewedBy: adminId, reviewedAt: new Date() })
    .where(eq(advertiserInvoice.id, invoiceId));
  await activity({
    advertiserId: invoice.advertiserId,
    kind: "billing.deposit_failed",
    title: "Deposit could not be verified",
    detail: invoice.number,
    amount: invoice.amount,
  });
  return { ok: true as const };
}

/* ------------------------------------------------------------------ company verification */

export async function updateAdvertiserCompany(
  advertiserId: string,
  input: { companyName: string; website: string },
) {
  const companyName = input.companyName.trim().slice(0, 120);
  if (companyName.length < 2) throw new AdvertiserError("Enter your company name.", "company");
  let website = input.website.trim();
  if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
  let domain = "";
  if (website) {
    try {
      const url = new URL(website);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("protocol");
      domain = url.hostname.toLowerCase().replace(/^www\./, "");
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) throw new Error("domain");
    } catch {
      throw new AdvertiserError("Enter a valid company website, for example https://acme.com.", "website");
    }
  }

  const account = await ensureAdvertiserAccount(advertiserId);
  const changed = account.domain !== domain;
  await db()
    .update(advertiserAccount)
    .set({
      companyName,
      website: website || "",
      domain,
      ...(changed
        ? {
            domainVerifiedAt: null,
            domainCheckedAt: null,
            domainLastError: null,
            domainToken: `leadx-verify=${randomString(32)}`,
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(advertiserAccount.userId, advertiserId));

  await activity({
    advertiserId,
    kind: "company.updated",
    title: changed ? "Company website updated" : "Company details updated",
    detail: companyName,
  });
  return ensureAdvertiserAccount(advertiserId);
}

export async function verifyAdvertiserDomain(advertiserId: string) {
  const account = await ensureAdvertiserAccount(advertiserId);
  if (!account.domain) throw new AdvertiserError("Add your company website first.", "website");

  const names = [`_leadx-verification.${account.domain}`, account.domain];
  let found = false;
  let lastError = "";
  for (const name of names) {
    try {
      const records = await resolveTxt(name);
      const values = records.map((parts) => parts.join(""));
      if (values.some((value) => value.includes(account.domainToken))) {
        found = true;
        break;
      }
      lastError = `TXT record at ${name} does not contain the verification value.`;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "";
      lastError =
        code === "ENOTFOUND" || code === "ENODATA"
          ? `No TXT record found at ${name}.`
          : (error as Error).message;
    }
  }

  if (found) {
    await db()
      .update(advertiserAccount)
      .set({
        domainVerifiedAt: new Date(),
        domainCheckedAt: new Date(),
        domainLastError: null,
        updatedAt: new Date(),
      })
      .where(eq(advertiserAccount.userId, advertiserId));
    await activity({
      advertiserId,
      kind: "company.verified",
      title: "Company domain verified",
      detail: account.domain,
    });
    return { ok: true as const, domain: account.domain };
  }

  await db()
    .update(advertiserAccount)
    .set({ domainCheckedAt: new Date(), domainLastError: lastError.slice(0, 500), updatedAt: new Date() })
    .where(eq(advertiserAccount.userId, advertiserId));
  return { ok: false as const, error: lastError };
}

/* ------------------------------------------------------------------ ledger */

export async function listAdvertiserLedger(advertiserId: string, limit = 100) {
  return db()
    .select()
    .from(advertiserLedger)
    .where(eq(advertiserLedger.advertiserId, advertiserId))
    .orderBy(desc(advertiserLedger.createdAt))
    .limit(limit);
}

export type {
  AdvertiserLedgerKind,
  AdvertiserInvoiceStatus,
  AdvertiserPayoutType,
  AdvertiserGeoPayout,
};
