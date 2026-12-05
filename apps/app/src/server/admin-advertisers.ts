import "server-only";

import { advertiserAccount, advertiserActivity, adminUsers, user } from "@leadxmedia/db";
import { and, asc, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { db } from "./db";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type AdvertiserFilters = {
  q?: string;
  /** pending|approved|rejected (approval) or ACTIVE|SUSPENDED|BANNED|BLACKLISTED (account). */
  status?: string;
  geo?: string;
  billing?: string;
  manager?: string;
};

export type AdvertiserListRow = {
  userId: string;
  companyName: string;
  website: string;
  domain: string;
  country: string;
  phone: string;
  skype: string;
  telegram: string;
  balance: number;
  escrow: number;
  billingType: "PREPAID" | "POSTPAID";
  creditLimit: number;
  managerId: string | null;
  status: string;
  kycStatus: string;
  createdAt: Date;
  email: string;
  name: string | null;
  approval: ApprovalStatus;
  approvalReason: string;
};

const APPROVAL_KINDS = ["admin.approved", "admin.rejected"];

/** Latest admin decision per advertiser in one query. */
export async function latestApprovals(ids: string[]): Promise<Map<string, { status: ApprovalStatus; reason: string }>> {
  const out = new Map<string, { status: ApprovalStatus; reason: string }>();
  if (!ids.length) return out;
  const rows = await db()
    .selectDistinctOn([advertiserActivity.advertiserId], {
      advertiserId: advertiserActivity.advertiserId,
      kind: advertiserActivity.kind,
      detail: advertiserActivity.detail,
    })
    .from(advertiserActivity)
    .where(inArray(advertiserActivity.kind, APPROVAL_KINDS))
    .orderBy(advertiserActivity.advertiserId, desc(advertiserActivity.createdAt));
  for (const r of rows) {
    out.set(r.advertiserId, {
      status: r.kind === "admin.approved" ? "approved" : "rejected",
      reason: r.detail ?? "",
    });
  }
  return out;
}

const clean = (v: string | undefined) => v?.trim() || undefined;

export async function listAdvertisers(f: AdvertiserFilters = {}): Promise<AdvertiserListRow[]> {
  const q = clean(f.q);
  const geo = clean(f.geo);
  const billing = clean(f.billing);
  const manager = clean(f.manager);
  const status = clean(f.status);
  const accountStatus = status && ["ACTIVE", "SUSPENDED", "BANNED", "BLACKLISTED"].includes(status) ? status : undefined;

  const where: SQL[] = [];
  if (q) {
    const like = `%${q}%`;
    where.push(
      or(
        ilike(advertiserAccount.companyName, like),
        ilike(advertiserAccount.domain, like),
        ilike(advertiserAccount.website, like),
        ilike(user.email, like),
        ilike(user.name, like),
      )!,
    );
  }
  if (geo) where.push(eq(advertiserAccount.country, geo.toUpperCase()));
  if (billing === "PREPAID" || billing === "POSTPAID") where.push(eq(advertiserAccount.billingType, billing));
  if (manager) where.push(eq(advertiserAccount.managerId, manager));
  if (accountStatus) where.push(eq(advertiserAccount.status, accountStatus as "ACTIVE" | "SUSPENDED" | "BANNED" | "BLACKLISTED"));

  const rows = await db()
    .select({
      userId: advertiserAccount.userId,
      companyName: advertiserAccount.companyName,
      website: advertiserAccount.website,
      domain: advertiserAccount.domain,
      country: advertiserAccount.country,
      phone: advertiserAccount.phone,
      skype: advertiserAccount.skype,
      telegram: advertiserAccount.telegram,
      balance: advertiserAccount.balance,
      escrow: advertiserAccount.escrow,
      billingType: advertiserAccount.billingType,
      creditLimit: advertiserAccount.creditLimit,
      managerId: advertiserAccount.managerId,
      status: advertiserAccount.status,
      kycStatus: advertiserAccount.kycStatus,
      createdAt: advertiserAccount.createdAt,
      email: user.email,
      name: user.name,
    })
    .from(advertiserAccount)
    .innerJoin(user, eq(user.id, advertiserAccount.userId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(advertiserAccount.createdAt))
    .limit(1000);

  const approvals = await latestApprovals(rows.map((r) => r.userId));
  const withApproval: AdvertiserListRow[] = rows.map((r) => {
    const a = approvals.get(r.userId);
    return {
      ...r,
      billingType: r.billingType as "PREPAID" | "POSTPAID",
      approval: a?.status ?? "pending",
      approvalReason: a?.reason ?? "",
    };
  });
  if (status === "pending" || status === "approved" || status === "rejected") {
    return withApproval.filter((r) => r.approval === status);
  }
  return withApproval;
}

export async function advertiserFacets() {
  const [countries, managers] = await Promise.all([
    db().selectDistinct({ value: advertiserAccount.country }).from(advertiserAccount).orderBy(asc(advertiserAccount.country)),
    db()
      .select({ id: adminUsers.userId, email: user.email, name: user.name })
      .from(adminUsers)
      .innerJoin(user, eq(user.id, adminUsers.userId))
      .where(eq(adminUsers.active, true))
      .orderBy(asc(user.email)),
  ]);
  return {
    countries: countries.map((r) => r.value).filter(Boolean),
    managers: managers.map((m) => ({ id: m.id, label: m.name ? `${m.name} (${m.email})` : m.email })),
  };
}
