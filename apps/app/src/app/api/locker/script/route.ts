import { appUrl } from "@/lib/app-url";
import { getLocker } from "@/server/publisher";

/**
 * Real embed script. It injects a full-screen iframe pointing at /locker/<id>, so the same
 * DB-backed locker UI is used on any publisher page.
 */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const locker = id ? await getLocker(id) : null;
  if (!locker) return new Response("/* locker not found */", { status: 404, headers: { "content-type": "application/javascript" } });

  const target = `${appUrl()}/locker/${locker.id}`;
  const script = `(function(){if(window.__lxmLocker)return;window.__lxmLocker=true;var w=document.createElement("div");w.style.cssText="position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,.85);display:flex;align-items:center;justify-content:center;padding:16px";var f=document.createElement("iframe");f.src=${JSON.stringify(target)};f.style.cssText="width:100%;max-width:520px;height:640px;max-height:92vh;border:0;border-radius:16px;background:#fff";f.allow="clipboard-write";w.appendChild(f);document.body.appendChild(w);})();`;

  return new Response(script, {
    headers: {
      "content-type": "application/javascript; charset=utf-8",
      "cache-control": "public, max-age=60",
    },
  });
}
