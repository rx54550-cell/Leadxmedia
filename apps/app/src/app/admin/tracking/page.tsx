import { Card } from "@leadxmedia/ui";
import { Activity, Coins, MousePointerClick, ShieldAlert, Target, Webhook } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import { PageHeader, Stat } from "@/components/page";
import { int, pct, usd } from "@/lib/network-format";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import {
  listClicks,
  listConversions,
  listFraudLogs,
  listPostbacks,
  TRACKING_TABS,
  trackingFacets,
  trackingSummary,
  type TrackingFilters,
  type TrackingTab,
} from "@/server/admin-tracking";
import { ActionForm } from "../_components/action-form";
import { TabNav } from "../_components/tabs";
import { AdminToolbar } from "../_components/toolbar";
import { approveConversionFormAction, rejectConversionFormAction } from "./actions";

export const metadata: Metadata = { title: "Tracking · Admin" };
export const dynamic = "force-dynamic";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const head = "border-b border-border px-3 py-2.5 text-[10px] font-semibold tracking-[0.06em] text-subtle uppercase";
const cell = "border-b border-border px-3 py-2.5 align-top text-[11px] text-muted last:border-b-0";
const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");

const TONES: Record<string, string> = {
  green: "bg-[#ECFDF3] text-[#067647]",
  amber: "bg-[#FFFAEB] text-[#B54708]",
  red: "bg-[#FEF3F2] text-[#B42318]",
  gray: "bg-[#F3F4F6] text-[#4B5563]",
  blue: "bg-[#EFF6FF] text-[#1D4ED8]",
};

