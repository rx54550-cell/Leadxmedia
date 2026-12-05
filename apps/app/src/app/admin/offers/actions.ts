"use server";

import {
  cpaOffer,
  offerAccessRequest,
  user,
  adminUsers,
  type CpaDevice,
  type CpaOfferType,
  type OfferCreative,
  type OfferGoal,
  type OfferPayoutModel,
  type OfferStatus,
  type OfferVisibility,
} from "@leadxmedia/db";
import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createId, slugify } from "@/lib/id";
import { db } from "@/server/db";
import { assertAdminPermission, recordAdminAudit } from "@/server/admin-rbac";

export type FormResult = { ok: boolean; error?: string };
type Result = { ok: true } | { ok: false; error: string };

const str = (fd: FormData, key: string, max = 500) => String(fd.get(key) ?? "").trim().slice(0, max);
const num = (fd: FormData, key: string) => {
  const raw = String(fd.get(key) ?? "").trim();
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};
const int = (fd: FormData, key: string) => {
  const n = num(fd, key);
  return n === null ? null : Math.max(0, Math.round(n));
};
const bool = (fd: FormData, key: string) => ["on", "true", "1", "yes"].includes(String(fd.get(key) ?? "").toLowerCase());

/** "Name|payout|revenue" per line. Empty lines ignored. */
function parseGoals(raw: string): OfferGoal[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 20)
    .map((line) => {
      const [name, payout, revenue] = line.split("|").map((s) => s.trim());
      return {
        name: (name || "Conversion").slice(0, 120),
        payout: Math.max(0, Number(payout) || 0),
        revenue: Math.max(0, Number(revenue) || 0),
      };
    });
}

/** "BANNER|Name|https://…" per line. Empty lines ignored. */
function parseCreatives(raw: string): OfferCreative[] {
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 40)
    .map((line) => {
      const [type, name, url] = line.split("|").map((s) => s.trim());
      const kind = (type || "BANNER").toUpperCase();
      return {
        type: (kind === "LANDING" || kind === "EMAIL" ? kind : "BANNER") as OfferCreative["type"],
        name: (name || "Creative").slice(0, 120),
        url: (url || "").slice(0, 1000),
      };
    });
}

