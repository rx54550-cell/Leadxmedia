"use server";

import { user as userTable } from "@leadxmedia/db";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { appUrl } from "@/lib/app-url";
import { LOCKER_TYPES, type LockerType } from "@leadxmedia/db";
import { getSession } from "@/server/auth";
import { CoreError, requestPayout, writeAudit } from "@/server/cpa-core";
import { db } from "@/server/db";
import {
  TIMEZONES,
  createApiKey,
  createCallback,
  createLocker,
  createSmartLink,
  createTicket,
  createTrackingLink,
  getPublisherPostback,
  getPublisherSettings,
  markNotificationRead,
  revokeApiKey,
  savePublisherPostback,
  savePublisherWebhook,
  saveReferralLink,
  testPublisherPostback,
  toggleBookmark,
  updatePublisherSettings,
} from "@/server/publisher";

const clean = (value: FormDataEntryValue | null | undefined, max = 300) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

async function signedIn() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

function go(path: string, params: Record<string, string> = {}) {
  const query = new URLSearchParams(params).toString();
  redirect(query ? `${path}?${query}` : path);
}

function message(error: unknown) {
  return error instanceof CoreError ? error.message : "Something went wrong. Please try again.";
}

/* ------------------------------------------------------------------ mission 1 */

export async function saveTimezoneAction(formData: FormData) {
  const session = await signedIn();
  const timezone = clean(formData.get("timezone"), 40);
  const period = clean(formData.get("period"), 10) || "today";
  await updatePublisherSettings(session.user.id, {
    timezone: (TIMEZONES as readonly string[]).includes(timezone) ? timezone : "Asia/Dhaka",
  });
  revalidatePath("/dashboard");
  go("/dashboard", { period, timezone });
}

/* ------------------------------------------------------------------ mission 2 */

export async function toggleBookmarkAction(formData: FormData) {
  const session = await signedIn();
  const offerId = clean(formData.get("offerId"), 60);
  if (!offerId) go("/dashboard/offers", { error: "Offer not found." });
  await toggleBookmark(session.user.id, offerId);
  revalidatePath("/dashboard/offers");
  go("/dashboard/offers", { tab: clean(formData.get("tab"), 20) || "top" });
}

export async function createLinkAction(formData: FormData) {
  const session = await signedIn();
  try {
    const link = await createTrackingLink(session.user.id, {
      offerId: clean(formData.get("offerId"), 60),
      trafficSource: clean(formData.get("trafficSource"), 40) || null,
      creative: clean(formData.get("creative"), 80) || null,
      landingPage: clean(formData.get("landingPage"), 200) || null,
      sub1: clean(formData.get("sub1"), 120) || null,
      sub2: clean(formData.get("sub2"), 120) || null,
      sub3: clean(formData.get("sub3"), 120) || null,
      sub4: clean(formData.get("sub4"), 120) || null,
      sub5: clean(formData.get("sub5"), 120) || null,
      short: formData.get("short") === "on",
    });
    revalidatePath("/dashboard/offers");
    go("/dashboard/offers", { created: link.id });
  } catch (error) {
    go("/dashboard/offers", { error: message(error) });
  }
}

export async function logCopyAction(linkId: string, kind: string) {
  const session = await signedIn();
  await writeAudit(session.user.id, "link_copied", { linkId, kind });
}

/* ------------------------------------------------------------------ mission 3 */

export async function createLockerAction(formData: FormData) {
  const session = await signedIn();
  const type = clean(formData.get("type"), 20) as LockerType;
  if (!LOCKER_TYPES.includes(type)) go("/dashboard/tools", { error: "Choose a locker type." });
  try {
    const locker = await createLocker(session.user.id, {
      type,
      name: clean(formData.get("name"), 120),
      title: clean(formData.get("title"), 160),
      template: clean(formData.get("template"), 40),
      unlockCondition: clean(formData.get("unlockCondition"), 120),
      lockedUrl: clean(formData.get("lockedUrl"), 2000),
      unlockDuration: clean(formData.get("unlockDuration"), 10),
      videoUrl: clean(formData.get("videoUrl"), 2000),
      overlayText: clean(formData.get("overlayText"), 300),
      pointsPerDollar: clean(formData.get("pointsPerDollar"), 20),
    });
    revalidatePath("/dashboard/tools");
    go("/dashboard/tools", { created: locker.id });
  } catch (error) {
    go("/dashboard/tools", { error: message(error) });
  }
}