function Pill({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONES[tone]}`}>{children}</span>;
}

const conversionTone = (s: string): keyof typeof TONES =>
  s === "APPROVED" ? "green" : s === "REJECTED" ? "red" : "amber";

const postbackTone = (s: string): keyof typeof TONES =>
  ["accepted", "approved", "pending"].includes(s) ? "green" : s === "duplicate" ? "amber" : "red";

const fraudTone = (r: string): keyof typeof TONES =>
  r === "bot" ? "red" : r === "duplicate" ? "amber" : r === "vpn" ? "blue" : "gray";

const TABS: { key: TrackingTab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "clicks", label: "Clicks" },
  { key: "conversions", label: "Conversions" },
  { key: "postbacks", label: "Postbacks" },
  { key: "fraud", label: "Fraud logs" },
];

const STATUS_OPTIONS: Record<TrackingTab, { value: string; label: string }[]> = {
  overview: [],
  clicks: [],
  conversions: [
    { value: "", label: "All statuses" },
    { value: "PENDING", label: "Pending" },
    { value: "APPROVED", label: "Approved" },
    { value: "REJECTED", label: "Rejected" },
  ],
  postbacks: [
    { value: "", label: "All statuses" },
    ...[
      "accepted",
      "duplicate",
      "invalid_secret",
      "invalid_params",
      "unknown_click",
      "cap_reached",
      "error",
    ].map((s) => ({ value: s, label: s.replaceAll("_", " ") })),
  ],
  fraud: [
    { value: "", label: "All reasons" },
    { value: "bot", label: "Bot" },
    { value: "duplicate", label: "Duplicate" },
    { value: "vpn", label: "VPN" },
    { value: "proxy", label: "Proxy" },
  ],
};

export default async function AdminTrackingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireAdminPermission("tracking.read");
  const sp = await searchParams;
  const requested = first(sp.tab) as TrackingTab;
  const tab: TrackingTab = TRACKING_TABS.includes(requested) ? requested : "overview";
  const filters: TrackingFilters = {
    q: first(sp.q),
    status: first(sp.status),
    offer: first(sp.offer),
    publisher: first(sp.publisher),
    from: first(sp.from),
    to: first(sp.to),
  };

  const [summary, facets] = await Promise.all([trackingSummary(), trackingFacets()]);
  const rows =
    tab === "clicks"
      ? { kind: "clicks" as const, data: await listClicks(filters) }
      : tab === "conversions"
        ? { kind: "conversions" as const, data: await listConversions(filters) }
        : tab === "postbacks"
          ? { kind: "postbacks" as const, data: await listPostbacks(filters) }
          : tab === "fraud"
            ? { kind: "fraud" as const, data: await listFraudLogs(filters) }
            : null;

  const recentConversions = tab === "overview" ? await listConversions({ ...filters }, 8) : [];
  const recentFraud = tab === "overview" ? await listFraudLogs({ ...filters }, 8) : [];

  const canWrite = canAdmin(ctx, "tracking.write");
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();
  const withTab = (key: string) => {
    const p = new URLSearchParams(qs);
    p.set("tab", key);
    return p.toString();
  };

  const filtersUi = [
    ...(STATUS_OPTIONS[tab].length
      ? [{ name: "status", label: tab === "fraud" ? "Reason" : "Status", value: filters.status, options: STATUS_OPTIONS[tab] }]
      : []),
    {
      name: "offer",
      label: "Offer",
      value: filters.offer,
      options: [{ value: "", label: "All offers" }, ...facets.offers.map((o) => ({ value: o.id, label: o.name }))],
    },
    {
      name: "publisher",
      label: "Publisher",
      value: filters.publisher,
      options: [
        { value: "", label: "All publishers" },
        ...facets.publishers.map((p) => ({ value: p.id, label: p.name ? `${p.name} (${p.email})` : p.email })),
      ],
    },
  ];

  return (
    <>
      <PageHeader
        title="Tracking"
        description="Clicks, conversions, advertiser postbacks and the fraud log. Filter by offer, publisher or date; every review is audited."
      />
      <TabNav
        tabs={TABS.map((t) => ({
          key: t.key,
          label: t.label,
          href: `/admin/tracking?${withTab(t.key)}`,
          active: t.key === tab,
        }))}
      />

      {tab !== "overview" ? (
        <AdminToolbar
          action="/admin/tracking"
          q={filters.q}
          searchPlaceholder="Click id, offer, publisher, IP…"
          exportHref={`/admin/tracking/export?${withTab(tab)}`}
          filters={filtersUi}
          extra={
            <>
              <input type="hidden" name="tab" value={tab} />
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-muted">From</span>
                <input
                  type="date"
                  name="from"
                  defaultValue={filters.from}
                  className="h-9 rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-muted">To</span>
                <input
                  type="date"
                  name="to"
                  defaultValue={filters.to}
                  className="h-9 rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none"
                />
              </label>
            </>
          }
        />
      ) : null}

      {tab === "overview" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Stat
              label="Clicks today"
              value={int(summary.clicks.today)}
              sub={<><b>{int(summary.clicks.period)}</b> in the last 30 days</>}
              icon={MousePointerClick}
            />
            <Stat
              label="Conversions approved"
              value={int(summary.conversions.approved)}
              sub={<><b>{int(summary.conversions.pending)}</b> pending review · {int(summary.conversions.rejected)} rejected</>}
              icon={Target}
            />
            <Stat
              label="Publisher payout"
              value={usd(summary.conversions.payout)}
              sub={<>Revenue <b>{usd(summary.conversions.revenue)}</b></>}
              icon={Coins}
            />
            <Stat
              label="Fraud rejected (30d)"
              value={int(summary.fraud.total)}
              sub={<>bot {int(summary.fraud.bot)} · duplicate {int(summary.fraud.duplicate)} · vpn {int(summary.fraud.vpn)} · proxy {int(summary.fraud.proxy)}</>}
              icon={ShieldAlert}
            />
            <Stat
              label="Postbacks (30d)"
              value={int(summary.postbacks.total)}
              sub={<><b>{int(summary.postbacks.accepted)}</b> accepted · {int(summary.postbacks.failed)} failed</>}
              icon={Webhook}
            />
            <Stat
              label="Approval rate"
              value={pct(summary.conversions.approved, summary.conversions.approved + summary.conversions.pending + summary.conversions.rejected)}
              sub="Approved share of all leads in the last 30 days"
              icon={Activity}
            />
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            <Card className="overflow-hidden p-0">
              <h2 className="border-b border-border px-4 py-3 text-[13px] font-medium text-fg">Latest conversions</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left">
                  <thead>
                    <tr>
                      {["When", "Offer", "Publisher", "Payout", "Status"].map((h) => <th key={h} className={head}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {recentConversions.length === 0 ? (
                      <tr><td colSpan={5} className="px-4 py-8 text-center text-[12px] text-subtle">No conversions yet.</td></tr>
                    ) : null}
                    {recentConversions.map((r) => (
                      <tr key={r.id}>
                        <td className={cell}>{when(r.createdAt)}</td>
                        <td className={cell}><span className="font-medium text-fg">{r.offerName}</span></td>
                        <td className={cell}>{r.publisherEmail}</td>
                        <td className={cell}>{usd(r.payout)}</td>
                        <td className={cell}><Pill tone={conversionTone(r.status)}>{r.status}</Pill></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="overflow-hidden p-0">
              <h2 className="border-b border-border px-4 py-3 text-[13px] font-medium text-fg">Latest fraud rejects</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left">
                  <thead>
                    <tr>
                      {["When", "Offer", "Publisher", "Reason", "IP"].map((h) => <th key={h} className={head}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {recentFraud.length === 0 ? (
                      <tr><td colSpan={5} className="px-4 py-8 text-center text-[12px] text-subtle">No fraud rejects yet.</td></tr>
                    ) : null}
                    {recentFraud.map((r) => (
                      <tr key={r.id}>
                        <td className={cell}>{when(r.createdAt)}</td>
                        <td className={cell}>{r.offerName ?? "—"}</td>
                        <td className={cell}>{r.publisherEmail ?? "—"}</td>
                        <td className={cell}><Pill tone={fraudTone(r.reason)}>{r.reason}</Pill></td>
                        <td className={`${cell} font-mono`}>{r.ip ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </>
      ) : null}

      {rows?.kind === "clicks" ? (
        <TableCard count={rows.data.length} columns={["When", "Click ID", "Offer", "Publisher", "GEO", "Sub ID", "Traffic source", "IP"]}>
          {rows.data.map((r) => (
            <tr key={r.id}>
              <td className={cell}>{when(r.createdAt)}</td>
              <td className={`${cell} font-mono text-[10px]`}>{r.id}</td>
              <td className={cell}><span className="font-medium text-fg">{r.offerName}</span></td>
              <td className={cell}>{r.publisherEmail}</td>
              <td className={cell}>{r.country ?? "—"}</td>
              <td className={cell}>{r.subId ?? "—"}</td>
              <td className={cell}>{r.trafficSource ?? "—"}</td>
              <td className={`${cell} font-mono`}>{r.ip ?? "—"}</td>
            </tr>
          ))}
        </TableCard>
      ) : null}

      {rows?.kind === "conversions" ? (
        <TableCard count={rows.data.length} columns={["When", "Conversion / click", "Offer / advertiser", "Publisher", "GEO", "Payout / revenue", "Status", canWrite ? "Review" : ""]}>
          {rows.data.map((r) => (
            <tr key={r.id}>
              <td className={cell}>{when(r.createdAt)}</td>
              <td className={`${cell} font-mono text-[10px]`}>
                <div className="text-fg">{r.id}</div>
                <div className="text-subtle">{r.clickId}</div>
              </td>
              <td className={cell}>
                <div className="font-medium text-fg">{r.offerName}</div>
                <div className="text-subtle">{r.advertiserName}</div>
              </td>
              <td className={cell}>
                <div>{r.publisherName || r.publisherEmail}</div>
                <div className="text-subtle">{r.publisherEmail}</div>
              </td>
              <td className={cell}>{r.country ?? "—"}</td>
              <td className={cell}>
                <div className="font-medium text-fg">{usd(r.payout)}</div>
                <div className="text-subtle">{usd(r.revenue)}</div>
              </td>
              <td className={cell}><Pill tone={conversionTone(r.status)}>{r.status}</Pill></td>
              {canWrite ? (
                <td className={cell}>
                  {r.status === "PENDING" ? (
                    <div className="flex flex-col gap-1.5">
                      <ActionForm action={approveConversionFormAction} submit="Approve" compact>
                        <input type="hidden" name="id" value={r.id} />
                      </ActionForm>
                      <ActionForm action={rejectConversionFormAction} submit="Reject" compact>
                        <input type="hidden" name="id" value={r.id} />
                        <input
                          name="reason"
                          placeholder="Reason"
                          className="h-8 w-[150px] rounded-md border border-border bg-surface px-2 text-[11px] text-fg outline-none"
                        />
                      </ActionForm>
                    </div>
                  ) : (
                    <span className="text-[10px] text-subtle">Reviewed</span>
                  )}
                </td>
              ) : null}
            </tr>
          ))}
        </TableCard>
      ) : null}

      {rows?.kind === "postbacks" ? (
        <TableCard count={rows.data.length} columns={["When", "Postback", "Click ID", "Offer", "Publisher", "Status", "Source", "HTTP"]}>
          {rows.data.map((r) => (
            <tr key={r.id}>
              <td className={cell}>{when(r.createdAt)}</td>
              <td className={`${cell} font-mono text-[10px]`}>{r.id}</td>
              <td className={`${cell} font-mono text-[10px]`}>{r.clickId || "—"}</td>
              <td className={cell}>{r.offerName ?? "—"}</td>
              <td className={cell}>{r.publisherEmail ?? "—"}</td>
              <td className={cell}><Pill tone={postbackTone(r.status)}>{r.status.replaceAll("_", " ")}</Pill></td>
              <td className={cell}>{r.source}</td>
              <td className={cell}>{r.responseStatus ?? "—"}</td>
            </tr>
          ))}
        </TableCard>
      ) : null}

      {rows?.kind === "fraud" ? (
        <TableCard count={rows.data.length} columns={["When", "Log", "Click ID", "Offer", "Publisher", "Reason", "IP"]}>
          {rows.data.map((r) => (
            <tr key={r.id}>
              <td className={cell}>{when(r.createdAt)}</td>
              <td className={`${cell} font-mono text-[10px]`}>{r.id}</td>
              <td className={`${cell} font-mono text-[10px]`}>{r.clickId}</td>
              <td className={cell}>{r.offerName ?? "—"}</td>
              <td className={cell}>{r.publisherEmail ?? "—"}</td>
              <td className={cell}><Pill tone={fraudTone(r.reason)}>{r.reason}</Pill></td>
              <td className={`${cell} font-mono`}>{r.ip ?? "—"}</td>
            </tr>
          ))}
        </TableCard>
      ) : null}
    </>
  );
}

function TableCard({
  count,
  columns,
  children,
}: {
  count: number;
  columns: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-left">
          <thead>
            <tr>
              {columns.filter(Boolean).map((h) => (
                <th key={h} className={head}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {count === 0 ? (
              <tr>
                <td colSpan={columns.filter(Boolean).length} className="px-4 py-10 text-center text-[12px] text-subtle">
                  Nothing matches these filters.
                </td>
              </tr>
            ) : null}
            {children}
          </tbody>
        </table>
      </div>
    </div>
  );
}
