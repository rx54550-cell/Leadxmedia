"use server";

import { advertiserAccount, advertiserActivity, user } from "@leadxmedia/db";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createId } from "@/lib/id";
import { requireAdmin } from "@/server/admin";
import { db } from "@/server/db";
import { sendMail } from "@/server/email";
import { env } from "@/server/env";
import { ADMIN_APPROVED_KIND, ADMIN_REJECTED_KIND } from "@/app/advertiser/_lib/approval";

type Result = { ok: true } | { ok: false; error: string };

const esc = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

async function loadAdvertiser(userId: string) {
  const [row] = await db()
    .select({
      userId: advertiserAccount.userId,
      companyName: advertiserAccount.companyName,
      domain: advertiserAccount.domain,
      domainVerifiedAt: advertiserAccount.domainVerifiedAt,
      email: user.email,
      name: user.name,
    })
    .from(advertiserAccount)
    .innerJoin(user, eq(user.id, advertiserAccount.userId))
    .where(eq(advertiserAccount.userId, userId))
    .limit(1);
  return row ?? null;
}

function refresh() {
  revalidatePath("/admin/advertisers");
  revalidatePath("/advertiser", "layout");
  revalidatePath("/advertiser/campaigns/new");
  revalidatePath("/advertiser/settings/verification");
}

async function emailApproved(to: string, name: string, companyName: string) {
  const link = `${env.APP_URL}/advertiser/campaigns/new`;
  await sendMail({
    to,
    subject: "Your Advertiser Account Approved - You can now create Campaigns",
    text: `Hi ${name || "there"},\n\nYour advertiser account for ${companyName || "your company"} has been approved. You can now create campaigns.\n\n${link}\n`,
    html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0F2340">
      <h1 style="font-size:20px;margin:0 0 12px">Advertiser account approved</h1>
      <p style="font-size:14px;line-height:22px;color:#374151">Hi ${esc(name || "there")},</p>
      <p style="font-size:14px;line-height:22px;color:#374151">Your advertiser account for <strong>${esc(companyName || "your company")}</strong> has been approved. You can now create campaigns.</p>
      <p style="margin:20px 0"><a href="${esc(link)}" style="display:inline-block;background:#2563EB;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:600">Create a campaign</a></p>
      <p style="font-size:12px;color:#6B7280">If you did not request this, contact support@leadxmedia.com.</p>
    </div>`,
  });
}

async function emailRejected(to: string, name: string, companyName: string, reason: string) {
  await sendMail({
    to,
    subject: "Your Advertiser Account Was Not Approved",
    text: `Hi ${name || "there"},\n\nYour advertiser account for ${companyName || "your company"} was not approved.\n\nReason: ${reason}\n\nReply to this email if you believe this is a mistake.\n`,
    html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0F2340">
      <h1 style="font-size:20px;margin:0 0 12px">Advertiser account not approved</h1>
      <p style="font-size:14px;line-height:22px;color:#374151">Hi ${esc(name || "there")},</p>
      <p style="font-size:14px;line-height:22px;color:#374151">Your advertiser account for <strong>${esc(companyName || "your company")}</strong> was not approved.</p>
      <p style="font-size:14px;line-height:22px;color:#374151"><strong>Reason:</strong> ${esc(reason)}</p>
      <p style="font-size:12px;color:#6B7280">Reply to this email if you believe this is a mistake.</p>
    </div>`,
  });
}

export async function approveAdvertiserAction(userId: string): Promise<Result> {
  try {
    await requireAdmin();
    const id = z.string().min(1).parse(userId);
    const row = await loadAdvertiser(id);
    if (!row) return { ok: false, error: "Advertiser not found." };
    if (!row.domainVerifiedAt) return { ok: false, error: "Verify Website first" };

    await db()
      .insert(advertiserActivity)
      .values({
        id: createId("avt"),
        advertiserId: row.userId,
        kind: ADMIN_APPROVED_KIND,
        title: "Advertiser account approved",
        detail: "",
      });
    await emailApproved(row.email, row.name ?? "", row.companyName).catch((error) =>
      console.error("[admin advertisers] approval email failed", error),
    );
    refresh();
    return { ok: true };
  } catch (error) {
    console.error("[admin advertisers] approve failed", error);
    return { ok: false, error: "Could not approve this advertiser. Please try again." };
  }
}

export async function rejectAdvertiserAction(userId: string, reason: string): Promise<Result> {
  try {
    await requireAdmin();
    const id = z.string().min(1).parse(userId);
    const parsed = z
      .object({ reason: z.string().trim().min(3, "Enter a rejection reason.").max(1000) })
      .parse({ reason });
    const row = await loadAdvertiser(id);
    if (!row) return { ok: false, error: "Advertiser not found." };

    await db()
      .insert(advertiserActivity)
      .values({
        id: createId("avt"),
        advertiserId: row.userId,
        kind: ADMIN_REJECTED_KIND,
        title: "Advertiser account rejected",
        detail: parsed.reason,
      });
    await emailRejected(row.email, row.name ?? "", row.companyName, parsed.reason).catch((error) =>
      console.error("[admin advertisers] rejection email failed", error),
    );
    refresh();
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "Enter a rejection reason." };
    console.error("[admin advertisers] reject failed", error);
    return { ok: false, error: "Could not reject this advertiser. Please try again." };
  }
}
