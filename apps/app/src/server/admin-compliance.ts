import "server-only";

import {
  advertiserAccount,
  advertiserPublisherAgreement,
  publisherAccount,
  user,
} from "@leadxmedia/db";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "./db";

const DAY = 86_400_000;
const like = (q: string) => `%${q}%`;
const clean = (v?: string) => v?.trim() || undefined;

const KYC_STATUSES = ["NOT_SUBMITTED", "PENDING", "VERIFIED", "REJECTED"] as const;
export type KycStatus = (typeof KYC_STATUSES)[number];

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

export type ComplianceSummary = {
  advertiser: { pending: number; verified: number; rejected: number };
  publisher: { pending: number; verified: number; rejected: number };
  agreements: { pending: number; approved: number; paused: number };
};

export async function complianceSummary(): Promise<ComplianceSummary> {
  const [advertisers, publishers, agreements] = await Promise.all([
    db()
      .select({
        pending: sql<number>`count(*) filter (where ${advertiserAccount.kycStatus} = 'PENDING')::int`,
        verified: sql<number>`count(*) filter (where ${advertiserAccount.kycStatus} = 'VERIFIED')::int`,
        rejected: sql<number>`count(*) filter (where ${advertiserAccount.kycStatus} = 'REJECTED')::int`,
      })
      .from(advertiserAccount),
    db()
      .select({
        pending: sql<number>`count(*) filter (where ${publisherAccount.kycStatus} = 'PENDING')::int`,
        verified: sql<number>`count(*) filter (where ${publisherAccount.kycStatus} = 'VERIFIED')::int`,
        rejected: sql<number>`count(*) filter (where ${publisherAccount.kycStatus} = 'REJECTED')::int`,
      })
      .from(publisherAccount),
    db()
      .select({
        pending: sql<number>`count(*) filter (where ${advertiserPublisherAgreement.status} = 'PENDING')::int`,
        approved: sql<number>`count(*) filter (where ${advertiserPublisherAgreement.status} = 'APPROVED')::int`,
        paused: sql<number>`count(*) filter (where ${advertiserPublisherAgreement.status} = 'PAUSED')::int`,
      })
      .from(advertiserPublisherAgreement),
  ]);
  return {
    advertiser: {
      pending: Number(advertisers[0]?.pending ?? 0),
      verified: Number(advertisers[0]?.verified ?? 0),
      rejected: Number(advertisers[0]?.rejected ?? 0),
    },
    publisher: {
      pending: Number(publishers[0]?.pending ?? 0),
      verified: Number(publishers[0]?.verified ?? 0),
      rejected: Number(publishers[0]?.rejected ?? 0),
    },
    agreements: {
      pending: Number(agreements[0]?.pending ?? 0),
      approved: Number(agreements[0]?.approved ?? 0),
      paused: Number(agreements[0]?.paused ?? 0),
    },
  };
}

/* ------------------------------------------------------------------ advertiser KYC */

export type KycFilters = {
  q?: string;
  status?: string;
  from?: string;
  to?: string;
};

export type AdvertiserKycRow = {
  userId: string;
  email: string;
  name: string | null;
  companyName: string;
  country: string;
  accountStatus: string;
  kycStatus: string;
  kycCompanyDoc: string;
  kycIdentityDoc: string;
  kycNote: string;
  createdAt: Date;
};

