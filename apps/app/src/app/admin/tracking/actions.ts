"use server";

import { cpaConversion, user } from "@leadxmedia/db";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdminPermission, recordAdminAudit } from "@/server/admin-rbac";
import { writeAudit } from "@/server/cpa-core";
import { db } from "@/server/db";
import type { FormResult } from "../_components/action-form";

const idField = (fd: FormData) => z.string().min(1).parse(String(fd.get("id") ?? ""));

/**
 * Approve a pending conversion. Crediting the publisher wallet happens in one transaction with the
 * status change, so a retry or a double click can never pay twice.
 */
export async function approveConversionFormAction(
  _prev: FormResult | null,
  fd: FormData,
): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("tracking.write");
    const id = idField(fd);
    const outcome = await db().transaction(async (tx) => {
      const [row] = await tx.select().from(cpaConversion).where(eq(cpaConversion.id, id)).for("update");
      if (!row) return { ok: false as const, error: "Conversion not found." };
      if (row.status !== "PENDING") return { ok: false as const, error: "This conversion was already reviewed." };

      await tx.update(cpaConversion).set({ status: "APPROVED" }).where(eq(cpaConversion.id, id));
      await tx
        .update(user)
        .set({
          balance: sql`${user.balance} + ${row.payout}`,
          totalEarned: sql`${user.totalEarned} + ${row.payout}`,
        })
        .where(eq(user.id, row.userId));
      await writeAudit(
        row.userId,
        "conversion",
        { conversionId: id, offerId: row.offerId, payout: Number(row.payout), status: "APPROVED", by: "admin" },
        tx,
      );
      return { ok: true as const, payout: Number(row.payout), publisherId: row.userId };
    });
    if (!outcome.ok) return outcome;

    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "conversion.approve",
      targetType: "conversion",
      targetId: id,
      detail: { payout: outcome.payout, publisherId: outcome.publisherId },
    });
    revalidatePath("/admin/tracking");
    revalidatePath("/admin/dashboard");
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: "Missing conversion id." };
    console.error("[admin tracking] approve conversion failed", error);
    return { ok: false, error: "Could not approve this conversion." };
  }
}

/** Reject a pending conversion with a reason. A pending conversion was never credited, so nothing is clawed back. */
export async function rejectConversionFormAction(
  _prev: FormResult | null,
  fd: FormData,
): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("tracking.write");
    const id = idField(fd);
    const reason = z.string().trim().min(3, "Write a short reason.").max(300).parse(String(fd.get("reason") ?? ""));

    const outcome = await db().transaction(async (tx) => {
      const [row] = await tx.select().from(cpaConversion).where(eq(cpaConversion.id, id)).for("update");
      if (!row) return { ok: false as const, error: "Conversion not found." };
      if (row.status !== "PENDING") return { ok: false as const, error: "This conversion was already reviewed." };

      await tx
        .update(cpaConversion)
        .set({
          status: "REJECTED",
          postbackData: sql`coalesce(${cpaConversion.postbackData}, '{}'::jsonb) || jsonb_build_object('rejection_reason', ${reason}::text, 'rejected_by', 'admin')`,
        })
        .where(eq(cpaConversion.id, id));
      await writeAudit(
        row.userId,
        "conversion",
        { conversionId: id, offerId: row.offerId, payout: Number(row.payout), status: "REJECTED", reason, by: "admin" },
        tx,
      );
      return { ok: true as const, publisherId: row.userId };
    });
    if (!outcome.ok) return outcome;

    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "conversion.reject",
      targetType: "conversion",
      targetId: id,
      detail: { reason, publisherId: outcome.publisherId },
    });
    revalidatePath("/admin/tracking");
    revalidatePath("/admin/dashboard");
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "Write a short reason." };
    console.error("[admin tracking] reject conversion failed", error);
    return { ok: false, error: "Could not reject this conversion." };
  }
}
