import "server-only";

import {
  advertiserAccount,
  advertiserInvoice,
  advertiserLedger,
  cpaPayoutRequest,
  publisherAccount,
  user,
} from "@leadxmedia/db";
import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "./db";

const DAY = 86_400_000;
const like = (q: string) => `%${q}%`;
const clean = (v?: string) => v?.trim() || undefined;

const dateConds = (column: unknown, from?: string, to?: string): SQL[] => {
  const out: SQL[] = [];
  if (clean(from)) {
    const d = new Date(from!);
    if (!Number.isNaN(d.getTime())) out.push(sql`${column} >= ${d}`);
  }
  if (clean(to)) {
    const d = new Date(to!);
    if (!Number.isNaN(d.getTime())) out.push(sql`${column} < ${new Date(d.getTime() + DAY)}`);
  }
  return out;
};

/* ------------------------------------------------------------------ summary */

export type FinanceSummary = {
  deposits: { pending: number; pendingAmount: number; paidAmount: number };
  payouts: { pending: number; pendingAmount: number; approved: number; approvedAmount: number; paidAmount: number };
  advertiser: { balance: number; escrow: number };
  publisher: { wallet: number };
};

export async function financeSummary(): Promise<FinanceSummary> {
  const [deposits, payouts, advertisers, publishers] = await Promise.all([
    db()
      .select({
        pending: sql<number>`count(*) filter (where ${advertiserInvoice.status} = 'PENDING')::int`,
        pendingAmount: sql<number>`coalesce(sum(${advertiserInvoice.amount}) filter (where ${advertiserInvoice.status} = 'PENDING'), 0)::float8`,
        paidAmount: sql<number>`coalesce(sum(${advertiserInvoice.amount}) filter (where ${advertiserInvoice.status} = 'PAID'), 0)::float8`,
      })
      .from(advertiserInvoice),
    db()
      .select({
        pending: sql<number>`count(*) filter (where ${cpaPayoutRequest.status} = 'PENDING')::int`,
        pendingAmount: sql<number>`coalesce(sum(${cpaPayoutRequest.amount}) filter (where ${cpaPayoutRequest.status} = 'PENDING'), 0)::float8`,
        approved: sql<number>`count(*) filter (where ${cpaPayoutRequest.status} = 'APPROVED')::int`,
        approvedAmount: sql<number>`coalesce(sum(${cpaPayoutRequest.amount}) filter (where ${cpaPayoutRequest.status} = 'APPROVED'), 0)::float8`,
        paidAmount: sql<number>`coalesce(sum(${cpaPayoutRequest.amount}) filter (where ${cpaPayoutRequest.status} = 'PAID'), 0)::float8`,
      })
      .from(cpaPayoutRequest),
    db()
      .select({
        balance: sql<number>`coalesce(sum(${advertiserAccount.balance}), 0)::float8`,
        escrow: sql<number>`coalesce(sum(${advertiserAccount.escrow}), 0)::float8`,
      })
      .from(advertiserAccount),
    db()
      .select({ wallet: sql<number>`coalesce(sum(${user.balance}), 0)::float8` })
      .from(publisherAccount)
      .innerJoin(user, eq(user.id, publisherAccount.userId)),
  ]);

  return {
    deposits: {
      pending: Number(deposits[0]?.pending ?? 0),
      pendingAmount: Number(deposits[0]?.pendingAmount ?? 0),
      paidAmount: Number(deposits[0]?.paidAmount ?? 0),
    },
    payouts: {
      pending: Number(payouts[0]?.pending ?? 0),
      pendingAmount: Number(payouts[0]?.pendingAmount ?? 0),
      approved: Number(payouts[0]?.approved ?? 0),
      approvedAmount: Number(payouts[0]?.approvedAmount ?? 0),
      paidAmount: Number(payouts[0]?.paidAmount ?? 0),
    },
    advertiser: {
      balance: Number(advertisers[0]?.balance ?? 0),
      escrow: Number(advertisers[0]?.escrow ?? 0),
    },
    publisher: { wallet: Number(publishers[0]?.wallet ?? 0) },
  };
}

/* ------------------------------------------------------------------ deposits */

export type DepositFilters = {
  q?: string;
  status?: string;
  method?: string;
  advertiser?: string;
  from?: string;
  to?: string;
};

export type DepositRow = {
  id: string;
  number: string;
  advertiserId: string;
  email: string;
  companyName: string;
  amount: number;
  method: string;
  txnId: string;
  status: string;
  note: string;
  reviewedAt: Date | null;
  createdAt: Date;
};

