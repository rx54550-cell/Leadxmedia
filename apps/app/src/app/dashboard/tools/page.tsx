import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Code2,
  ExternalLink,
  Globe,
  DotMatrix,
  Layers,
  ShieldCheck,
  Play,
  Sparkles,
} from "@leadxmedia/ui/icons";
import { int, usd } from "@/lib/network-format";
import { getSession } from "@/server/auth";
import type { LockerType } from "@leadxmedia/db";
import {
  activeOffers,
  listLandingPages,
  listLockers,
  listSmartLinks,
  lockerEmbed,
  lockerLink,
} from "@/server/publisher";
import { CopyLogButton } from "@/components/dashboard/copy-log-button";
import { appUrl } from "@/lib/app-url";
import { createLockerAction, createSmartLinkAction } from "../sniper-actions";

export const metadata: Metadata = { title: "Monetization tools" };
export const dynamic = "force-dynamic";

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

const TYPES: { value: LockerType; label: string; hint: string; icon: typeof ShieldCheck }[] = [
  { value: "content", label: "Content Locker", hint: "Unlock content after 1 offer", icon: ShieldCheck },
  { value: "url", label: "URL Locker", hint: "Redirect to a locked URL", icon: ExternalLink },
  { value: "file", label: "File Locker", hint: "Lock a download / file URL", icon: Layers },
  { value: "video", label: "Video Locker", hint: "Gate a video with an overlay", icon: Play },
  { value: "offer_wall", label: "Offer Wall", hint: "Points per $1, live offers", icon: DotMatrix },
];

const inputClass =
  "h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB]";
