import Link from "next/link";
import type { ReactNode } from "react";

export const card = "rounded-xl border border-[#E5E7EB] bg-white";
export const buttonPrimary =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-50";
export const buttonSecondary =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3.5 text-[12px] font-semibold text-[#0F2340] transition-colors hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-50";
export const buttonDark =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0F2340] px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1A3357] disabled:cursor-not-allowed disabled:opacity-50";
export const buttonQuiet =
  "inline-flex h-8 items-center justify-center gap-1 rounded-md px-2 text-[12px] font-medium text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#0F2340]";
export const input =
  "h-10 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-[13px] text-[#0F2340] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]";
export const textarea =
  "w-full rounded-lg border border-[#D1D5DB] bg-white px-3 py-2.5 text-[13px] leading-5 text-[#0F2340] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#2563EB] focus:ring-2 focus:ring-[#DBEAFE]";
export const label = "mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#374151] uppercase";
export const help = "mt-1 text-[11px] leading-4 text-[#6B7280]";
export const tableHead =
  "border-b border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2.5 text-left text-[10px] font-semibold tracking-[0.07em] text-[#6B7280] uppercase";
export const tableCell = "border-b border-[#F3F4F6] px-3 py-3 text-[12px] text-[#374151]";

const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-[#F3F4F6] text-[#4B5563]" },
  PENDING_REVIEW: { label: "Pending Review", className: "bg-[#FFFAEB] text-[#B54708]" },
  LIVE: { label: "Live", className: "bg-[#ECFDF3] text-[#067647]" },
  PAUSED: { label: "Paused", className: "bg-[#F1F5F9] text-[#475569]" },
  REJECTED: { label: "Rejected", className: "bg-[#FEF3F2] text-[#B42318]" },
  CLOSED: { label: "Closed", className: "bg-[#F3F4F6] text-[#6B7280]" },
  PENDING: { label: "Pending", className: "bg-[#FFFAEB] text-[#B54708]" },
  APPROVED: { label: "Approved", className: "bg-[#ECFDF3] text-[#067647]" },
  PAID: { label: "Paid", className: "bg-[#ECFDF3] text-[#067647]" },
  FAILED: { label: "Failed", className: "bg-[#FEF3F2] text-[#B42318]" },
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] ?? { label: status.replaceAll("_", " "), className: "bg-[#F3F4F6] text-[#4B5563]" };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-[0.01em] ${style.className}`}
    >
      {style.label}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-[24px] leading-8 font-semibold tracking-[-0.025em] text-[#0F2340]">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-[13px] leading-5 text-[#6B7280]">{subtitle}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  href,
  cta,
  secondary,
  ctaVariant = "secondary",
}: {
  title: string;
  body: string;
  href?: string;
  cta?: string;
  secondary?: ReactNode;
  ctaVariant?: "primary" | "secondary";
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D1D5DB] bg-[#FCFCFD] px-6 py-14 text-center">
      <p className="text-[14px] font-semibold text-[#0F2340]">{title}</p>
      <p className="mt-1 max-w-md text-[12px] leading-5 text-[#6B7280]">{body}</p>
      {href && cta ? (
        <Link href={href} className={`${ctaVariant === "primary" ? buttonPrimary : buttonSecondary} mt-4`}>
          {cta}
        </Link>
      ) : null}
      {secondary ? <div className="mt-3">{secondary}</div> : null}
    </div>
  );
}

export function ErrorBanner({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-[12px] leading-5 font-medium text-[#B42318]">
      {children}
    </div>
  );
}

export function SuccessBanner({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="rounded-lg border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-2 text-[12px] leading-5 font-medium text-[#067647]">
      {children}
    </div>
  );
}

export function FraudScore({ value }: { value: number }) {
  const bad = value > 4;
  return (
    <span className={`tabular-nums ${bad ? "font-semibold text-[#B42318]" : "text-[#374151]"}`}>
      {value.toFixed(2)}%
    </span>
  );
}

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "Not yet";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "Not yet";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

export function relativeTime(value: Date | string) {
  const date = typeof value === "string" ? new Date(value) : value;
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date);
}

export function money(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function number(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number.isFinite(value) ? value : 0);
}

export function percent(value: number, digits = 1) {
  return `${(Number.isFinite(value) ? value : 0).toFixed(digits)}%`;
}

export function geoLabel(geos: string[]) {
  if (!geos.length) return "None";
  if (geos.length <= 3) return geos.join(", ");
  return `${geos.slice(0, 3).join(", ")} +${geos.length - 3}`;
}
