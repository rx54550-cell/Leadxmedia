"use server";

import { getSession } from "@/server/auth";

/**
 * Better Auth owns the password check; this confirms the signed-in account is
 * allowed through the advertiser door. A publisher session is signed out by the
 * caller so the advertiser login page never leaves them half-signed-in.
 */
export async function confirmAdvertiserSession() {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "Please sign in again." };
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN") {
    return {
      ok: false as const,
      error: "This login is for Advertisers only. Publisher? Go to /login",
    };
  }
  return { ok: true as const };
}
