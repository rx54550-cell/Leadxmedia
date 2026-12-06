import { ShieldAlert } from "@leadxmedia/ui/icons";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";
import { publisherFraudAppeals, publisherFraudCases } from "@/server/admin-fraud";
import { AppealForm } from "./appeal-form";

export const metadata: Metadata = { title: "Fraud review" };
export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, { label: string; className: string }> = {
  REJECTED: { label: "Rejected — you can appeal", className: "bg-[#FEE2E2] text-[#991B1B]" },
  APPEALED: { label: "Appeal under review", className: "bg-[#DBEAFE] text-[#1D4ED8]" },
  OVERTURNED: { label: "Overturned — approved", className: "bg-[#DCFCE7] text-[#166534]" },
  UPHELD: { label: "Rejection upheld", className: "bg-[#FEE2E2] text-[#991B1B]" },
};

const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");

export default async function PublisherFraudPage() {
  const session = await getSession().catch(() => null);
  if (!session) redirect("/login?next=%2Fdashboard%2Ffraud");

  const [cases, appeals] = await Promise.all([
    publisherFraudCases(session.user.id),
    publisherFraudAppeals(session.user.id),
  ]);

  const latestAppeal = new Map<string, (typeof appeals)[number]>();
  for (const appeal of appeals) {
    if (!latestAppeal.has(appeal.caseId)) latestAppeal.set(appeal.caseId, appeal);
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-[#0F172A]">Fraud review</h1>
        <p className="mt-1 max-w-3xl text-[12px] text-[#64748B]">
          Every rejected conversion carries the exact reason and score band that produced it. If you
          believe the decision is wrong, send an appeal with the traffic source and sub id so a human
          can check it. Approved and paid conversions never change retroactively.
        </p>
      </div>

      {cases.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center">
          <ShieldAlert className="mx-auto size-8 text-[#94A3B8]" />
          <p className="mt-2 text-[13px] font-medium text-[#0F172A]">No rejected conversions</p>
          <p className="mt-1 text-[12px] text-[#64748B]">Your account has no fraud rejections on record.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {cases.map((row) => {
            const status = STATUS_STYLE[row.status] ?? { label: row.status, className: "bg-[#F1F5F9] text-[#475569]" };
            const appeal = latestAppeal.get(row.id);
            return (
              <div key={row.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-[#0F172A]">
                      {row.offerName ?? "Offer"} · score {row.score}/100
                    </p>
                    <p className="text-[11px] text-[#64748B]">Rejected {when(row.decidedAt ?? row.createdAt)}</p>
                  </div>
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${status.className}`}>
                    {status.label}
                  </span>
                </div>

                <div className="mt-3 rounded-xl bg-[#F8FAFC] p-3">
                  <p className="text-[10px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">Reason</p>
                  <p className="mt-1 text-[12px] text-[#0F172A]">{row.primaryReason || "Fraud review decision."}</p>
                  {row.decisionReason ? (
                    <p className="mt-1 text-[11px] text-[#64748B]">{row.decisionReason}</p>
                  ) : null}
                </div>

                {appeal ? (
                  <div className="mt-3 rounded-xl border border-[#E2E8F0] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold tracking-[0.06em] text-[#64748B] uppercase">
                        Your appeal · {when(appeal.createdAt)}
                      </p>
                      <span className="text-[11px] font-semibold text-[#475569]">{appeal.status}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-[12px] text-[#334155]">{appeal.message}</p>
                    {appeal.resolutionNote ? (
                      <p className="mt-2 text-[11px] text-[#64748B]">Reviewer: {appeal.resolutionNote}</p>
                    ) : null}
                  </div>
                ) : null}

                {row.status === "REJECTED" && !appeal ? <AppealForm caseId={row.id} /> : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
