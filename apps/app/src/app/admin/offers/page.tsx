import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import { listOfferAccessRequests, listOffers, offerFacets } from "@/server/admin-offers";
import { AdminToolbar } from "../_components/toolbar";
import { offerAccessReviewFormAction } from "./actions";
import { OffersTable } from "./table";

export const metadata: Metadata = { title: "Offers · Admin" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AdminOffersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireAdminPermission("offer.read");
  const sp = await searchParams;
  const filters = {
    q: first(sp.q),
    status: first(sp.status),
    visibility: first(sp.visibility),
    model: first(sp.model),
    geo: first(sp.geo),
    advertiser: first(sp.advertiser),
    type: first(sp.type),
    device: first(sp.device),
  };
  const [rows, facets, accessRequests] = await Promise.all([
    listOffers(filters),
    offerFacets(),
    listOfferAccessRequests("PENDING"),
  ]);
  const canWrite = canAdmin(ctx, "offer.write");
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader
        title="Offers"
        description="Create and curate the network's offers: payout vs advertiser revenue, caps, GEO/device targeting, visibility and approval status."
        actions={
          canWrite ? (
            <Link
              href="/admin/offers/new"
              className="inline-flex h-9 items-center rounded-md bg-[#0F2340] px-3 text-[13px] font-medium text-white hover:opacity-90"
            >
              New offer
            </Link>
          ) : null
        }
      />
      <AdminToolbar
        action="/admin/offers"
        q={filters.q}
        searchPlaceholder="Name, advertiser, category…"
        exportHref={`/admin/offers/export${qs ? `?${qs}` : ""}`}
        filters={[
          {
            name: "status",
            label: "Status",
            value: filters.status,
            options: [
              { value: "", label: "All statuses" },
              { value: "DRAFT", label: "Draft" },
              { value: "PENDING", label: "Pending" },
              { value: "APPROVED", label: "Approved" },
              { value: "PAUSED", label: "Paused" },
              { value: "REJECTED", label: "Rejected" },
              { value: "ARCHIVED", label: "Archived" },
            ],
          },
          {
            name: "visibility",
            label: "Visibility",
            value: filters.visibility,
            options: [
              { value: "", label: "All" },
              { value: "PUBLIC", label: "Public" },
              { value: "REQUEST", label: "By request" },
              { value: "PRIVATE", label: "Private" },
            ],
          },
          {
            name: "model",
            label: "Model",
            value: filters.model,
            options: [
              { value: "", label: "All models" },
              ...["CPA", "CPL", "CPI", "CPS", "CPC", "REVSHARE", "HYBRID"].map((m) => ({ value: m, label: m })),
            ],
          },
          {
            name: "geo",
            label: "GEO",
            value: filters.geo,
            options: [{ value: "", label: "All GEOs" }, ...facets.countries.map((c) => ({ value: c, label: c }))],
          },
          {
            name: "advertiser",
            label: "Advertiser",
            value: filters.advertiser,
            options: [{ value: "", label: "All advertisers" }, ...facets.advertisers.map((a) => ({ value: a, label: a }))],
          },
          {
            name: "type",
            label: "Type",
            value: filters.type,
            options: [
              { value: "", label: "All types" },
              ...["Mobile App", "SOI", "DOI", "CPS"].map((t) => ({ value: t, label: t })),
            ],
          },
          {
            name: "device",
            label: "Device",
            value: filters.device,
            options: [
              { value: "", label: "All devices" },
              ...["iOS", "Android", "Desktop", "All"].map((d) => ({ value: d, label: d })),
            ],
          },
        ]}
      />

      {accessRequests.length > 0 ? (
        <section className="mb-5 overflow-hidden rounded-xl border border-border bg-surface">
          <h2 className="border-b border-border px-5 py-3 text-[14px] font-medium text-fg">
            Pending offer access requests ({accessRequests.length})
          </h2>
          <div className="divide-y divide-border">
            {accessRequests.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold text-fg">
                    {r.publisherName || r.publisherEmail} → {r.offerName}
                  </p>
                  <p className="text-[11px] text-subtle">
                    {r.publisherEmail} · requested {r.createdAt.toISOString().slice(0, 10)}
                    {r.note ? ` · “${r.note}”` : ""}
                  </p>
                </div>
                {canWrite ? (
                  <div className="flex gap-1.5">
                    <form action={offerAccessReviewFormAction}>
                      <input type="hidden" name="requestId" value={r.id} />
                      <input type="hidden" name="status" value="APPROVED" />
                      <button className="inline-flex h-7 items-center rounded-md bg-[#067647] px-2.5 text-[11px] font-semibold text-white">Approve</button>
                    </form>
                    <form action={offerAccessReviewFormAction}>
                      <input type="hidden" name="requestId" value={r.id} />
                      <input type="hidden" name="status" value="REJECTED" />
                      <button className="inline-flex h-7 items-center rounded-md bg-[#B42318] px-2.5 text-[11px] font-semibold text-white">Reject</button>
                    </form>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <OffersTable canWrite={canWrite} rows={rows} />
    </>
  );
}
