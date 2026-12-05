import { Badge, Card } from "@leadxmedia/ui";
import { Activity, Coins, TrendUp, UsersRound, Wallet } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { DotChart } from "@/components/charts";
import { PageHeader, Section, Stat } from "@/components/page";
import { formatPercent } from "@/lib/money";
import { requireAdminPermission } from "@/server/admin-rbac";
import { networkDashboard, type PeriodFigures } from "@/server/admin-network";

export const metadata: Metadata = { title: "Network dashboard · Admin" };
export const dynamic = "force-dynamic";

const usd = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(v);

const num = (v: number) => new Intl.NumberFormat("en-US").format(v);

function PeriodCard({ label, f }: { label: string; f: PeriodFigures }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-medium text-fg">{label}</h3>
        <Badge tone={f.margin >= 0 ? "success" : "danger"}>{usd(f.margin)} margin</Badge>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
        <Figure label="Revenue" value={usd(f.revenue)} />
        <Figure label="Payout" value={usd(f.payout)} />
        <Figure label="Clicks" value={num(f.clicks)} />
        <Figure label="Conversions" value={num(f.conversions)} />
        <Figure label="CR" value={formatPercent(f.cr)} />
        <Figure label="EPC" value={usd(f.epc)} />
      </div>
    </Card>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-subtle">{label}</div>
      <div className="num truncate text-[15px] font-medium text-fg">{value}</div>
    </div>
  );
}

export default async function NetworkDashboardPage() {
  await requireAdminPermission("dashboard.read");
  const d = await networkDashboard();
  const chart = d.chart.map((h) => ({
    hour: new Date(h.hour).toLocaleTimeString("en-US", { hour: "numeric", hour12: true, timeZone: "UTC" }),
    clicks: h.clicks,
    conversions: h.conversions,
    revenue: h.revenue,
  }));

  return (
    <>
      <PageHeader
        title="Network dashboard"
        description={`Live CPA network performance. Generated ${d.generatedAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.`}
        actions={
          <Link href="/admin/dashboard" className="text-[13px] text-muted hover:text-fg">
            Refresh
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Coins} label="Revenue today" value={usd(d.today.revenue)} sub={<><b>{num(d.today.conversions)}</b> conversions · CR {formatPercent(d.today.cr)}</>} />
        <Stat icon={TrendUp} label="Revenue this week" value={usd(d.week.revenue)} sub={<>Margin <b>{usd(d.week.margin)}</b> · EPC {usd(d.week.epc)}</>} />
        <Stat icon={Wallet} label="Revenue this month" value={usd(d.month.revenue)} sub={<>Payout <b>{usd(d.month.payout)}</b> · Margin {usd(d.month.margin)}</>} />
        <Stat icon={Activity} label="Fraud alerts (24h)" value={num(d.fraud24h)} sub="Rejected clicks kept out of revenue" />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <PeriodCard label="Today" f={d.today} />
        <PeriodCard label="Last 7 days" f={d.week} />
        <PeriodCard label="This month" f={d.month} />
      </div>

      <Section title="Pending approvals" description="Queues that need a human decision.">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Queue href="/admin/advertisers?status=pending" label="Advertisers" value={d.pending.advertisers} />
          <Queue href="/admin/publishers?status=pending" label="Publishers" value={d.pending.publishers} />
          <Queue href="/admin/offers?status=PENDING" label="Offers" value={d.pending.offers} />
          <Queue href="/admin/payouts" label="Payout requests" value={d.pending.payouts} />
        </div>
      </Section>

      <Section title="Last 24 hours" description="Clicks, approved conversions and revenue by hour (UTC).">
        <Card className="p-5">
          <DotChart
            data={chart}
            x="hour"
            series={[
              { key: "clicks", name: "Clicks", kind: "number" },
              { key: "conversions", name: "Conversions", kind: "number" },
              { key: "revenue", name: "Revenue", kind: "money" },
            ]}
            height={220}
            label="Network activity, last 24 hours"
            defaultView="line"
          />
        </Card>
      </Section>

      <div className="mt-8 grid gap-3 xl:grid-cols-3">
        <RankCard
          title="Top 10 offers"
          href="/admin/offers"
          rows={d.topOffers.map((r) => ({ id: r.id, label: r.name, primary: usd(r.revenue), secondary: `${num(r.conversions)} conv · ${usd(r.payout)} payout` }))}
        />
        <RankCard
          title="Top 10 publishers"
          href="/admin/publishers"
          rows={d.topPublishers.map((r) => ({ id: r.id, label: r.name || r.email, primary: usd(r.payout), secondary: `${num(r.conversions)} conv` }))}
        />
        <RankCard
          title="Top 10 advertisers"
          href="/admin/advertisers"
          rows={d.topAdvertisers.map((r) => ({ id: r.id, label: r.name, primary: usd(r.revenue), secondary: `${num(r.conversions)} conv` }))}
        />
      </div>
    </>
  );
}

function Queue({ href, label, value }: { href: string; label: string; value: number }) {
  return (
    <Link href={href}>
      <Card className="flex items-center justify-between p-5 transition-colors hover:bg-surface-2">
        <div>
          <div className="text-[13px] text-muted">{label}</div>
          <div className="num mt-1 text-[24px] font-medium text-fg">{num(value)}</div>
        </div>
        <UsersRound className="size-5 text-subtle" aria-hidden />
      </Card>
    </Link>
  );
}

function RankCard({
  title,
  href,
  rows,
}: {
  title: string;
  href: string;
  rows: { id: string; label: string; primary: string; secondary: string }[];
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <h3 className="text-[14px] font-medium text-fg">{title}</h3>
        <Link href={href} className="text-[12px] text-muted hover:text-fg">
          View all
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-[13px] text-muted">No approved conversions this month yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r, i) => (
            <li key={r.id} className="flex items-center gap-3 px-5 py-2.5">
              <span className="num w-5 shrink-0 text-[11px] text-subtle">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-fg">{r.label}</span>
                <span className="block truncate text-[11px] text-subtle">{r.secondary}</span>
              </span>
              <span className="num shrink-0 text-[13px] font-medium text-fg">{r.primary}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
