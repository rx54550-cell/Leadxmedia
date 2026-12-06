"use server";

import { advertiserAccount, advertiserPublisherAgreement, publisherAccount } from "@leadxmedia/db";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdminPermission, recordAdminAudit } from "@/server/admin-rbac";
import { db } from "@/server/db";
import type { FormResult } from "../_components/action-form";

const KYC = z.enum(["NOT_SUBMITTED", "PENDING", "VERIFIED", "REJECTED"]);
const AGREEMENT = z.enum(["PENDING", "APPROVED", "REJECTED", "PAUSED"]);
const str = (fd: FormData, key: string, max = 1000) => String(fd.get(key) ?? "").trim().slice(0, max);

export async function advertiserKycFormAction(
  _prev: FormResult | null,
  fd: FormData,
): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("compliance.write");
    const userId = z.string().min(1).parse(str(fd, "id", 100));
    const kycStatus = KYC.parse(str(fd, "kycStatus", 20));
    const note = str(fd, "note", 1000);
    await db()
      .update(advertiserAccount)
      .set({ kycStatus, kycNote: note, updatedAt: new Date() })
      .where(eq(advertiserAccount.userId, userId));
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "compliance.advertiser_kyc",
      targetType: "advertiser",
      targetId: userId,
      detail: { kycStatus, note },
    });
    revalidatePath("/admin/compliance");
    revalidatePath(`/admin/advertisers/${userId}`);
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: "Choose a valid KYC status." };
    console.error("[admin compliance] advertiser kyc failed", error);
    return { ok: false, error: "Could not save the advertiser KYC status." };
  }
}

export async function publisherKycFormAction(
  _prev: FormResult | null,
  fd: FormData,
): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("compliance.write");
    const userId = z.string().min(1).parse(str(fd, "id", 100));
    const kycStatus = KYC.parse(str(fd, "kycStatus", 20));
    const note = str(fd, "note", 1000);
    await db()
      .update(publisherAccount)
      .set({ kycStatus, kycNote: note, updatedAt: new Date() })
      .where(eq(publisherAccount.userId, userId));
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "compliance.publisher_kyc",
      targetType: "publisher",
      targetId: userId,
      detail: { kycStatus, note },
    });
    revalidatePath("/admin/compliance");
    revalidatePath(`/admin/publishers/${userId}`);
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: "Choose a valid KYC status." };
    console.error("[admin compliance] publisher kyc failed", error);
    return { ok: false, error: "Could not save the publisher KYC status." };
  }
}

export async function agreementStatusFormAction(
  _prev: FormResult | null,
  fd: FormData,
): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("compliance.write");
    const id = z.string().min(1).parse(str(fd, "id", 100));
    const status = AGREEMENT.parse(str(fd, "status", 20));
    const [row] = await db()
      .update(advertiserPublisherAgreement)
      .set({ status, updatedAt: new Date() })
      .where(eq(advertiserPublisherAgreement.id, id))
      .returning({
        advertiserId: advertiserPublisherAgreement.advertiserId,
        publisherId: advertiserPublisherAgreement.publisherId,
      });
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "compliance.agreement_status",
      targetType: "agreement",
      targetId: id,
      detail: { status, advertiserId: row?.advertiserId, publisherId: row?.publisherId },
    });
    revalidatePath("/admin/compliance");
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: "Choose a valid agreement status." };
    console.error("[admin compliance] agreement status failed", error);
    return { ok: false, error: "Could not update this agreement." };
  }
}
