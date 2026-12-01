"use client";

import { useState } from "react";
import { manwon, won } from "@/lib/budget";
import type { Slice } from "@/lib/stats";

const COLORS = ["#6f9ff5", "#f287ad", "#4fcac4", "#a98cf0", "#f6c27a", "#b8bccf"];

// 지출 비중 도넛 — '항목별' / '분류별' 전환.
// 도넛은 위, 범례는 아래 전체 폭 → 긴 항목 이름이 잘리지 않고 카드 높이도 채움.
export default function SpendingDonut({ byItem, byCategory }: { byItem: Slice[]; byCategory: Slice[] }) {
  const [mode, setMode] = useState<"item" | "category">("item");
  const slices = mode === "item" ? byItem : byCategory;
  const total = slices.reduce((a, s) => a + s.value, 0);

  const R = 64;
  const STROKE = 18;
  const C = 2 * Math.PI * R;
  const GAP = slices.length > 1 ? 3 : 0; // 조각 사이 간격 (둥근 끝 대신 평평한 끝 + 간격 → 겹침 없음)
  let offset = 0;

  return (
    <div className="flex h-full flex-col">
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
        <p className="flex flex-1 items-center justify-center py-16 text-sm text-muted">이 달 지출이 없어요.</p>
      ) : (
        <div className="flex flex-1 flex-col justify-center gap-6 pt-5">
          <div className="relative mx-auto">
            <svg viewBox="0 0 160 160" className="size-44 -rotate-90">
              <circle cx="80" cy="80" r={R} fill="none" stroke="#f4f2fb" strokeWidth={STROKE} />
              {slices.map((s, i) => {
                const len = (s.value / total) * C;
                const dash = Math.max(0.5, len - GAP);
                const el = (
                  <circle
                    key={s.label}
                    cx="80"
                    cy="80"
                    r={R}
                    fill="none"
                    stroke={COLORS[i % COLORS.length]}
                    strokeWidth={STROKE}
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
                <p className="text-2xl font-bold tabular-nums">{manwon(total)}</p>
                <p className="text-xs text-muted">총 지출</p>
              </div>
            </div>
          </div>

          <ul className="divide-y divide-line text-sm">
            {slices.map((s, i) => (
              <li key={s.label} className="grid grid-cols-[auto_1fr_auto_3rem] items-center gap-3 py-2.5">
                <i className="size-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                <span className="truncate" title={s.label}>
                  {s.label}
                </span>
                <span className="text-muted tabular-nums">{manwon(s.value)}</span>
                <span className="text-right font-semibold tabular-nums">{Math.round((s.value / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
