import { shortLink } from "@/server/publisher";

/** Short links resolve to the stored builder link; all tracking still happens in /r/<id>. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const link = await shortLink(code);
  if (!link) return new Response("Short link not found", { status: 404 });

  const url = new URL(`/r/${link.id}`, process.env.BETTER_AUTH_URL || process.env.APP_URL || "http://localhost:3000");
  url.searchParams.set("offer", link.offerId);
  for (const [index, value] of [link.sub1, link.sub2, link.sub3, link.sub4, link.sub5].entries()) {
    if (value) url.searchParams.set(`sub${index + 1}`, value);
  }

  return new Response(null, {
    status: 302,
    headers: { Location: url.toString(), "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
