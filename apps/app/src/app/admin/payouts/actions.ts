"use server";

import { cpaPayoutRequest } from "@leadxmedia/db";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { isAdmin } from "@/server/admin";
import { getSession } from "@/server/auth";
import { db } from "@/server/db";

export type PayoutReviewResult = { error?: string };

/** Admin console access is the ADMIN_EMAILS allowlist, not the account role. */
async function isAdminSession() {
  const session = await getSession().catch(() => null);
  return !!session && isAdmin(session.user);
}

/** Mark a pending request as approved (ready to pay out). */
export async function approvePayout(id: string): Promise<PayoutReviewResult> {
  if (!(await isAdminSession())) return { error: "Only an admin can approve payouts." };
  try {
    await db()
      .update(cpaPayoutRequest)
      .set({ status: "APPROVED", reviewNote: null })
      .where(eq(cpaPayoutRequest.id, id));
  } catch (error) {
    console.error("[admin] approve payout failed", error);
    return { error: "Could not approve this payout. Please try again." };
  }
  revalidatePath("/admin/payouts");
  revalidatePath("/dashboard/payouts");
  return {};
}

/** Reject a request with a reason the publisher sees in their history. */
export async function rejectPayout(id: string, reason: string): Promise<PayoutReviewResult> {
  if (!(await isAdminSession())) return { error: "Only an admin can reject payouts." };
  const note = reason.trim();
  if (note.length < 3) return { error: "Write a short reason, like “Wrong number”." };
  try {
    await db()
      .update(cpaPayoutRequest)
      .set({ status: "REJECTED", reviewNote: note.slice(0, 300) })
      .where(eq(cpaPayoutRequest.id, id));
  } catch (error) {
    console.error("[admin] reject payout failed", error);
    return { error: "Could not reject this payout. Please try again." };
  }
  revalidatePath("/admin/payouts");
  revalidatePath("/dashboard/payouts");
  return {};
}

/** Record the transaction id after the admin has sent the money by hand. */
export async function markPayoutPaid(id: string, txnId: string): Promise<PayoutReviewResult> {
  if (!(await isAdminSession())) return { error: "Only an admin can mark payouts as paid." };
  const txn = txnId.trim();
  if (txn.length < 4) return { error: "Paste the transaction ID from your bKash/bank app." };
  try {
    await db()
      .update(cpaPayoutRequest)
      .set({ status: "PAID", txnId: txn.slice(0, 80), reviewNote: null })
      .where(eq(cpaPayoutRequest.id, id));
  } catch (error) {
    console.error("[admin] mark payout paid failed", error);
    return { error: "Could not mark this payout as paid. Please try again." };
  }
  revalidatePath("/admin/payouts");
  revalidatePath("/dashboard/payouts");
  return {};
}