export async function listDeposits(f: DepositFilters = {}, limit = 500): Promise<DepositRow[]> {
  const q = clean(f.q);
  const where: SQL[] = [];
  if (q) {
    where.push(
      or(
        ilike(advertiserInvoice.number, like(q)),
        ilike(advertiserInvoice.txnId, like(q)),
        ilike(user.email, like(q)),
        ilike(advertiserAccount.companyName, like(q)),
      )!,
    );
  }
  if (clean(f.status)) where.push(eq(advertiserInvoice.status, f.status as "PENDING" | "PAID" | "FAILED"));
  if (clean(f.method)) where.push(eq(advertiserInvoice.method, f.method as "bKash" | "Nagad" | "USDT" | "Payoneer" | "Wise" | "Bank"));
  if (clean(f.advertiser)) where.push(eq(advertiserInvoice.advertiserId, f.advertiser!));
  where.push(...dateConds(advertiserInvoice.createdAt, f.from, f.to));

  return db()
    .select({
      id: advertiserInvoice.id,
      number: advertiserInvoice.number,
      advertiserId: advertiserInvoice.advertiserId,
      email: user.email,
      companyName: sql<string>`coalesce(nullif(${advertiserAccount.companyName}, ''), ${user.name}, ${user.email})`,
      amount: advertiserInvoice.amount,
      method: advertiserInvoice.method,
      txnId: advertiserInvoice.txnId,
      status: advertiserInvoice.status,
      note: advertiserInvoice.note,
      reviewedAt: advertiserInvoice.reviewedAt,
      createdAt: advertiserInvoice.createdAt,
    })
    .from(advertiserInvoice)
    .innerJoin(user, eq(user.id, advertiserInvoice.advertiserId))
    .leftJoin(advertiserAccount, eq(advertiserAccount.userId, advertiserInvoice.advertiserId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(advertiserInvoice.createdAt))
    .limit(limit);
}

/* ------------------------------------------------------------------ ledger */

export type LedgerFilters = {
  q?: string;
  kind?: string;
  advertiser?: string;
  from?: string;
  to?: string;
};

export type LedgerRow = {
  id: string;
  advertiserId: string;
  email: string;
  companyName: string;
  kind: string;
  amount: number;
  balanceAfter: number;
  escrowAfter: number;
  reference: string | null;
  note: string;
  createdAt: Date;
};

export async function listLedger(f: LedgerFilters = {}, limit = 500): Promise<LedgerRow[]> {
  const q = clean(f.q);
  const where: SQL[] = [];
  if (q) {
    where.push(
      or(
        ilike(advertiserLedger.reference, like(q)),
        ilike(advertiserLedger.note, like(q)),
        ilike(user.email, like(q)),
        ilike(advertiserAccount.companyName, like(q)),
      )!,
    );
  }
  if (clean(f.kind)) where.push(eq(advertiserLedger.kind, f.kind as never));
  if (clean(f.advertiser)) where.push(eq(advertiserLedger.advertiserId, f.advertiser!));
  where.push(...dateConds(advertiserLedger.createdAt, f.from, f.to));

  return db()
    .select({
      id: advertiserLedger.id,
      advertiserId: advertiserLedger.advertiserId,
      email: user.email,
      companyName: sql<string>`coalesce(nullif(${advertiserAccount.companyName}, ''), ${user.name}, ${user.email})`,
      kind: advertiserLedger.kind,
      amount: advertiserLedger.amount,
      balanceAfter: advertiserLedger.balanceAfter,
      escrowAfter: advertiserLedger.escrowAfter,
      reference: advertiserLedger.reference,
      note: advertiserLedger.note,
      createdAt: advertiserLedger.createdAt,
    })
    .from(advertiserLedger)
    .innerJoin(user, eq(user.id, advertiserLedger.advertiserId))
    .leftJoin(advertiserAccount, eq(advertiserAccount.userId, advertiserLedger.advertiserId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(advertiserLedger.createdAt))
    .limit(limit);
}

/* ------------------------------------------------------------------ payouts */

export type PayoutFilters = {
  q?: string;
  status?: string;
  method?: string;
  from?: string;
  to?: string;
};

export type PayoutRow = {
  id: string;
  userId: string;
  name: string | null;
  email: string;
  method: string;
  account: string;
  accountName: string;
  amount: number;
  fee: number;
  netAmount: number;
  status: string;
  reviewNote: string | null;
  txnId: string | null;
  createdAt: Date;
};

export async function listPayouts(f: PayoutFilters = {}, limit = 500): Promise<PayoutRow[]> {
  const q = clean(f.q);
  const where: SQL[] = [];
  if (q) {
    where.push(or(ilike(user.email, like(q)), ilike(user.name, like(q)), ilike(cpaPayoutRequest.account, like(q)), ilike(cpaPayoutRequest.txnId, like(q)))!);
  }
  if (clean(f.status)) where.push(eq(cpaPayoutRequest.status, f.status as "PENDING" | "APPROVED" | "PAID" | "REJECTED"));
  if (clean(f.method)) where.push(eq(cpaPayoutRequest.method, f.method as never));
  where.push(...dateConds(cpaPayoutRequest.createdAt, f.from, f.to));

  return db()
    .select({
      id: cpaPayoutRequest.id,
      userId: cpaPayoutRequest.userId,
      name: user.name,
      email: user.email,
      method: cpaPayoutRequest.method,
      account: cpaPayoutRequest.account,
      accountName: cpaPayoutRequest.accountName,
      amount: cpaPayoutRequest.amount,
      fee: cpaPayoutRequest.fee,
      netAmount: cpaPayoutRequest.netAmount,
      status: cpaPayoutRequest.status,
      reviewNote: cpaPayoutRequest.reviewNote,
      txnId: cpaPayoutRequest.txnId,
      createdAt: cpaPayoutRequest.createdAt,
    })
    .from(cpaPayoutRequest)
    .innerJoin(user, eq(user.id, cpaPayoutRequest.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(cpaPayoutRequest.createdAt))
    .limit(limit);
}

/* ------------------------------------------------------------------ facets */

export async function financeFacets() {
  const [advertisers] = await Promise.all([
    db()
      .select({ id: advertiserAccount.userId, name: user.name, email: user.email, companyName: advertiserAccount.companyName })
      .from(advertiserAccount)
      .innerJoin(user, eq(user.id, advertiserAccount.userId))
      .orderBy(asc(user.email))
      .limit(2000),
  ]);
  return { advertisers };
}
