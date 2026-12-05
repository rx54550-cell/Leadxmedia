import { adminContext, canAdmin, recordAdminAudit } from "@/server/admin-rbac";
import { listAuditLog } from "@/server/admin-audit";
import { csvResponse, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await adminContext();
  if (!canAdmin(ctx, "audit.read")) return new Response("Not found", { status: 404 });
  const sp = new URL(request.url).searchParams;
  const rows = await listAuditLog({
    q: sp.get("q") ?? "",
    action: sp.get("action") ?? "",
    targetType: sp.get("targetType") ?? "",
    from: sp.get("from") ?? "",
    to: sp.get("to") ?? "",
  });
  await recordAdminAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "export.csv",
    targetType: "audit",
    detail: { count: rows.length, filters: Object.fromEntries(sp) },
  });
  const csv = toCsv(
    ["When", "Actor email", "Actor id", "Action", "Target type", "Target id", "Detail", "IP"],
    rows.map((r) => [
      r.createdAt.toISOString(),
      r.actorEmail,
      r.actorId ?? "",
      r.action,
      r.targetType,
      r.targetId,
      JSON.stringify(r.detail),
      r.ip ?? "",
    ]),
  );
  return csvResponse(`audit-log-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
