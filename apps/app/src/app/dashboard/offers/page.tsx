import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Flag,
  Coins,
  QrCode,
  ShieldAlert,
  Sparkles,
  Star,
  TrendUp,
} from "@leadxmedia/ui/icons";
import { appUrl } from "@/lib/app-url";
import { int, usd } from "@/lib/network-format";
import { getSession } from "@/server/auth";
import {
  OFFER_TABS,
  browseOffers,
  listLandingPages,
  offerFacets,
  offerTab,
  publisherLink,
  trackingUrlFor,
  type BrowserOffer,
  type OfferTab,
} from "@/server/publisher";
import { CopyLogButton } from "@/components/dashboard/copy-log-button";
import { createLinkAction, toggleBookmarkAction } from "../sniper-actions";

export const metadata: Metadata = { title: "Offers" };
export const dynamic = "force-dynamic";

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

const TAB_LABEL: Record<OfferTab, string> = {
  top: "Top",
  trending: "Trending",
  new: "New",
  bookmarked: "Bookmarked",
  approved: "Approved",
};
const TAB_ICON: Record<OfferTab, typeof Star> = {
  top: Star,
  trending: TrendUp,
  new: Sparkles,
  bookmarked: Flag,
  approved: BadgeCheck,
};

const inputClass =
  "h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[12px] text-[#0F172A] outline-none focus:border-[#2563EB]";
