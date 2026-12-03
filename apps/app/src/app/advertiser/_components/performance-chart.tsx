"use client";

import { useMemo, useState } from "react";
import type { AdvertiserSeriesPoint } from "@/server/advertiser";

const W = 760;
const H = 240;
const PAD = { top: 14, right: 16, bottom: 30, left: 44 };

function linePath(values: number[], max: number, x: (i: number) => number, y: (v: number) => number) {
  return values
    .map((value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(max > 0 ? value : 0).toFixed(1)}`)
    .join(" ");
}

export function PerformanceChart({ series7, series30 }: { series7: AdvertiserSeriesPoint[]; series30: AdvertiserSeriesPoint[] }) {
  const [days, setDays] = useState<7 | 30>(7);
  const points = days === 7 ? series7 : series30;

  const { maxClicks, maxCost, clickPath, leadPath, xAt, yAt, costAt } = useMemo(() => {
    const maxClicks = Math.max(1, ...points.map((p) => Math.max(p.clicks, p.leads)));
    const maxCost = Math.max(0.01, ...points.map((p) => p.cost));
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const xAt = (index: number) => PAD.left + (points.length <= 1 ? innerW / 2 : (index / (points.length - 1)) * innerW);
    const yAt = (value: number) => PAD.top + innerH - (value / maxClicks) * innerH;
    const costAt = (value: number) => PAD.top + innerH - (value / maxCost) * innerH;
    return {
      maxClicks,
      maxCost,
      clickPath: linePath(
        points.map((p) => p.clicks),
        maxClicks,
        xAt,
        yAt,
      ),
      leadPath: linePath(
        points.map((p) => p.leads),
        maxClicks,
        xAt,
        yAt,
      ),
      xAt,
      yAt,
      costAt,
    };
  }, [points]);

  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const totals = points.reduce(
    (acc, point) => ({
      clicks: acc.clicks + point.clicks,
      leads: acc.leads + point.leads,
      cost: acc.cost + point.cost,
    }),
    { clicks: 0, leads: 0, cost: 0 },
  );
  const empty = totals.clicks === 0 && totals.leads === 0 && totals.cost === 0;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-[11px] font-medium text-[#4B5563]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#2563EB]" /> Clicks{" "}
            <span className="font-semibold tabular-nums text-[#0F2340]">{totals.clicks.toLocaleString("en-US")}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#0F2340]" /> Leads{" "}
            <span className="font-semibold tabular-nums text-[#0F2340]">{totals.leads.toLocaleString("en-US")}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm bg-[#CBD5E1]" /> Cost{" "}
            <span className="font-semibold tabular-nums text-[#0F2340]">
              ${totals.cost.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </span>
        </div>
        <div className="inline-flex rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-0.5">
          {([7, 30] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setDays(value)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                days === value ? "bg-white text-[#0F2340] shadow-sm" : "text-[#6B7280] hover:text-[#0F2340]"
              }`}
            >
              {value}D
            </button>
          ))}
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-[240px] w-full" role="img" aria-label={`Clicks, leads and cost over ${days} days`}>
          {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
            const y = PAD.top + innerH - fraction * innerH;
            return (
              <g key={fraction}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="#F3F4F6" strokeWidth="1" />
                <text x={PAD.left - 8} y={y + 3} textAnchor="end" fontSize="9" fill="#9CA3AF">
                  {Math.round(fraction * maxClicks)}
                </text>
              </g>
            );
          })}

          {points.map((point, index) => {
            const barWidth = Math.max(2, innerW / points.length - (days === 30 ? 1.5 : 6));
            const top = costAt(point.cost);
            return (
              <rect
                key={`bar-${point.day}`}
                x={xAt(index) - barWidth / 2}
                y={top}
                width={barWidth}
                height={Math.max(0, PAD.top + innerH - top)}
                rx="1.5"
                fill="#E2E8F0"
              />
            );
          })}

          <path d={clickPath} fill="none" stroke="#2563EB" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          <path d={leadPath} fill="none" stroke="#0F2340" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />

          {points.map((point, index) => (
            <g key={point.day}>
              <circle cx={xAt(index)} cy={yAt(point.clicks)} r="2.6" fill="#2563EB">
                <title>{`${point.label}: ${point.clicks} clicks`}</title>
              </circle>
              <circle cx={xAt(index)} cy={yAt(point.leads)} r="2.3" fill="#0F2340">
                <title>{`${point.label}: ${point.leads} leads`}</title>
              </circle>
              {(days === 7 || index % 5 === 0 || index === points.length - 1) && (
                <text x={xAt(index)} y={H - 8} textAnchor="middle" fontSize="9" fill="#9CA3AF">
                  {point.label}
                </text>
              )}
            </g>
          ))}
        </svg>
        {empty ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="rounded-md border border-[#E5E7EB] bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#6B7280]">
              No traffic in this period
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
