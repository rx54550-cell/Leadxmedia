import { getSession } from "@/server/auth";
import { reportCsv } from "@/server/publisher";

/** Authenticated CSV export of the same SQL aggregates the dashboard shows. */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const url = new URL(req.url);
  const csv = await reportCsv(session.user.id, {
    period: url.searchParams.get("period"),
    timezone: url.searchParams.get("timezone"),
    from: url.searchParams.get("from"),
    to: url.searchParams.get("to"),
    group: url.searchParams.get("group"),
    geo: url.searchParams.get("geo"),
    device: url.searchParams.get("device"),
  });

  return new Response(csv || "no rows", {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="leadxmedia-report-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
