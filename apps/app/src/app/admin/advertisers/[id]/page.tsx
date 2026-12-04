import { advertiserAccount, user } from "@leadxmedia/db";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { approvalFor } from "@/app/advertiser/_lib/approval";
import { requireAdmin } from "@/server/admin";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Advertiser · Admin" };
export const dynamic = "force-dynamic";

const cell = "border-b border-[#F3F4F6] px-3 py-3 text-[12px] text-[#374151] last:border-b-0";
const head = "w-48 border-b border-[#F3F4F6] px-3 py-3 text-[10px] font-semibold tracking-[0.06em] text-[#6B7280] uppercase last:border-b-0";

export default async function AdminAdvertiserDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [row] = await db()
    .select({
      userId: advertiserAccount.userId,
      companyName: advertiserAccount.companyName,
      website: advertiserAccount.website,
      domain: advertiserAccount.domain,
      domainToken: advertiserAccount.domainToken,
      domainVerifiedAt: advertiserAccount.domainVerifiedAt,
      domainCheckedAt: advertiserAccount.domainCheckedAt,
      domainLastError: advertiserAccount.domainLastError,
      country: advertiserAccount.country,
      phone: advertiserAccount.phone,
      whatToPromote: advertiserAccount.whatToPromote,
      createdAt: advertiserAccount.createdAt,
      email: user.email,
      name: user.name,
    })
    .from(advertiserAccount)
    .innerJoin(user, eq(user.id, advertiserAccount.userId))
    .where(eq(advertiserAccount.userId, id))
    .limit(1);
  if (!row) notFound();
  const approval = await approvalFor(row.userId);

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={row.companyName || "Advertiser"}
        description={`${row.email} · signed up ${row.createdAt.toISOString().slice(0, 10)}`}
      />
      <Link
        href="/admin/advertisers"
        className="mb-4 inline-flex text-[11px] font-semibold text-[#2563EB] hover:underline"
      >
        Back to advertisers
      </Link>

      <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
        <table className="w-full border-collapse text-left">
          <tbody>
            <tr>
              <th className={head}>Company</th>
              <td className={cell}>{row.companyName || "Not set"}</td>
            </tr>
            <tr>
              <th className={head}>Website</th>
              <td className={cell}>{row.website || "Not set"}</td>
            </tr>
            <tr>
              <th className={head}>Domain</th>
              <td className={cell}>
                <span className="font-mono">{row.domain || "Not set"}</span>
              </td>
            </tr>
            <tr>
              <th className={head}>Email</th>
              <td className={cell}>{row.email}</td>
            </tr>
            <tr>
              <th className={head}>Country</th>
              <td className={cell}>{row.country || "Not set"}</td>
            </tr>
            <tr>
              <th className={head}>Phone</th>
              <td className={cell}>{row.phone || "Not set"}</td>
            </tr>
            <tr>
              <th className={head}>What to Promote</th>
              <td className={cell}>{(row.whatToPromote ?? []).join(", ") || "Not set"}</td>
            </tr>
            <tr>
              <th className={head}>Signup Date</th>
              <td className={cell}>{row.createdAt.toISOString().slice(0, 10)}</td>
            </tr>
            <tr>
              <th className={head}>Verify Status</th>
              <td className={cell}>
                {row.domainVerifiedAt ? (
                  <span className="font-semibold text-[#067647]">Verified</span>
                ) : (
                  <span className="font-semibold text-[#B54708]">Pending</span>
                )}
              </td>
            </tr>
            <tr>
              <th className={head}>TXT Value</th>
              <td className={cell}>
                <span className="font-mono text-[11px]">{row.domainToken}</span>
              </td>
            </tr>
            <tr>
              <th className={head}>Last DNS Check</th>
              <td className={cell}>
                {row.domainCheckedAt ? row.domainCheckedAt.toISOString() : "Never"}
                {row.domainLastError ? <span className="mt-1 block text-[11px] text-[#B42318]">{row.domainLastError}</span> : null}
              </td>
            </tr>
            <tr>
              <th className={head}>Admin Status</th>
              <td className={cell}>
                <span
                  className={`font-semibold ${
                    approval.status === "approved"
                      ? "text-[#067647]"
                      : approval.status === "rejected"
                        ? "text-[#B42318]"
                        : "text-[#B54708]"
                  }`}
                >
                  {approval.status === "approved" ? "Approved" : approval.status === "rejected" ? "Rejected" : "Pending"}
                </span>
                {approval.reason ? <span className="mt-1 block text-[11px] text-[#B42318]">{approval.reason}</span> : null}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
