import { adminAuditLog, cpaOffer, offerAccessRequest, user } from "@leadxmedia/db";
import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import { db } from "@/server/db";
import {
  offerAccessReviewFormAction,
  offerAdvertiserOptions,
  offerManagerOptions,
  offerStatusFormAction,
  offerVisibilityFormAction,
  updateOfferForm,
} from "../actions";
import { OfferForm, type OfferFormValues } from "../form";

export const metadata: Metadata = { title: "Offer · Admin" };
export const dynamic = "force-dynamic";

const usd = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(v);
const head = "border-b border-border px-3 py-2.5 text-[10px] font-semibold tracking-[0.06em] text-subtle uppercase";

export default async function AdminOfferDetail({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdminPermission("offer.read");
  const { id } = await params;
  const [offer] = await db().select().from(cpaOffer).where(eq(cpaOffer.id, id)).limit(1);
  if (!offer) notFound();

  const [managers, advertisers, audit, requests] = await Promise.all([
    offerManagerOptions(),
    offerAdvertiserOptions(),
    db()
      .select()
      .from(adminAuditLog)
      .where(and(eq(adminAuditLog.targetType, "offer"), eq(adminAuditLog.targetId, id)))
      .orderBy(desc(adminAuditLog.createdAt))
      .limit(100),
    db()
      .select({
        id: offerAccessRequest.id,
        publisherId: offerAccessRequest.publisherId,
        email: user.email,
        name: user.name,
        status: offerAccessRequest.status,
        note: offerAccessRequest.note,
        createdAt: offerAccessRequest.createdAt,
      })
      .from(offerAccessRequest)
      .innerJoin(user, eq(user.id, offerAccessRequest.publisherId))
      .where(eq(offerAccessRequest.offerId, id))
      .orderBy(desc(offerAccessRequest.createdAt))
      .limit(100),
  ]);

  const canWrite = canAdmin(ctx, "offer.write");
  const values: OfferFormValues = {
    id: offer.id,
    name: offer.name,
    description: offer.description,
    advertiserName: offer.advertiserName,
    advertiserId: offer.advertiserId ?? "",
    category: offer.category,
    type: offer.type,
    payoutModel: offer.payoutModel,
    payout: offer.payout,
    advertiserRevenue: offer.advertiserRevenue,
    budget: offer.budget,
    country: offer.country,
    geos: offer.geos ?? [],
    device: offer.device,
    os: offer.os,
    carrier: offer.carrier,
    cap: offer.cap,
    totalCap: offer.totalCap,
    perPublisherCap: offer.perPublisherCap,
    trackingUrl: offer.trackingUrl,
    postbackUrl: offer.postbackUrl ?? "",
    status: offer.status,
    visibility: offer.visibility,
    managerId: offer.managerId ?? "",
    scheduleStart: offer.scheduleStart,
    scheduleEnd: offer.scheduleEnd,
    dayParting: offer.dayParting ?? [],
    smartLink: offer.smartLink,
    isTop: offer.isTop,
    isTrending: offer.isTrending,
    isLockerOnly: offer.isLockerOnly,
    isFastPay: offer.isFastPay,
    allowedTraffic: offer.allowedTraffic,
    prohibitedTraffic: offer.prohibitedTraffic,
    goals: offer.goals ?? [],
    creatives: offer.creatives ?? [],
    notes: offer.notes,
  };

  return (
    <div className="max-w-5xl">
      <PageHeader
        title={offer.name}
        description={`${offer.advertiserName || "No advertiser"} · ${offer.payoutModel} · slug ${offer.slug || "—"} · updated ${offer.updatedAt.toISOString().slice(0, 10)}`}
        actions={<Link href="/admin/offers" className="text-[13px] text-muted hover:text-fg">Back to offers</Link>}
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-4">
        <Box label="Payout" value={usd(offer.payout)} sub={`rev ${usd(offer.advertiserRevenue)}`} />
        <Box label="Margin" value={usd(offer.advertiserRevenue - offer.payout)} sub={`budget ${usd(offer.budget)}`} />
        <Box label="Status" value={offer.status} sub={offer.isActive ? "Active" : "Inactive"} />
        <Box label="Visibility" value={offer.visibility} sub={`${offer.country}${offer.geos?.length ? ` +${offer.geos.length}` : ""}`} />
      </div>

      {canWrite ? (
        <div className="mb-5 flex flex-wrap gap-2 rounded-xl border border-border bg-surface p-4">
          <form action={offerStatusFormAction} className="flex flex-wrap items-center gap-1.5">
            <input type="hidden" name="id" value={offer.id} />
            {(["APPROVED", "PAUSED", "PENDING", "REJECTED", "ARCHIVED"] as const).map((s) => (
              <button
                key={s}
                name="status"
                value={s}
                disabled={offer.status === s}
                className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-2.5 text-[11px] font-semibold text-fg hover:bg-surface-2 disabled:opacity-40"
              >
                {s === "APPROVED" ? "Approve" : s === "PAUSED" ? "Pause" : s === "PENDING" ? "Submit" : s === "REJECTED" ? "Reject" : "Archive"}
              </button>
            ))}
          </form>
          <form action={offerVisibilityFormAction} className="flex items-center gap-1.5 border-l border-border pl-2">
            <input type="hidden" name="id" value={offer.id} />
            <select name="visibility" defaultValue={offer.visibility} className="h-8 rounded-md border border-border bg-surface px-2 text-[12px] text-fg">
              {["PUBLIC", "REQUEST", "PRIVATE"].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
            <button className="inline-flex h-8 items-center rounded-md border border-border bg-surface px-2.5 text-[11px] font-semibold text-fg">Set visibility</button>
          </form>
        </div>
      ) : null}

      <OfferForm action={updateOfferForm} values={values} managers={managers} advertisers={advertisers} submit="Save offer" />

      <section className="mt-4 overflow-hidden rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-5 py-3 text-[14px] font-medium text-fg">Access requests</h2>
        <table className="w-full text-left">
          <thead>
            <tr>
              <th className={head}>Publisher</th>
              <th className={head}>Status</th>
              <th className={head}>Note</th>
              <th className={head}>Requested</th>
              {canWrite ? <th className={head} /> : null}
            </tr>
          </thead>
          <tbody>
            {requests.length === 0 ? (
              <tr><td colSpan={canWrite ? 5 : 4} className="px-5 py-6 text-[12px] text-subtle">No access requests.</td></tr>
            ) : null}
            {requests.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="px-5 py-2 text-[12px] text-fg">{r.name || r.email}</td>
                <td className="px-5 py-2 text-[11px] font-semibold text-muted">{r.status}</td>
                <td className="px-5 py-2 text-[11px] text-subtle">{r.note || "—"}</td>
                <td className="px-5 py-2 text-[11px] text-subtle">{r.createdAt.toISOString().slice(0, 10)}</td>
                {canWrite ? (
                  <td className="px-5 py-2">
                    {r.status === "PENDING" ? (
                      <div className="flex gap-1.5">
                        <form action={offerAccessReviewFormAction}>
                          <input type="hidden" name="requestId" value={r.id} />
                          <input type="hidden" name="status" value="APPROVED" />
                          <button className="text-[11px] font-semibold text-[#067647]">Approve</button>
                        </form>
                        <form action={offerAccessReviewFormAction}>
                          <input type="hidden" name="requestId" value={r.id} />
                          <input type="hidden" name="status" value="REJECTED" />
                          <button className="text-[11px] font-semibold text-[#B42318]">Reject</button>
                        </form>
                      </div>
                    ) : null}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-4 overflow-hidden rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-5 py-3 text-[14px] font-medium text-fg">Admin audit trail</h2>
        <table className="w-full text-left">
          <thead>
            <tr><th className={head}>When</th><th className={head}>Actor</th><th className={head}>Action</th><th className={head}>Detail</th></tr>
          </thead>
          <tbody>
            {audit.length === 0 ? <tr><td colSpan={4} className="px-5 py-6 text-[12px] text-subtle">No admin actions yet.</td></tr> : null}
            {audit.map((log) => (
              <tr key={log.id} className="border-t border-border">
                <td className="px-5 py-2 text-[11px] text-muted">{log.createdAt.toISOString().slice(0, 19).replace("T", " ")}</td>
                <td className="px-5 py-2 text-[11px] text-muted">{log.actorEmail}</td>
                <td className="px-5 py-2 font-mono text-[11px] text-fg">{log.action}</td>
                <td className="px-5 py-2 text-[11px] text-subtle">{JSON.stringify(log.detail).slice(0, 160)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Box({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="text-[11px] text-subtle">{label}</div>
      <div className="mt-1 truncate text-[16px] font-medium text-fg">{value}</div>
      <div className="truncate text-[11px] text-subtle">{sub}</div>
    </div>
  );
}
