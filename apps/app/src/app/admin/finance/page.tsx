import { Card } from "@leadxmedia/ui";
import { Banknote, Coins, Receipt, Wallet } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import { PageHeader, Stat } from "@/components/page";
import { int, usd } from "@/lib/network-format";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import {
  financeFacets,
  financeSummary,
  listDeposits,
  listLedger,
  type DepositFilters,
  type LedgerFilters,
} from "@/server/admin-finance";
import { ActionForm } from "../_components/action-form";
import { TabNav } from "../_components/tabs";
import { AdminToolbar } from "../_components/toolbar";
import { confirmDepositFormAction, failDepositFormAction } from "./actions";

export const metadata: Metadata = { title: "Finance · Admin" };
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

const depositTone = (s: string): keyof typeof TONES =>
  s === "PAID" ? "green" : s === "FAILED" ? "red" : "amber";

const ledgerTone = (k: string): keyof typeof TONES =>
  k === "DEPOSIT" ? "green" : k === "CONVERSION_SPEND" ? "gray" : k === "REVERSAL_REFUND" ? "amber" : k === "PAYOUT" ? "red" : "blue";

type Tab = "overview" | "deposits" | "ledger";
const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "deposits", label: "Advertiser deposits" },
  { key: "ledger", label: "Advertiser ledger" },
];

const DEPOSIT_METHODS = ["bKash", "Nagad", "USDT", "Payoneer", "Wise", "Bank"];
const LEDGER_KINDS = ["DEPOSIT", "ESCROW_RESERVE", "ESCROW_RELEASE", "CONVERSION_SPEND", "REVERSAL_REFUND", "PAYOUT", "ADJUSTMENT"];

