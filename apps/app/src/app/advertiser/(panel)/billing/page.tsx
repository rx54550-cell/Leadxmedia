import type { Metadata } from "next";
import { requireAdvertiser } from "../../_lib/session";
import { LOW_BALANCE_THRESHOLD, listAdvertiserInvoices, runAdvertiserMaintenance } from "@/server/advertiser";
import { AddFundsButton } from "../../_components/add-funds";
import {
  buttonSecondary,
  card,
  EmptyState,
  formatDate,
  money,
  PageHeader,
  StatusBadge,
  tableCell,
  tableHead,
} from "../../_components/ui";

export const metadata: Metadata = { title: "Billing" };
export const dynamic = "force-dynamic";

export default async function AdvertiserBillingPage() {
  const session = await requireAdvertiser();
  const account = await runAdvertiserMaintenance(session.user.id);
  const invoices = await listAdvertiserInvoices(session.user.id);
  const low = account.balance < LOW_BALANCE_THRESHOLD;
  const total = money(account.balance + account.escrow);

  return (
    <div>
      <PageHeader
        title="Billing"
        subtitle="Prepaid balance, campaign escrow, and deposit invoices. Deposits are credited only after finance verifies the transaction."
        action={<AddFundsButton />}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className={`${card} p-4`}>
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">Available Balance</p>
          <p className="mt-2 text-[26px] leading-8 font-semibold tracking-[-0.03em] tabular-nums text-[#0F2340]">
            {money(account.balance)}
          </p>
          <p className="mt-1 text-[11px] text-[#6B7280]">Spendable now and used to reserve new campaign budgets.</p>
        </div>
        <div className={`${card} p-4`}>
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">Escrow</p>
          <p className="mt-2 text-[26px] leading-8 font-semibold tracking-[-0.03em] tabular-nums text-[#0F2340]">
            {money(account.escrow)}
          </p>
          <p className="mt-1 text-[11px] text-[#6B7280]">
            Reserved against campaign budgets. Unused escrow returns to balance when a campaign closes.
          </p>
        </div>
        <div className={`${card} p-4`}>
          <p className="text-[10px] font-semibold tracking-[0.08em] text-[#6B7280] uppercase">Total Funds</p>
          <p className="mt-2 text-[26px] leading-8 font-semibold tracking-[-0.03em] tabular-nums text-[#0F2340]">{total}</p>
          <p className="mt-1 text-[11px] text-[#6B7280]">Available balance plus escrowed budget.</p>
        </div>
      </div>

      <div
        className={`mt-4 rounded-xl border px-4 py-3 ${
          low ? "border-[#FDE68A] bg-[#FFFBEB]" : "border-[#E5E7EB] bg-[#F9FAFB]"
        }`}
      >
        <p className={`text-[12px] font-semibold ${low ? "text-[#92400E]" : "text-[#0F2340]"}`}>
          {low
            ? `Available balance is below ${money(LOW_BALANCE_THRESHOLD)}. Live campaigns were paused automatically.`
            : `Auto-pause rule: below ${money(LOW_BALANCE_THRESHOLD)} available balance`}
        </p>
        <p className={`mt-0.5 text-[11px] leading-5 ${low ? "text-[#92400E]" : "text-[#6B7280]"}`}>
          When available balance drops below {money(LOW_BALANCE_THRESHOLD)}, every live campaign is paused and the
          account owner is emailed. Escrow already reserved is unaffected. Add funds, then resume campaigns from the
          campaign page.
        </p>
      </div>

      <section className={`${card} mt-4 overflow-hidden`}>
        <div className="border-b border-[#F3F4F6] px-4 py-3">
          <h2 className="text-[13px] font-semibold text-[#0F2340]">Invoices</h2>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">
            Every deposit request, its status, and a downloadable PDF receipt.
          </p>
        </div>

        {invoices.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <thead>
                <tr>
                  <th className={tableHead}>Date</th>
                  <th className={`${tableHead} text-right`}>Amount</th>
                  <th className={tableHead}>Status</th>
                  <th className={`${tableHead} text-right`}>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td className={tableCell}>
                      <span className="font-medium text-[#0F2340]">{formatDate(invoice.createdAt)}</span>
                      <span className="mt-0.5 block text-[10px] text-[#6B7280]">
                        {invoice.number} · {invoice.method}
                      </span>
                    </td>
                    <td className={`${tableCell} text-right font-semibold tabular-nums text-[#0F2340]`}>
                      {money(invoice.amount)}
                    </td>
                    <td className={tableCell}>
                      <StatusBadge status={invoice.status} />
                    </td>
                    <td className={`${tableCell} text-right`}>
                      <a
                        href={`/advertiser/billing/invoices/${invoice.id}`}
                        className={buttonSecondary}
                        download={`${invoice.number}.pdf`}
                      >
                        Download PDF
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <EmptyState
              title="No invoices yet"
              body="Submit a deposit to create your first invoice. It stays pending until finance verifies the transaction, and the PDF receipt is always available here."
              secondary={<AddFundsButton variant="outline" />}
            />
          </div>
        )}
      </section>
    </div>
  );
}
