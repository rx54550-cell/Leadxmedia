import { cn } from "@leadxmedia/ui";
import Link from "next/link";

/** Link-based section tabs. The URL stays shareable and each tab keeps the active filters. */
export function TabNav({
  tabs,
}: {
  tabs: { key: string; label: string; href: string; active: boolean }[];
}) {
  return (
    <nav className="mb-4 flex flex-wrap gap-1 border-b border-border" aria-label="Sections">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={cn(
            "-mb-px inline-flex h-9 items-center border-b-2 px-3 text-[13px] transition-colors",
            t.active
              ? "border-[#0F2340] font-medium text-fg"
              : "border-transparent text-muted hover:text-fg",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
