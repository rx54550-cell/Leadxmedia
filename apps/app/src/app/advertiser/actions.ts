"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  AdvertiserError,
  closeAdvertiserCampaign,
  confirmAdvertiserDeposit,
  createAdvertiserCampaign,
  createAdvertiserDeposit,
  failAdvertiserDeposit,
  pauseAdvertiserCampaign,
  resumeAdvertiserCampaign,
  reverseAdvertiserConversion,
  saveAdvertiserCreative,
  setAdvertiserPrivatePayout,
  setAdvertiserPublisherStatus,
  testAdvertiserPostback,
  updateAdvertiserCampaign,
  updateAdvertiserCompany,
  verifyAdvertiserDomain,
  ensureAdvertiserAccount,
} from "@/server/advertiser";
import { requireAdmin, requireAdvertiser } from "./_lib/session";
import { approvalFor } from "./_lib/approval";

type Fail = { ok: false; error: string };
const failure = (error: string): Fail => ({ ok: false, error });
const message = (error: unknown) => {
  if (error instanceof AdvertiserError) return error.message;
  console.error("[advertiser action]", error);
  return "Something went wrong. Please try again.";
};

const httpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const geoPayout = z.object({
  country: z.string().trim().min(2).max(2),
  payout: z.coerce.number().positive().max(100_000),
});

const campaignBase = z.object({
  name: z.string().trim().min(2, "Give the offer a name.").max(120),
  vertical: z.string().trim().min(2, "Choose a vertical.").max(60),
  description: z.string().trim().min(10, "Describe the offer in at least 10 characters.").max(4000),
  allowedTraffic: z.string().trim().min(3, "Describe allowed traffic.").max(2000),
  disallowedTraffic: z.string().trim().min(3, "Describe disallowed traffic.").max(2000),
  payoutType: z.enum(["CPL", "CPS", "CPI", "CPA"]),
  basePayout: z.coerce.number().positive("Payout must be greater than $0.").max(100_000),
  geoPayouts: z.array(geoPayout).min(1, "Add at least one GEO payout.").max(200),
  targetGeos: z.array(z.string().trim().min(2).max(2)).min(1, "Select at least one GEO.").max(200),
  device: z.enum(["All", "Mobile", "Desktop"]),
  os: z.enum(["All", "Android", "iOS"]),
  dailyCap: z.union([z.number().int().nonnegative().max(10_000_000), z.null()]),
  totalCap: z.union([z.number().int().nonnegative().max(10_000_000), z.null()]),
  totalBudget: z.coerce.number().positive("Set a budget greater than $0.").max(10_000_000),
  landingUrl: z.string().trim().min(1, "Enter the landing page URL.").refine(httpUrl, "Landing URL must be http or https."),
  backupLandingUrl: z
    .string()
    .trim()
    .max(2000)
    .refine((value) => value === "" || httpUrl(value), "Backup landing URL must be http or https."),
  postbackUrl: z
    .string()
    .trim()
    .min(1, "Enter the postback URL.")
    .refine(httpUrl, "Postback URL must be http or https."),
});

const campaignSchema = campaignBase.extend({
  draftKey: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/, "Invalid draft."),
  secretKey: z.string().min(16, "Invalid postback secret.").max(200),
  termsAccepted: z.literal(true, { message: "Accept the Terms, Refund and Fraud Policy." }),
});

const campaignUpdateSchema = campaignBase.partial({ geoPayouts: true });

export type CampaignActionInput = z.input<typeof campaignSchema>;

export async function submitCampaignAction(input: CampaignActionInput) {
  try {
    const session = await requireAdvertiser();
    const parsed = campaignSchema.parse({
      ...input,
      targetGeos: input.targetGeos.map((value) => value.toUpperCase()),
      geoPayouts: input.geoPayouts.map((row) => ({ ...row, country: row.country.toUpperCase() })),
    });
    const account = await ensureAdvertiserAccount(session.user.id);
    if (!account.domainVerifiedAt) return failure("Verify Website first to create Campaign");
    const approval = await approvalFor(session.user.id);
    if (approval.status !== "approved") return failure("Awaiting Admin Approval. We review in 24-48h.");
    const result = await createAdvertiserCampaign(session.user.id, parsed);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/campaigns");
    return { ok: true as const, campaignId: result.campaignId };
  } catch (error) {
    if (error instanceof z.ZodError) return failure(error.issues[0]?.message ?? "Check the offer details.");
    return failure(message(error));
  }
}