const labelClass = "text-[10px] font-semibold tracking-[0.06em] text-[#64748B] uppercase";
const cardClass = "rounded-xl border border-[#E2E8F0] bg-white p-4";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export default async function ToolsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Ftools");
  const sp = await searchParams;
  const typeParam = one(sp.type) as LockerType;
  const type: LockerType = TYPES.some((entry) => entry.value === typeParam) ? typeParam : "content";
  const error = one(sp.error);
  const created = one(sp.created);
  const smartCreated = one(sp.smart);

  let lockers: Awaited<ReturnType<typeof listLockers>> = [];
  let landing: Awaited<ReturnType<typeof listLandingPages>> = [];
  let smartLinks: Awaited<ReturnType<typeof listSmartLinks>> = [];
  let offers: Awaited<ReturnType<typeof activeOffers>> = [];
  let loadError = "";
  try {
    [lockers, landing, smartLinks, offers] = await Promise.all([
      listLockers(session.user.id),
      listLandingPages(session.user.id),
      listSmartLinks(session.user.id),
      activeOffers(),
    ]);
  } catch (cause) {
    console.error("[tools] load failed", cause);
    loadError = "Could not load monetization tools from the database. Please retry.";
  }

  const origin = appUrl();
  const offerWallLocker = lockers.find((locker) => locker.type === "offer_wall" && locker.id === created) ?? lockers.find((locker) => locker.type === "offer_wall");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">Monetization tools</h1>
        <p className="text-[12px] text-[#64748B]">Content lockers, URL/file/video lockers, offer walls, SmartLinks and landing pages — all stored in the database.</p>
      </div>

      {error ? <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">{error}</div> : null}
      {loadError ? <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">{loadError}</div> : null}
      {created ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">Locker saved. Its JS code and preview link are below.</div> : null}
      {smartCreated ? <div className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-3 text-[12px] text-[#166534]">SmartLink saved. Test BD and US routing below.</div> : null}

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-1.5">
          {TYPES.map((entry) => {
            const Icon = entry.icon;
            const active = entry.value === type;
            return (
              <Link
                key={entry.value}
                href={`/dashboard/tools?type=${entry.value}`}
                className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left ${active ? "border-[#2563EB] bg-[#EFF6FF]" : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"}`}
              >
                <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${active ? "bg-[#2563EB] text-white" : "bg-[#F1F5F9] text-[#475569]"}`}>
                  <Icon size={15} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12px] font-semibold text-[#0F172A]">{entry.label}</span>
                  <span className="block truncate text-[10px] text-[#64748B]">{entry.hint}</span>
                </span>
              </Link>
            );
          })}
          <div className="mt-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <p className="text-[11px] font-semibold text-[#0F172A]">SmartLink</p>
            <p className="mt-0.5 text-[10px] text-[#64748B]">One link, best GEO/device offer from DB.</p>
            <form action={createSmartLinkAction} className="mt-2 space-y-1.5">
              <input name="name" placeholder="My SmartLink" className={inputClass} />
              <button type="submit" className="inline-flex h-8 w-full items-center justify-center gap-1 rounded-lg bg-[#0F172A] text-[11px] font-semibold text-white">
                <Sparkles size={12} aria-hidden /> Get SmartLink
              </button>
            </form>
          </div>
        </aside>

        <div className="space-y-4">
          <form action={createLockerAction} className={`${cardClass} space-y-3`}>
            <input type="hidden" name="type" value={type} />
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15px] font-semibold text-[#0F172A]">{TYPES.find((entry) => entry.value === type)?.label}</h2>
              <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#475569]">saves to publisher_lockers</span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Name"><input name="name" required maxLength={120} placeholder="My locker" className={inputClass} /></Field>
              <Field label="Title"><input name="title" maxLength={160} placeholder="Unlock the download" className={inputClass} /></Field>
            </div>

            {type === "content" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Template">
                  <select name="template" className={inputClass} defaultValue="clean">
                    <option value="clean">Clean (dark)</option>
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                  </select>
                </Field>
                <Field label="Unlock condition">
                  <select name="unlockCondition" className={inputClass} defaultValue="Complete 1 Offer">
                    <option>Complete 1 Offer</option>
                    <option>Complete 2 Offers</option>
                    <option>Complete Any Offer</option>
                  </select>
                </Field>
              </div>
            ) : null}

            {type === "url" || type === "file" ? (
              <div className="grid gap-2 sm:grid-cols-[1fr_180px]">
                <Field label="URL to lock"><input name="lockedUrl" type="url" required placeholder="https://example.com/file.zip" className={inputClass} /></Field>
                <Field label="Unlock duration">
                  <select name="unlockDuration" className={inputClass} defaultValue="24h">
                    <option value="24h">24 hours</option>
                    <option value="720h">720 hours</option>
                    <option value="0h">Every time</option>
                  </select>
                </Field>
              </div>
            ) : null}

            {type === "video" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Video URL"><input name="videoUrl" type="url" required placeholder="https://youtube.com/watch?v=..." className={inputClass} /></Field>
                <Field label="Overlay text"><input name="overlayText" maxLength={300} placeholder="Complete an offer to watch" className={inputClass} /></Field>
              </div>
            ) : null}

            {type === "offer_wall" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Points per $1"><input name="pointsPerDollar" type="number" min="1" step="1" defaultValue={100} className={inputClass} /></Field>
              </div>
            ) : null}

            <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]">
              Create locker <ArrowRight size={13} aria-hidden />
            </button>
          </form>

          {/* Created / saved lockers */}
          <div className="grid gap-3 sm:grid-cols-2">
            {lockers.map((locker) => {
              const embed = lockerEmbed(locker.id);
              const link = lockerLink(locker.id);
              return (
                <div key={locker.id} className={cardClass}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#0F172A]">{locker.name}</p>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">{locker.type.replace("_", " ")} · {locker.unlockDuration}</p>
                    </div>
                    <span className="shrink-0 rounded-md bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#166534]">Saved</span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-[11px] text-[#64748B]">{locker.title || locker.name}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#0F172A] px-2 text-[10px] font-semibold text-white"><Play size={11} aria-hidden /> Preview</a>
                    <CopyLogButton value={embed} label="Get JS" linkId={locker.id} kind="locker_js" />
                    <CopyLogButton value={link} label="Copy link" linkId={locker.id} kind="locker_link" />
                  </div>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-[#0F172A] p-2 text-[10px] leading-4 text-[#E2E8F0]"><code>{embed}</code></pre>
                </div>
              );
            })}
            {lockers.length === 0 ? <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-[12px] text-[#64748B] sm:col-span-2">No lockers yet. Create one above — it will survive refresh.</div> : null}
          </div>

          {/* Offer wall preview */}
          {offerWallLocker ? (
            <div className={cardClass}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-[#0F172A]"><DotMatrix size={14} aria-hidden /> Offer wall preview · {offerWallLocker.name}</h3>
                <span className="text-[10px] font-semibold text-[#64748B]">{int(offerWallLocker.pointsPerDollar)} points = $1</span>
              </div>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {offers.slice(0, 6).map((offer) => (
                  <div key={offer.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] px-2.5 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-[#0F172A]">{offer.name}</p>
                      <p className="text-[10px] text-[#64748B]">{offer.country} · {offer.device}</p>
                    </div>
                    <span className="shrink-0 text-[11px] font-semibold tabular-nums text-[#166534]">
                      +{int(Number(offer.payout) * offerWallLocker.pointsPerDollar)} pts
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-[#94A3B8]">Offers are read live from cpa_offer. Points = payout × points-per-$1.</p>
            </div>
          ) : null}
        </div>
      </div>

      {/* SmartLinks */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] p-4">
          <Sparkles size={15} className="text-[#2563EB]" aria-hidden />
          <h2 className="text-[15px] font-semibold text-[#0F172A]">SmartLinks</h2>
          <span className="ml-auto text-[11px] text-[#94A3B8]">best DB offer by GEO + device</span>
        </div>
        <div className="divide-y divide-[#F1F5F9]">
          {smartLinks.map((link) => {
            const url = `${origin}/smart/${link.slug}`;
            return (
              <div key={link.id} className="flex flex-wrap items-center gap-2 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold text-[#0F172A]">{link.name}</p>
                  <p className="break-all font-mono text-[10px] text-[#64748B]">{url}</p>
                </div>
                <CopyLogButton value={url} label="Copy" linkId={link.id} kind="smartlink" />
                <a href={`${url}?geo=BD&device=Android`} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1 rounded-lg bg-white px-2 text-[10px] font-semibold text-[#166534] ring-1 ring-[#E2E8F0]"><Globe size={11} aria-hidden /> Test BD</a>
                <a href={`${url}?geo=US&device=Desktop`} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1 rounded-lg bg-white px-2 text-[10px] font-semibold text-[#2563EB] ring-1 ring-[#E2E8F0]"><Globe size={11} aria-hidden /> Test US</a>
              </div>
            );
          })}
          {smartLinks.length === 0 ? <div className="px-4 py-6 text-center text-[12px] text-[#64748B]">No SmartLinks yet. Use “Get SmartLink” on the left.</div> : null}
        </div>
      </div>

      {/* Landing pages */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white">
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] p-4">
          <Code2 size={15} className="text-[#2563EB]" aria-hidden />
          <h2 className="text-[15px] font-semibold text-[#0F172A]">Landing pages</h2>
          <span className="ml-auto text-[11px] text-[#94A3B8]">every copy link is trackable</span>
        </div>
        <div className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
          {landing.map((page) => {
            const link = `${origin}/lp/${page.slug}?p=${session.user.id}`;
            return (
              <div key={page.id} className="rounded-lg border border-[#E2E8F0] p-3">
                <p className="truncate text-[12px] font-semibold text-[#0F172A]">{page.name}</p>
                <p className="text-[10px] text-[#64748B]">/lp/{page.slug} · {page.offerId ? "offer-backed" : "external"}</p>
                <p className="mt-1 break-all font-mono text-[10px] text-[#64748B]">{link}</p>
                <div className="mt-2 flex gap-1.5">
                  <CopyLogButton value={link} label="Copy link" linkId={page.id} kind="landing_page" />
                  <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 text-[11px] font-semibold text-[#2563EB] ring-1 ring-[#E2E8F0]">Open</a>
                </div>
              </div>
            );
          })}
          {landing.length === 0 ? <div className="text-[12px] text-[#64748B] sm:col-span-3">No landing pages in the database yet.</div> : null}
        </div>
      </div>
    </div>
  );
}
