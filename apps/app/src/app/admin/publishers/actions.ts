"use server";

import {
  publisherAccount,
  publisherOfferPayout,
  user,
  type AdminAccountStatus,
  type PublisherGroup,
} from "@leadxmedia/db";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createCode, createId } from "@/lib/id";
import { db } from "@/server/db";
import { sendMail } from "@/server/email";
import { assertAdminPermission, recordAdminAudit } from "@/server/admin-rbac";

type Result = { ok: true } | { ok: false; error: string };
export type FormResult = { ok: boolean; error?: string };

function refresh(id?: string) {
  revalidatePath("/admin/publishers");
  if (id) revalidatePath(`/admin/publishers/${id}`);
  revalidatePath("/admin/dashboard");
  revalidatePath("/dashboard", "layout");
}

const str = (fd: FormData, key: string, max = 500) => String(fd.get(key) ?? "").trim().slice(0, max);

async function ensureAccount(userId: string) {
  await db()
    .insert(publisherAccount)
    .values({ id: createId("pbl"), userId, referralCode: createCode(6) })
    .onConflictDoNothing();
}

async function audit(
  actor: { id: string; email: string },
  action: string,
  targetId: string,
  detail?: Record<string, unknown>,
) {
  await recordAdminAudit({ actorId: actor.id, actorEmail: actor.email, action, targetType: "publisher", targetId, detail });
}

export async function approvePublisherAction(userId: string): Promise<Result> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const id = z.string().min(1).parse(userId);
    await ensureAccount(id);
    const [u] = await db().select({ email: user.email, name: user.name }).from(user).where(eq(user.id, id)).limit(1);
    await db()
      .update(publisherAccount)
      .set({ approvalStatus: "APPROVED", approvalReason: "", approvedAt: new Date(), status: "ACTIVE", updatedAt: new Date() })
      .where(eq(publisherAccount.userId, id));
    await audit(actor.user, "publisher.approve", id);
    if (u) {
      await sendMail({
        to: u.email,
        subject: "Your publisher account is approved",
        html: `<p>Hi ${u.name || "there"},</p><p>Your LeadXMedia publisher account is approved. You can now browse offers and send traffic.</p>`,
        text: `Hi ${u.name || "there"},\n\nYour LeadXMedia publisher account is approved. You can now browse offers and send traffic.\n`,
      }).catch((e) => console.error("[admin publishers] email failed", e));
    }
    refresh(id);
    return { ok: true };
  } catch (error) {
    console.error("[admin publishers] approve failed", error);
    return { ok: false, error: "Could not approve this publisher." };
  }
}

export async function rejectPublisherAction(userId: string, reason: string): Promise<Result> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const id = z.string().min(1).parse(userId);
    const parsed = z.object({ reason: z.string().trim().min(3, "Enter a rejection reason.").max(1000) }).parse({ reason });
    await ensureAccount(id);
    await db()
      .update(publisherAccount)
      .set({ approvalStatus: "REJECTED", approvalReason: parsed.reason, approvedAt: null, updatedAt: new Date() })
      .where(eq(publisherAccount.userId, id));
    await audit(actor.user, "publisher.reject", id, { reason: parsed.reason });
    refresh(id);
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "Enter a rejection reason." };
    console.error("[admin publishers] reject failed", error);
    return { ok: false, error: "Could not reject this publisher." };
  }
}

export async function setPublisherStatusAction(userId: string, status: AdminAccountStatus, reason = ""): Promise<Result> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const id = z.string().min(1).parse(userId);
    const next = z.enum(["ACTIVE", "SUSPENDED", "BANNED", "BLACKLISTED"]).parse(status);
    await ensureAccount(id);
    await db()
      .update(publisherAccount)
      .set({ status: next, suspendedReason: next === "ACTIVE" ? "" : reason.slice(0, 500), updatedAt: new Date() })
      .where(eq(publisherAccount.userId, id));
    await audit(actor.user, "publisher.status", id, { status: next, reason });
    refresh(id);
    return { ok: true };
  } catch (error) {
    console.error("[admin publishers] status failed", error);
    return { ok: false, error: "Could not update this publisher's status." };
  }
}

export async function setPublisherGroupAction(userId: string, group: PublisherGroup): Promise<Result> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const id = z.string().min(1).parse(userId);
    const next = z.enum(["NEW", "TRUSTED", "VIP", "RISKY", "BLACKLISTED"]).parse(group);
    await ensureAccount(id);
    await db().update(publisherAccount).set({ group: next, updatedAt: new Date() }).where(eq(publisherAccount.userId, id));
    await audit(actor.user, "publisher.group", id, { group: next });
    refresh(id);
    return { ok: true };
  } catch (error) {
    console.error("[admin publishers] group failed", error);
    return { ok: false, error: "Could not update the publisher group." };
  }
}

