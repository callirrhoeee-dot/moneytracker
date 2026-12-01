import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  HandCoins,
  PiggyBank,
  Receipt,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { getMember } from "@/lib/member";
import { loadAllMonths } from "@/lib/data";
import { addMonths, currentMonthKey, isMonthKey, manwon, monthTitle, toMonthKey, won } from "@/lib/budget";
import {
  changePct,
  expenseByCategory,
  expenseByItem,
  installments,
  monthStat,
  trendWindow,
  variableIncomeRows,
  yearProgress,
  type MonthStat,
} from "@/lib/stats";
import TrendChart, { TrendLegend } from "@/components/dashboard/TrendChart";
import SpendingDonut from "@/components/dashboard/SpendingDonut";

export const metadata = { title: "대시보드 · 우리 가계부" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const member = await getMember();
  const { months, error } = await loadAllMonths();

  const requested = isMonthKey(m) ? m : currentMonthKey();

  if (error) return <main className="p-8 text-sm text-warn">데이터를 불러오지 못했어요: {error}</main>;
  if (months.length === 0) return <Empty name={member.displayName ?? ""} />;

  const stats = new Map<string, MonthStat>(months.map((d) => [toMonthKey(d.month), monthStat(d)]));

  // 요청한 달이 저장 전이면, 그 이전의 가장 최근 저장 달을 기준으로 보여 줌
  const savedUpTo = months.filter((d) => toMonthKey(d.month) <= requested);
  const focusData = savedUpTo.at(-1) ?? months[0];
  const focusKey = toMonthKey(focusData.month);
  const focus = stats.get(focusKey)!;
  const prev = stats.get(addMonths(focusKey, -1));

  const year = yearProgress(stats, focusKey, focus.goal);
  const trend = trendWindow(stats, focusKey, 12);
  const varRows = variableIncomeRows(months, focusKey, 6);
  const inst = installments(focusData, focusKey);

  return (
    <main className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 sm:px-8 lg:py-8">
      {/* 상단 */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-lg font-semibold">안녕하세요, {member.displayName}님</p>
          <p className="text-sm text-muted">우리 집 돈 흐름을 한눈에 확인하세요.</p>
        </div>
        <div className="flex items-center gap-3">
          <MonthSwitcher monthKey={focusKey} requested={requested} />
          <Link
            href={`/budget?m=${requested}`}
            className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-soft hover:opacity-90"
          >
            예산 고치기
          </Link>
        </div>
      </header>

      {focusKey !== requested && (
        <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm">
          {monthTitle(requested)}은 아직 저장되지 않아 <b>{monthTitle(focusKey)}</b> 기준으로 보여 드려요.{" "}
          <Link href={`/budget?m=${requested}`} className="font-semibold text-brand underline underline-offset-2">
            {monthTitle(requested)} 예산 만들기
          </Link>
        </p>
      )}

      {/* 카드 4개 */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          tone="teal"
          icon={<HandCoins className="size-5" />}
          label="이번 달 수입"
          value={focus.income}
          change={changePct(focus.income, prev?.income)}
          goodWhenUp
          note={focus.unconfirmed > 0 ? `실수령 미입력 ${focus.unconfirmed}건은 기준액` : undefined}
        />
        <StatCard
          tone="rose"
          icon={<Receipt className="size-5" />}
          label="이번 달 지출"
          value={focus.expense}
          change={changePct(focus.expense, prev?.expense)}
          goodWhenUp={false}
        />
        <StatCard
          tone="sky"
          icon={<Wallet className="size-5" />}
          label="저축 가능액"
          value={focus.savings}
          change={changePct(focus.savings, prev?.savings)}
          goodWhenUp
          note={focus.rate !== null ? `수입의 ${focus.rate.toFixed(1)}%` : undefined}
        />
        <StatCard
          tone="lilac"
          icon={<PiggyBank className="size-5" />}
          label={`${year.year}년 누적 저축`}
          value={year.saved}
          badge={year.goal > 0 ? `목표의 ${Math.round((year.saved / year.goal) * 100)}%` : undefined}
          note={`${year.monthsCounted}개월 합계`}
        />
      </section>

      {/* 흐름 + 비중 */}
      <section className="grid gap-6 xl:grid-cols-3">
        <Panel className="flex flex-col xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">월별 흐름</h2>
            <TrendLegend />
          </div>
          <div className="mt-4">
            <TrendChart points={trend} focusKey={focusKey} />
          </div>
          {stats.size < 2 && (
            <p className="mt-2 text-center text-xs text-muted">
              달이 쌓일수록 흐름이 보여요. 다음 달부터는 예산 화면의 &lsquo;지난달 설정 불러오기&rsquo;로 시작하세요.
            </p>
          )}
          <Averages points={trend} />
        </Panel>
        <Panel>
          <SpendingDonut byItem={expenseByItem(focusData)} byCategory={expenseByCategory(focusData)} />
        </Panel>
      </section>

      {/* 변동 수입 + 목표 */}
      <section className="grid gap-6 xl:grid-cols-3">
        <Panel className="flex flex-col xl:col-span-2">
          <VariableIncome rows={varRows} />
        </Panel>
        <Panel>
          <Goals year={year} items={inst} />
        </Panel>
      </section>
    </main>
  );
}

// ---------------------------------------------------------------------

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-card p-6 shadow-soft ${className}`}>{children}</div>;
}

function Averages({ points }: { points: { key: string; stat: MonthStat | null }[] }) {
  const saved = points.flatMap((p) => (p.stat ? [p.stat] : []));
  const avg = (f: (s: MonthStat) => number) => saved.reduce((a, s) => a + f(s), 0) / Math.max(1, saved.length);
  const items = [
    { label: "평균 수입", value: avg((s) => s.income), cls: "text-sky" },
    { label: "평균 지출", value: avg((s) => s.expense), cls: "text-rose" },
    { label: "평균 저축 가능액", value: avg((s) => s.savings), cls: "text-lilac" },
  ];
  return (
    <div className="mt-auto pt-6">
      <p className="mb-2 text-xs text-muted">기록된 {saved.length}개월 평균</p>
      <dl className="grid grid-cols-3 gap-3">
        {items.map((it) => (
          <div key={it.label} className="rounded-2xl bg-paper px-4 py-3">
            <dt className="text-xs text-muted">{it.label}</dt>
            <dd className={`mt-1 text-lg font-bold tabular-nums ${it.cls}`}>{won(it.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function MonthSwitcher({ monthKey, requested }: { monthKey: string; requested: string }) {
  return (
    <div className="flex items-center rounded-xl bg-card shadow-soft">
      <Link href={`/?m=${addMonths(requested, -1)}`} aria-label="이전 달" className="p-2.5 text-muted hover:text-ink">
        <ChevronLeft className="size-4" />
      </Link>
      <span className="min-w-24 text-center text-sm font-semibold">{monthTitle(monthKey)}</span>
      <Link href={`/?m=${addMonths(requested, 1)}`} aria-label="다음 달" className="p-2.5 text-muted hover:text-ink">
        <ChevronRight className="size-4" />
      </Link>
    </div>
  );
}

function StatCard({
  tone,
  icon,
  label,
  value,
  change,
  goodWhenUp,
  badge,
  note,
}: {
  tone: "teal" | "sky" | "rose" | "lilac";
  icon: React.ReactNode;
  label: string;
  value: number;
  change?: number | null;
  goodWhenUp?: boolean;
  badge?: string;
  note?: string;
}) {
  const up = (change ?? 0) >= 0;
  const good = goodWhenUp ? up : !up;
  return (
    <div className={`card-${tone} relative overflow-hidden rounded-3xl p-5 text-white shadow-soft`}>
      <div className="absolute -top-8 -right-8 size-28 rounded-full bg-white/15" />
      <span className="grid size-10 place-items-center rounded-2xl bg-white/25">{icon}</span>
      <p className="mt-4 text-sm font-medium text-white/90">{label}</p>
      <p className="mt-1 text-[28px] leading-tight font-bold tabular-nums">
        {Math.round(value).toLocaleString("ko-KR")}
        <span className="ml-0.5 text-base font-semibold">원</span>
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {change !== undefined && change !== null && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full bg-white px-2 py-0.5 font-semibold ${
              good ? "text-good" : "text-warn"
            }`}
          >
            {up ? "+" : ""}
            {change.toFixed(0)}%{up ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
          </span>
        )}
        {change !== undefined && change !== null && <span className="text-white/85">지난달보다</span>}
        {change === null && <span className="text-white/85">지난달 기록 없음</span>}
        {badge && <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-lilac">{badge}</span>}
        {note && <span className="text-white/85">{note}</span>}
      </div>
    </div>
  );
}

