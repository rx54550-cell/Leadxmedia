import { Card } from "@leadxmedia/ui";
import { AlertTriangle, Scales, ShieldAlert } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import { PageHeader, Stat } from "@/components/page";
import { int } from "@/lib/network-format";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import {
  fraudFacets,
  fraudSummary,
  listFraudAppeals,
  listFraudCases,
  type FraudAppealRow,
  type FraudCaseRow,
  type FraudFilters,
} from "@/server/admin-fraud";
import { FRAUD_LAYERS } from "@/server/fraud-engine";
import { ActionForm } from "../_components/action-form";
import { TabNav } from "../_components/tabs";
import { AdminToolbar } from "../_components/toolbar";
import {
  approveFraudCaseFormAction,
  rejectFraudCaseFormAction,
  resolveFraudAppealFormAction,
  runFraudScanFormAction,
} from "./actions";

export const metadata: Metadata = { title: "Fraud review · Admin" };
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

const caseTone = (s: string): keyof typeof TONES =>
  s === "APPROVED" || s === "OVERTURNED"
    ? "green"
    : s === "REJECTED" || s === "UPHELD"
      ? "red"
      : s === "APPEALED"
        ? "blue"
        : "amber";

const scoreTone = (score: number): keyof typeof TONES => (score < 30 ? "green" : score < 70 ? "amber" : "red");

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "queue", label: "Review queue" },
  { key: "cases", label: "Cases" },
  { key: "appeals", label: "Appeals" },
  { key: "layers", label: "15 layers" },
] as const;
type Tab = (typeof TABS)[number]["key"];

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "HOLD", label: "Hold" },
  { value: "REJECTED", label: "Rejected" },
  { value: "APPEALED", label: "Appealed" },
  { value: "APPROVED", label: "Approved" },
  { value: "OVERTURNED", label: "Overturned" },
  { value: "UPHELD", label: "Upheld" },
];

const BAND_OPTIONS = [
  { value: "", label: "All bands" },
  { value: "APPROVE", label: "0–30 approve" },
  { value: "HOLD", label: "30–70 hold" },
  { value: "REJECT", label: "70–100 reject" },
];

const RANGE_OPTIONS = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "all", label: "All time" },
];

