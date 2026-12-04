"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { approveAdvertiserAction, rejectAdvertiserAction } from "./actions";

export type AdvertiserRow = {
  userId: string;
  companyName: string;
  website: string;
  email: string;
  country: string;
  phone: string;
  whatToPromote: string[];
  signupDate: string;
  verified: boolean;
  domain: string;
  status: "pending" | "approved" | "rejected";
  reason: string;
};

const badge = (tone: "green" | "amber" | "red" | "gray", label: string) => {
  const styles = {
    green: "bg-[#ECFDF3] text-[#067647]",
    amber: "bg-[#FFFAEB] text-[#B54708]",
    red: "bg-[#FEF3F2] text-[#B42318]",
    gray: "bg-[#F3F4F6] text-[#4B5563]",
  }[tone];
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${styles}`}>
      {label}
    </span>
  );
};

const statusBadge = (status: AdvertiserRow["status"]) =>
  status === "approved"
    ? badge("green", "Approved")
    : status === "rejected"
      ? badge("red", "Rejected")
      : badge("amber", "Pending");

export function AdvertisersTable({ rows }: { rows: AdvertiserRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const approve = (row: AdvertiserRow) => {
    setError(null);
    startTransition(async () => {
      const result = await approveAdvertiserAction(row.userId);
      if (!result.ok) {
        setError({ id: row.userId, message: result.error });
        return;
      }
      router.refresh();
    });
  };

  const reject = (row: AdvertiserRow) => {
    setError(null);
    startTransition(async () => {
      const result = await rejectAdvertiserAction(row.userId, reason);
      if (!result.ok) {
        setError({ id: row.userId, message: result.error });
        return;
      }
      setRejecting(null);
      setReason("");
      router.refresh();
    });
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1180px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB]">
              {["Company", "Website", "Email", "Country", "Phone", "What to Promote", "Signup", "Verify", "Admin", "Actions"].map(
                (heading) => (
                  <th
                    key={heading}
                    className="px-3 py-2.5 text-[10px] font-semibold tracking-[0.07em] text-[#6B7280] uppercase"
                  >
                    {heading}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-4 py-10 text-center text-[12px] text-[#6B7280]">
                  No advertiser accounts yet.
                </td>
              </tr>
            ) : null}
            {rows.map((row) => (
              <tr key={row.userId} className="border-b border-[#F3F4F6] align-top last:border-b-0">
                <td className="px-3 py-3">
                  <p className="text-[12px] font-semibold text-[#0F2340]">{row.companyName || "Not set"}</p>
                  <p className="mt-0.5 text-[10px] text-[#6B7280]">{row.domain || "No domain"}</p>
                </td>
                <td className="px-3 py-3 text-[12px] text-[#374151]">{row.website || "Not set"}</td>
                <td className="px-3 py-3 text-[12px] text-[#374151]">{row.email}</td>
                <td className="px-3 py-3 text-[12px] text-[#374151]">{row.country || "Not set"}</td>
                <td className="px-3 py-3 text-[12px] text-[#374151]">{row.phone || "Not set"}</td>
                <td className="px-3 py-3">
                  <div className="flex max-w-[180px] flex-wrap gap-1">
                    {row.whatToPromote.length ? (
                      row.whatToPromote.map((item) => (
                        <span
                          key={item}
                          className="inline-flex rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-1.5 py-0.5 text-[10px] font-medium text-[#374151]"
                        >
                          {item}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-[#9CA3AF]">None</span>
                    )}
                  </div>
                </td>
                <td className="px-3 py-3 text-[12px] text-[#374151]">{row.signupDate.slice(0, 10)}</td>
                <td className="px-3 py-3">{row.verified ? badge("green", "Verified") : badge("amber", "Pending")}</td>
                <td className="px-3 py-3">
                  {statusBadge(row.status)}
                  {row.status === "rejected" && row.reason ? (
                    <p className="mt-1 max-w-[180px] text-[10px] leading-4 text-[#B42318]">{row.reason}</p>
                  ) : null}
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => approve(row)}
                      disabled={pending || row.status === "approved"}
                      className="inline-flex h-7 items-center rounded-md bg-[#067647] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#05603A] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setRejecting(rejecting === row.userId ? null : row.userId);
                        setReason(row.reason);
                      }}
                      disabled={pending}
                      className="inline-flex h-7 items-center rounded-md bg-[#B42318] px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#912018] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Reject
                    </button>
                    <Link
                      href={`/admin/advertisers/${row.userId}`}
                      className="inline-flex h-7 items-center rounded-md border border-[#D1D5DB] bg-white px-2.5 text-[11px] font-semibold text-[#0F2340] transition-colors hover:bg-[#F9FAFB]"
                    >
                      View Details
                    </Link>
                  </div>
                  {error?.id === row.userId ? (
                    <p className="mt-1.5 max-w-[220px] text-[10px] font-medium text-[#B42318]">{error.message}</p>
                  ) : null}
                  {rejecting === row.userId ? (
                    <div className="mt-2 w-[240px] rounded-lg border border-[#E5E7EB] bg-[#FCFCFD] p-2.5">
                      <label
                        htmlFor={`reason-${row.userId}`}
                        className="mb-1 block text-[10px] font-semibold tracking-[0.04em] text-[#374151] uppercase"
                      >
                        Rejection reason
                      </label>
                      <textarea
                        id={`reason-${row.userId}`}
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        rows={3}
                        placeholder="Explain why this account was rejected."
                        className="w-full rounded-md border border-[#D1D5DB] bg-white px-2 py-1.5 text-[11px] leading-4 text-[#0F2340] outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]"
                      />
                      <div className="mt-1.5 flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => reject(row)}
                          disabled={pending}
                          className="inline-flex h-7 items-center rounded-md bg-[#B42318] px-2.5 text-[11px] font-semibold text-white disabled:opacity-50"
                        >
                          Confirm Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejecting(null);
                            setReason("");
                          }}
                          className="inline-flex h-7 items-center rounded-md border border-[#D1D5DB] bg-white px-2.5 text-[11px] font-semibold text-[#0F2340]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