export async function updateCampaignAction(campaignId: string, input: z.input<typeof campaignUpdateSchema>) {
  try {
    const session = await requireAdvertiser();
    const parsed = campaignUpdateSchema.parse({
      ...input,
      targetGeos: input.targetGeos.map((value) => value.toUpperCase()),
      ...(input.geoPayouts
        ? { geoPayouts: input.geoPayouts.map((row) => ({ ...row, country: row.country.toUpperCase() })) }
        : {}),
    });
    const basePayout = parsed.basePayout;
    const geoPayouts = parsed.targetGeos.map((country) => {
      const existing = parsed.geoPayouts?.find((row) => row.country === country);
      return { country, payout: existing?.payout ?? basePayout };
    });
    await updateAdvertiserCampaign(session.user.id, campaignId, {
      ...parsed,
      geoPayouts,
    });
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/campaigns");
    revalidatePath(`/advertiser/campaigns/${campaignId}`);
    return { ok: true as const };
  } catch (error) {
    if (error instanceof z.ZodError) return failure(error.issues[0]?.message ?? "Check the campaign details.");
    return failure(message(error));
  }
}

export async function uploadCreativeAction(draftKey: string, slot: string, formData: FormData) {
  try {
    const session = await requireAdvertiser();
    if (!["300x250", "728x90", "logo"].includes(slot)) return failure("Unknown creative slot.");
    const file = formData.get("file");
    if (!(file instanceof File)) return failure("Choose an image file.");
    const creative = await saveAdvertiserCreative(session.user.id, draftKey, slot, file);
    return { ok: true as const, creative };
  } catch (error) {
    return failure(message(error));
  }
}

export async function testPostbackAction(input: { url: string; secret: string; payout: number }) {
  try {
    const session = await requireAdvertiser();
    const parsed = z
      .object({
        url: z.string().trim().min(1).refine(httpUrl, "Enter a valid postback URL."),
        secret: z.string().min(16).max(200),
        payout: z.coerce.number().nonnegative().max(100_000),
      })
      .parse(input);
    const test = await testAdvertiserPostback(session.user.id, parsed);
    return { ok: true as const, test };
  } catch (error) {
    if (error instanceof z.ZodError) return failure(error.issues[0]?.message ?? "Check the postback URL.");
    return failure(message(error));
  }
}

export async function pauseCampaignAction(campaignId: string) {
  try {
    const session = await requireAdvertiser();
    await pauseAdvertiserCampaign(session.user.id, campaignId);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/campaigns");
    revalidatePath(`/advertiser/campaigns/${campaignId}`);
    return { ok: true as const };
  } catch (error) {
    return failure(message(error));
  }
}

export async function resumeCampaignAction(campaignId: string) {
  try {
    const session = await requireAdvertiser();
    await resumeAdvertiserCampaign(session.user.id, campaignId);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/campaigns");
    revalidatePath(`/advertiser/campaigns/${campaignId}`);
    return { ok: true as const };
  } catch (error) {
    return failure(message(error));
  }
}

export async function closeCampaignAction(campaignId: string) {
  try {
    const session = await requireAdvertiser();
    const result = await closeAdvertiserCampaign(session.user.id, campaignId);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/campaigns");
    revalidatePath(`/advertiser/campaigns/${campaignId}`);
    return { ok: true as const, released: result.released };
  } catch (error) {
    return failure(message(error));
  }
}

