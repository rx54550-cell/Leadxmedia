import "server-only";

import { cpaOffer, fraudAppeals, fraudCases, user } from "@leadxmedia/db";
import { and, desc, eq, or, sql, type SQL } from "drizzle-orm";
import { db, query } from "./db";

export const FRAUD_CASE_FILTERS = ["all", "HOLD", "REJECTED", "APPEALED", "APPROVED", "OVERTURNED", "UPHELD"] as const;
export type FraudCaseFilter = (typeof FRAUD_CASE_FILTERS)[number];

export const FRAUD_BAND_FILTERS = ["all", "APPROVE", "HOLD", "REJECT"] as const;
export type FraudBandFilter = (typeof FRAUD_BAND_FILTERS)[number];

export const FRAUD_RANGES = ["7d", "30d", "90d", "all"] as const;
export type FraudRange = (typeof FRAUD_RANGES)[number];

export type FraudFilters = {
  q?: string;
  status?: string;
  band?: string;
  min?: string;
  publisher?: string;
  offer?: string;
  range?: string;
  appeal?: string;
};

const clean = (value?: string) => value?.trim() || undefined;

export function fraudRangeStart(range?: string): Date {
  const now = Date.now();
  switch (range) {
    case "7d":
      return new Date(now - 7 * 86_400_000);
    case "90d":
      return new Date(now - 90 * 86_400_000);
    case "all":
      return new Date("2000-01-01T00:00:00.000Z");
    default:
      return new Date(now - 30 * 86_400_000);
  }
}

export type FraudSummary = {
  hold: number;
  rejected: number;
  appealed: number;
  approved: number;
  overturned: number;
  upheld: number;
  total30d: number;
  avgScore: number;
  appealsPending: number;
  autoRejected30d: number;
  topLayers: { label: string; n: number }[];
};

export async function fraudSummary(): Promise<FraudSummary> {
  const [cases] = await query<{
    hold: number;
    rejected: number;
    appealed: number;
    approved: number;
    overturned: number;
    upheld: number;
    total30d: number;
    avg_score: number;
    auto_rejected_30d: number;
  }>(sql`
    select
      count(*) filter (where status = 'HOLD')::int as hold,
      count(*) filter (where status = 'REJECTED')::int as rejected,
      count(*) filter (where status = 'APPEALED')::int as appealed,
      count(*) filter (where status = 'APPROVED')::int as approved,
      count(*) filter (where status = 'OVERTURNED')::int as overturned,
      count(*) filter (where status = 'UPHELD')::int as upheld,
      count(*) filter (where created_at >= now() - interval '30 days')::int as total30d,
      coalesce(avg(score) filter (where created_at >= now() - interval '30 days'), 0)::float8 as avg_score,
      count(*) filter (
        where status = 'REJECTED' and decided_by = 'fraud-engine'
          and created_at >= now() - interval '30 days'
      )::int as auto_rejected_30d
    from fraud_cases
  `);

  const [appeals] = await query<{ pending: number }>(sql`
    select count(*) filter (where status = 'PENDING')::int as pending from fraud_appeals
  `);

  const topLayers = await query<{ label: string; n: number }>(sql`
    select s->>'label' as label, count(*)::int as n
    from fraud_cases c, jsonb_array_elements(c.signals) s
    where c.created_at >= now() - interval '30 days'
    group by 1
    order by 2 desc
    limit 6
  `);

  return {
    hold: cases?.hold ?? 0,
    rejected: cases?.rejected ?? 0,
    appealed: cases?.appealed ?? 0,
    approved: cases?.approved ?? 0,
    overturned: cases?.overturned ?? 0,
    upheld: cases?.upheld ?? 0,
    total30d: cases?.total30d ?? 0,
    avgScore: Number(cases?.avg_score ?? 0),
    appealsPending: appeals?.pending ?? 0,
    autoRejected30d: cases?.auto_rejected_30d ?? 0,
    topLayers,
  };
}