function VariableIncome({
  rows,
}: {
  rows: { key: string; label: string; planned: number; actual: number | null }[];
}) {
  const confirmed = rows.filter((r) => r.actual !== null);
  const avgDiff = confirmed.length
    ? confirmed.reduce((a, r) => a + (r.actual! - r.planned), 0) / confirmed.length
    : null;
  const max = Math.max(1, ...rows.flatMap((r) => [r.planned, r.actual ?? 0]));

  const latest = rows.at(-1);
  const latestDiff = latest && latest.actual !== null ? latest.actual - latest.planned : null;

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <TrendingUp className="size-4 text-brand" /> 변동 수입 — 기준액 vs 실수령
        </h2>
        {avgDiff !== null && (
          <span className={`text-sm font-semibold ${avgDiff < 0 ? "text-warn" : "text-good"}`}>
            평균 {avgDiff < 0 ? "−" : "+"}
            {won(Math.abs(avgDiff))}
          </span>
        )}
      </div>
      {latest && (
        <dl className="mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-paper px-4 py-3">
            <dt className="text-xs text-muted">{monthTitle(latest.key).slice(6)} 기준액</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums">{won(latest.planned)}</dd>
          </div>
          <div className="rounded-2xl bg-paper px-4 py-3">
            <dt className="text-xs text-muted">{monthTitle(latest.key).slice(6)} 실수령</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums">
              {latest.actual === null ? (
                <Link href={`/budget?m=${latest.key}`} className="text-base text-brand underline underline-offset-2">
                  입력하러 가기
                </Link>
              ) : (
                won(latest.actual)
              )}
            </dd>
          </div>
          <div className="rounded-2xl bg-paper px-4 py-3">
            <dt className="text-xs text-muted">차이</dt>
            <dd
              className={`mt-1 text-lg font-bold tabular-nums ${
                latestDiff === null ? "text-muted" : latestDiff < 0 ? "text-warn" : "text-good"
              }`}
            >
              {latestDiff === null ? "-" : `${latestDiff < 0 ? "−" : "+"}${won(Math.abs(latestDiff))}`}
            </dd>
          </div>
        </dl>
      )}
      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">변동 수입으로 표시된 수입이 없어요.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {rows.map((r) => {
            const diff = r.actual === null ? null : r.actual - r.planned;
            return (
              <li key={r.key} className="grid grid-cols-[4.5rem_1fr_7.5rem] items-center gap-3 text-sm">
                <span className="text-muted">{monthTitle(r.key).slice(5)}</span>
                <div className="space-y-1.5">
                  <Bar value={r.planned} max={max} className="bg-line" />
                  {r.actual !== null ? (
                    <Bar value={r.actual} max={max} className={diff! < 0 ? "bg-rose" : "bg-teal"} />
                  ) : (
                    <div className="h-2 rounded-full border border-dashed border-line" />
                  )}
                </div>
                <div className="text-right leading-tight">
                  <p className="tabular-nums">{r.actual === null ? "미입력" : manwon(r.actual)}</p>
                  <p className={`text-xs ${diff === null ? "text-muted" : diff < 0 ? "text-warn" : "text-good"}`}>
                    {diff === null
                      ? `기준 ${manwon(r.planned)}`
                      : `${diff < 0 ? "−" : "+"}${manwon(Math.abs(diff))}`}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-auto flex gap-4 pt-5 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-4 rounded-full bg-line" /> 기준액
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-4 rounded-full bg-teal" /> 실수령(많음)
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-4 rounded-full bg-rose" /> 실수령(적음)
        </span>
      </p>
    </div>
  );
}

