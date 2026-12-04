"use server";

import { advertiserAccount, advertiserActivity, user } from "@leadxmedia/db";
import { and, eq } from "drizzle-orm";
import { createId, randomString } from "@/lib/id";
import { getSession } from "@/server/auth";
import { db } from "@/server/db";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const PROMOTE_OPTIONS = ["Products", "GEOs", "Conversion", "Budget"] as const;
type PromoteOption = (typeof PROMOTE_OPTIONS)[number];

export type AdvertiserSignupInput = {
  name: string;
  email: string;
  companyName: string;
  website: string;
  country: string;
  phone: string;
  whatToPromote: string[];
};

type Fail = { ok: false; error: string };
const fail = (error: string): Fail => ({ ok: false, error });

/** Accepts both "example.com" and "https://example.com" and returns the bare hostname. */
function websiteDomain(value: string) {
  const raw = value.trim();
  if (!raw) return null;
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const domain = url.hostname.toLowerCase().replace(/^www\./, "");
    return domain.includes(".") ? domain : null;
  } catch {
    return null;
  }
}

/**
 * Saves the advertiser-only fields after Better Auth has created the user.
 * The browser signs up through Better Auth (so captcha and cookies behave exactly
 * like the publisher form), then calls this to set the role and open the money
 * account. If any step fails the fresh user is deleted, so nobody is silently
 * left as a publisher.
 */
export async function completeAdvertiserSignup(input: AdvertiserSignupInput) {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const companyName = input.companyName.trim();
  const website = input.website.trim();
  const country = input.country.trim();
  const phone = input.phone.trim();
  const whatToPromote = [...new Set(input.whatToPromote)].filter((value): value is PromoteOption =>
    PROMOTE_OPTIONS.includes(value as PromoteOption),
  );

  if (name.length < 2) return fail("Enter your full name.");
  if (!EMAIL.test(email)) return fail("Enter a valid work email.");
  if (companyName.length < 2) return fail("Enter your company name.");
  const domain = websiteDomain(website);
  if (!domain) return fail("Enter a valid website URL, for example example.com.");
  if (!country) return fail("Select your country.");
  if (phone.replace(/\D/g, "").length < 7) return fail("Enter a valid phone number.");
  if (!whatToPromote.length) return fail("Select at least one thing you want to promote.");

  const session = await getSession();
  if (!session) return fail("Your account was created, but the session is missing. Please sign in.");
  if (session.user.email.trim().toLowerCase() !== email) {
    return fail("Your account was created, but the email did not match. Please sign in again.");
  }

  const advertiserId = session.user.id;

  try {
    const [roleUpdated] = await db()
      .update(user)
      .set({ role: "ADVERTISER" })
      .where(and(eq(user.id, advertiserId), eq(user.role, "PUBLISHER")))
      .returning({ role: user.role });
    const alreadyAdvertiser = session.user.role === "ADVERTISER";
    if (!roleUpdated && !alreadyAdvertiser) {
      throw new Error("Could not set the advertiser role");
    }

    const [account] = await db()
      .select({ id: advertiserAccount.id })
      .from(advertiserAccount)
      .where(eq(advertiserAccount.userId, advertiserId))
      .limit(1);

    if (account) {
      await db()
        .update(advertiserAccount)
        .set({
          companyName,
          website,
          domain,
          country,
          phone,
          whatToPromote,
          updatedAt: new Date(),
        })
        .where(eq(advertiserAccount.id, account.id));
    } else {
      await db()
        .insert(advertiserAccount)
        .values({
          id: createId("acn"),
          userId: advertiserId,
          companyName,
          website,
          domain,
          domainToken: `leadx-verify=${randomString(32)}`,
          country,
          phone,
          whatToPromote,
        })
        .onConflictDoNothing();
    }

    await db()
      .insert(advertiserActivity)
      .values({
        id: createId("act"),
        advertiserId,
        kind: "terms",
        title: "Advertiser Terms accepted",
        detail: "Accepted Advertiser Terms, Refund and Fraud Policy at signup.",
      });

    return { ok: true as const };
  } catch (error) {
    console.error("[advertiser signup] could not complete account", error);
    // Do not leave a half-created publisher behind: the auth user was made seconds ago.
    await db().delete(user).where(eq(user.id, advertiserId)).catch(() => undefined);
    return fail("Could not save account type. Please try again.");
  }
}