function caseWhere(f: FraudFilters): SQL {
  const conds: SQL[] = [sql`${fraudCases.createdAt} >= ${fraudRangeStart(f.range)}`];
  const status = clean(f.status);
  if (status && status !== "all") conds.push(sql`${fraudCases.status} = ${status}`);
  const band = clean(f.band);
  if (band && band !== "all") conds.push(sql`${fraudCases.band} = ${band}`);
  const min = Number(clean(f.min) ?? "");
  if (Number.isFinite(min) && min > 0) conds.push(sql`${fraudCases.score} >= ${min}`);
  if (clean(f.publisher)) conds.push(sql`${fraudCases.userId} = ${clean(f.publisher)!}`);
  if (clean(f.offer)) conds.push(sql`${fraudCases.offerId} = ${clean(f.offer)!}`);
  const q = clean(f.q);
  if (q) {
    const like = `%${q}%`;
    conds.push(
      sql`(${user.email} ilike ${like} or ${user.name} ilike ${like} or ${fraudCases.primaryReason} ilike ${like} or ${cpaOffer.name} ilike ${like})`,
    );
  }
  return sql.join(conds, sql` and `);
}

export type FraudCaseRow = {
  id: string;
  subjectId: string;
  score: number;
  band: "APPROVE" | "HOLD" | "REJECT";
  status: "APPROVED" | "HOLD" | "REJECTED" | "APPEALED" | "OVERTURNED" | "UPHELD";
  signals: { key: string; label: string; points: number; detail: string }[];
  primaryReason: string;
  decisionReason: string | null;
  decidedBy: string | null;
  createdAt: Date;
  publisherId: string;
  publisherEmail: string;
  publisherName: string | null;
  offerName: string | null;
};

export async function listFraudCases(
  f: FraudFilters = {},
  page = 0,
  pageSize = 50,
): Promise<{ rows: FraudCaseRow[]; total: number }> {
  const where = caseWhere(f);
  const rows = await db()
    .select({
      id: fraudCases.id,
      subjectId: fraudCases.subjectId,
      score: fraudCases.score,
      band: fraudCases.band,
      status: fraudCases.status,
      signals: fraudCases.signals,
      primaryReason: fraudCases.primaryReason,
      decisionReason: fraudCases.decisionReason,
      decidedBy: fraudCases.decidedBy,
      createdAt: fraudCases.createdAt,
      publisherId: fraudCases.userId,
      publisherEmail: user.email,
      publisherName: user.name,
      offerName: cpaOffer.name,
    })
    .from(fraudCases)
    .innerJoin(user, eq(user.id, fraudCases.userId))
    .leftJoin(cpaOffer, eq(cpaOffer.id, fraudCases.offerId))
    .where(where)
    .orderBy(desc(fraudCases.createdAt))
    .limit(Math.min(200, Math.max(1, pageSize)))
    .offset(Math.max(0, page) * pageSize);

  const [count] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(fraudCases)
    .innerJoin(user, eq(user.id, fraudCases.userId))
    .leftJoin(cpaOffer, eq(cpaOffer.id, fraudCases.offerId))
    .where(where);
  return { rows: rows as FraudCaseRow[], total: count?.n ?? rows.length };
}

export async function fraudFacets(): Promise<{
  publishers: { id: string; email: string; name: string | null }[];
  offers: { id: string; name: string }[];
}> {
  const publishers = await db()
    .selectDistinct({ id: user.id, email: user.email, name: user.name })
    .from(fraudCases)
    .innerJoin(user, eq(user.id, fraudCases.userId))
    .orderBy(user.email)
    .limit(300);
  const offers = await db()
    .selectDistinct({ id: cpaOffer.id, name: cpaOffer.name })
    .from(fraudCases)
    .innerJoin(cpaOffer, eq(cpaOffer.id, fraudCases.offerId))
    .orderBy(cpaOffer.name)
    .limit(300);
  return { publishers, offers };
}

export type FraudAppealRow = {
  id: string;
  caseId: string;
  message: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  resolutionNote: string | null;
  resolvedBy: string | null;
  resolvedAt: Date | null;
  createdAt: Date;
  score: number;
  band: string;
  caseStatus: string;
  primaryReason: string;
  publisherId: string;
  publisherEmail: string;
  publisherName: string | null;
  offerName: string | null;
};

