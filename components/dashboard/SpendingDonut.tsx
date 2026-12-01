"use client";

import { useState } from "react";
import { manwon, won } from "@/lib/budget";
import type { Slice } from "@/lib/stats";

const COLORS = ["#6f9ff5", "#f287ad", "#4fcac4", "#a98cf0", "#f6c27a", "#b8bccf"];

// 지출 비중 도넛 — '항목별' / '분류별' 전환
export default function SpendingDonut({ byItem, byCategory }: { byItem: Slice[]; byCategory: Slice[] }) {
  const [mode, setMode] = useState<"item" | "category">("item");
  const slices = mode === "item" ? byItem : byCategory;
  const total = slices.reduce((a, s) => a + s.value, 0);

  const R = 70;
  const C = 2 * Math.PI * R;
  const GAP = slices.length > 1 ? 6 : 0;
  let offset = 0;

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">지출 비중</h2>
        <div role="tablist" className="flex rounded-lg bg-paper p-0.5 text-xs">
          {(
            [
              ["item", "항목별"],
              ["category", "분류별"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              role="tab"
              aria-selected={mode === v}
              onClick={() => setMode(v)}
              className={`rounded-md px-2.5 py-1 ${mode === v ? "bg-card font-semibold shadow-sm" : "text-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {total === 0 ? (
        <p className="py-16 text-center text-sm text-muted">이 달 지출이 없어요.</p>
      ) : (
        <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row xl:flex-col 2xl:flex-row">
          <div className="relative shrink-0">
            <svg viewBox="0 0 180 180" className="size-44 -rotate-90">
              <circle cx="90" cy="90" r={R} fill="none" stroke="#f4f2fb" strokeWidth="16" />
              {slices.map((s, i) => {
                const len = (s.value / total) * C;
                const dash = Math.max(0.1, len - GAP);
                const el = (
                  <circle
                    key={s.label}
                    cx="90"
                    cy="90"
                    r={R}
                    fill="none"
                    stroke={COLORS[i % COLORS.length]}
                    strokeWidth="16"
                    strokeLinecap="round"
                    strokeDasharray={`${dash} ${C - dash}`}
                    strokeDashoffset={-offset}
                  >
                    <title>{`${s.label} ${won(s.value)}`}</title>
                  </circle>
                );
                offset += len;
                return el;
              })}
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="text-xl font-bold tabular-nums">{manwon(total)}</p>
                <p className="text-xs text-muted">총 지출</p>
              </div>
            </div>
          </div>

          <ul className="w-full space-y-2.5 text-sm">
            {slices.map((s, i) => (
              <li key={s.label} className="flex items-center gap-2">
                <i className="size-2.5 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                <span className="min-w-0 flex-1 truncate text-muted">{s.label}</span>
                <span className="tabular-nums text-muted">{manwon(s.value)}</span>
                <span className="w-11 text-right font-semibold tabular-nums">
                  {Math.round((s.value / total) * 100)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