function Bar({ value, max, className }: { value: number; max: number; className: string }) {
  return (
    <div className="h-2 rounded-full bg-paper">
      <div className={`h-full rounded-full ${className}`} style={{ width: `${(value / max) * 100}%` }} />
    </div>
  );
}

function Goals({
  year,
  items,
}: {
  year: ReturnType<typeof yearProgress>;
  items: ReturnType<typeof installments>;
}) {
  const pct = year.goal > 0 ? Math.max(0, Math.min(1, year.saved / year.goal)) : 0;
  const filled = Math.round(pct * 10);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 font-semibold">
          <Target className="size-4 text-brand" /> 목표
        </h2>
        <div className="mt-4 flex items-end justify-between">
          <div>
            <p className="text-sm font-medium">{year.year}년 저축</p>
            <p className="text-sm text-muted">
              <b className="text-ink tabular-nums">{manwon(year.saved)}</b> / {manwon(year.goal)}
            </p>
          </div>
          <span className="text-lg font-bold">{Math.round(pct * 100)}%</span>
        </div>
        <div className="mt-2 grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className={`h-2 rounded-full ${i < filled ? "bg-sky" : "bg-line"}`} />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">연간 목표 = 매달 저축 목표의 합</p>
      </div>

      {items.map((x) => {
        const p = x.total ? (x.current ?? 0) / x.total : 0;
        const segs = Math.round(p * 10);
        return (
          <div key={x.label}>
            <div className="flex items-end justify-between">
              <div>
                <p className="text-sm font-medium">{x.label}</p>
                <p className="text-sm text-muted">
                  {x.total !== null ? (
                    <>
                      <b className="text-ink">{x.current}</b> / {x.total}회 · {monthTitle(x.end)}까지
                    </>
                  ) : (
                    <>{monthTitle(x.end)}까지</>
                  )}
                </p>
              </div>
              {x.total !== null && <span className="text-lg font-bold">{Math.round(p * 100)}%</span>}
            </div>
            <div className="mt-2 grid grid-cols-10 gap-1">
              {Array.from({ length: 10 }, (_, i) => (
                <span key={i} className={`h-2 rounded-full ${i < segs ? "bg-lilac" : "bg-line"}`} />
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              남은 {x.remainingAfterThis}회 · 약 {manwon(x.remainingTotal)}
              <br />
              끝나면 매달 저축 <b className="text-good">+{manwon(x.amount)}</b>
            </p>
          </div>
        );
      })}
    </div>
  );
}

function Empty({ name }: { name: string }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="text-lg font-semibold">안녕하세요, {name}님</p>
      <p className="mt-2 text-sm text-muted">아직 저장된 달이 없어요. 첫 달 예산을 만들어 보세요.</p>
      <Link
        href="/budget"
        className="mt-6 inline-block rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white shadow-soft"
      >
        예산 만들기
      </Link>
    </main>
  );
}