export async function listAdvertiserKyc(f: KycFilters = {}): Promise<AdvertiserKycRow[]> {
  const q = clean(f.q);
  const status = clean(f.status);
  const where: SQL[] = [];
  if (q) {
    where.push(
      or(
        ilike(user.email, like(q)),
        ilike(user.name, like(q)),
        ilike(advertiserAccount.companyName, like(q)),
      )!,
    );
  }
  if (status) where.push(eq(advertiserAccount.kycStatus, status));
  where.push(...dateConds(advertiserAccount.createdAt, f.from, f.to));

  return db()
    .select({
      userId: advertiserAccount.userId,
      email: user.email,
      name: user.name,
      companyName: advertiserAccount.companyName,
      country: advertiserAccount.country,
      accountStatus: advertiserAccount.status,
      kycStatus: advertiserAccount.kycStatus,
      kycCompanyDoc: advertiserAccount.kycCompanyDoc,
      kycIdentityDoc: advertiserAccount.kycIdentityDoc,
      kycNote: advertiserAccount.kycNote,
      createdAt: advertiserAccount.createdAt,
    })
    .from(advertiserAccount)
    .innerJoin(user, eq(user.id, advertiserAccount.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(advertiserAccount.createdAt))
    .limit(500);
}

/* ------------------------------------------------------------------ publisher KYC */

export type PublisherKycRow = {
  userId: string;
  email: string;
  name: string | null;
  companyName: string;
  country: string;
  approvalStatus: string;
  kycStatus: string;
  kycDocument: string;
  kycIdentityDoc: string;
  kycNote: string;
  createdAt: Date;
};

export async function listPublisherKyc(f: KycFilters = {}): Promise<PublisherKycRow[]> {
  const q = clean(f.q);
  const status = clean(f.status);
  const where: SQL[] = [];
  if (q) {
    where.push(
      or(
        ilike(user.email, like(q)),
        ilike(user.name, like(q)),
        ilike(publisherAccount.companyName, like(q)),
      )!,
    );
  }
  if (status) where.push(eq(publisherAccount.kycStatus, status));
  where.push(...dateConds(publisherAccount.createdAt, f.from, f.to));

  return db()
    .select({
      userId: publisherAccount.userId,
      email: user.email,
      name: user.name,
      companyName: publisherAccount.companyName,
      country: publisherAccount.country,
      approvalStatus: publisherAccount.approvalStatus,
      kycStatus: publisherAccount.kycStatus,
      kycDocument: publisherAccount.kycDocument,
      kycIdentityDoc: publisherAccount.kycIdentityDoc,
      kycNote: publisherAccount.kycNote,
      createdAt: publisherAccount.createdAt,
    })
    .from(publisherAccount)
    .innerJoin(user, eq(user.id, publisherAccount.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(publisherAccount.createdAt))
    .limit(500);
}

/* ------------------------------------------------------------------ agreements */

export type AgreementFilters = {
  q?: string;
  status?: string;
  from?: string;
  to?: string;
};

export type AgreementRow = {
  id: string;
  advertiserId: string;
  advertiserEmail: string;
  advertiserCompany: string;
  publisherId: string;
  publisherEmail: string;
  publisherName: string | null;
  status: string;
  privatePayout: number | null;
  note: string;
  updatedAt: Date;
};

export async function listAgreements(f: AgreementFilters = {}): Promise<AgreementRow[]> {
  const adv = alias(user, "agreement_advertiser");
  const pub = alias(user, "agreement_publisher");
  const q = clean(f.q);
  const status = clean(f.status);
  const where: SQL[] = [];
  if (q) {
    where.push(
      or(
        ilike(adv.email, like(q)),
        ilike(adv.name, like(q)),
        ilike(advertiserAccount.companyName, like(q)),
        ilike(pub.email, like(q)),
        ilike(pub.name, like(q)),
      )!,
    );
  }
  if (status) where.push(eq(advertiserPublisherAgreement.status, status as "PENDING" | "APPROVED" | "REJECTED" | "PAUSED"));
  where.push(...dateConds(advertiserPublisherAgreement.updatedAt, f.from, f.to));

  return db()
    .select({
      id: advertiserPublisherAgreement.id,
      advertiserId: advertiserPublisherAgreement.advertiserId,
      advertiserEmail: adv.email,
      advertiserCompany: sql<string>`coalesce(nullif(${advertiserAccount.companyName}, ''), ${adv.name}, ${adv.email})`,
      publisherId: advertiserPublisherAgreement.publisherId,
      publisherEmail: pub.email,
      publisherName: pub.name,
      status: advertiserPublisherAgreement.status,
      privatePayout: advertiserPublisherAgreement.privatePayout,
      note: advertiserPublisherAgreement.note,
      updatedAt: advertiserPublisherAgreement.updatedAt,
    })
    .from(advertiserPublisherAgreement)
    .innerJoin(adv, eq(adv.id, advertiserPublisherAgreement.advertiserId))
    .innerJoin(pub, eq(pub.id, advertiserPublisherAgreement.publisherId))
    .leftJoin(advertiserAccount, eq(advertiserAccount.userId, advertiserPublisherAgreement.advertiserId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(advertiserPublisherAgreement.updatedAt))
    .limit(500);
}

/* ------------------------------------------------------------------ facets */

export async function complianceFacets() {
  return {
    kycStatuses: [...KYC_STATUSES],
    agreementStatuses: ["PENDING", "APPROVED", "REJECTED", "PAUSED"],
  };
}

export { KYC_STATUSES };