const list = (fd: FormData, key: string) =>
  String(fd.get(key) ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

function refresh(id?: string) {
  revalidatePath("/admin/offers");
  revalidatePath("/admin/dashboard");
  revalidatePath("/dashboard", "layout");
  if (id) revalidatePath(`/admin/offers/${id}`);
}

async function audit(actor: { id: string; email: string }, action: string, targetId: string, detail?: Record<string, unknown>) {
  await recordAdminAudit({ actorId: actor.id, actorEmail: actor.email, action, targetType: "offer", targetId, detail });
}

const STATUS_ENUM = z.enum(["DRAFT", "PENDING", "APPROVED", "PAUSED", "ARCHIVED", "REJECTED"]);

function statusFlags(status: OfferStatus): { isActive: boolean; isApproved: boolean } {
  if (status === "APPROVED") return { isActive: true, isApproved: true };
  if (status === "PAUSED") return { isActive: false, isApproved: true };
  return { isActive: false, isApproved: false };
}

function readOffer(fd: FormData) {
  const name = str(fd, "name", 160);
  const trackingUrl = str(fd, "trackingUrl", 2000);
  if (!name) throw new Error("Offer name is required.");
  if (!/^https?:\/\//i.test(trackingUrl)) throw new Error("Tracking URL must start with http:// or https://.");
  const status = STATUS_ENUM.parse(str(fd, "status", 20) || "DRAFT");
  const flags = statusFlags(status);
  const country = (str(fd, "country", 40) || "All").toUpperCase() === "ALL" ? "All" : str(fd, "country", 2).toUpperCase() || "All";
  return {
    name,
    description: str(fd, "description", 4000),
    payout: Math.max(0, num(fd, "payout") ?? 0),
    advertiserRevenue: Math.max(0, num(fd, "advertiserRevenue") ?? 0),
    payoutModel: z.enum(["CPA", "CPL", "CPI", "CPS", "CPC", "REVSHARE", "HYBRID"]).parse(str(fd, "payoutModel", 20) || "CPA") as OfferPayoutModel,
    type: z.enum(["Mobile App", "SOI", "DOI", "CPS"]).parse(str(fd, "type", 20) || "SOI") as CpaOfferType,
    country,
    geos: list(fd, "geos").map((g) => g.toUpperCase().slice(0, 2)).slice(0, 250),
    device: z.enum(["iOS", "Android", "Desktop", "All"]).parse(str(fd, "device", 20) || "All") as CpaDevice,
    os: str(fd, "os", 80) || "All",
    carrier: str(fd, "carrier", 120) || "All",
    cap: int(fd, "cap"),
    totalCap: int(fd, "totalCap"),
    perPublisherCap: int(fd, "perPublisherCap"),
    budget: Math.max(0, num(fd, "budget") ?? 0),
    advertiserName: str(fd, "advertiserName", 200),
    advertiserId: str(fd, "advertiserId", 100) || null,
    category: str(fd, "category", 80) || "General",
    trackingUrl,
    postbackUrl: str(fd, "postbackUrl", 2000) || null,
    visibility: z.enum(["PUBLIC", "PRIVATE", "REQUEST"]).parse(str(fd, "visibility", 20) || "PUBLIC") as OfferVisibility,
    status,
    ...flags,
    smartLink: bool(fd, "smartLink"),
    isTop: bool(fd, "isTop"),
    isTrending: bool(fd, "isTrending"),
    isLockerOnly: bool(fd, "isLockerOnly"),
    isFastPay: bool(fd, "isFastPay"),
    allowedTraffic: str(fd, "allowedTraffic", 2000),
    prohibitedTraffic: str(fd, "prohibitedTraffic", 2000),
    goals: parseGoals(str(fd, "goals", 4000)),
    creatives: parseCreatives(str(fd, "creatives", 8000)),
    dayParting: list(fd, "dayParting").slice(0, 24),
    scheduleStart: str(fd, "scheduleStart", 40) ? new Date(str(fd, "scheduleStart", 40)) : null,
    scheduleEnd: str(fd, "scheduleEnd", 40) ? new Date(str(fd, "scheduleEnd", 40)) : null,
    notes: str(fd, "notes", 5000),
    managerId: str(fd, "managerId", 100) || null,
  };
}

export async function createOfferForm(_prev: FormResult | null, fd: FormData): Promise<FormResult> {
  let createdId: string | null = null;
  try {
    const actor = await assertAdminPermission("offer.write");
    const values = readOffer(fd);
    const id = createId("off");
    await db()
      .insert(cpaOffer)
      .values({
        id,
        ...values,
        slug: slugify(values.name) || id,
      });
    await audit(actor.user, "offer.create", id, { name: values.name, status: values.status });
    refresh(id);
    createdId = id;
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "Check the offer fields." };
    if (error instanceof Error && /required|must start/.test(error.message)) return { ok: false, error: error.message };
    console.error("[admin offers] create failed", error);
    return { ok: false, error: "Could not create the offer." };
  }
  if (createdId) redirect(`/admin/offers/${createdId}`);
  return { ok: true };
}

export async function updateOfferForm(_prev: FormResult | null, fd: FormData): Promise<FormResult> {
  try {
    const actor = await assertAdminPermission("offer.write");
    const id = z.string().min(1).parse(str(fd, "id", 100));
    const values = readOffer(fd);
    const [existing] = await db().select({ slug: cpaOffer.slug }).from(cpaOffer).where(eq(cpaOffer.id, id)).limit(1);
    if (!existing) return { ok: false, error: "Offer not found." };
    await db()
      .update(cpaOffer)
      .set({
        ...values,
        slug: existing.slug || slugify(values.name) || id,
        updatedAt: new Date(),
      })
      .where(eq(cpaOffer.id, id));
    await audit(actor.user, "offer.update", id, { name: values.name, status: values.status });
    refresh(id);
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: error.issues[0]?.message ?? "Check the offer fields." };
    if (error instanceof Error && /required|must start/.test(error.message)) return { ok: false, error: error.message };
    console.error("[admin offers] update failed", error);
    return { ok: false, error: "Could not save the offer." };
  }
}

export async function setOfferStatusAction(id: string, status: OfferStatus, reason = ""): Promise<Result> {
  try {
    const actor = await assertAdminPermission("offer.write");
    const offerId = z.string().min(1).parse(id);
    const next = STATUS_ENUM.parse(status);
    const flags = statusFlags(next);
    await db()
      .update(cpaOffer)
      .set({ status: next, ...flags, updatedAt: new Date() })
      .where(eq(cpaOffer.id, offerId));
    await audit(actor.user, `offer.${next.toLowerCase()}`, offerId, { status: next, reason });
    refresh(offerId);
    return { ok: true };
  } catch (error) {
    console.error("[admin offers] status failed", error);
    return { ok: false, error: "Could not update the offer status." };
  }
}

export async function setOfferVisibilityAction(id: string, visibility: OfferVisibility): Promise<Result> {
  try {
    const actor = await assertAdminPermission("offer.write");
    const offerId = z.string().min(1).parse(id);
    const next = z.enum(["PUBLIC", "PRIVATE", "REQUEST"]).parse(visibility);
    await db().update(cpaOffer).set({ visibility: next, updatedAt: new Date() }).where(eq(cpaOffer.id, offerId));
    await audit(actor.user, "offer.visibility", offerId, { visibility: next });
    refresh(offerId);
    return { ok: true };
  } catch (error) {
    console.error("[admin offers] visibility failed", error);
    return { ok: false, error: "Could not change visibility." };
  }
}