export async function reverseConversionAction(conversionId: string, reason: string) {
  try {
    const session = await requireAdvertiser();
    const parsed = z
      .object({
        conversionId: z.string().min(4).max(120),
        reason: z.string().trim().min(5, "Give a reason of at least 5 characters.").max(500),
      })
      .parse({ conversionId, reason });
    const result = await reverseAdvertiserConversion(session.user.id, parsed.conversionId, parsed.reason);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/reports");
    revalidatePath("/advertiser/dashboard");
    return { ok: true as const, refund: result.refund };
  } catch (error) {
    if (error instanceof z.ZodError) return failure(error.issues[0]?.message ?? "Check the reversal.");
    return failure(message(error));
  }
}

export async function setPublisherStatusAction(
  publisherId: string,
  status: "PENDING" | "APPROVED" | "REJECTED" | "PAUSED",
) {
  try {
    const session = await requireAdvertiser();
    const parsed = z
      .object({
        publisherId: z.string().min(4).max(120),
        status: z.enum(["PENDING", "APPROVED", "REJECTED", "PAUSED"]),
      })
      .parse({ publisherId, status });
    await setAdvertiserPublisherStatus(session.user.id, parsed.publisherId, parsed.status);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/publishers");
    return { ok: true as const };
  } catch (error) {
    return failure(message(error));
  }
}

export async function setPrivatePayoutAction(publisherId: string, amount: number | null) {
  try {
    const session = await requireAdvertiser();
    const parsed = z
      .object({
        publisherId: z.string().min(4).max(120),
        amount: z.union([z.coerce.number().nonnegative().max(100_000), z.null()]),
      })
      .parse({ publisherId, amount });
    await setAdvertiserPrivatePayout(session.user.id, parsed.publisherId, parsed.amount);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/publishers");
    return { ok: true as const };
  } catch (error) {
    return failure(message(error));
  }
}

export async function createDepositAction(input: {
  amount: number;
  method: "bKash" | "Nagad" | "USDT" | "Payoneer" | "Wise" | "Bank";
  txnId: string;
}) {
  try {
    const session = await requireAdvertiser();
    const parsed = z
      .object({
        amount: z.coerce.number().positive("Enter the amount you sent."),
        method: z.enum(["bKash", "Nagad", "USDT", "Payoneer", "Wise", "Bank"]),
        txnId: z.string().trim().min(4, "Enter the transaction ID.").max(120),
      })
      .parse(input);
    const invoice = await createAdvertiserDeposit(session.user.id, parsed);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/billing");
    return { ok: true as const, invoice: { id: invoice.id, number: invoice.number, amount: invoice.amount } };
  } catch (error) {
    if (error instanceof z.ZodError) return failure(error.issues[0]?.message ?? "Check the deposit details.");
    return failure(message(error));
  }
}

export async function confirmDepositAction(invoiceId: string) {
  try {
    const session = await requireAdmin();
    await confirmAdvertiserDeposit(session.user.id, invoiceId);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/billing");
    return { ok: true as const };
  } catch (error) {
    return failure(message(error));
  }
}

export async function failDepositAction(invoiceId: string) {
  try {
    const session = await requireAdmin();
    await failAdvertiserDeposit(session.user.id, invoiceId);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/billing");
    return { ok: true as const };
  } catch (error) {
    return failure(message(error));
  }
}

export async function updateCompanyAction(input: { companyName: string; website: string }) {
  try {
    const session = await requireAdvertiser();
    const parsed = z
      .object({
        companyName: z.string().trim().min(2, "Enter your company name.").max(120),
        website: z.string().trim().max(300),
      })
      .parse(input);
    const account = await updateAdvertiserCompany(session.user.id, parsed);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/settings/verification");
    return { ok: true as const, verified: Boolean(account.domainVerifiedAt) };
  } catch (error) {
    if (error instanceof z.ZodError) return failure(error.issues[0]?.message ?? "Check the company details.");
    return failure(message(error));
  }
}

export async function verifyDomainAction() {
  try {
    const session = await requireAdvertiser();
    const result = await verifyAdvertiserDomain(session.user.id);
    revalidatePath("/advertiser", "layout");
    revalidatePath("/advertiser/settings/verification");
    if (!result.ok) return failure(result.error);
    return { ok: true as const, domain: result.domain };
  } catch (error) {
    return failure(message(error));
  }
}
