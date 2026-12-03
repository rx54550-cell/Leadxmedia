"use server";

import {
  cpaOffer,
} from "@leadxmedia/db";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createId } from "@/lib/id";
import { usd } from "@/lib/network-format";
import { payoutMethod, roundMoney, validateAccount } from "@/lib/payout-methods";
import { getSession } from "@/server/auth";
import { CoreError, MIN_PAYOUT, requestPayout, simulateConversion } from "@/server/cpa-core";
import { db } from "@/server/db";
import { CATEGORY_TO_TYPE, OFFER_CATEGORIES } from "./offer-constants";

export type OfferFormState = { error?: string };

export type PayoutFormState = { error?: string; ok?: boolean; message?: string };

const httpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
};

const offerSchema = z.object({
  name: z.string().trim().min(2, "Give the offer a name.").max(120),
  payout: z.coerce.number().positive("Payout must be greater than $0.").max(100000),
  category: z.enum(OFFER_CATEGORIES),
  country: z.string().trim().min(2, "Enter a country code or All.").max(56),
  trackingUrl: z
    .string()
    .trim()
    .min(1, "Enter the tracking URL.")
    .refine((value) => httpUrl(value) !== null, "Use a valid http(s) tracking URL."),
  description: z.string().trim().max(500).optional().default(""),
});

function parseOffer(formData: FormData) {
  return offerSchema.safeParse({
    name: formData.get("name"),
    payout: formData.get("payout"),
    category: formData.get("category"),
    country: formData.get("country") || "All",
    trackingUrl: formData.get("trackingUrl"),
    description: formData.get("description") ?? "",
  });
}

function normaliseCountry(value: string) {
  const trimmed = value.trim();
  return /^all$/i.test(trimmed) ? "All" : trimmed.toUpperCase();
}

