import { Card } from "@leadxmedia/ui";
import { BadgeCheck, FileText, Scales, ShieldCheck, UserPlus } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Stat } from "@/components/page";
import { int, usd } from "@/lib/network-format";
import { canAdmin, requireAdminPermission } from "@/server/admin-rbac";
import {
  complianceSummary,
  listAdvertiserKyc,
  listAgreements,
  listPublisherKyc,
  type AgreementFilters,
  type KycFilters,
} from "@/server/admin-compliance";
import { ActionForm, Select } from "../_components/action-form";
import { TabNav } from "../_components/tabs";
import { AdminToolbar } from "../_components/toolbar";
import {
  advertiserKycFormAction,
  agreementStatusFormAction,
  publisherKycFormAction,
} from "./actions";

export const metadata: Metadata = { title: "Compliance · Admin" };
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

const kycTone = (s: string): keyof typeof TONES =>
  s === "VERIFIED" ? "green" : s === "PENDING" ? "amber" : s === "REJECTED" ? "red" : "gray";

const agreementTone = (s: string): keyof typeof TONES =>
  s === "APPROVED" ? "green" : s === "PENDING" ? "amber" : s === "REJECTED" ? "red" : "blue";

type Tab = "overview" | "advertiser" | "publisher" | "agreements";
const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "advertiser", label: "Advertiser KYC" },
  { key: "publisher", label: "Publisher KYC" },
  { key: "agreements", label: "Agreements" },
];

const KYC_OPTIONS = [
  { value: "NOT_SUBMITTED", label: "Not submitted" },
  { value: "PENDING", label: "Pending" },
  { value: "VERIFIED", label: "Verified" },
  { value: "REJECTED", label: "Rejected" },
];
const KYC_FILTER = [{ value: "", label: "All KYC statuses" }, ...KYC_OPTIONS];
const AGREEMENT_OPTIONS = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "PAUSED", label: "Paused" },
];

function DocLink({ href, label }: { href: string; label: string }) {
  if (!href) return <span className="text-subtle">—</span>;
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] font-medium text-[#2563EB] hover:underline">
      <FileText className="size-3" /> {label}
    </a>
  );
}

