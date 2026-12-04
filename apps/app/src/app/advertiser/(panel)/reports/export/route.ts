import { getSession } from "@/server/auth";
import { getAdvertiserReport, type ReportGroup, type ReportRange } from "@/server/advertiser";
import { csvResponse, toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

const RANGES: ReportRange[] = ["today", "7d", "30d"];
const GROUPS: ReportGroup[] = ["offer", "publisher", "geo", "device"];

const COLUMNS: Record<ReportGroup, string> = {
  offer: "Offer",
  publisher: "Publisher ID",
  geo: "GEO",
  device: "Device",
};

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN") {
    return new Response("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const rangeParam = url.searchParams.get("range") ?? "7d";
  const groupParam = url.searchParams.get("group") ?? "offer";
  const range = RANGES.includes(rangeParam as ReportRange) ? (rangeParam as ReportRange) : "7d";
  const group = GROUPS.includes(groupParam as ReportGroup) ? (groupParam as ReportGroup) : "offer";

  const report = await getAdvertiserReport(session.user.id, range, group);
  const column = COLUMNS[group];
  const rows = report.rows.map((row) => ({
    [column]: row.label,
    Clicks: row.clicks,
    Leads: row.leads,
    "CR %": row.cr.toFixed(2),
    "eCPA USD": row.ecpa.toFixed(2),
    "Cost USD": row.cost.toFixed(2),
    "Fraud Score %": row.fraudScore.toFixed(2),
  }));

  const csv = toCsv(rows, [column, "Clicks", "Leads", "CR %", "eCPA USD", "Cost USD", "Fraud Score %"]);
  return csvResponse(csv, `leadxmedia-report-${group}-${range}.csv`);
}
