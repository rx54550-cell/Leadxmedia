"use server";

import {
  advertiserAccount,
  advertiserActivity,
  adminUsers,
  user,
  type AdminAccountStatus,
} from "@leadxmedia/db";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createId } from "@/lib/id";
import { db } from "@/server/db";
import { sendMail } from "@/server/email";
import { env } from "@/server/env";
import { assertAdminPermission, recordAdminAudit } from "@/server/admin-rbac";
import { ADMIN_APPROVED_KIND, ADMIN_REJECTED_KIND } from "@/app/advertiser/_lib/approval";

type Result = { ok: true } | { ok: false; error: string };
export type FormResult = { ok: boolean; error?: string };

const esc = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

async function loadAdvertiser(userId: string) {
  const [row] = await db()
    .select({
      userId: advertiserAccount.userId,
      companyName: advertiserAccount.companyName,
      domain: advertiserAccount.domain,
      domainVerifiedAt: advertiserAccount.domainVerifiedAt,
      email: user.email,
      name: user.name,
    })
    .from(advertiserAccount)
    .innerJoin(user, eq(user.id, advertiserAccount.userId))
    .where(eq(advertiserAccount.userId, userId))
    .limit(1);
  return row ?? null;
}

function refresh(id?: string) {
  revalidatePath("/admin/advertisers");
  if (id) revalidatePath(`/admin/advertisers/${id}`);
  revalidatePath("/admin/dashboard");
  revalidatePath("/advertiser", "layout");
  revalidatePath("/advertiser/campaigns/new");
  revalidatePath("/advertiser/settings/verification");
}

async function emailApproved(to: string, name: string, companyName: string) {
  const link = `${env.APP_URL}/advertiser/campaigns/new`;
  await sendMail({
    to,
    subject: "Your Advertiser Account Approved - You can now create Campaigns",
    text: `Hi ${name || "there"},\n\nYour advertiser account for ${companyName || "your company"} has been approved. You can now create campaigns.\n\n${link}\n`,
    html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0F2340">
      <h1 style="font-size:20px;margin:0 0 12px">Advertiser account approved</h1>
      <p style="font-size:14px;line-height:22px;color:#374151">Hi ${esc(name || "there")},</p>
      <p style="font-size:14px;line-height:22px;color:#374151">Your advertiser account for <strong>${esc(companyName || "your company")}</strong> has been approved. You can now create campaigns.</p>
      <p style="margin:20px 0"><a href="${esc(link)}" style="display:inline-block;background:#2563EB;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:600">Create a campaign</a></p>
      <p style="font-size:12px;color:#6B7280">If you did not request this, contact support@leadxmedia.com.</p>
    </div>`,
  });
}

async function emailRejected(to: string, name: string, companyName: string, reason: string) {
  await sendMail({
    to,
    subject: "Your Advertiser Account Was Not Approved",
    text: `Hi ${name || "there"},\n\nYour advertiser account for ${companyName || "your company"} was not approved.\n\nReason: ${reason}\n\nReply to this email if you believe this is a mistake.\n`,
    html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0F2340">
      <h1 style="font-size:20px;margin:0 0 12px">Advertiser account not approved</h1>
      <p style="font-size:14px;line-height:22px;color:#374151">Hi ${esc(name || "there")},</p>
      <p style="font-size:14px;line-height:22px;color:#374151">Your advertiser account for <strong>${esc(companyName || "your company")}</strong> was not approved.</p>
      <p style="font-size:14px;line-height:22px;color:#374151"><strong>Reason:</strong> ${esc(reason)}</p>
      <p style="font-size:12px;color:#6B7280">Reply to this email if you believe this is a mistake.</p>
    </div>`,
  });
}

async function approveOne(actor: { id: string; email: string }, id: string): Promise<Result> {
  const row = await loadAdvertiser(id);
  if (!row) return { ok: false, error: "Advertiser not found." };
  if (!row.domainVerifiedAt) return { ok: false, error: "Verify Website first" };
  await db()
    .insert(advertiserActivity)
    .values({ id: createId("avt"), advertiserId: row.userId, kind: ADMIN_APPROVED_KIND, title: "Advertiser account approved", detail: "" });
  await emailApproved(row.email, row.name ?? "", row.companyName).catch((error) =>
    console.error("[admin advertisers] approval email failed", error),
  );
  await recordAdminAudit({ actorId: actor.id, actorEmail: actor.email, action: "advertiser.approve", targetType: "advertiser", targetId: id });
  return { ok: true };
}