export default async function AdminFraudPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireAdminPermission("fraud.read");
  const sp = await searchParams;
  const requested = first(sp.tab) as Tab;
  const tab: Tab = TABS.some((t) => t.key === requested) ? requested : "overview";
  const filters: FraudFilters = {
    q: first(sp.q),
    status: first(sp.status),
    band: first(sp.band),
    min: first(sp.min),
    publisher: first(sp.publisher),
    offer: first(sp.offer),
    range: first(sp.range) || "30d",
    appeal: first(sp.appeal),
  };

  const canWrite = canAdmin(ctx, "fraud.write");
  const [summary, facets] = await Promise.all([fraudSummary(), fraudFacets()]);

  const queue = tab === "queue" ? await listFraudCases({ ...filters, status: "HOLD" }) : null;
  const cases = tab === "cases" ? await listFraudCases(filters) : null;
  const appeals = tab === "appeals" ? await listFraudAppeals(filters) : null;
  const recentHolds = tab === "overview" ? await listFraudCases({ range: "30d", status: "HOLD" }, 0, 8) : null;

  const qs = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v) as [string, string][],
  ).toString();
  const withTab = (key: string) => {
    const p = new URLSearchParams(qs);
    p.set("tab", key);
    return p.toString();
  };

  const toolbar = (
    <AdminToolbar
      action="/admin/fraud"
      q={filters.q}
      searchPlaceholder="Publisher, offer or reason…"
      exportHref={`/admin/fraud/export?${withTab(tab)}`}
      filters={[
        ...(tab === "appeals"
          ? [
              {
                name: "appeal",
                label: "Appeal",
                value: filters.appeal,
                options: [
                  { value: "", label: "All appeals" },
                  { value: "PENDING", label: "Pending" },
                  { value: "ACCEPTED", label: "Accepted" },
                  { value: "REJECTED", label: "Rejected" },
                ],
              },
            ]
          : [
              { name: "status", label: "Status", value: filters.status, options: STATUS_OPTIONS },
              { name: "band", label: "Band", value: filters.band, options: BAND_OPTIONS },
            ]),
        {
          name: "publisher",
          label: "Publisher",
          value: filters.publisher,
          options: [
            { value: "", label: "All publishers" },
            ...facets.publishers.map((p) => ({
              value: p.id,
              label: p.name ? `${p.name} (${p.email})` : p.email,
            })),
          ],
        },
        {
          name: "offer",
          label: "Offer",
          value: filters.offer,
          options: [{ value: "", label: "All offers" }, ...facets.offers.map((o) => ({ value: o.id, label: o.name }))],
        },
        { name: "range", label: "Period", value: filters.range, options: RANGE_OPTIONS },
      ]}
      extra={
        <>
          <input type="hidden" name="tab" value={tab} />
          {tab !== "appeals" ? (
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-muted">Min score</span>
              <input
                type="number"
                name="min"
                min={0}
                max={100}
                defaultValue={filters.min}
                className="h-9 w-[90px] rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none focus:border-border-strong"
              />
            </label>
          ) : null}
        </>
      }
    />
  );

  return (
    <>
      <PageHeader
        title="Fraud review"
        description="Fifteen independent layers score every conversion. 0–30 approves, 30–70 holds for review, 70+ rejects only when at least two layers agree. Every rejection carries a reason and an appeal path."
      />
      <TabNav
        tabs={TABS.map((t) => ({
          key: t.key,
          label: t.label,
          href: `/admin/fraud?${withTab(t.key)}`,
          active: t.key === tab,
        }))}
      />

      {tab === "overview" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Held for review"
              value={int(summary.hold)}
              sub={<>Manual decision needed</>}
              icon={ShieldAlert}
            />
            <Stat
              label="Rejected (30d)"
              value={int(summary.rejected)}
              sub={<><b>{int(summary.autoRejected30d)}</b> auto-rejected by the engine</>}
              icon={AlertTriangle}
            />
            <Stat
              label="Appeals pending"
              value={int(summary.appealsPending)}
              sub={<><b>{int(summary.appealed)}</b> cases under appeal</>}
              icon={Scales}
            />
            <Stat
              label="Average score (30d)"
              value={summary.avgScore.toFixed(1)}
              sub={<><b>{int(summary.total30d)}</b> cases scored</>}
              icon={ShieldAlert}
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {canWrite ? (
              <ActionForm action={runFraudScanFormAction} submit="Scan pending conversions" compact>
                <p className="text-[12px] text-muted">
                  Scores up to 150 recent pending conversions that have no case yet. Already-scored
                  conversions are never double counted.
                </p>
              </ActionForm>
            ) : null}
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            <Card className="overflow-hidden p-0">
              <h2 className="border-b border-border px-4 py-3 text-[13px] font-medium text-fg">Most common layers (30d)</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr>
                      {["Layer", "Cases"].map((h) => <th key={h} className={head}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {summary.topLayers.length ? (
                      summary.topLayers.map((l) => (
                        <tr key={l.label}>
                          <td className={cell}>{l.label}</td>
                          <td className={cell}>{int(l.n)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr><td className={cell} colSpan={2}>No fraud cases yet. Run a scan to score recent conversions.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="overflow-hidden p-0">
              <h2 className="border-b border-border px-4 py-3 text-[13px] font-medium text-fg">Latest holds</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left">
                  <thead>
                    <tr>
                      {["When", "Publisher", "Score", "Reason"].map((h) => <th key={h} className={head}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {recentHolds?.rows.length ? (
                      recentHolds.rows.map((row) => (
                        <tr key={row.id}>
                          <td className={cell}>{when(row.createdAt)}</td>
                          <td className={cell}>{row.publisherEmail}</td>
                          <td className={cell}><Pill tone={scoreTone(row.score)}>{row.score}</Pill></td>
                          <td className={cell}>{row.primaryReason || "—"}</td>
                        </tr>
                      ))
                    ) : (
                      <tr><td className={cell} colSpan={4}>Nothing waiting for review.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </>
      ) : null}

      {tab === "layers" ? (
        <Card className="overflow-hidden p-0">
          <h2 className="border-b border-border px-4 py-3 text-[13px] font-medium text-fg">
            The 15 fraud layers
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr>
                  {["#", "Layer", "Points", "What it checks"].map((h) => <th key={h} className={head}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {FRAUD_LAYERS.map((layer, index) => (
                  <tr key={layer.key}>
                    <td className={cell}>{index + 1}</td>
                    <td className={cell}><span className="font-medium text-fg">{layer.label}</span></td>
                    <td className={cell}><Pill tone="blue">+{layer.points}</Pill></td>
                    <td className={cell}>{layer.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-border px-4 py-3 text-[11px] text-subtle">
            Scores add up and are capped at 100. A single layer, however strong, is capped at 69 and
            held for a human; auto-rejection needs two independent layers.
          </p>
        </Card>
      ) : null}

      {tab !== "overview" && tab !== "layers" ? (
        <>
          {toolbar}
          {tab === "queue" || tab === "cases" ? (
            <Card className="overflow-hidden p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                <h2 className="text-[13px] font-medium text-fg">
                  {tab === "queue" ? "Held for manual review" : "All cases"} · {int((queue ?? cases)?.total ?? 0)}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left">
                  <thead>
                    <tr>
                      {["When", "Publisher", "Offer", "Score", "Signals", "Status", "Decision", canWrite ? "Action" : ""].map(
                        (h) => <th key={h} className={head}>{h}</th>,
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {(queue ?? cases)?.rows.length ? (
                      (queue ?? cases)!.rows.map((row) => (
                        <CaseRow key={row.id} row={row} canWrite={canWrite} />
                      ))
                    ) : (
                      <tr><td className={cell} colSpan={8}>No cases match these filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}

          {tab === "appeals" ? (
            <Card className="overflow-hidden p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                <h2 className="text-[13px] font-medium text-fg">Publisher appeals · {int(appeals?.total ?? 0)}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left">
                  <thead>
                    <tr>
                      {["When", "Publisher", "Offer", "Score", "Appeal", "Status", canWrite ? "Decision" : ""].map(
                        (h) => <th key={h} className={head}>{h}</th>,
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {appeals?.rows.length ? (
                      appeals.rows.map((row) => <AppealRow key={row.id} row={row} canWrite={canWrite} />)
                    ) : (
                      <tr><td className={cell} colSpan={7}>No appeals yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}
        </>
      ) : null}
    </>
  );
}

function CaseRow({ row, canWrite }: { row: FraudCaseRow; canWrite: boolean }) {
  return (
    <tr>
      <td className={cell}>{when(row.createdAt)}</td>
      <td className={cell}>
        <span className="font-medium text-fg">{row.publisherName || row.publisherEmail}</span>
        {row.publisherName ? <span className="block text-[10px] text-subtle">{row.publisherEmail}</span> : null}
      </td>
      <td className={cell}>{row.offerName ?? "—"}</td>
      <td className={cell}><Pill tone={scoreTone(row.score)}>{row.score}</Pill></td>
      <td className={cell}>
        {row.signals.length ? (
          <details>
            <summary className="cursor-pointer text-[11px] font-medium text-fg">
              {row.signals.length} layer{row.signals.length === 1 ? "" : "s"}
            </summary>
            <ul className="mt-1 space-y-1 text-[10px] text-muted">
              {row.signals.map((s) => (
                <li key={`${row.id}-${s.key}`}>
                  <span className="font-medium text-fg">+{s.points} {s.label}</span> — {s.detail}
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <span>No layers fired</span>
        )}
      </td>
      <td className={cell}><Pill tone={caseTone(row.status)}>{row.status.replaceAll("_", " ")}</Pill></td>
      <td className={cell}>
        <span>{row.decisionReason ?? "—"}</span>
        {row.decidedBy ? <span className="block text-[10px] text-subtle">by {row.decidedBy}</span> : null}
      </td>
      {canWrite ? (
        <td className={cell}>
          <div className="space-y-2">
            <ActionForm action={approveFraudCaseFormAction} submit="Approve" compact>
              <input type="hidden" name="id" value={row.id} />
              <input
                name="note"
                placeholder="Optional note"
                className="h-8 w-[150px] rounded-md border border-border bg-surface px-2 text-[11px] outline-none"
              />
            </ActionForm>
            {row.status === "HOLD" ? (
              <ActionForm action={rejectFraudCaseFormAction} submit="Reject" compact>
                <input type="hidden" name="id" value={row.id} />
                <input
                  name="reason"
                  required
                  minLength={3}
                  placeholder="Reason shown to publisher"
                  className="h-8 w-[150px] rounded-md border border-border bg-surface px-2 text-[11px] outline-none"
                />
              </ActionForm>
            ) : null}
          </div>
        </td>
      ) : null}
    </tr>
  );
}

function AppealRow({ row, canWrite }: { row: FraudAppealRow; canWrite: boolean }) {
  return (
    <tr>
      <td className={cell}>{when(row.createdAt)}</td>
      <td className={cell}>
        <span className="font-medium text-fg">{row.publisherName || row.publisherEmail}</span>
        {row.publisherName ? <span className="block text-[10px] text-subtle">{row.publisherEmail}</span> : null}
      </td>
      <td className={cell}>{row.offerName ?? "—"}</td>
      <td className={cell}><Pill tone={scoreTone(row.score)}>{row.score}</Pill></td>
      <td className={`${cell} max-w-[280px]`}>
        <span className="block whitespace-pre-wrap">{row.message}</span>
        {row.resolutionNote ? (
          <span className="mt-1 block text-[10px] text-subtle">Resolution: {row.resolutionNote}</span>
        ) : null}
      </td>
      <td className={cell}>
        <Pill tone={row.status === "PENDING" ? "amber" : row.status === "ACCEPTED" ? "green" : "red"}>
          {row.status}
        </Pill>
      </td>
      {canWrite ? (
        <td className={cell}>
          {row.status === "PENDING" ? (
            <div className="space-y-2">
              <ActionForm action={resolveFraudAppealFormAction} submit="Accept" compact>
                <input type="hidden" name="appealId" value={row.id} />
                <input type="hidden" name="decision" value="accept" />
                <input
                  name="note"
                  required
                  minLength={3}
                  placeholder="Why the appeal is valid"
                  className="h-8 w-[150px] rounded-md border border-border bg-surface px-2 text-[11px] outline-none"
                />
              </ActionForm>
              <ActionForm action={resolveFraudAppealFormAction} submit="Reject" compact>
                <input type="hidden" name="appealId" value={row.id} />
                <input type="hidden" name="decision" value="reject" />
                <input
                  name="note"
                  required
                  minLength={3}
                  placeholder="Why the rejection stands"
                  className="h-8 w-[150px] rounded-md border border-border bg-surface px-2 text-[11px] outline-none"
                />
              </ActionForm>
            </div>
          ) : (
            <span className="text-[11px] text-subtle">{row.resolvedBy ? `by ${row.resolvedBy}` : "—"}</span>
          )}
        </td>
      ) : null}
    </tr>
  );
}