export async function createSmartLinkAction(formData: FormData) {
  const session = await signedIn();
  try {
    const link = await createSmartLink(session.user.id, clean(formData.get("name"), 100) || "SmartLink");
    revalidatePath("/dashboard/tools");
    go("/dashboard/tools", { smart: link.id });
  } catch (error) {
    go("/dashboard/tools", { error: message(error) });
  }
}

/* ------------------------------------------------------------------ mission 4 */

export async function savePostbackAction(formData: FormData) {
  const session = await signedIn();
  try {
    await savePublisherPostback(session.user.id, clean(formData.get("url"), 2000));
    revalidatePath("/dashboard/tracking");
    go("/dashboard/tracking", { postback: "saved" });
  } catch (error) {
    go("/dashboard/tracking", { error: message(error) });
  }
}

export async function testPostbackAction(formData: FormData) {
  const session = await signedIn();
  const entered = clean(formData.get("url"), 2000);
  const saved = entered ? null : await getPublisherPostback(session.user.id);
  const target = entered || saved?.url || "";
  if (!target) go("/dashboard/tracking", { error: "Save a postback URL first." });
  try {
    const result = await testPublisherPostback(session.user.id, target);
    revalidatePath("/dashboard/tracking");
    go("/dashboard/tracking", {
      tested: result.responseStatus ? String(result.responseStatus) : "failed",
    });
  } catch (error) {
    go("/dashboard/tracking", { error: message(error) });
  }
}

export async function createApiKeyAction(formData: FormData) {
  const session = await signedIn();
  try {
    const key = await createApiKey(session.user.id, clean(formData.get("name"), 80) || "Feed key");
    revalidatePath("/dashboard/tracking");
    go("/dashboard/tracking", { newKey: key.id });
  } catch (error) {
    go("/dashboard/tracking", { error: message(error) });
  }
}

export async function revokeApiKeyAction(formData: FormData) {
  const session = await signedIn();
  const id = clean(formData.get("id"), 60);
  if (id) await revokeApiKey(session.user.id, id);
  revalidatePath("/dashboard/tracking");
  go("/dashboard/tracking", { revoked: "1" });
}

export async function saveWebhookAction(formData: FormData) {
  const session = await signedIn();
  try {
    await savePublisherWebhook(session.user.id, clean(formData.get("url"), 2000));
    revalidatePath("/dashboard/tracking");
    go("/dashboard/tracking", { webhook: "saved" });
  } catch (error) {
    go("/dashboard/tracking", { error: message(error) });
  }
}

export async function toggleDailyReportAction() {
  const session = await signedIn();
  const settings = await getPublisherSettings(session.user.id);
  await updatePublisherSettings(session.user.id, { dailyReport: !settings?.dailyReport });
  await writeAudit(session.user.id, "report_toggled", { dailyReport: !settings?.dailyReport });
  revalidatePath("/dashboard/tracking");
  go("/dashboard/tracking", { report: settings?.dailyReport ? "off" : "on" });
}

/* ------------------------------------------------------------------ mission 5 */

export async function requestPayoutSniperAction(formData: FormData) {
  const session = await signedIn();
  try {
    const amountRaw = clean(formData.get("amount"), 20);
    const result = await requestPayout(session.user.id, {
      method: clean(formData.get("method"), 40),
      account: clean(formData.get("account"), 200),
      accountName: clean(formData.get("accountName"), 200),
      amount: amountRaw ? Number(amountRaw) : undefined,
    });
    revalidatePath("/dashboard/payouts");
    go("/dashboard/payouts", { paid: "requested", amount: String(result.amount) });
  } catch (error) {
    go("/dashboard/payouts", { error: message(error) });
  }
}