async function rejectOne(actor: { id: string; email: string }, id: string, reason: string): Promise<Result> {
  const row = await loadAdvertiser(id);
  if (!row) return { ok: false, error: "Advertiser not found." };
  await db()
    .insert(advertiserActivity)
    .values({ id: createId("avt"), advertiserId: row.userId, kind: ADMIN_REJECTED_KIND, title: "Advertiser account rejected", detail: reason });
  await emailRejected(row.email, row.name ?? "", row.companyName, reason).catch((error) =>
    console.error("[admin advertisers] rejection email failed", error),
  );
  await recordAdminAudit({ actorId: actor.id, actorEmail: actor.email, action: "advertiser.reject", targetType: "advertiser", targetId: id, detail: { reason } });
  return { ok: true };
}

export async function approveAdvertiserAction(userId: string): Promise<Result> {
  try {
    const actor = await assertAdminPermission("advertiser.write");
    const id = z.string().min(1).parse(userId);
    const result = await approveOne(actor.user, id);
    if (result.ok) refresh(id);
    return result;
  } catch (error) {
    console.error("[admin advertisers] approve failed", error);
    return { ok: false, error: "Could not approve this advertiser. Please try again." };
  }
}

export async function rejectAdvertiserAction(userId: string, reason: string): Promise<Result> {
  try {
    const actor = await assertAdminPermission("advertiser.write");
    const id = z.string().min(1).parse(userId);
    const parsed = z.object({ reason: z.string().trim().min(3, "Enter a rejection reason.").max(1000) }).parse({ reason });
    const result = await rejectOne(actor.user, id, parsed.reason);
    if (result.ok) refresh(id);
    return result;
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "Enter a rejection reason." };
    console.error("[admin advertisers] reject failed", error);
    return { ok: false, error: "Could not reject this advertiser. Please try again." };
  }
}

export async function bulkApproveAdvertisersAction(userIds: string[]): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    const actor = await assertAdminPermission("advertiser.write");
    const ids = z.array(z.string().min(1)).min(1, "Select at least one advertiser.").max(200).parse(userIds);
    let count = 0;
    for (const id of ids) {
      const r = await approveOne(actor.user, id);
      if (r.ok) count++;
    }
    refresh();
    return { ok: true, count };
  } catch (error) {
    console.error("[admin advertisers] bulk approve failed", error);
    return { ok: false, error: "Could not approve the selected advertisers." };
  }
}

export async function bulkRejectAdvertisersAction(userIds: string[], reason: string): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    const actor = await assertAdminPermission("advertiser.write");
    const ids = z.array(z.string().min(1)).min(1, "Select at least one advertiser.").max(200).parse(userIds);
    const parsed = z.object({ reason: z.string().trim().min(3, "Enter a rejection reason.").max(1000) }).parse({ reason });
    let count = 0;
    for (const id of ids) {
      const r = await rejectOne(actor.user, id, parsed.reason);
      if (r.ok) count++;
    }
    refresh();
    return { ok: true, count };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "Enter a rejection reason." };
    console.error("[admin advertisers] bulk reject failed", error);
    return { ok: false, error: "Could not reject the selected advertisers." };
  }
}

export async function setAdvertiserStatusAction(
  userId: string,
  status: AdminAccountStatus,
  reason = "",
): Promise<Result> {
  try {
    const actor = await assertAdminPermission("advertiser.write");
    const id = z.string().min(1).parse(userId);
    const next = z.enum(["ACTIVE", "SUSPENDED", "BANNED", "BLACKLISTED"]).parse(status);
    await db()
      .update(advertiserAccount)
      .set({ status: next, suspendedReason: next === "ACTIVE" ? "" : reason.slice(0, 500), updatedAt: new Date() })
      .where(eq(advertiserAccount.userId, id));
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "advertiser.status",
      targetType: "advertiser",
      targetId: id,
      detail: { status: next, reason },
    });
    refresh(id);
    return { ok: true };
  } catch (error) {
    console.error("[admin advertisers] status failed", error);
    return { ok: false, error: "Could not update this advertiser's status." };
  }
}

function str(fd: FormData, key: string, max = 500) {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}

/** Detail-page profile editor. */
export async function updateAdvertiserForm(_prev: FormResult | null, fd: FormData): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("advertiser.write");
    const userId = z.string().min(1).parse(str(fd, "userId", 100));
    const creditLimit = Number(str(fd, "creditLimit", 20) || 0);
    const values = {
      companyName: str(fd, "companyName", 200),
      website: str(fd, "website", 300),
      country: str(fd, "country", 2).toUpperCase(),
      phone: str(fd, "phone", 50),
      skype: str(fd, "skype", 100),
      telegram: str(fd, "telegram", 100),
      billingType: str(fd, "billingType", 10) === "POSTPAID" ? ("POSTPAID" as const) : ("PREPAID" as const),
      creditLimit: Number.isFinite(creditLimit) ? Math.max(0, creditLimit) : 0,
      managerId: str(fd, "managerId", 100) || null,
      privateNotes: str(fd, "privateNotes", 5000),
      updatedAt: new Date(),
    };
    await db().update(advertiserAccount).set(values).where(eq(advertiserAccount.userId, userId));
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "advertiser.update",
      targetType: "advertiser",
      targetId: userId,
      detail: { fields: Object.keys(values).filter((k) => k !== "updatedAt") },
    });
    refresh(userId);
    return { ok: true };
  } catch (error) {
    console.error("[admin advertisers] update failed", error);
    return { ok: false, error: "Could not save this advertiser." };
  }
}

