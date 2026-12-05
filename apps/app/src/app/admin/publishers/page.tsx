import type { Metadata } from "next";
import { PageHeader } from "@/components/page";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import { listPublishers, publisherFacets } from "@/server/admin-publishers";
import { AdminToolbar } from "../_components/toolbar";
import { PublishersTable } from "./table";

export const metadata: Metadata = { title: "Publishers · Admin" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AdminPublishersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireAdminPermission("publisher.read");
  const sp = await searchParams;
  const filters = {
    q: first(sp.q),
    status: first(sp.status),
    group: first(sp.group),
    geo: first(sp.geo),
    traffic: first(sp.traffic),
    manager: first(sp.manager),
  };
  const [rows, facets] = await Promise.all([listPublishers(filters), publisherFacets()]);
  const managerMap = new Map(facets.managers.map((m) => [m.id, m.label]));
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <>
      <PageHeader
        title="Publishers"
        description="Approve traffic partners, set groups and risk, hold payouts and keep KYC on file. Custom payouts override the offer default."
      />
      <AdminToolbar
        action="/admin/publishers"
        q={filters.q}
        searchPlaceholder="Email, name, company, Telegram…"
        exportHref={`/admin/publishers/export${qs ? `?${qs}` : ""}`}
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
            name: "group",
            label: "Group",
            value: filters.group,
            options: [
              { value: "", label: "All groups" },
              { value: "NEW", label: "New" },
              { value: "TRUSTED", label: "Trusted" },
              { value: "VIP", label: "VIP" },
              { value: "RISKY", label: "Risky" },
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
            name: "traffic",
            label: "Traffic",
            value: filters.traffic,
            options: [{ value: "", label: "All sources" }, ...facets.traffic.map((t) => ({ value: t, label: t }))],
          },
          {
            name: "manager",
            label: "Manager",
            value: filters.manager,
            options: [{ value: "", label: "All managers" }, ...facets.managers.map((m) => ({ value: m.id, label: m.label }))],
          },
        ]}
      />
      <PublishersTable
        canWrite={canAdmin(ctx, "publisher.write")}
        managerMap={Object.fromEntries(managerMap)}
        rows={rows.map((r) => ({
          userId: r.userId,
          companyName: r.companyName,
          email: r.email,
          name: r.name ?? "",
          country: r.country,
          primaryGeo: r.primaryGeo,
          vertical: r.vertical,
          trafficSource: r.trafficSource,
          group: r.group,
          riskScore: r.riskScore,
          status: r.status,
          approvalStatus: r.approvalStatus,
          approvalReason: r.approvalReason,
          managerId: r.managerId ?? "",
          kycStatus: r.kycStatus,
          holdPayout: r.holdPayout,
          signupAt: r.signupAt.toISOString(),
          balance: r.balance,
          totalEarned: r.totalEarned,
        }))}
      />
    </>
  );
}
