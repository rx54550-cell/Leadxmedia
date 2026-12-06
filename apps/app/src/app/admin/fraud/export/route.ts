import { csvResponse, toCsv } from "@/lib/csv";
import { adminContext, canAdmin, recordAdminAudit } from "@/server/admin-rbac";
import { listFraudAppeals, listFraudCases, type FraudFilters } from "@/server/admin-fraud";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ctx = await adminContext();
  if (!canAdmin(ctx, "fraud.read")) return new Response("Not found", { status: 404 });

  const sp = new URL(request.url).searchParams;
  const tab = sp.get("tab") ?? "cases";
  const filters: FraudFilters = {
    q: sp.get("q") ?? "",
    status: sp.get("status") ?? "",
    band: sp.get("band") ?? "",
    min: sp.get("min") ?? "",
    publisher: sp.get("publisher") ?? "",
    offer: sp.get("offer") ?? "",
    range: sp.get("range") || "30d",
    appeal: sp.get("appeal") ?? "",
  };

  const iso = (d: Date | null | undefined) => (d ? d.toISOString() : "");
  let headers: string[] = [];
  let rows: unknown[][] = [];
  let name = "cases";

  if (tab === "appeals") {
    name = "appeals";
    headers = ["When", "Appeal", "Case", "Status", "Score", "Band", "Publisher", "Offer", "Message", "Resolution", "Resolved by", "Resolved at"];
    rows = (await listFraudAppeals(filters, 0, 5000)).rows.map((r) => [
      iso(r.createdAt),
      r.id,
      r.caseId,
      r.status,
      r.score,
      r.band,
      r.publisherEmail,
      r.offerName ?? "",
      r.message,
      r.resolutionNote ?? "",
      r.resolvedBy ?? "",
      iso(r.resolvedAt),
    ]);
  } else {
    name = tab === "queue" ? "review-queue" : "cases";
    headers = ["When", "Case", "Status", "Band", "Score", "Publisher", "Offer", "Layers", "Primary reason", "Decision", "Decided by", "Decided at"];
    rows = (
      await listFraudCases(
        { ...filters, status: tab === "queue" ? "HOLD" : filters.status },
        0,
        5000,
      )
    ).rows.map((r) => [
      iso(r.createdAt),
      r.id,
      r.status,
      r.band,
      r.score,
      r.publisherEmail,
      r.offerName ?? "",
      r.signals.map((s) => `${s.label} (+${s.points})`).join("; "),
      r.primaryReason,
      r.decisionReason ?? "",
      r.decidedBy ?? "",
      "",
    ]);
  }

  await recordAdminAudit({
    actorId: ctx.user.id,
    actorEmail: ctx.user.email,
    action: "export.csv",
    targetType: "fraud",
    detail: { tab: name, count: rows.length, filters: Object.fromEntries(sp) },
  });

  return csvResponse(`fraud-${name}-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(headers, rows));
}