export async function saveReferralAction() {
  const session = await signedIn();
  const link = `${appUrl()}/?ref=${session.user.id}`;
  await saveReferralLink(session.user.id, link);
  await writeAudit(session.user.id, "settings_updated", { referralLink: link });
  revalidatePath("/dashboard/payouts");
  go("/dashboard/payouts", { referral: "saved" });
}

/* ------------------------------------------------------------------ mission 6 */

export async function requestCallbackAction(formData: FormData) {
  const session = await signedIn();
  try {
    await createCallback(session.user.id, clean(formData.get("phone"), 40), clean(formData.get("note"), 500));
    revalidatePath("/dashboard/support");
    go("/dashboard/support", { callback: "sent" });
  } catch (error) {
    go("/dashboard/support", { error: message(error) });
  }
}

export async function markNotificationReadAction(id: string) {
  const session = await signedIn();
  if (id) await markNotificationRead(session.user.id, id);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/support");
}

export async function markNotificationReadFormAction(formData: FormData) {
  await markNotificationReadAction(clean(formData.get("id"), 60));
}

export async function createTicketAction(formData: FormData) {
  const session = await signedIn();
  try {
    await createTicket(
      session.user.id,
      clean(formData.get("subject"), 160),
      clean(formData.get("message"), 4000),
    );
    revalidatePath("/dashboard/support");
    go("/dashboard/support", { ticket: "created" });
  } catch (error) {
    go("/dashboard/support", { error: message(error) });
  }
}

export async function saveProfileAction(formData: FormData) {
  const session = await signedIn();
  const name = clean(formData.get("name"), 120);
  const email = clean(formData.get("email"), 200);
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    go("/dashboard/settings", { error: "Enter your name and a valid email." });
  }
  try {
    await db().update(userTable).set({ name, email, updatedAt: new Date() }).where(eq(userTable.id, session.user.id));
    await writeAudit(session.user.id, "settings_updated", { profile: true });
    revalidatePath("/dashboard/settings");
    go("/dashboard/settings", { profile: "saved" });
  } catch {
    go("/dashboard/settings", { error: "That email is already used by another account." });
  }
}

export async function saveKycAction(formData: FormData) {
  const session = await signedIn();
  const document = clean(formData.get("document"), 500);
  if (document.length < 4) go("/dashboard/settings", { error: "Enter your NID number or document URL." });
  await updatePublisherSettings(session.user.id, { kycStatus: "PENDING", kycDocument: document });
  await writeAudit(session.user.id, "kyc_submitted", { document });
  revalidatePath("/dashboard/settings");
  go("/dashboard/settings", { kyc: "pending" });
}

export async function toggleTwoFactorAction() {
  const session = await signedIn();
  const settings = await getPublisherSettings(session.user.id);
  await updatePublisherSettings(session.user.id, { twoFactorEnabled: !settings?.twoFactorEnabled });
  await writeAudit(session.user.id, "settings_updated", { twoFactorEnabled: !settings?.twoFactorEnabled });
  revalidatePath("/dashboard/settings");
  go("/dashboard/settings", { twofactor: settings?.twoFactorEnabled ? "off" : "on" });
}

export async function savePayoutInfoAction(formData: FormData) {
  const session = await signedIn();
  const method = clean(formData.get("method"), 40);
  const account = clean(formData.get("account"), 200);
  const accountName = clean(formData.get("accountName"), 200);
  if (!method || account.length < 4) go("/dashboard/settings", { error: "Choose a method and enter the wallet address." });
  await updatePublisherSettings(session.user.id, {
    payoutMethod: method,
    payoutAccount: account,
    payoutAccountName: accountName,
  });
  await writeAudit(session.user.id, "settings_updated", { payoutMethod: method, payoutAccount: account });
  revalidatePath("/dashboard/settings");
  go("/dashboard/settings", { payout: "saved" });
}