export async function cloneOfferAction(id: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const actor = await assertAdminPermission("offer.write");
    const offerId = z.string().min(1).parse(id);
    const [source] = await db().select().from(cpaOffer).where(eq(cpaOffer.id, offerId)).limit(1);
    if (!source) return { ok: false, error: "Offer not found." };
    const newId = createId("off");
    const { id: _id, createdAt: _created, updatedAt: _updated, slug: _slug, ...rest } = source;
    await db()
      .insert(cpaOffer)
      .values({
        ...rest,
        id: newId,
        name: `${source.name} (copy)`.slice(0, 160),
        slug: `${source.slug || slugify(source.name)}-copy`,
        status: "DRAFT",
        isActive: false,
        isApproved: false,
      });
    await audit(actor.user, "offer.clone", newId, { from: offerId });
    refresh();
    return { ok: true, id: newId };
  } catch (error) {
    console.error("[admin offers] clone failed", error);
    return { ok: false, error: "Could not clone the offer." };
  }
}

export async function bulkOfferStatusAction(ids: string[], status: OfferStatus): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    const actor = await assertAdminPermission("offer.write");
    const offerIds = z.array(z.string().min(1)).min(1).max(200).parse(ids);
    const next = STATUS_ENUM.parse(status);
    const flags = statusFlags(next);
    await db().update(cpaOffer).set({ status: next, ...flags, updatedAt: new Date() }).where(inArray(cpaOffer.id, offerIds));
    await audit(actor.user, "offer.bulk_status", "", { status: next, ids: offerIds });
    refresh();
    return { ok: true, count: offerIds.length };
  } catch (error) {
    console.error("[admin offers] bulk status failed", error);
    return { ok: false, error: "Could not update the selected offers." };
  }
}

export async function reviewOfferAccessRequestAction(
  requestId: string,
  status: "APPROVED" | "REJECTED",
  note = "",
): Promise<Result> {
  try {
    const actor = await assertAdminPermission("offer.write");
    const rid = z.string().min(1).parse(requestId);
    const next = z.enum(["APPROVED", "REJECTED"]).parse(status);
    await db()
      .update(offerAccessRequest)
      .set({ status: next, note: note.slice(0, 1000), reviewedBy: actor.user.id, reviewedAt: new Date() })
      .where(eq(offerAccessRequest.id, rid));
    await audit(actor.user, `offer.access_${next.toLowerCase()}`, rid, { status: next, note });
    refresh();
    return { ok: true };
  } catch (error) {
    console.error("[admin offers] access review failed", error);
    return { ok: false, error: "Could not review the access request." };
  }
}

/** Manager dropdown options (active staff). */
export async function offerManagerOptions() {
  const staff = await db()
    .select({ id: user.id, email: user.email, name: user.name })
    .from(adminUsers)
    .innerJoin(user, eq(user.id, adminUsers.userId))
    .where(eq(adminUsers.active, true))
    .orderBy(user.email)
    .limit(200);
  const admins = await db()
    .select({ id: user.id, email: user.email, name: user.name })
    .from(user)
    .where(eq(user.role, "ADMIN"))
    .orderBy(user.email)
    .limit(200);
  const seen = new Set<string>();
  return [...staff, ...admins]
    .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
    .map((r) => ({ id: r.id, label: r.name ? `${r.name} (${r.email})` : r.email }));
}

/** Advertiser dropdown options for assigning an offer owner. */
export async function offerAdvertiserOptions() {
  const rows = await db()
    .select({ id: user.id, email: user.email, name: user.name })
    .from(user)
    .where(eq(user.role, "ADVERTISER"))
    .orderBy(user.email)
    .limit(500);
  return rows.map((r) => ({ id: r.id, label: r.name ? `${r.name} (${r.email})` : r.email }));
}

/* ------------------------------------------------------------------ detail-page form wrappers */

export async function offerStatusFormAction(fd: FormData): Promise<void> {
  const id = str(fd, "id", 100);
  await setOfferStatusAction(id, str(fd, "status", 20) as OfferStatus, str(fd, "reason", 500));
  refresh(id);
}

export async function offerVisibilityFormAction(fd: FormData): Promise<void> {
  const id = str(fd, "id", 100);
  await setOfferVisibilityAction(id, str(fd, "visibility", 20) as OfferVisibility);
  refresh(id);
}

export async function offerAccessReviewFormAction(fd: FormData): Promise<void> {
  const requestId = str(fd, "requestId", 100);
  const status = str(fd, "status", 20) === "APPROVED" ? "APPROVED" : "REJECTED";
  await reviewOfferAccessRequestAction(requestId, status, str(fd, "note", 1000));
  refresh();
}
