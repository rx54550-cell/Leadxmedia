"use server";

import { cpaPayoutRequest } from "@leadxmedia/db";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getSession } from "@/server/auth";
import { db } from "@/server/db";

export type PayoutReviewResult = { error?: string };

async function adminId() {
  const session = await getSession().catch(() => null);
  if (!session || session.user.role !== "ADMIN") return null;
  return session.user.id;
}

/** Mark a pending request as approved (ready to pay out). */
export async function approvePayout(id: string): Promise<PayoutReviewResult> {
  if (!(await adminId())) return { error: "Only an admin can approve payouts." };
  try {
    await db().update(cpaPayoutRequest).set({ status: "APPROVED", reviewNote: null }).where(eq(cpaPayoutRequest.id, id));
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
  if (!(await adminId())) return { error: "Only an admin can reject payouts." };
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