/** KYC document/status editor. Documents are stored as links (object storage or drive) for now. */
export async function updateAdvertiserKycForm(_prev: FormResult | null, fd: FormData): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("advertiser.write");
    const userId = z.string().min(1).parse(str(fd, "userId", 100));
    const kycStatus = z.enum(["NOT_SUBMITTED", "PENDING", "VERIFIED", "REJECTED"]).parse(str(fd, "kycStatus", 20));
    const values = {
      kycStatus,
      kycCompanyDoc: str(fd, "kycCompanyDoc", 1000),
      kycIdentityDoc: str(fd, "kycIdentityDoc", 1000),
      kycNote: str(fd, "kycNote", 1000),
      updatedAt: new Date(),
    };
    await db().update(advertiserAccount).set(values).where(eq(advertiserAccount.userId, userId));
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "advertiser.kyc",
      targetType: "advertiser",
      targetId: userId,
      detail: { kycStatus },
    });
    refresh(userId);
    return { ok: true };
  } catch (error) {
    console.error("[admin advertisers] kyc failed", error);
    return { ok: false, error: "Could not save KYC details." };
  }
}

/** Staff list for the manager dropdown. */
export async function adminManagers(): Promise<{ id: string; label: string }[]> {
  await assertAdminPermission("advertiser.read");
  const rows = await db()
    .select({ id: adminUsers.userId, email: user.email, name: user.name })
    .from(adminUsers)
    .innerJoin(user, eq(user.id, adminUsers.userId))
    .where(eq(adminUsers.active, true));
  return rows.map((r) => ({ id: r.id, label: r.name ? `${r.name} (${r.email})` : r.email }));
}

export async function advertiserAuditTrail(userId: string) {
  await assertAdminPermission("advertiser.read");
  const { adminAuditLog } = await import("@leadxmedia/db");
  return db()
    .select()
    .from(adminAuditLog)
    .where(and(eq(adminAuditLog.targetType, "advertiser"), eq(adminAuditLog.targetId, userId)))
    .orderBy(adminAuditLog.createdAt)
    .limit(100);
}

/** Used by the detail page to avoid an extra round-trip for the manager select. */
export async function managerOptions() {
  const rows = await db()
    .select({ id: adminUsers.userId, email: user.email, name: user.name })
    .from(adminUsers)
    .innerJoin(user, eq(user.id, adminUsers.userId))
    .where(eq(adminUsers.active, true));
  return rows.map((r) => ({ id: r.id, label: r.name ? `${r.name} (${r.email})` : r.email }));
}

/** Bulk status change (used by the table's Ban / Suspend menu). */
export async function bulkSetAdvertiserStatusAction(
  userIds: string[],
  status: AdminAccountStatus,
): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    const actor = await assertAdminPermission("advertiser.write");
    const ids = z.array(z.string().min(1)).min(1).max(200).parse(userIds);
    const next = z.enum(["ACTIVE", "SUSPENDED", "BANNED", "BLACKLISTED"]).parse(status);
    await db()
      .update(advertiserAccount)
      .set({ status: next, updatedAt: new Date() })
      .where(inArray(advertiserAccount.userId, ids));
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "advertiser.bulk_status",
      targetType: "advertiser",
      targetId: "",
      detail: { status: next, ids },
    });
    refresh();
    return { ok: true, count: ids.length };
  } catch (error) {
    console.error("[admin advertisers] bulk status failed", error);
    return { ok: false, error: "Could not update the selected advertisers." };
  }
}

/* ------------------------------------------------------------------ detail-page form wrappers */

export async function advertiserStatusFormAction(fd: FormData): Promise<void> {
  const userId = str(fd, "userId", 100);
  const status = str(fd, "status", 20) as AdminAccountStatus;
  const reason = str(fd, "reason", 500);
  await setAdvertiserStatusAction(userId, status, reason);
  refresh(userId);
}

export async function advertiserApproveFormAction(fd: FormData): Promise<void> {
  const userId = str(fd, "userId", 100);
  await approveAdvertiserAction(userId);
  refresh(userId);
}

export async function advertiserRejectFormAction(fd: FormData): Promise<void> {
  const userId = str(fd, "userId", 100);
  const reason = str(fd, "reason", 1000);
  await rejectAdvertiserAction(userId, reason);
  refresh(userId);
}
