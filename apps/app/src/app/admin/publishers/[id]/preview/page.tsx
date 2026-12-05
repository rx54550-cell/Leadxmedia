import { cpaClick, cpaConversion, cpaOffer, user } from "@leadxmedia/db";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { requireAdminPermission } from "@/server/admin-rbac";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Publisher preview · Admin" };
export const dynamic = "force-dynamic";

const usd = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(v);
const head = "border-b border-border px-3 py-2.5 text-[10px] font-semibold tracking-[0.06em] text-subtle uppercase";

export default async function PublisherPreview({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPermission("publisher.read");
  const { id } = await params;
  const [p] = await db().select().from(user).where(and(eq(user.id, id), eq(user.role, "PUBLISHER"))).limit(1);
  if (!p) notFound();
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [[clicks], [convs], [earnings], recent] = await Promise.all([
    db().select({ n: count() }).from(cpaClick).where(and(eq(cpaClick.userId, id), gte(cpaClick.createdAt, since))),
    db().select({ n: count() }).from(cpaConversion).where(and(eq(cpaConversion.userId, id), gte(cpaConversion.createdAt, since))),
    db()
      .select({ approved: sql<number>`coalesce(sum(case when ${cpaConversion.status} = 'APPROVED' then ${cpaConversion.payout} else 0 end), 0)`, pending: sql<number>`coalesce(sum(case when ${cpaConversion.status} = 'PENDING' then ${cpaConversion.payout} else 0 end), 0)` })
      .from(cpaConversion)
      .where(and(eq(cpaConversion.userId, id), gte(cpaConversion.createdAt, since))),
    db()
      .select({ id: cpaConversion.id, offer: cpaOffer.name, payout: cpaConversion.payout, status: cpaConversion.status, at: cpaConversion.createdAt })
      .from(cpaConversion)
      .innerJoin(cpaOffer, eq(cpaOffer.id, cpaConversion.offerId))
      .where(eq(cpaConversion.userId, id))
      .orderBy(desc(cpaConversion.createdAt))
      .limit(20),
  ]);

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={`Login-As preview · ${p.name || p.email}`}
        description="Read-only view of this publisher's dashboard. No session is switched and nothing can be changed here."
        actions={<Link href={`/admin/publishers/${id}`} className="text-[13px] text-muted hover:text-fg">Back to publisher</Link>}
      />
      <div className="grid gap-3 sm:grid-cols-4">
        <Box label="Wallet" value={usd(p.balance)} />
        <Box label="Lifetime earned" value={usd(p.totalEarned)} />
        <Box label="Clicks (30d)" value={String(clicks?.n ?? 0)} />
        <Box label="Approved (30d)" value={usd(Number(earnings?.approved ?? 0))} />
      </div>
      <p className="mt-2 text-[12px] text-muted">
        {convs?.n ?? 0} conversions in 30 days · {usd(Number(earnings?.pending ?? 0))} pending approval
      </p>

      <section className="mt-6 overflow-hidden rounded-xl border border-border bg-surface">
        <h2 className="border-b border-border px-5 py-3 text-[14px] font-medium text-fg">Recent conversions</h2>
        <table className="w-full text-left">
          <thead><tr><th className={head}>Offer</th><th className={head}>Payout</th><th className={head}>Status</th><th className={head}>When</th></tr></thead>
          <tbody>
            {recent.length === 0 ? <tr><td colSpan={4} className="px-5 py-6 text-[12px] text-subtle">No conversions yet.</td></tr> : null}
            {recent.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="px-5 py-2 text-[12px] text-fg">{r.offer}</td>
                <td className="px-5 py-2 text-[12px] text-fg">{usd(r.payout)}</td>
                <td className="px-5 py-2 text-[11px] font-semibold text-muted">{r.status}</td>
                <td className="px-5 py-2 text-[11px] text-subtle">{r.at.toISOString().slice(0, 16).replace("T", " ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Box({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <div className="text-[11px] text-subtle">{label}</div>
      <div className="mt-1 text-[18px] font-medium text-fg">{value}</div>
    </div>
  );
}
