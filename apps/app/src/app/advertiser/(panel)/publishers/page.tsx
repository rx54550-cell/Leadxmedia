import type { Metadata } from "next";
import { requireAdvertiser } from "../../_lib/session";
import { listAdvertiserPublishers } from "@/server/advertiser";
import { PublisherRowActions } from "../../_components/publisher-row-actions";
import {
  card,
  EmptyState,
  formatDate,
  FraudScore,
  money,
  number,
  PageHeader,
  percent,
  StatusBadge,
  tableCell,
  tableHead,
} from "../../_components/ui";

export const metadata: Metadata = { title: "Publishers" };
export const dynamic = "force-dynamic";

export default async function AdvertiserPublishersPage() {
  const session = await requireAdvertiser();
  const publishers = await listAdvertiserPublishers(session.user.id);

  return (
    <div>
      <PageHeader
        title="Publishers"
        subtitle="Publishers are identified by ID, never by email. A private payout overrides the campaign base payout for that publisher only. Approving a publisher allows your offers on their traffic."
      />

      {publishers.length ? (
        <section className={`${card} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] border-collapse text-left">
              <thead>
                <tr>
                  <th className={tableHead}>Publisher ID</th>
                  <th className={tableHead}>Traffic Source</th>
                  <th className={`${tableHead} text-right`}>Leads</th>
                  <th className={`${tableHead} text-right`}>CR</th>
                  <th className={`${tableHead} text-right`}>Fraud Score</th>
                  <th className={`${tableHead} text-right`}>Private Payout</th>
                  <th className={tableHead}>Status</th>
                  <th className={tableHead}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {publishers.map((publisher) => (
                  <tr key={publisher.publisherId}>
                    <td className={tableCell}>
                      <span className="font-mono text-[11px] font-semibold text-[#0F2340]">{publisher.code}</span>
                      <span className="mt-0.5 block text-[10px] text-[#9CA3AF]">
                        {publisher.lastSeen ? `Last traffic ${formatDate(publisher.lastSeen)}` : "No traffic yet"}
                      </span>
                    </td>
                    <td className={`${tableCell} max-w-[200px] truncate`} title={publisher.trafficSource}>
                      {publisher.trafficSource || "Not reported"}
                    </td>
                    <td className={`${tableCell} text-right tabular-nums`}>{number(publisher.leads)}</td>
                    <td className={`${tableCell} text-right tabular-nums`}>{percent(publisher.cr, 2)}</td>
                    <td className={`${tableCell} text-right tabular-nums`}>
                      <FraudScore value={publisher.fraudScore} />
                    </td>
                    <td className={`${tableCell} text-right tabular-nums`}>
                      {publisher.privatePayout == null ? (
                        <span className="text-[#9CA3AF]">Base payout</span>
                      ) : (
                        <span className="font-semibold text-[#0F2340]">{money(publisher.privatePayout)}</span>
                      )}
                    </td>
                    <td className={tableCell}>
                      <StatusBadge status={publisher.status} />
                    </td>
                    <td className={tableCell}>
                      <PublisherRowActions
                        publisherId={publisher.publisherId}
                        code={publisher.code}
                        status={publisher.status}
                        privatePayout={publisher.privatePayout}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <EmptyState
          title="No publishers yet"
          body="Publishers appear here after they send traffic to your live offers. You can then approve, reject, pause, or set a private payout for each one."
          href="/advertiser/campaigns"
          cta="View campaigns"
        />
      )}

      <div className={`${card} mt-4 p-4`}>
        <h2 className="text-[12px] font-semibold text-[#0F2340]">How publisher payouts work</h2>
        <ul className="mt-2 space-y-1 text-[11px] leading-5 text-[#6B7280]">
          <li>Approved: traffic is allowed and conversions are billable at the base or private payout.</li>
          <li>Rejected: traffic is blocked and no new conversions from this publisher are billable.</li>
          <li>Paused: traffic stops without changing historical reporting or ledger entries.</li>
          <li>Private payout: stored per advertiser and publisher, never visible to other advertisers.</li>
        </ul>
      </div>
    </div>
  );
}
