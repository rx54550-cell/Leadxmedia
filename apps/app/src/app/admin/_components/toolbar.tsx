import Link from "next/link";

export type ToolbarFilter = {
  name: string;
  label: string;
  value?: string;
  options: { value: string; label: string }[];
};

/**
 * Search + filter bar shared by every admin list. A plain GET form keeps the URL shareable and
 * works without JavaScript; the Export CSV link carries the same query string as the list.
 */
export function AdminToolbar({
  action,
  q,
  searchPlaceholder = "Search…",
  filters = [],
  exportHref,
  extra,
}: {
  action: string;
  q?: string;
  searchPlaceholder?: string;
  filters?: ToolbarFilter[];
  exportHref?: string;
  extra?: React.ReactNode;
}) {
  return (
    <form action={action} method="get" className="mb-4 flex flex-wrap items-end gap-2">
      <label className="flex min-w-[200px] flex-1 flex-col gap-1">
        <span className="text-[11px] font-medium text-muted">Search</span>
        <input
          type="search"
          name="q"
          defaultValue={q ?? ""}
          placeholder={searchPlaceholder}
          className="h-9 rounded-md border border-border bg-surface px-2.5 text-[13px] text-fg outline-none focus:border-border-strong"
        />
      </label>
      {filters.map((f) => (
        <label key={f.name} className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted">{f.label}</span>
          <select
            name={f.name}
            defaultValue={f.value ?? ""}
            className="h-9 min-w-[130px] rounded-md border border-border bg-surface px-2 text-[13px] text-fg outline-none focus:border-border-strong"
          >
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      <button
        type="submit"
        className="h-9 rounded-md bg-[#0F2340] px-3 text-[13px] font-medium text-white hover:opacity-90"
      >
        Apply
      </button>
      <Link
        href={action}
        className="inline-flex h-9 items-center rounded-md border border-border px-3 text-[13px] text-muted hover:text-fg"
      >
        Reset
      </Link>
      {exportHref ? (
        <a
          href={exportHref}
          className="inline-flex h-9 items-center rounded-md border border-border px-3 text-[13px] font-medium text-fg hover:bg-surface-2"
        >
          Export CSV
        </a>
      ) : null}
      {extra}
    </form>
  );
}