export default async function AdminCompliancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireAdminPermission("compliance.read");
  const sp = await searchParams;
  const requested = first(sp.tab) as Tab;
  const tab: Tab = ["advertiser", "publisher", "agreements"].includes(requested) ? requested : "overview";
  const common = { q: first(sp.q), from: first(sp.from), to: first(sp.to) };
  const kycFilters: KycFilters = { ...common, status: first(sp.status) };
  const agreementFilters: AgreementFilters = { ...common, status: first(sp.status) };

  const summary = await complianceSummary();
  const advertiserKyc =
    tab === "advertiser"
      ? await listAdvertiserKyc(kycFilters)
      : tab === "overview"
        ? await listAdvertiserKyc({ status: "PENDING" })
        : [];
  const publisherKyc =
    tab === "publisher"
      ? await listPublisherKyc(kycFilters)
      : tab === "overview"
        ? await listPublisherKyc({ status: "PENDING" })
        : [];
  const agreements = await listAgreements(tab === "agreements" ? agreementFilters : { status: "PENDING" });

  const canWrite = canAdmin(ctx, "compliance.write");
  const activeFilters = tab === "agreements" ? agreementFilters : kycFilters;
  const qs = new URLSearchParams(Object.entries(activeFilters).filter(([, v]) => v) as [string, string][]).toString();
  const withTab = (key: string) => {
    const p = new URLSearchParams(qs);
    p.set("tab", key);
    return p.toString();
  };

  const statusOptions =
    tab === "agreements"
      ? [{ value: "", label: "All agreement statuses" }, ...AGREEMENT_OPTIONS]
      : KYC_FILTER;

  return (
    <>
      <PageHeader
        title="Compliance"
        description="KYC for advertisers and publishers, plus the per-publisher terms each advertiser has agreed. Decisions are stored with a note and an audit entry."
      />
      <TabNav
        tabs={TABS.map((t) => ({
          key: t.key,
          label: t.label,
          href: `/admin/compliance?${withTab(t.key)}`,
          active: t.key === tab,
        }))}
      />

      {tab === "overview" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              label="Advertiser KYC pending"
              value={int(summary.advertiser.pending)}
              sub={<><b>{int(summary.advertiser.verified)}</b> verified · {int(summary.advertiser.rejected)} rejected</>}
              icon={ShieldCheck}
            />
            <Stat
              label="Publisher KYC pending"
              value={int(summary.publisher.pending)}
              sub={<><b>{int(summary.publisher.verified)}</b> verified · {int(summary.publisher.rejected)} rejected</>}
              icon={UserPlus}
            />
            <Stat
              label="Agreements pending"
              value={int(summary.agreements.pending)}
              sub={<><b>{int(summary.agreements.approved)}</b> approved · {int(summary.agreements.paused)} paused</>}
              icon={Scales}
            />
            <Stat
              label="KYC coverage"
              value={`${summary.advertiser.verified + summary.publisher.verified}`}
              sub="Verified accounts across both sides"
              icon={BadgeCheck}
            />
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-[13px] font-medium text-fg">Advertiser KYC waiting</h2>
                <Link href={`/admin/compliance?${withTab("advertiser")}`} className="text-[11px] font-medium text-[#2563EB] hover:underline">View all</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left">
                  <thead><tr>{["Company", "Contact", "Status", "Since"].map((h) => <th key={h} className={head}>{h}</th>)}</tr></thead>
                  <tbody>
                    {advertiserKyc.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-[12px] text-subtle">No advertiser KYC waiting.</td></tr> : null}
                    {advertiserKyc.map((r) => (
                      <tr key={r.userId}>
                        <td className={cell}><span className="font-medium text-fg">{r.companyName || r.name || r.email}</span></td>
                        <td className={cell}>{r.email}</td>
                        <td className={cell}><Pill tone={kycTone(r.kycStatus)}>{r.kycStatus.replaceAll("_", " ")}</Pill></td>
                        <td className={cell}>{when(r.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-[13px] font-medium text-fg">Publisher KYC waiting</h2>
                <Link href={`/admin/compliance?${withTab("publisher")}`} className="text-[11px] font-medium text-[#2563EB] hover:underline">View all</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left">
                  <thead><tr>{["Publisher", "Contact", "Status", "Since"].map((h) => <th key={h} className={head}>{h}</th>)}</tr></thead>
                  <tbody>
                    {publisherKyc.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-[12px] text-subtle">No publisher KYC waiting.</td></tr> : null}
                    {publisherKyc.map((r) => (
                      <tr key={r.userId}>
                        <td className={cell}><span className="font-medium text-fg">{r.companyName || r.name || r.email}</span></td>
                        <td className={cell}>{r.email}</td>
                        <td className={cell}><Pill tone={kycTone(r.kycStatus)}>{r.kycStatus.replaceAll("_", " ")}</Pill></td>
                        <td className={cell}>{when(r.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <Card className="mt-4 overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-[13px] font-medium text-fg">Agreements waiting</h2>
              <Link href={`/admin/compliance?${withTab("agreements")}`} className="text-[11px] font-medium text-[#2563EB] hover:underline">View all</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead><tr>{["Advertiser", "Publisher", "Private payout", "Status", "Updated"].map((h) => <th key={h} className={head}>{h}</th>)}</tr></thead>
                <tbody>
                  {agreements.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-[12px] text-subtle">No agreements waiting.</td></tr> : null}
                  {agreements.map((r) => (
                    <tr key={r.id}>
                      <td className={cell}><span className="font-medium text-fg">{r.advertiserCompany}</span><div className="text-subtle">{r.advertiserEmail}</div></td>
                      <td className={cell}><div>{r.publisherName || r.publisherEmail}</div><div className="text-subtle">{r.publisherEmail}</div></td>
                      <td className={cell}>{r.privatePayout != null ? usd(r.privatePayout) : "Offer default"}</td>
                      <td className={cell}><Pill tone={agreementTone(r.status)}>{r.status}</Pill></td>
                      <td className={cell}>{when(r.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : null}

      {tab !== "overview" ? (
        <AdminToolbar
          action="/admin/compliance"
          q={common.q}
          searchPlaceholder={tab === "agreements" ? "Advertiser, publisher…" : "Email, name, company…"}
          exportHref={`/admin/compliance/export?${withTab(tab)}`}
          filters={[{ name: "status", label: "Status", value: first(sp.status), options: statusOptions }]}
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

      {tab === "advertiser" ? (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left">
              <thead><tr>{["Company", "Country", "Docs", "KYC", canWrite ? "Review" : ""].filter(Boolean).map((h) => <th key={h} className={head}>{h}</th>)}</tr></thead>
              <tbody>
                {advertiserKyc.length === 0 ? <tr><td colSpan={canWrite ? 5 : 4} className="px-4 py-10 text-center text-[12px] text-subtle">No advertisers match these filters.</td></tr> : null}
                {advertiserKyc.map((r) => (
                  <tr key={r.userId}>
                    <td className={cell}>
                      <div className="font-medium text-fg">{r.companyName || r.name || r.email}</div>
                      <div className="text-subtle">{r.email}</div>
                    </td>
                    <td className={cell}>{r.country || "—"}<div className="text-subtle">{r.accountStatus}</div></td>
                    <td className={cell}>
                      <div className="flex flex-col gap-1">
                        <DocLink href={r.kycCompanyDoc} label="Company doc" />
                        <DocLink href={r.kycIdentityDoc} label="Identity doc" />
                      </div>
                    </td>
                    <td className={cell}><Pill tone={kycTone(r.kycStatus)}>{r.kycStatus.replaceAll("_", " ")}</Pill>{r.kycNote ? <div className="mt-1 max-w-[220px] text-[10px] text-subtle">{r.kycNote}</div> : null}</td>
                    {canWrite ? (
                      <td className={cell}>
                        <ActionForm action={advertiserKycFormAction} submit="Save KYC" compact>
                          <input type="hidden" name="id" value={r.userId} />
                          <Select label="Status" name="kycStatus" defaultValue={r.kycStatus} options={KYC_OPTIONS} />
                          <input name="note" defaultValue={r.kycNote} placeholder="Review note" className="h-8 w-[220px] rounded-md border border-border bg-surface px-2 text-[11px] text-fg outline-none" />
                        </ActionForm>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === "publisher" ? (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left">
              <thead><tr>{["Publisher", "Country", "Docs", "KYC", canWrite ? "Review" : ""].filter(Boolean).map((h) => <th key={h} className={head}>{h}</th>)}</tr></thead>
              <tbody>
                {publisherKyc.length === 0 ? <tr><td colSpan={canWrite ? 5 : 4} className="px-4 py-10 text-center text-[12px] text-subtle">No publishers match these filters.</td></tr> : null}
                {publisherKyc.map((r) => (
                  <tr key={r.userId}>
                    <td className={cell}>
                      <div className="font-medium text-fg">{r.companyName || r.name || r.email}</div>
                      <div className="text-subtle">{r.email}</div>
                    </td>
                    <td className={cell}>{r.country || "—"}<div className="text-subtle">{r.approvalStatus}</div></td>
                    <td className={cell}>
                      <div className="flex flex-col gap-1">
                        <DocLink href={r.kycDocument} label="KYC doc" />
                        <DocLink href={r.kycIdentityDoc} label="Identity doc" />
                      </div>
                    </td>
                    <td className={cell}><Pill tone={kycTone(r.kycStatus)}>{r.kycStatus.replaceAll("_", " ")}</Pill>{r.kycNote ? <div className="mt-1 max-w-[220px] text-[10px] text-subtle">{r.kycNote}</div> : null}</td>
                    {canWrite ? (
                      <td className={cell}>
                        <ActionForm action={publisherKycFormAction} submit="Save KYC" compact>
                          <input type="hidden" name="id" value={r.userId} />
                          <Select label="Status" name="kycStatus" defaultValue={r.kycStatus} options={KYC_OPTIONS} />
                          <input name="note" defaultValue={r.kycNote} placeholder="Review note" className="h-8 w-[220px] rounded-md border border-border bg-surface px-2 text-[11px] text-fg outline-none" />
                        </ActionForm>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === "agreements" ? (
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left">
              <thead><tr>{["Advertiser", "Publisher", "Private payout", "Status", "Note", canWrite ? "Review" : ""].filter(Boolean).map((h) => <th key={h} className={head}>{h}</th>)}</tr></thead>
              <tbody>
                {agreements.length === 0 ? <tr><td colSpan={canWrite ? 6 : 5} className="px-4 py-10 text-center text-[12px] text-subtle">No agreements match these filters.</td></tr> : null}
                {agreements.map((r) => (
                  <tr key={r.id}>
                    <td className={cell}><div className="font-medium text-fg">{r.advertiserCompany}</div><div className="text-subtle">{r.advertiserEmail}</div></td>
                    <td className={cell}><div>{r.publisherName || r.publisherEmail}</div><div className="text-subtle">{r.publisherEmail}</div></td>
                    <td className={cell}>{r.privatePayout != null ? usd(r.privatePayout) : "Offer default"}</td>
                    <td className={cell}><Pill tone={agreementTone(r.status)}>{r.status}</Pill></td>
                    <td className={cell}><span className="max-w-[240px] break-words">{r.note || "—"}</span></td>
                    {canWrite ? (
                      <td className={cell}>
                        <ActionForm action={agreementStatusFormAction} submit="Save" compact>
                          <input type="hidden" name="id" value={r.id} />
                          <Select label="Status" name="status" defaultValue={r.status} options={AGREEMENT_OPTIONS} />
                        </ActionForm>
                      </td>
                    ) : null}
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
