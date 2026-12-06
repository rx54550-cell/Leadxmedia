"use server";

import { cpaPayoutRequest, user } from "@leadxmedia/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { assertAdminPermission, recordAdminAudit } from "@/server/admin-rbac";
import { writeAudit } from "@/server/cpa-core";
import { db } from "@/server/db";

export type PayoutReviewResult = { error?: string };

/** Mark a pending request as approved (ready to pay out). */
export async function approvePayout(id: string): Promise<PayoutReviewResult> {
  let actor: Awaited<ReturnType<typeof assertAdminPermission>>;
  try {
    actor = await assertAdminPermission("finance.write");
  } catch {
    return { error: "Only finance can approve payouts." };
  }
  try {
    await db()
      .update(cpaPayoutRequest)
      .set({ status: "APPROVED", reviewNote: null })
      .where(eq(cpaPayoutRequest.id, id));
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "payout.approve",
      targetType: "payout",
      targetId: id,
    });
  } catch (error) {
    console.error("[admin] approve payout failed", error);
    return { error: "Could not approve this payout. Please try again." };
  }
  revalidatePath("/admin/payouts");
  revalidatePath("/dashboard/payouts");
  return {};
}

/** Reject a request with a reason the publisher sees in their history, returning the held money to Available. */
export async function rejectPayout(id: string, reason: string): Promise<PayoutReviewResult> {
  const note = reason.trim();
  if (note.length < 3) return { error: "Write a short reason, like “Wrong number”." };
  let actor: Awaited<ReturnType<typeof assertAdminPermission>>;
  try {
    actor = await assertAdminPermission("finance.write");
  } catch {
    return { error: "Only finance can reject payouts." };
  }
  try {
    await db().transaction(async (tx) => {
      // Only a request that still holds money is refunded; a second rejection updates nothing.
      const [row] = await tx
        .update(cpaPayoutRequest)
        .set({ status: "REJECTED", reviewNote: note.slice(0, 300) })
        .where(and(eq(cpaPayoutRequest.id, id), inArray(cpaPayoutRequest.status, ["PENDING", "APPROVED"])))
        .returning({ userId: cpaPayoutRequest.userId, amount: cpaPayoutRequest.amount });
      if (!row) return;

      await tx
        .update(user)
        .set({ balance: sql`${user.balance} + ${row.amount}` })
        .where(eq(user.id, row.userId));
      await writeAudit(
        row.userId,
        "payout_request",
        { payoutRequestId: id, amount: Number(row.amount), status: "REJECTED", reason: note.slice(0, 300) },
        tx,
      );
    });
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "payout.reject",
      targetType: "payout",
      targetId: id,
      detail: { reason: note.slice(0, 300) },
    });
  } catch (error) {
    console.error("[admin] reject payout failed", error);
    return { error: "Could not reject this payout. Please try again." };
  }
  revalidatePath("/admin/payouts");
  revalidatePath("/dashboard/payouts");
  revalidatePath("/dashboard");
  return {};
}

/** Record the transaction id after the admin has sent the money by hand. */
export async function markPayoutPaid(id: string, txnId: string): Promise<PayoutReviewResult> {
  const txn = txnId.trim();
  if (txn.length < 4) return { error: "Paste the transaction ID from your bKash/bank app." };
  let actor: Awaited<ReturnType<typeof assertAdminPermission>>;
  try {
    actor = await assertAdminPermission("finance.write");
  } catch {
    return { error: "Only finance can mark payouts as paid." };
  }
  try {
    await db()
      .update(cpaPayoutRequest)
      .set({ status: "PAID", txnId: txn.slice(0, 80), reviewNote: null })
      .where(eq(cpaPayoutRequest.id, id));
    await recordAdminAudit({
      actorId: actor.user.id,
      actorEmail: actor.user.email,
      action: "payout.paid",
      targetType: "payout",
      targetId: id,
      detail: { txnId: txn.slice(0, 80) },
    });
  } catch (error) {
    console.error("[admin] mark payout paid failed", error);
    return { error: "Could not mark this payout as paid. Please try again." };
  }
  revalidatePath("/admin/payouts");
  revalidatePath("/dashboard/payouts");
  return {};
}
