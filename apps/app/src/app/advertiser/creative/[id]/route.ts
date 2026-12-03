import { getSession } from "@/server/auth";
import { getAdvertiserCreative } from "@/server/advertiser";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });
  if (session.user.role !== "ADVERTISER" && session.user.role !== "ADMIN") {
    return new Response("Forbidden", { status: 403 });
  }
  const { id } = await params;
  const creative = await getAdvertiserCreative(session.user.id, id);
  if (!creative) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(creative.bytes), {
    headers: {
      "content-type": creative.mime,
      "content-length": String(creative.bytes.length),
      "cache-control": "private, max-age=300",
      "content-disposition": `inline; filename="${creative.filename.replaceAll('"', "")}"`,
    },
  });
}
