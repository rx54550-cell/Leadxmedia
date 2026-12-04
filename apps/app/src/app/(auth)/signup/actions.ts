"use server";

import { user } from "@leadxmedia/db";
import { eq } from "drizzle-orm";
import { getSession } from "@/server/auth";
import { db } from "@/server/db";
import { claimReferral } from "@/server/publisher";

export type SignupRole = "publisher" | "advertiser";

/**
 * Saves the role chosen on the signup page. Better Auth creates the account first (it owns the
 * password/session), then this updates the same row the CPA dashboards read. The DB's CpaRole values
 * are uppercase, so the public lowercase choices are mapped here.
 */
export async function saveSignupRole(role: SignupRole) {
  if (role !== "publisher" && role !== "advertiser") {
    return { ok: false as const, error: "Choose Publisher or Advertiser to continue." };
  }
  const session = await getSession();
  if (!session) return { ok: false as const, error: "Please sign in again." };
  const expected = role === "advertiser" ? "ADVERTISER" : "PUBLISHER";
  const [updated] = await db()
    .update(user)
    .set({ role: expected })
    .where(eq(user.id, session.user.id))
    .returning({ role: user.role });
  if (!updated || updated.role !== expected) {
    return { ok: false as const, error: "Could not save account type. Please try again." };
  }
  return { ok: true as const };
}

/** Called once after a password signup: claims the ?ref= publisher referral for this new account. */
export async function claimSignupReferral(referrerUserId: string) {
  const session = await getSession();
  if (!session) return { ok: false as const };
  await claimReferral(session.user.id, referrerUserId.trim().slice(0, 80));
  return { ok: true as const };
}