export async function setPublisherHoldAction(userId: string, hold: boolean): Promise<Result> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const id = z.string().min(1).parse(userId);
    await ensureAccount(id);
    await db().update(publisherAccount).set({ holdPayout: hold, updatedAt: new Date() }).where(eq(publisherAccount.userId, id));
    await audit(actor.user, "publisher.hold_payout", id, { hold });
    refresh(id);
    return { ok: true };
  } catch (error) {
    console.error("[admin publishers] hold failed", error);
    return { ok: false, error: "Could not change the payout hold." };
  }
}

export async function bulkPublisherStatusAction(
  userIds: string[],
  status: AdminAccountStatus,
): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const ids = z.array(z.string().min(1)).min(1).max(200).parse(userIds);
    const next = z.enum(["ACTIVE", "SUSPENDED", "BANNED", "BLACKLISTED"]).parse(status);
    for (const id of ids) await ensureAccount(id);
    await db().update(publisherAccount).set({ status: next, updatedAt: new Date() }).where(inArray(publisherAccount.userId, ids));
    await audit(actor.user, "publisher.bulk_status", "", { status: next, ids });
    refresh();
    return { ok: true, count: ids.length };
  } catch (error) {
    console.error("[admin publishers] bulk status failed", error);
    return { ok: false, error: "Could not update the selected publishers." };
  }
}

export async function bulkApprovePublishersAction(userIds: string[]): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const ids = z.array(z.string().min(1)).min(1).max(200).parse(userIds);
    for (const id of ids) {
      await ensureAccount(id);
      await db()
        .update(publisherAccount)
        .set({ approvalStatus: "APPROVED", approvalReason: "", approvedAt: new Date(), status: "ACTIVE", updatedAt: new Date() })
        .where(eq(publisherAccount.userId, id));
    }
    await audit(actor.user, "publisher.bulk_approve", "", { ids });
    refresh();
    return { ok: true, count: ids.length };
  } catch (error) {
    console.error("[admin publishers] bulk approve failed", error);
    return { ok: false, error: "Could not approve the selected publishers." };
  }
}

export async function updatePublisherForm(_prev: FormResult | null, fd: FormData): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const userId = z.string().min(1).parse(str(fd, "userId", 100));
    await ensureAccount(userId);
    const risk = Number(str(fd, "riskScore", 10) || 0);
    const values = {
      companyName: str(fd, "companyName", 200),
      website: str(fd, "website", 300),
      country: str(fd, "country", 2).toUpperCase(),
      phone: str(fd, "phone", 50),
      skype: str(fd, "skype", 100),
      telegram: str(fd, "telegram", 100),
      trafficSource: str(fd, "trafficSource", 100),
      primaryGeo: str(fd, "primaryGeo", 2).toUpperCase(),
      vertical: str(fd, "vertical", 100),
      experience: str(fd, "experience", 100),
      group: z.enum(["NEW", "TRUSTED", "VIP", "RISKY", "BLACKLISTED"]).parse(str(fd, "group", 20)),
      riskScore: Number.isFinite(risk) ? Math.max(0, Math.min(100, Math.round(risk))) : 0,
      managerId: str(fd, "managerId", 100) || null,
      privateNotes: str(fd, "privateNotes", 5000),
      referralCode: str(fd, "referralCode", 40),
      referredBy: str(fd, "referredBy", 100) || null,
      updatedAt: new Date(),
    };
    await db().update(publisherAccount).set(values).where(eq(publisherAccount.userId, userId));
    await audit(actor.user, "publisher.update", userId, { fields: Object.keys(values).filter((k) => k !== "updatedAt") });
    refresh(userId);
    return { ok: true };
  } catch (error) {
    console.error("[admin publishers] update failed", error);
    return { ok: false, error: "Could not save this publisher." };
  }
}