export async function listFraudAppeals(
  f: FraudFilters = {},
  page = 0,
  pageSize = 50,
): Promise<{ rows: FraudAppealRow[]; total: number }> {
  const conds: SQL[] = [sql`${fraudAppeals.createdAt} >= ${fraudRangeStart(f.range)}`];
  const status = clean(f.appeal);
  if (status && status !== "all") conds.push(sql`${fraudAppeals.status} = ${status}`);
  const q = clean(f.q);
  if (q) {
    const like = `%${q}%`;
    conds.push(
      sql`(${user.email} ilike ${like} or ${user.name} ilike ${like} or ${fraudAppeals.message} ilike ${like} or ${cpaOffer.name} ilike ${like})`,
    );
  }
  const where = sql.join(conds, sql` and `);

  const rows = await db()
    .select({
      id: fraudAppeals.id,
      caseId: fraudAppeals.caseId,
      message: fraudAppeals.message,
      status: fraudAppeals.status,
      resolutionNote: fraudAppeals.resolutionNote,
      resolvedBy: fraudAppeals.resolvedBy,
      resolvedAt: fraudAppeals.resolvedAt,
      createdAt: fraudAppeals.createdAt,
      score: fraudCases.score,
      band: fraudCases.band,
      caseStatus: fraudCases.status,
      primaryReason: fraudCases.primaryReason,
      publisherId: fraudAppeals.userId,
      publisherEmail: user.email,
      publisherName: user.name,
      offerName: cpaOffer.name,
    })
    .from(fraudAppeals)
    .innerJoin(fraudCases, eq(fraudCases.id, fraudAppeals.caseId))
    .innerJoin(user, eq(user.id, fraudAppeals.userId))
    .leftJoin(cpaOffer, eq(cpaOffer.id, fraudCases.offerId))
    .where(where)
    .orderBy(desc(fraudAppeals.createdAt))
    .limit(Math.min(200, Math.max(1, pageSize)))
    .offset(Math.max(0, page) * pageSize);

  const [count] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(fraudAppeals)
    .innerJoin(fraudCases, eq(fraudCases.id, fraudAppeals.caseId))
    .innerJoin(user, eq(user.id, fraudAppeals.userId))
    .leftJoin(cpaOffer, eq(cpaOffer.id, fraudCases.offerId))
    .where(where);
  return { rows: rows as FraudAppealRow[], total: count?.n ?? rows.length };
}

/** Publisher-facing list of their own rejected/decided cases. */
export async function publisherFraudCases(userId: string) {
  return db()
    .select({
      id: fraudCases.id,
      score: fraudCases.score,
      status: fraudCases.status,
      primaryReason: fraudCases.primaryReason,
      decisionReason: fraudCases.decisionReason,
      decidedAt: fraudCases.decidedAt,
      createdAt: fraudCases.createdAt,
      offerName: cpaOffer.name,
    })
    .from(fraudCases)
    .leftJoin(cpaOffer, eq(cpaOffer.id, fraudCases.offerId))
    .where(
      and(
        eq(fraudCases.userId, userId),
        or(
          eq(fraudCases.status, "REJECTED"),
          eq(fraudCases.status, "APPEALED"),
          eq(fraudCases.status, "OVERTURNED"),
          eq(fraudCases.status, "UPHELD"),
        ),
      ),
    )
    .orderBy(desc(fraudCases.createdAt))
    .limit(100);
}

/** Every appeal this publisher has ever filed, newest first. */
export async function publisherFraudAppeals(userId: string) {
  return db()
    .select({
      id: fraudAppeals.id,
      caseId: fraudAppeals.caseId,
      message: fraudAppeals.message,
      status: fraudAppeals.status,
      resolutionNote: fraudAppeals.resolutionNote,
      createdAt: fraudAppeals.createdAt,
      resolvedAt: fraudAppeals.resolvedAt,
    })
    .from(fraudAppeals)
    .where(eq(fraudAppeals.userId, userId))
    .orderBy(desc(fraudAppeals.createdAt))
    .limit(200);
}
