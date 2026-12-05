import type { Metadata } from "next";
import { PageHeader } from "@/components/page";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import { advertiserFacets, listAdvertisers } from "@/server/admin-advertisers";
import { AdminToolbar } from "../_components/toolbar";
import { AdvertisersTable } from "./table";

export const metadata: Metadata = { title: "Advertisers · Admin" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AdminAdvertisersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireAdminPermission("advertiser.read");
  const sp = await searchParams;
  const filters = {
    q: first(sp.q),
    status: first(sp.status),
    geo: first(sp.geo),
    billing: first(sp.billing),
    manager: first(sp.manager),
  };
  const [rows, facets] = await Promise.all([listAdvertisers(filters), advertiserFacets()]);
  const managerMap = new Map(facets.managers.map((m) => [m.id, m.label]));
  const qs = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v) as [string, string][],
  ).toString();

  return (
    <>
      <PageHeader
        title="Advertisers"
        description="Verify the website, approve the account, assign a manager and keep KYC on file. Only approved advertisers can submit offers."
      />
      <AdminToolbar
        action="/admin/advertisers"
        q={filters.q}
        searchPlaceholder="Company, email, domain…"
        exportHref={`/admin/advertisers/export${qs ? `?${qs}` : ""}`}
        filters={[
          {
            name: "status",
            label: "Status",
            value: filters.status,
            options: [
              { value: "", label: "All statuses" },
              { value: "pending", label: "Pending approval" },
              { value: "approved", label: "Approved" },
              { value: "rejected", label: "Rejected" },
              { value: "ACTIVE", label: "Account active" },
              { value: "SUSPENDED", label: "Suspended" },
              { value: "BANNED", label: "Banned" },
              { value: "BLACKLISTED", label: "Blacklisted" },
            ],
          },
          {
            name: "geo",
            label: "GEO",
            value: filters.geo,
            options: [{ value: "", label: "All GEOs" }, ...facets.countries.map((c) => ({ value: c, label: c }))],
          },
          {
            name: "billing",
            label: "Billing",
            value: filters.billing,
            options: [
              { value: "", label: "All billing" },
              { value: "PREPAID", label: "Prepaid" },
              { value: "POSTPAID", label: "Postpaid" },
            ],
          },
          {
            name: "manager",
            label: "Manager",
            value: filters.manager,
            options: [{ value: "", label: "All managers" }, ...facets.managers.map((m) => ({ value: m.id, label: m.label }))],
          },
        ]}
      />
      <AdvertisersTable
        canWrite={canAdmin(ctx, "advertiser.write")}
        managerMap={Object.fromEntries(managerMap)}
        rows={rows.map((r) => ({
          userId: r.userId,
          companyName: r.companyName,
          website: r.website,
          domain: r.domain,
          email: r.email,
          name: r.name ?? "",
          country: r.country,
          phone: r.phone,
          skype: r.skype,
          telegram: r.telegram,
          balance: r.balance,
          escrow: r.escrow,
          billingType: r.billingType,
          creditLimit: r.creditLimit,
          managerId: r.managerId ?? "",
          accountStatus: r.status,
          kycStatus: r.kycStatus,
          signupDate: r.createdAt.toISOString(),
          approval: r.approval,
          reason: r.approvalReason,
        }))}
      />
    </>
  );
}