export async function updatePublisherKycForm(_prev: FormResult | null, fd: FormData): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const userId = z.string().min(1).parse(str(fd, "userId", 100));
    await ensureAccount(userId);
    const kycStatus = z.enum(["NOT_SUBMITTED", "PENDING", "VERIFIED", "REJECTED"]).parse(str(fd, "kycStatus", 20));
    await db()
      .update(publisherAccount)
      .set({
        kycStatus,
        kycDocument: str(fd, "kycDocument", 1000),
        kycIdentityDoc: str(fd, "kycIdentityDoc", 1000),
        kycNote: str(fd, "kycNote", 1000),
        updatedAt: new Date(),
      })
      .where(eq(publisherAccount.userId, userId));
    await audit(actor.user, "publisher.kyc", userId, { kycStatus });
    refresh(userId);
    return { ok: true };
  } catch (error) {
    console.error("[admin publishers] kyc failed", error);
    return { ok: false, error: "Could not save KYC details." };
  }
}

/** Custom payout per offer: one row per (publisher, offer). */
export async function setPublisherOfferPayoutAction(
  publisherId: string,
  offerId: string,
  payout: number,
  revenue = 0,
): Promise<Result> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const pid = z.string().min(1).parse(publisherId);
    const oid = z.string().min(1).parse(offerId);
    const pay = z.number().min(0).max(1_000_000).parse(Number(payout));
    const rev = z.number().min(0).max(1_000_000).parse(Number(revenue) || 0);
    await db()
      .insert(publisherOfferPayout)
      .values({ id: createId("prq"), publisherId: pid, offerId: oid, payout: pay, revenue: rev })
      .onConflictDoUpdate({
        target: [publisherOfferPayout.publisherId, publisherOfferPayout.offerId],
        set: { payout: pay, revenue: rev, updatedAt: new Date() },
      });
    await audit(actor.user, "publisher.custom_payout", pid, { offerId: oid, payout: pay, revenue: rev });
    refresh(pid);
    return { ok: true };
  } catch (error) {
    console.error("[admin publishers] custom payout failed", error);
    return { ok: false, error: "Could not save the custom payout." };
  }
}

export async function removePublisherOfferPayoutAction(publisherId: string, offerId: string): Promise<Result> {
  try {
    const actor = await assertAdminPermission("publisher.write");
    const pid = z.string().min(1).parse(publisherId);
    const oid = z.string().min(1).parse(offerId);
    await db()
      .delete(publisherOfferPayout)
      .where(and(eq(publisherOfferPayout.publisherId, pid), eq(publisherOfferPayout.offerId, oid)));
    await audit(actor.user, "publisher.custom_payout_removed", pid, { offerId: oid });
    refresh(pid);
    return { ok: true };
  } catch (error) {
    console.error("[admin publishers] remove custom payout failed", error);
    return { ok: false, error: "Could not remove the custom payout." };
  }
}

/* ------------------------------------------------------------------ detail-page form wrappers */

export async function publisherStatusFormAction(fd: FormData): Promise<void> {
  const userId = str(fd, "userId", 100);
  await setPublisherStatusAction(userId, str(fd, "status", 20) as AdminAccountStatus, str(fd, "reason", 500));
  refresh(userId);
}

export async function publisherApproveFormAction(fd: FormData): Promise<void> {
  const userId = str(fd, "userId", 100);
  await approvePublisherAction(userId);
  refresh(userId);
}

export async function publisherRejectFormAction(fd: FormData): Promise<void> {
  const userId = str(fd, "userId", 100);
  await rejectPublisherAction(userId, str(fd, "reason", 1000));
  refresh(userId);
}

export async function publisherGroupFormAction(fd: FormData): Promise<void> {
  const userId = str(fd, "userId", 100);
  await setPublisherGroupAction(userId, str(fd, "group", 20) as PublisherGroup);
  refresh(userId);
}

export async function publisherHoldFormAction(fd: FormData): Promise<void> {
  const userId = str(fd, "userId", 100);
  await setPublisherHoldAction(userId, str(fd, "hold", 5) === "true");
  refresh(userId);
}

export async function setPublisherOfferPayoutForm(_prev: FormResult | null, fd: FormData): Promise<FormResult> {
  const publisherId = str(fd, "publisherId", 100);
  const offerId = str(fd, "offerId", 100);
  const payout = Number(str(fd, "payout", 20) || 0);
  const revenue = Number(str(fd, "revenue", 20) || 0);
  const r = await setPublisherOfferPayoutAction(publisherId, offerId, payout, revenue);
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}

export async function removePublisherOfferPayoutFormAction(fd: FormData): Promise<void> {
  const publisherId = str(fd, "publisherId", 100);
  const offerId = str(fd, "offerId", 100);
  await removePublisherOfferPayoutAction(publisherId, offerId);
  refresh(publisherId);
}
