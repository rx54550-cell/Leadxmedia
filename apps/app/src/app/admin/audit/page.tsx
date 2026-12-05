import type { Metadata } from "next";
import { PageHeader } from "@/components/page";
import { requireAdminPermission } from "@/server/admin-rbac";
import { auditFacets, listAuditLog } from "@/server/admin-audit";
import { AdminToolbar } from "../_components/toolbar";

export const metadata: Metadata = { title: "Audit log · Admin" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const head = "border-b border-border px-3 py-2.5 text-[10px] font-semibold tracking-[0.06em] text-subtle uppercase";

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminPermission("audit.read");
  const sp = await searchParams;
  const filters = {
    q: first(sp.q),
    action: first(sp.action),
    targetType: first(sp.targetType),
    from: first(sp.from),
    to: first(sp.to),
  };
  const [rows, facets] = await Promise.all([listAuditLog(filters), auditFacets()]);
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Audit log"
        description="Every privileged change in the admin console, newest first. Append-only: rows are never edited or deleted."
      />
      <AdminToolbar
        action="/admin/audit"
        q={filters.q}
        searchPlaceholder="Actor email, action or target id…"
        exportHref={`/admin/audit/export${qs ? `?${qs}` : ""}`}
        filters={[
          {
            name: "action",
            label: "Action",
            value: filters.action,
            options: [{ value: "", label: "All actions" }, ...facets.actions.map((a) => ({ value: a, label: a }))],
          },
          {
            name: "targetType",
            label: "Target",
            value: filters.targetType,
            options: [{ value: "", label: "All targets" }, ...facets.targetTypes.map((t) => ({ value: t, label: t }))],
          },
        ]}
        extra={
          <>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted">From</span>
              <input type="date" name="from" defaultValue={filters.from} className="h-9 rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted">To</span>
              <input type="date" name="to" defaultValue={filters.to} className="h-9 rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none" />
            </label>
          </>
        }
      />

      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left">
            <thead>
              <tr className="border-b border-border bg-surface-2">
                {["When", "Actor", "Action", "Target", "Detail", "IP"].map((h) => (
                  <th key={h} className={head}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-[12px] text-subtle">No audit entries match these filters.</td></tr>
              ) : null}
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border align-top last:border-b-0">
                  <td className="whitespace-nowrap px-3 py-2.5 text-[11px] text-muted">{r.createdAt.toISOString().slice(0, 19).replace("T", " ")}</td>
                  <td className="px-3 py-2.5 text-[11px] text-muted">{r.actorEmail || "—"}</td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-fg">{r.action}</td>
                  <td className="px-3 py-2.5 text-[11px] text-muted">
                    {r.targetType || "—"}
                    {r.targetId ? <span className="block font-mono text-[10px] text-subtle">{r.targetId}</span> : null}
                  </td>
                  <td className="max-w-[420px] px-3 py-2.5 text-[11px] text-subtle">
                    <span className="break-all">{JSON.stringify(r.detail)}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-[11px] text-subtle">{r.ip || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