export default async function AdminFinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireAdminPermission("finance.read");
  const sp = await searchParams;
  const requested = first(sp.tab) as Tab;
  const tab: Tab = requested === "deposits" || requested === "ledger" ? requested : "overview";

  const common = {
    q: first(sp.q),
    advertiser: first(sp.advertiser),
    from: first(sp.from),
    to: first(sp.to),
  };
  const depositFilters: DepositFilters = {
    ...common,
    status: first(sp.status),
    method: first(sp.method),
  };
  const ledgerFilters: LedgerFilters = {
    ...common,
    kind: first(sp.kind),
  };

  const [summary, facets] = await Promise.all([financeSummary(), financeFacets()]);
  const deposits =
    tab === "overview"
      ? await listDeposits({ ...depositFilters, status: "PENDING" }, 8)
      : tab === "deposits"
        ? await listDeposits(depositFilters)
        : [];
  const ledger =
    tab === "overview"
      ? await listLedger(ledgerFilters, 8)
      : tab === "ledger"
        ? await listLedger(ledgerFilters)
        : [];

  const canWrite = canAdmin(ctx, "finance.write");
  const activeFilters = tab === "ledger" ? ledgerFilters : depositFilters;
  const qs = new URLSearchParams(Object.entries(activeFilters).filter(([, v]) => v) as [string, string][]).toString();
  const withTab = (key: string) => {
    const p = new URLSearchParams(qs);
    p.set("tab", key);
    return p.toString();
  };

  const advertiserOptions = [
    { value: "", label: "All advertisers" },
    ...facets.advertisers.map((a) => ({
      value: a.id,
      label: a.companyName || a.name || a.email,
    })),
  ];

  const filtersUi =
    tab === "ledger"
      ? [
          {
            name: "kind",
            label: "Kind",
            value: ledgerFilters.kind,
            options: [{ value: "", label: "All kinds" }, ...LEDGER_KINDS.map((k) => ({ value: k, label: k.replaceAll("_", " ") }))],
          },
          { name: "advertiser", label: "Advertiser", value: ledgerFilters.advertiser, options: advertiserOptions },
        ]
      : [
          {
            name: "status",
            label: "Status",
            value: depositFilters.status,
            options: [
              { value: "", label: "All statuses" },
              { value: "PENDING", label: "Pending" },
              { value: "PAID", label: "Paid" },
              { value: "FAILED", label: "Failed" },
            ],
          },
          {
            name: "method",
            label: "Method",
            value: depositFilters.method,
            options: [{ value: "", label: "All methods" }, ...DEPOSIT_METHODS.map((m) => ({ value: m, label: m }))],
          },
          { name: "advertiser", label: "Advertiser", value: depositFilters.advertiser, options: advertiserOptions },
        ];

  return (
    <>
      <PageHeader
        title="Finance"
        description="Advertiser deposits waiting for verification, the full advertiser ledger, and the money already moved. Payout requests live under Payouts."
      />
      <TabNav
        tabs={TABS.map((t) => ({
          key: t.key,
          label: t.label,
          href: `/admin/finance?${withTab(t.key)}`,
          active: t.key === tab,
        }))}
      />

      {tab === "overview" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Stat
              label="Deposits to verify"
              value={usd(summary.deposits.pendingAmount)}
              sub={<><b>{int(summary.deposits.pending)}</b> pending claims</>}
              icon={Receipt}
            />
            <Stat label="Deposits confirmed" value={usd(summary.deposits.paidAmount)} sub="All time" icon={Banknote} />
            <Stat
              label="Payouts waiting"
              value={usd(summary.payouts.pendingAmount)}
              sub={<><b>{int(summary.payouts.pending)}</b> requests · {usd(summary.payouts.approvedAmount)} approved</>}
              icon={Wallet}
            />
            <Stat label="Payouts paid" value={usd(summary.payouts.paidAmount)} sub="All time" icon={Coins} />
            <Stat
              label="Advertiser float"
              value={usd(summary.advertiser.balance)}
              sub={<><b>{usd(summary.advertiser.escrow)}</b> in escrow</>}
              icon={Banknote}
            />
            <Stat label="Publisher wallets" value={usd(summary.publisher.wallet)} sub="Total unpaid balance" icon={Wallet} />
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-[13px] font-medium text-fg">Deposits to verify</h2>
                <a href={`/admin/finance?${withTab("deposits")}`} className="text-[11px] font-medium text-[#2563EB] hover:underline">View all</a>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left">
                  <thead>
                    <tr>{["When", "Advertiser", "Amount", "Method"].map((h) => <th key={h} className={head}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {deposits.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-[12px] text-subtle">No deposits waiting.</td></tr>
                    ) : null}
                    {deposits.map((d) => (
                      <tr key={d.id}>
                        <td className={cell}>{when(d.createdAt)}</td>
                        <td className={cell}><span className="text-fg">{d.companyName}</span><div className="text-subtle">{d.email}</div></td>
                        <td className={`${cell} font-medium text-fg`}>{usd(d.amount)}</td>
                        <td className={cell}>{d.method}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-[13px] font-medium text-fg">Latest ledger entries</h2>
                <a href={`/admin/finance?${withTab("ledger")}`} className="text-[11px] font-medium text-[#2563EB] hover:underline">View all</a>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left">
                  <thead>
                    <tr>{["When", "Advertiser", "Kind", "Amount"].map((h) => <th key={h} className={head}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {ledger.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-[12px] text-subtle">No ledger entries yet.</td></tr>
                    ) : null}
                    {ledger.map((l) => (
                      <tr key={l.id}>
                        <td className={cell}>{when(l.createdAt)}</td>
                        <td className={cell}>{l.companyName}</td>
                        <td className={cell}><Pill tone={ledgerTone(l.kind)}>{l.kind.replaceAll("_", " ")}</Pill></td>
                        <td className={`${cell} font-medium text-fg`}>{usd(l.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </>
      ) : null}

      {tab !== "overview" ? (
        <AdminToolbar
          action="/admin/finance"
          q={common.q}
          searchPlaceholder={tab === "deposits" ? "Invoice, tx id, advertiser…" : "Reference, note, advertiser…"}
          exportHref={`/admin/finance/export?${withTab(tab)}`}
          filters={filtersUi}
          extra={
            <>
              <input type="hidden" name="tab" value={tab} />
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-muted">From</span>
                <input type="date" name="from" defaultValue={common.from} className="h-9 rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-muted">To</span>
                <input type="date" name="to" defaultValue={common.to} className="h-9 rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none" />
              </label>
            </>
          }
        />
      ) : null}

      {tab === "deposits" ? (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left">
              <thead>
                <tr>
                  {["When", "Invoice", "Advertiser", "Amount", "Method", "Transaction", "Status", canWrite ? "Review" : ""].filter(Boolean).map((h) => (
                    <th key={h} className={head}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {deposits.length === 0 ? (
                  <tr><td colSpan={canWrite ? 8 : 7} className="px-4 py-10 text-center text-[12px] text-subtle">No deposits match these filters.</td></tr>
                ) : null}
                {deposits.map((d) => (
                  <tr key={d.id}>
                    <td className={cell}>{when(d.createdAt)}</td>
                    <td className={`${cell} font-mono text-[10px]`}>
                      <div className="text-fg">{d.number}</div>
                      <div className="text-subtle">{d.id}</div>
                    </td>
                    <td className={cell}>
                      <div className="font-medium text-fg">{d.companyName}</div>
                      <div className="text-subtle">{d.email}</div>
                    </td>
                    <td className={`${cell} font-medium text-fg`}>{usd(d.amount)}</td>
                    <td className={cell}>{d.method}</td>
                    <td className={`${cell} font-mono text-[10px]`}>{d.txnId}</td>
                    <td className={cell}><Pill tone={depositTone(d.status)}>{d.status}</Pill></td>
                    {canWrite ? (
                      <td className={cell}>
                        {d.status === "PENDING" ? (
                          <div className="flex flex-col gap-1.5">
                            <ActionForm action={confirmDepositFormAction} submit="Confirm & credit" compact>
                              <input type="hidden" name="id" value={d.id} />
                            </ActionForm>
                            <ActionForm action={failDepositFormAction} submit="Mark failed" compact>
                              <input type="hidden" name="id" value={d.id} />
                            </ActionForm>
                          </div>
                        ) : (
                          <span className="text-[10px] text-subtle">
                            {d.reviewedAt ? `Reviewed ${when(d.reviewedAt)}` : "Reviewed"}
                          </span>
                        )}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === "ledger" ? (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left">
              <thead>
                <tr>
                  {["When", "Advertiser", "Kind", "Amount", "Balance after", "Escrow after", "Reference", "Note"].map((h) => (
                    <th key={h} className={head}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ledger.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-10 text-center text-[12px] text-subtle">No ledger entries match these filters.</td></tr>
                ) : null}
                {ledger.map((l) => (
                  <tr key={l.id}>
                    <td className={cell}>{when(l.createdAt)}</td>
                    <td className={cell}>
                      <div className="font-medium text-fg">{l.companyName}</div>
                      <div className="text-subtle">{l.email}</div>
                    </td>
                    <td className={cell}><Pill tone={ledgerTone(l.kind)}>{l.kind.replaceAll("_", " ")}</Pill></td>
                    <td className={`${cell} font-medium text-fg`}>{usd(l.amount)}</td>
                    <td className={cell}>{usd(l.balanceAfter)}</td>
                    <td className={cell}>{usd(l.escrowAfter)}</td>
                    <td className={`${cell} font-mono text-[10px]`}>{l.reference ?? "—"}</td>
                    <td className={cell}>{l.note || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </>
  );
}
