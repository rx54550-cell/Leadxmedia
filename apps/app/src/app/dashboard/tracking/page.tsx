import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Code2,
  Download,
  KeyRound,
  RefreshCw,
  Send,
  ShieldAlert,
  Terminal,
  Webhook,
} from "@leadxmedia/ui/icons";
import { appUrl } from "@/lib/app-url";
import { int } from "@/lib/network-format";
import { getSession } from "@/server/auth";
import {
  getPostbackLogs,
  getPublisherPostback,
  getPublisherSettings,
  getPublisherWebhook,
  getWebhookLogs,
  listApiKeys,
  revealApiKey,
} from "@/server/publisher";
import { CopyLogButton } from "@/components/dashboard/copy-log-button";
import {
  createApiKeyAction,
  revokeApiKeyAction,
  savePostbackAction,
  saveWebhookAction,
  testPostbackAction,
  toggleDailyReportAction,
} from "../sniper-actions";

export const metadata: Metadata = { title: "Tracking & API" };
export const dynamic = "force-dynamic";

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
const inputClass =
  "h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB]";
const labelClass = "text-[10px] font-semibold tracking-[0.06em] text-[#64748B] uppercase";
const primaryClass =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]";
const secondaryClass =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1E293B]";
const tertiaryClass =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-[12px] font-semibold text-[#475569] hover:bg-[#F8FAFC]";
const MACROS = ["{clickid}", "{payout}", "{status}", "{sub1}", "{offer_id}"];

const statusTone = (status: string) =>
  status === "200" || status === "accepted" || status === "succeeded"
    ? "bg-[#DCFCE7] text-[#166534]"
    : status === "failed" || status.startsWith("4") || status.startsWith("5")
      ? "bg-[#FEE2E2] text-[#991B1B]"
      : "bg-[#FEF3C7] text-[#92400E]";

export default async function TrackingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Ftracking");
  const sp = await searchParams;
  const tested = one(sp.tested);
  const error = one(sp.error);
  const postbackSaved = one(sp.postback) === "saved";
  const webhookSaved = one(sp.webhook) === "saved";
  const report = one(sp.report);
  const revoked = one(sp.revoked);

  let postback: Awaited<ReturnType<typeof getPublisherPostback>> = null;
  let logs: Awaited<ReturnType<typeof getPostbackLogs>> = [];
  let webhook: Awaited<ReturnType<typeof getPublisherWebhook>> = null;
  let webhookLogs: Awaited<ReturnType<typeof getWebhookLogs>> = [];
  let keys: Awaited<ReturnType<typeof listApiKeys>> = [];
  let settings: Awaited<ReturnType<typeof getPublisherSettings>> = null;
  let newKey: string | null = null;
  let loadError = "";
  try {
    [postback, logs, webhook, webhookLogs, keys, settings] = await Promise.all([
      getPublisherPostback(session.user.id),
      getPostbackLogs(session.user.id, 20),
      getPublisherWebhook(session.user.id),
      getWebhookLogs(session.user.id, 10),
      listApiKeys(session.user.id),
      getPublisherSettings(session.user.id),
    ]);
    if (one(sp.newKey)) newKey = await revealApiKey(session.user.id, one(sp.newKey));
  } catch (cause) {
    console.error("[tracking] load failed", cause);
    loadError = "Could not load tracking data from the database. Please retry.";
  }

  if (loadError) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <div className="w-full max-w-sm rounded-2xl border border-[#FCA5A5] bg-white p-6 text-center shadow-sm">
          <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FEE2E2] text-[#991B1B]">
            <ShieldAlert size={20} aria-hidden />
          </span>
          <h1 className="mt-3 text-[17px] font-semibold text-[#0F172A]">Could not load tracking</h1>
          <p className="mt-1 text-[12px] text-[#64748B]">The database request failed. Your data is unchanged.</p>
          <form action="/dashboard/tracking" method="get" className="mt-4">
            <button type="submit" className={secondaryClass}>
              Retry
            </button>
          </form>
        </div>
      </div>
    );
  }

  const origin = appUrl();
  const feedBase = `${origin}/api/offers`;
  const activeKeys = keys.filter((key) => !key.revokedAt).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">Tracking & API</h1>
          <p className="text-[12px] text-[#64748B]">
            {int(activeKeys)} active key{activeKeys === 1 ? "" : "s"} · {int(logs.length)} postback log{logs.length === 1 ? "" : "s"} ·{" "}
            {webhook ? "webhook connected" : "no webhook saved"}
          </p>
        </div>
        <Link href="/dashboard/offers#builder" className={tertiaryClass}>
          Get a tracking link <ArrowRight size={14} aria-hidden />
        </Link>
      </div>

      {error ? <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">{error}</div> : null}
      {postbackSaved ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">Postback URL saved to the database.</div> : null}
      {webhookSaved ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">Conversion webhook saved.</div> : null}
      {report ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">Daily email report is now {report === "on" ? "enabled" : "disabled"}.</div> : null}
      {revoked ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">API key revoked.</div> : null}
      {tested ? (
        <div className={`rounded-xl border p-3 text-[12px] ${tested === "failed" || tested.startsWith("4") || tested.startsWith("5") ? "border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]" : "border-[#86EFAC] bg-[#F0FDF4] text-[#166534]"}`}>
          Test postback sent. Response status: <strong>{tested}</strong>. The response and URL are stored in postback_logs below.
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section id="postback" className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><Webhook size={15} aria-hidden /> Global postback</h2>
          <p className="mt-0.5 text-[11px] text-[#64748B]">A real HTTP request is sent for every test. Saving and testing both write to the database.</p>
          <form action={savePostbackAction} className="mt-3 space-y-2">
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Postback URL</span>
              <input name="url" type="url" required defaultValue={postback?.url ?? ""} placeholder="https://publisher.com/postback?clickid={clickid}&payout={payout}" className={inputClass} />
            </label>
            <button type="submit" className={secondaryClass}>Save postback</button>
          </form>
          <form id="postback-test" action={testPostbackAction} className="mt-3 space-y-2 border-t border-[#F1F5F9] pt-3">
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Test destination</span>
              <input name="url" type="url" defaultValue={postback?.url ?? ""} placeholder="Leave blank to test the saved URL" className={inputClass} />
            </label>
            <button type="submit" className={primaryClass}>
              <Send size={13} aria-hidden /> Test postback
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><Terminal size={15} aria-hidden /> Macro list</h2>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Click any macro to copy it for your advertiser postback URL.</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {MACROS.map((macro) => (
              <CopyLogButton key={macro} value={macro} label={macro} />
            ))}
          </div>
          <div className="mt-3 rounded-lg bg-[#0F172A] p-3 font-mono text-[10px] leading-5 text-[#E2E8F0]">
            <p>https://publisher.com/postback?clickid=&#123;clickid&#125;</p>
            <p>&amp;payout=&#123;payout&#125;&amp;status=&#123;status&#125;</p>
            <p>&amp;sub1=&#123;sub1&#125;&amp;offer_id=&#123;offer_id&#125;</p>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] p-4">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Postback logs</h2>
            <p className="text-[11px] text-[#64748B]">{int(logs.length)} entries · last 20 · postback_logs</p>
          </div>
        </div>
        {logs.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[12px]">
              <thead className="bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                <tr>
                  <th className="px-4 py-2.5">Time</th>
                  <th className="px-4 py-2.5">ClickID</th>
                  <th className="px-4 py-2.5">URL</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Response</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-2.5 tabular-nums text-[#64748B]">{new Date(log.createdAt).toLocaleString("en-GB")}</td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-[#0F172A]">{log.clickId}</td>
                    <td className="max-w-[280px] truncate px-4 py-2.5 font-mono text-[10px] text-[#475569]">{log.url ?? String((log.rawData as Record<string, unknown>).url ?? "No URL recorded")}</td>
                    <td className="px-4 py-2.5"><span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${statusTone(log.status)}`}>{log.status}</span></td>
                    <td className="max-w-[220px] truncate px-4 py-2.5 font-mono text-[10px] text-[#64748B]">{log.responseBody || "No response body"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-10 text-center">
              <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
                <Send size={20} aria-hidden />
              </span>
              <p className="mt-3 text-[13px] font-semibold text-[#0F172A]">No postback logs yet.</p>
              <p className="mt-1 text-[11px] text-[#64748B]">Send a real test request and the status plus response will appear here.</p>
              <a href="#postback-test" className={`${primaryClass} mt-3`}>
                Test your postback <ArrowRight size={14} aria-hidden />
              </a>
            </div>
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><Download size={15} aria-hidden /> Offer API</h2>
          <p className="mt-0.5 text-[11px] text-[#64748B]">Real active offers from cpa_offer. Downloads are served by /api/offers.</p>
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {(["json", "xml", "csv"] as const).map((format) => (
              <a key={format} href={`${feedBase}?format=${format}`} className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#0F172A] text-[11px] font-semibold text-white hover:bg-[#1E293B]">
                {format.toUpperCase()}
              </a>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px] text-[#64748B]">
            <Code2 size={12} aria-hidden /> Add <code className="rounded bg-[#F1F5F9] px-1 font-mono">&amp;key=YOUR_KEY</code> to authenticate a key.
          </div>

          <div className="mt-4 border-t border-[#F1F5F9] pt-3">
            <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-[#0F172A]"><KeyRound size={13} aria-hidden /> API keys</h3>
            <form id="api-key-form" action={createApiKeyAction} className="mt-2 flex gap-1.5">
              <input name="name" placeholder="Feed key" className={inputClass} />
              <button type="submit" className="inline-flex h-9 shrink-0 items-center rounded-lg bg-[#2563EB] px-3 text-[11px] font-semibold text-white hover:bg-[#1D4ED8]">Generate</button>
            </form>
            {newKey ? (
              <div className="mt-2 rounded-lg border border-[#86EFAC] bg-[#F0FDF4] p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#166534]">New key, shown once</p>
                <p className="mt-1 break-all font-mono text-[10px] text-[#0F172A]">{newKey}</p>
                <div className="mt-1.5"><CopyLogButton value={newKey} label="Copy key" /></div>
              </div>
            ) : null}
            <ul className="mt-2 divide-y divide-[#F1F5F9]">
              {keys.map((key) => (
                <li key={key.id} className="flex items-center gap-2 py-2 text-[11px]">
                  <span className="font-mono text-[#0F172A]">{key.prefix}…</span>
                  <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${key.revokedAt ? "bg-[#FEE2E2] text-[#991B1B]" : "bg-[#DCFCE7] text-[#166534]"}`}>{key.revokedAt ? "Revoked" : "Active"}</span>
                  <span className="ml-auto truncate text-[#94A3B8]">{key.name}</span>
                  {key.revokedAt ? null : (
                    <form action={revokeApiKeyAction}>
                      <input type="hidden" name="id" value={key.id} />
                      <button type="submit" className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-[#991B1B] hover:bg-[#FEF2F2]">Revoke</button>
                    </form>
                  )}
                </li>
              ))}
              {keys.length === 0 ? (
                <li className="rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-3 py-4 text-center">
                  <p className="text-[11px] font-semibold text-[#0F172A]">No API keys yet.</p>
                  <p className="mt-0.5 text-[10px] text-[#64748B]">Generate one above, then add it to the feed URL.</p>
                  <a href="#api-key-form" className="mt-1.5 inline-flex text-[10px] font-semibold text-[#2563EB] hover:underline">Generate a key</a>
                </li>
              ) : null}
            </ul>
          </div>
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><RefreshCw size={15} aria-hidden /> Conversion webhook</h2>
            <p className="mt-0.5 text-[11px] text-[#64748B]">On every new conversion the server POSTs the payload and stores the response below.</p>
            <form id="webhook-form" action={saveWebhookAction} className="mt-3 space-y-2">
              <input name="url" type="url" required defaultValue={webhook?.url ?? ""} placeholder="https://your-server.com/hooks/leadxmedia" className={inputClass} />
              <button type="submit" className={secondaryClass}>Save webhook</button>
            </form>
            {webhookLogs.length ? (
              <ul className="mt-3 divide-y divide-[#F1F5F9]">
                {webhookLogs.map((log) => (
                  <li key={log.id} className="flex items-center gap-2 py-1.5 text-[11px]">
                    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${statusTone(log.status)}`}>{log.status}</span>
                    <span className="text-[#475569]">{log.event}</span>
                    <span className="ml-auto text-[10px] tabular-nums text-[#94A3B8]">{new Date(log.createdAt).toLocaleTimeString("en-GB")}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-3 rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-3 py-4 text-center">
                <p className="text-[11px] font-semibold text-[#0F172A]">{webhook ? "No deliveries yet." : "No webhook saved yet."}</p>
                <p className="mt-0.5 text-[10px] text-[#64748B]">
                  {webhook ? "A conversion on your tracking link will be delivered here." : "Save a destination URL to receive conversion payloads."}
                </p>
                {webhook ? (
                  <Link href="/dashboard/offers#builder" className="mt-1.5 inline-flex text-[10px] font-semibold text-[#2563EB] hover:underline">Get a tracking link</Link>
                ) : (
                  <a href="#webhook-form" className="mt-1.5 inline-flex text-[10px] font-semibold text-[#2563EB] hover:underline">Save a webhook</a>
                )}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Scheduled report</h2>
            <p className="mt-0.5 text-[11px] text-[#64748B]">Daily email report preference is saved in publisher_settings.</p>
            <form action={toggleDailyReportAction} className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] px-3 py-2.5">
              <div>
                <p className="text-[12px] font-semibold text-[#0F172A]">Daily email report</p>
                <p className="text-[10px] text-[#64748B]">{settings?.dailyReport ? "Enabled" : "Disabled"}</p>
              </div>
              <button
                type="submit"
                className={
                  settings?.dailyReport
                    ? "inline-flex h-8 items-center rounded-lg border border-[#E2E8F0] bg-white px-3 text-[11px] font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                    : "inline-flex h-8 items-center rounded-lg bg-[#0F172A] px-3 text-[11px] font-semibold text-white hover:bg-[#1E293B]"
                }
              >
                {settings?.dailyReport ? "Turn off" : "Turn on"}
              </button>
            </form>
          </section>
        </div>
      </div>

      <p className="text-[11px] text-[#94A3B8]">
        Need a postback URL to test? Use <Link href="/dashboard/offers" className="font-semibold text-[#2563EB]">Offers</Link> to generate a link, then send a conversion to it. <ArrowRight size={11} className="inline" aria-hidden />
      </p>
    </div>
  );
}