const labelClass = "text-[10px] font-semibold tracking-[0.06em] text-[#64748B] uppercase";
const primaryClass =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1D4ED8]";
const secondaryClass =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1E293B]";
const tertiaryClass =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 text-[12px] font-semibold text-[#475569] hover:bg-[#F8FAFC]";

function OfferCard({ offer, tab }: { offer: BrowserOffer; tab: OfferTab }) {
  return (
    <div className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-4 transition-colors hover:border-[#CBD5E1]">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[11px] font-bold text-[#2563EB]">
          {offer.country}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-[#0F172A]">{offer.name}</p>
          <p className="truncate text-[11px] text-[#64748B]">{offer.advertiserName}</p>
        </div>
        <form action={toggleBookmarkAction}>
          <input type="hidden" name="offerId" value={offer.id} />
          <input type="hidden" name="tab" value={tab} />
          <button
            type="submit"
            aria-label={offer.bookmarked ? "Remove bookmark" : "Bookmark offer"}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ring-1 ${
              offer.bookmarked ? "bg-[#FEF3C7] text-[#B45309] ring-[#FDE68A]" : "bg-white text-[#94A3B8] ring-[#E2E8F0]"
            }`}
          >
            <Flag size={13} weight={offer.bookmarked ? "fill" : "regular"} aria-hidden />
          </button>
        </form>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
        <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[#475569]">{offer.device}</span>
        <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[#475569]">{offer.type}</span>
        <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[#475569]">{offer.category}</span>
        {offer.isTop ? <span className="rounded-md bg-[#EFF6FF] px-1.5 py-0.5 text-[#2563EB]">Top</span> : null}
        {offer.isTrending ? <span className="rounded-md bg-[#FEF3C7] px-1.5 py-0.5 text-[#92400E]">Trending</span> : null}
      </div>

      <p className="mt-2 line-clamp-2 text-[11px] leading-4 text-[#64748B]">
        {offer.description || "No description in the offer record."}
      </p>

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-[#F1F5F9] pt-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.06em] text-[#94A3B8]">Payout</p>
          <p className="text-[17px] font-semibold tabular-nums text-[#166534]">{usd(Number(offer.payout))}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-[0.06em] text-[#94A3B8]">Cap</p>
          <p className="text-[12px] font-semibold tabular-nums text-[#475569]">{offer.cap ? int(offer.cap) : "Uncapped"}</p>
        </div>
        <Link
          href={`/dashboard/offers?tab=${tab}&offer=${offer.id}#builder`}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-[11px] font-semibold text-[#475569] hover:border-[#2563EB] hover:text-[#2563EB]"
        >
          Use <ArrowRight size={12} aria-hidden />
        </Link>
      </div>
    </div>
  );
}

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (!session) redirect("/login?next=%2Fdashboard%2Foffers");

  const sp = await searchParams;
  const tab = offerTab(one(sp.tab));
  const geo = one(sp.geo).toUpperCase();
  const device = one(sp.device);
  const category = one(sp.category);
  const type = one(sp.type);
  const minPayout = one(sp.minPayout);
  const maxPayout = one(sp.maxPayout);
  const preselect = one(sp.offer);
  const created = one(sp.created);
  const error = one(sp.error);

  let offers: BrowserOffer[] = [];
  let facets: Awaited<ReturnType<typeof offerFacets>> | null = null;
  let landing: Awaited<ReturnType<typeof listLandingPages>> = [];
  let loadError = "";
  let generated: Awaited<ReturnType<typeof publisherLink>> = null;
  try {
    [offers, facets, landing] = await Promise.all([
      browseOffers(session.user.id, { tab, geo, device, category, type, minPayout, maxPayout }),
      offerFacets(),
      listLandingPages(session.user.id),
    ]);
    if (created) generated = await publisherLink(created);
  } catch (cause) {
    console.error("[offers] load failed", cause);
    loadError = "Could not load offers from the database. Please retry.";
  }

  // Error state: one message, one real retry. No fake zeros for a failed query.
  if (loadError) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center">
        <div className="w-full max-w-sm rounded-2xl border border-[#FCA5A5] bg-white p-6 text-center shadow-sm">
          <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FEE2E2] text-[#991B1B]">
            <ShieldAlert size={20} aria-hidden />
          </span>
          <h1 className="mt-3 text-[17px] font-semibold text-[#0F172A]">Could not load offers</h1>
          <p className="mt-1 text-[12px] text-[#64748B]">The database request failed. Your data is unchanged.</p>
          <form action="/dashboard/offers" method="get" className="mt-4">
            <button type="submit" className={secondaryClass}>
              Retry
            </button>
          </form>
        </div>
      </div>
    );
  }

  const generatedUrl = generated ? trackingUrlFor(generated.link) : "";
  const generatedShort = generated ? `${appUrl()}/s/${generated.link.shortCode}` : "";
  const generatedQr = generatedUrl ? `${appUrl()}/api/qr?url=${encodeURIComponent(generatedShort || generatedUrl)}` : "";

  const filtersApplied = Boolean(geo || device || category || type || minPayout || maxPayout);
  const filterHref = (patch: Record<string, string>) => {
    const q = new URLSearchParams({ tab, ...(geo ? { geo } : {}), ...(device ? { device } : {}), ...(category ? { category } : {}), ...(type ? { type } : {}), ...(minPayout ? { minPayout } : {}), ...(maxPayout ? { maxPayout } : {}), ...patch });
    return `/dashboard/offers?${q.toString()}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#0F172A]">Offers</h1>
          <p className="text-[12px] text-[#64748B]">
            {int(offers.length)} offers · {TAB_LABEL[tab]} view · {filtersApplied ? "filters applied" : "all active offers"}
          </p>
        </div>
        <Link href={filterHref({ tab: "bookmarked" })} className={tertiaryClass}>
          <Flag size={14} aria-hidden /> My bookmarks
        </Link>
      </div>

      {error ? <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[12px] text-[#991B1B]">{error}</div> : null}

      {generated ? (
        <section id="generated" className="rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <BadgeCheck size={16} className="text-[#166534]" aria-hidden />
            <h2 className="text-[14px] font-semibold text-[#166534]">Tracking link saved</h2>
            <span className="ml-auto text-[11px] text-[#166534]">Offer: {generated.offer.name}</span>
          </div>
          <div className="mt-3 grid gap-2">
            <div className="rounded-lg bg-white p-2.5 ring-1 ring-[#BBF7D0]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">Generated link</p>
              <p className="mt-1 break-all font-mono text-[11px] text-[#0F172A]">{generatedUrl}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <CopyLogButton value={generatedUrl} linkId={generated.link.id} kind="tracking" label="Copy link" />
                <a href={generatedUrl} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-lg bg-[#0F172A] px-2.5 text-[11px] font-semibold text-white">
                  Open
                </a>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg bg-white p-2.5 ring-1 ring-[#BBF7D0]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">Short link</p>
                <p className="mt-1 break-all font-mono text-[11px] text-[#0F172A]">{generatedShort}</p>
                <div className="mt-2">
                  <CopyLogButton value={generatedShort} linkId={generated.link.id} kind="short" label="Copy short" />
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-white p-2.5 ring-1 ring-[#BBF7D0]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={generatedQr} alt="QR code for the generated tracking link" width={72} height={72} className="h-[72px] w-[72px] rounded-md" />
                <div>
                  <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                    <QrCode size={12} aria-hidden /> QR code
                  </p>
                  <p className="mt-1 text-[11px] text-[#64748B]">Scans to the same short link.</p>
                  <a href={`${generatedQr}&download=1`} className="mt-1 inline-flex text-[11px] font-semibold text-[#2563EB]">
                    Download SVG
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] p-4">
          <div>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">Browse offers</h2>
            <p className="text-[11px] text-[#64748B]">
              {int(offers.length)} matching · tab and filters change the SQL query
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {OFFER_TABS.map((value) => {
              const Icon = TAB_ICON[value];
              const active = tab === value;
              return (
                <Link key={value} href={filterHref({ tab: value })} className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold ${active ? "bg-[#2563EB] text-white" : "bg-white text-[#475569] ring-1 ring-[#E2E8F0] hover:bg-[#F8FAFC]"}`}>
                  <Icon size={13} aria-hidden /> {TAB_LABEL[value]}
                </Link>
              );
            })}
          </div>
        </div>

        <form method="get" action="/dashboard/offers" className="grid gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2 lg:grid-cols-7">
          <input type="hidden" name="tab" value={tab} />
          <label className="flex flex-col gap-1">
            <span className={labelClass}>GEO</span>
            <select name="geo" defaultValue={geo} className={inputClass}>
              <option value="">All GEOs</option>
              {(facets?.countries ?? []).map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Device</span>
            <select name="device" defaultValue={device} className={inputClass}>
              <option value="">All devices</option>
              {(facets?.devices ?? []).map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Category</span>
            <select name="category" defaultValue={category} className={inputClass}>
              <option value="">All categories</option>
              {(facets?.categories ?? []).map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Conversion type</span>
            <select name="type" defaultValue={type} className={inputClass}>
              <option value="">All types</option>
              {(facets?.types ?? []).map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Min payout</span>
            <input type="number" step="0.01" min="0" name="minPayout" defaultValue={minPayout} placeholder={facets ? String(facets.payout.min) : "0"} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Max payout</span>
            <input type="number" step="0.01" min="0" name="maxPayout" defaultValue={maxPayout} placeholder={facets ? String(facets.payout.max) : "0"} className={inputClass} />
          </label>
          <div className="flex items-end gap-1.5">
            <button type="submit" className={`${secondaryClass} flex-1`}>Filter</button>
            <Link href="/dashboard/offers" className={tertiaryClass}>Reset</Link>
          </div>
        </form>

        {offers.length ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((offer) => <OfferCard key={offer.id} offer={offer} tab={tab} />)}
          </div>
        ) : (
          <div className="p-4">
            <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-10 text-center">
              <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
                <Flag size={20} aria-hidden />
              </span>
              <p className="mt-3 text-[13px] font-semibold text-[#0F172A]">No offers match these filters.</p>
              <p className="mt-1 text-[11px] text-[#64748B]">Active offers are still in the database. Reset to see all of them.</p>
              <Link href="/dashboard/offers" className={`${primaryClass} mt-3`}>
                Reset filters <ArrowRight size={14} aria-hidden />
              </Link>
            </div>
          </div>
        )}
      </section>

      <section id="builder" className="rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
        <div className="border-b border-[#E2E8F0] p-4">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#0F172A]"><Coins size={15} aria-hidden /> Tracking link builder</h2>
          <p className="text-[11px] text-[#64748B]">Three real steps. Generate writes to publisher_links and the audit log.</p>
        </div>
        <form action={createLinkAction} className="grid gap-4 p-4 lg:grid-cols-3">
          <div className="space-y-2 rounded-lg border border-[#E2E8F0] p-3">
            <p className="text-[11px] font-bold text-[#2563EB]">STEP 1 · Offer</p>
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Choose offer</span>
              <select name="offerId" required defaultValue={preselect} className={inputClass}>
                <option value="" disabled>Select an offer</option>
                {offers.map((offer) => <option key={offer.id} value={offer.id}>{offer.name} · {offer.country} · {usd(Number(offer.payout))}</option>)}
              </select>
            </label>
            {offers.length === 0 ? (
              <p className="text-[11px] text-[#92400E]">
                No offers in this view. <Link href="/dashboard/offers" className="font-semibold text-[#2563EB]">Reset filters</Link> to choose one.
              </p>
            ) : null}
          </div>

          <div className="space-y-2 rounded-lg border border-[#E2E8F0] p-3">
            <p className="text-[11px] font-bold text-[#2563EB]">STEP 2 · Traffic</p>
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Traffic source</span>
              <select name="trafficSource" className={inputClass} defaultValue="TikTok">
                {["TikTok", "Facebook", "YouTube", "WhatsApp", "Google", "Native", "Email", "Other"].map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Creative</span>
              <input name="creative" maxLength={80} placeholder="e.g. video-01" className={inputClass} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Landing page</span>
              <select name="landingPage" className={inputClass} defaultValue="">
                <option value="">No landing page (direct)</option>
                {landing.map((page) => <option key={page.id} value={page.slug}>{page.name}</option>)}
              </select>
            </label>
          </div>

          <div className="space-y-2 rounded-lg border border-[#E2E8F0] p-3">
            <p className="text-[11px] font-bold text-[#2563EB]">STEP 3 · Sub-IDs</p>
            <div className="grid grid-cols-2 gap-1.5">
              {["sub1", "sub2", "sub3", "sub4", "sub5"].map((name) => (
                <label key={name} className="flex flex-col gap-1">
                  <span className={labelClass}>{name}</span>
                  <input name={name} maxLength={120} placeholder={name} className={inputClass} />
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 pt-1 text-[12px] font-medium text-[#475569]">
              <input type="checkbox" name="short" className="h-4 w-4 rounded border-[#CBD5E1]" /> Also generate a short link
            </label>
            <button
              type="submit"
              disabled={offers.length === 0}
              className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-[12px] font-semibold ${
                offers.length === 0
                  ? "cursor-not-allowed bg-[#E2E8F0] text-[#64748B]"
                  : "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
              }`}
            >
              {offers.length === 0 ? "Choose an offer first" : "Generate link"} <ArrowRight size={13} aria-hidden />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