/** Create an offer owned by the signed-in advertiser. */
export async function createOfferAction(
  _previous: OfferFormState,
  formData: FormData,
): Promise<OfferFormState> {
  const session = await getSession();
  if (!session) return { error: "Please sign in again." };
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN")
    return { error: "Only advertiser accounts can create offers." };

  const parsed = parseOffer(formData);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Check the offer details and try again." };
  const value = parsed.data;

  try {
    await db()
      .insert(cpaOffer)
      .values({
        id: createId("off"),
        name: value.name,
        description: value.description ?? "",
        payout: value.payout,
        country: normaliseCountry(value.country),
        type: CATEGORY_TO_TYPE[value.category],
        advertiserName: session.user.name || session.user.email,
        advertiserId: session.user.id,
        trackingUrl: httpUrl(value.trackingUrl)!,
        isActive: true,
      });
  } catch (error) {
    console.error("[dashboard] create offer failed", error);
    return { error: "Could not create the offer. Please try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/my-offers");
  redirect("/dashboard/my-offers?created=1");
}

/** Update one of the advertiser's own offers. */
export async function updateOfferAction(
  _previous: OfferFormState,
  formData: FormData,
): Promise<OfferFormState> {
  const session = await getSession();
  if (!session) return { error: "Please sign in again." };
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN")
    return { error: "Only advertiser accounts can edit offers." };

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Offer not found." };
  const parsed = parseOffer(formData);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Check the offer details and try again." };
  const value = parsed.data;

  try {
    // Ownership is part of the predicate, so another advertiser's row is never touched.
    const owned =
      session.user.role === "ADMIN"
        ? eq(cpaOffer.id, id)
        : and(eq(cpaOffer.id, id), eq(cpaOffer.advertiserId, session.user.id));
    const [row] = await db().select({ id: cpaOffer.id }).from(cpaOffer).where(owned).limit(1);
    if (!row) return { error: "Offer not found." };

    await db()
      .update(cpaOffer)
      .set({
        name: value.name,
        description: value.description ?? "",
        payout: value.payout,
        country: normaliseCountry(value.country),
        type: CATEGORY_TO_TYPE[value.category],
        trackingUrl: httpUrl(value.trackingUrl)!,
      })
      .where(owned);
  } catch (error) {
    console.error("[dashboard] update offer failed", error);
    return { error: "Could not save the offer. Please try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/my-offers");
  redirect("/dashboard/my-offers?updated=1");
}

/** Ask for the publisher's available balance to be paid out. */
export async function requestPayoutAction(
  _previous: PayoutFormState,
  formData: FormData,
): Promise<PayoutFormState> {
  const session = await getSession();
  if (!session) return { error: "Please sign in again." };
  if (session.user.role === "ADVERTISER")
    return { error: "Advertiser accounts do not receive publisher payouts." };

  const methodId = String(formData.get("method") ?? "");
  const method = payoutMethod(methodId);
  if (!method) return { error: "Choose a payout method." };

  const account = String(formData.get("account") ?? "").trim();
  const accountName = String(formData.get("accountName") ?? "").trim();
  const accountError = validateAccount(method, account);
  if (accountError) return { error: accountError };
  if (accountName.length < 2) return { error: "Enter the full name on the account." };

  const amount = roundMoney(Number(formData.get("amount")));
  if (!Number.isFinite(amount) || amount <= 0) return { error: "Enter an amount greater than $0.00." };
  if (amount < MIN_PAYOUT) return { error: `The minimum payout is ${usd(MIN_PAYOUT)}.` };
  if (amount < method.min)
    return { error: `Minimum payout for ${method.name} is ${usd(method.min)}.` };

  try {
    const payout = await requestPayout(session.user.id, {
      amount,
      method: method.id,
      account,
      accountName,
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/payouts");
    revalidatePath("/admin/payouts");
    return {
      ok: true,
      message: `Payout requested. We'll send ${usd(payout.netAmount)} to your ${method.name} account within 24 hours.`,
    };
  } catch (error) {
    if (error instanceof CoreError) return { error: error.message };
    console.error("[dashboard] payout request failed", error);
    return { error: "Could not submit the payout request. Please try again." };
  }
}

export type SimulateFormState = { error?: string; ok?: boolean; message?: string };

/** Test-only: write a real approved conversion so the database path can be checked end to end. */
export async function simulateConversionAction(
  _previous: SimulateFormState,
  formData: FormData,
): Promise<SimulateFormState> {
  const session = await getSession();
  if (!session) return { error: "Please sign in again." };
  if (session.user.role === "ADVERTISER")
    return { error: "Advertiser accounts cannot create publisher conversions." };

  const offerId = String(formData.get("offerId") ?? "").trim() || null;
  try {
    const result = await simulateConversion(session.user.id, offerId);
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/tracking");
    return {
      ok: true,
      message: `Test approved: ${result.offerName} · ${usd(result.payout)} added to Available.`,
    };
  } catch (error) {
    if (error instanceof CoreError) return { error: error.message };
    console.error("[dashboard] simulate conversion failed", error);
    return { error: "Could not record the test conversion. Please try again." };
  }
}

/** Approve an offer for publishers to promote. */
export async function approveOfferAction(
  _previous: OfferFormState,
  formData: FormData,
): Promise<OfferFormState> {
  const session = await getSession();
  if (!session) return { error: "Please sign in again." };
  if (session.user.role !== "ADMIN") return { error: "Only admin can approve offers." };

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Offer not found." };

  try {
    await db()
      .update(cpaOffer)
      .set({ isActive: true })
      .where(eq(cpaOffer.id, id));
  } catch (error) {
    console.error("[dashboard] approve offer failed", error);
    return { error: "Could not approve the offer. Please try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/offers");
  return {};
}

/** Reject an offer, making it invisible to publishers. */
export async function rejectOfferAction(
  _previous: OfferFormState,
  formData: FormData,
): Promise<OfferFormState> {
  const session = await getSession();
  if (!session) return { error: "Please sign in again." };
  if (session.user.role !== "ADMIN") return { error: "Only admin can reject offers." };

  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Offer not found." };

  try {
    await db()
      .update(cpaOffer)
      .set({ isActive: false })
      .where(eq(cpaOffer.id, id));
  } catch (error) {
    console.error("[dashboard] reject offer failed", error);
    return { error: "Could not reject the offer. Please try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/offers");
  return {};
}
