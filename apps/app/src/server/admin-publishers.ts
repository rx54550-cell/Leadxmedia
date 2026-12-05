import "server-only";

import { adminUsers, publisherAccount, user } from "@leadxmedia/db";
import { and, asc, desc, eq, ilike, isNull, or, type SQL } from "drizzle-orm";
import { db } from "./db";

export type PublisherFilters = {
  q?: string;
  status?: string;
  group?: string;
  geo?: string;
  traffic?: string;
  manager?: string;
};

export type PublisherListRow = {
  userId: string;
  publisherId: string | null;
  email: string;
  name: string | null;
  companyName: string;
  website: string;
  country: string;
  phone: string;
  skype: string;
  telegram: string;
  trafficSource: string;
  primaryGeo: string;
  vertical: string;
  experience: string;
  group: string;
  riskScore: number;
  status: string;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
  approvalReason: string;
  managerId: string | null;
  privateNotes: string;
  holdPayout: boolean;
  referralCode: string;
  referredBy: string | null;
  kycStatus: string;
  kycDocument: string;
  kycIdentityDoc: string;
  kycNote: string;
  suspendedReason: string;
  approvedAt: Date | null;
  signupAt: Date;
  balance: number;
  totalEarned: number;
};

const clean = (v: string | undefined) => v?.trim() || undefined;

export async function listPublishers(f: PublisherFilters = {}): Promise<PublisherListRow[]> {
  const q = clean(f.q);
  const status = clean(f.status);
  const group = clean(f.group);
  const geo = clean(f.geo);
  const traffic = clean(f.traffic);
  const manager = clean(f.manager);

  const where: SQL[] = [eq(user.role, "PUBLISHER")];
  if (q) {
    const like = `%${q}%`;
    where.push(
      or(
        ilike(user.email, like),
        ilike(user.name, like),
        ilike(publisherAccount.companyName, like),
        ilike(publisherAccount.website, like),
        ilike(publisherAccount.telegram, like),
      )!,
    );
  }
  if (status === "pending") where.push(and(isNull(publisherAccount.approvedAt), eq(publisherAccount.approvalStatus, "PENDING"))!);
  else if (status === "approved") where.push(eq(publisherAccount.approvalStatus, "APPROVED"));
  else if (status === "rejected") where.push(eq(publisherAccount.approvalStatus, "REJECTED"));
  else if (status && ["ACTIVE", "SUSPENDED", "BANNED", "BLACKLISTED"].includes(status)) {
    where.push(eq(publisherAccount.status, status as "ACTIVE" | "SUSPENDED" | "BANNED" | "BLACKLISTED"));
  }
  if (group) where.push(eq(publisherAccount.group, group as "NEW" | "TRUSTED" | "VIP" | "RISKY" | "BLACKLISTED"));
  if (geo) where.push(eq(publisherAccount.primaryGeo, geo.toUpperCase()));
  if (traffic) where.push(eq(publisherAccount.trafficSource, traffic));
  if (manager) where.push(eq(publisherAccount.managerId, manager));

  const rows = await db()
    .select({
      userId: user.id,
      email: user.email,
      name: user.name,
      balance: user.balance,
      totalEarned: user.totalEarned,
      signupAt: user.createdAt,
      publisherId: publisherAccount.id,
      companyName: publisherAccount.companyName,
      website: publisherAccount.website,
      country: publisherAccount.country,
      phone: publisherAccount.phone,
      skype: publisherAccount.skype,
      telegram: publisherAccount.telegram,
      trafficSource: publisherAccount.trafficSource,
      primaryGeo: publisherAccount.primaryGeo,
      vertical: publisherAccount.vertical,
      experience: publisherAccount.experience,
      group: publisherAccount.group,
      riskScore: publisherAccount.riskScore,
      status: publisherAccount.status,
      approvalStatus: publisherAccount.approvalStatus,
      approvalReason: publisherAccount.approvalReason,
      managerId: publisherAccount.managerId,
      privateNotes: publisherAccount.privateNotes,
      holdPayout: publisherAccount.holdPayout,
      referralCode: publisherAccount.referralCode,
      referredBy: publisherAccount.referredBy,
      kycStatus: publisherAccount.kycStatus,
      kycDocument: publisherAccount.kycDocument,
      kycIdentityDoc: publisherAccount.kycIdentityDoc,
      kycNote: publisherAccount.kycNote,
      suspendedReason: publisherAccount.suspendedReason,
      approvedAt: publisherAccount.approvedAt,
    })
    .from(user)
    .leftJoin(publisherAccount, eq(publisherAccount.userId, user.id))
    .where(and(...where))
    .orderBy(desc(user.createdAt))
    .limit(1000);

  return rows.map((r) => ({
    userId: r.userId,
    publisherId: r.publisherId,
    email: r.email,
    name: r.name,
    companyName: r.companyName ?? "",
    website: r.website ?? "",
    country: r.country ?? "",
    phone: r.phone ?? "",
    skype: r.skype ?? "",
    telegram: r.telegram ?? "",
    trafficSource: r.trafficSource ?? "",
    primaryGeo: r.primaryGeo ?? "",
    vertical: r.vertical ?? "",
    experience: r.experience ?? "",
    group: r.group ?? "NEW",
    riskScore: r.riskScore ?? 0,
    status: r.status ?? "ACTIVE",
    approvalStatus: r.approvalStatus ?? "PENDING",
    approvalReason: r.approvalReason ?? "",
    managerId: r.managerId,
    privateNotes: r.privateNotes ?? "",
    holdPayout: r.holdPayout ?? false,
    referralCode: r.referralCode ?? "",
    referredBy: r.referredBy,
    kycStatus: r.kycStatus ?? "NOT_SUBMITTED",
    kycDocument: r.kycDocument ?? "",
    kycIdentityDoc: r.kycIdentityDoc ?? "",
    kycNote: r.kycNote ?? "",
    suspendedReason: r.suspendedReason ?? "",
    approvedAt: r.approvedAt,
    signupAt: r.signupAt,
    balance: r.balance,
    totalEarned: r.totalEarned,
  }));
}

export async function publisherFacets() {
  const [countries, traffic, managers] = await Promise.all([
    db().selectDistinct({ value: publisherAccount.primaryGeo }).from(publisherAccount).orderBy(asc(publisherAccount.primaryGeo)),
    db().selectDistinct({ value: publisherAccount.trafficSource }).from(publisherAccount).orderBy(asc(publisherAccount.trafficSource)),
    db()
      .select({ id: adminUsers.userId, email: user.email, name: user.name })
      .from(adminUsers)
      .innerJoin(user, eq(user.id, adminUsers.userId))
      .where(eq(adminUsers.active, true))
      .orderBy(asc(user.email)),
  ]);
  return {
    countries: countries.map((r) => r.value).filter(Boolean),
    traffic: traffic.map((r) => r.value).filter(Boolean),
    managers: managers.map((m) => ({ id: m.id, label: m.name ? `${m.name} (${m.email})` : m.email })),
  };
}
