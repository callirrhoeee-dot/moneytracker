import { manwon, monthTitle, won } from "@/lib/budget";
import type { MonthStat } from "@/lib/stats";

type Point = { key: string; stat: MonthStat | null };

const W = 680;
const H = 260;
const PAD = { top: 16, right: 12, bottom: 30, left: 48 };

// 월별 수입·지출(막대) + 저축 가능액(선). 데이터 없는 달은 비워 둠.
export default function TrendChart({ points, focusKey }: { points: Point[]; focusKey: string }) {
  const values = points.flatMap((p) => (p.stat ? [p.stat.income, p.stat.expense, p.stat.savings] : []));
  const max = niceMax(Math.max(1, ...values));
  const min = Math.min(0, ...values);
  const span = max - min || 1;

  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const step = innerW / points.length;
  const barW = Math.min(14, step * 0.28);
  const y = (v: number) => PAD.top + innerH - ((v - min) / span) * innerH;
  const cx = (i: number) => PAD.left + step * i + step / 2;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => min + span * t);
  const line = points
    .map((p, i) => (p.stat ? { x: cx(i), y: y(p.stat.savings), p } : null))
    .filter((v): v is NonNullable<typeof v> => v !== null);
  const path = line.map((pt, i) => `${i ? "L" : "M"}${pt.x},${pt.y}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="월별 수입·지출·저축 흐름">
      <defs>
        <linearGradient id="g-income" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#6f9ff5" />
          <stop offset="1" stopColor="#a9c6fb" />
        </linearGradient>
        <linearGradient id="g-expense" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f287ad" />
          <stop offset="1" stopColor="#f9bfd3" />
        </linearGradient>
      </defs>

      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#ebe9f4" strokeDasharray={t === 0 ? "" : "3 4"} />
          <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#9a9eb5">
            {manwon(t)}
          </text>
        </g>
      ))}

      {points.map((p, i) => {
        const focus = p.key === focusKey;
        return (
          <g key={p.key}>
            {focus && (
              <rect x={cx(i) - step / 2 + 2} y={PAD.top} width={step - 4} height={innerH} rx="10" fill="#eef0fe" />
            )}
            {p.stat && (
              <>
                <rect
                  x={cx(i) - barW - 1.5}
                  y={y(p.stat.income)}
                  width={barW}
                  height={Math.max(0, y(0) - y(p.stat.income))}
                  rx={barW / 2.5}
                  fill="url(#g-income)"
                >
                  <title>{`${monthTitle(p.key)} 수입 ${won(p.stat.income)}`}</title>
                </rect>
                <rect
                  x={cx(i) + 1.5}
                  y={y(p.stat.expense)}
                  width={barW}
                  height={Math.max(0, y(0) - y(p.stat.expense))}
                  rx={barW / 2.5}
                  fill="url(#g-expense)"
                >
                  <title>{`${monthTitle(p.key)} 지출 ${won(p.stat.expense)}`}</title>
                </rect>
              </>
            )}
            <text
              x={cx(i)}
              y={H - 8}
              textAnchor="middle"
              fontSize="11"
              fill={focus ? "#6a7cf2" : "#9a9eb5"}
              fontWeight={focus ? 700 : 400}
            >
              {Number(p.key.slice(5))}월
            </text>
          </g>
        );
      })}

      {line.length > 1 && <path d={path} fill="none" stroke="#a98cf0" strokeWidth="2.5" strokeLinejoin="round" />}
      {line.map((pt) => (
        <g key={pt.p.key}>
          <circle cx={pt.x} cy={pt.y} r="4.5" fill="#fff" stroke="#a98cf0" strokeWidth="2.5">
            <title>{`${monthTitle(pt.p.key)} 저축 가능액 ${won(pt.p.stat!.savings)}`}</title>
          </circle>
          <text
            x={pt.x}
            y={pt.y - 10}
            textAnchor="middle"
            fontSize="11"
            fontWeight={700}
            fill={pt.p.stat!.savings < 0 ? "#e2557d" : "#8a6be6"}
            stroke="#fff"
            strokeWidth="3"
            paintOrder="stroke"
          >
            {manwon(pt.p.stat!.savings)}
          </text>
        </g>
      ))}
    </svg>
  );
}

function niceMax(v: number) {
  const unit = 1_000_000;
  return Math.ceil((v * 1.1) / unit) * unit;
}

export function TrendLegend() {
  return (
    <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
      <span className="flex items-center gap-1.5">
        <i className="size-2.5 rounded-full bg-sky" /> 수입
      </span>
      <span className="flex items-center gap-1.5">
        <i className="size-2.5 rounded-full bg-rose" /> 지출
      </span>
      <span className="flex items-center gap-1.5">
        <i className="size-2.5 rounded-full border-2 border-lilac bg-white" /> 저축 가능액
      </span>
    </div>
  );
}
