// 대시보드·월별 기록용 계산. 모든 금액은 '결산 기준'(실수령·실지출이 있으면 그 값, 없으면 예산값).
import {
  CATEGORIES,
  CATEGORY_META,
  addMonths,
  monthDiff,
  installmentProgress,
  summarize,
  toMonthKey,
  type Category,
  type MonthData,
} from "./budget";

export type MonthStat = {
  key: string; // 'YYYY-MM'
  income: number;
  expense: number;
  savings: number;
  rate: number | null;
  goal: number;
  status: MonthData["status"];
  unconfirmed: number;
  updatedAt: string | null;
  updatedBy: string | null;
};

export function monthStat(d: MonthData): MonthStat {
  const s = summarize(d);
  return {
    key: toMonthKey(d.month),
    income: s.incomeSettled,
    expense: s.expenseSettled,
    savings: s.savingsSettled,
    rate: s.rateSettled,
    goal: d.savings_goal,
    status: d.status,
    // 고정 수입은 실수령을 비워 두는 게 보통이라, 변동 수입 중 미입력만 셈
    unconfirmed: d.incomes.filter((i) => i.is_variable && i.actual_amount === null).length,
    updatedAt: d.updated_at ?? null,
    updatedBy: d.updated_by ?? null,
  };
}

/** 지난달 대비 증감률(%). 비교 불가면 null */
export function changePct(now: number, prev: number | undefined) {
  if (prev === undefined || prev === 0) return null;
  return ((now - prev) / Math.abs(prev)) * 100;
}

/** 기준 월로 끝나는 최근 n개월 (데이터 없는 달은 null).
 *  기록이 짧으면 첫 기록 달부터만 보여 주되 최소 6칸, 최대 12칸. */
export function trendWindow(stats: Map<string, MonthStat>, endKey: string, max = 12) {
  const first = [...stats.keys()].sort()[0] ?? endKey;
  const span = monthDiff(first, endKey) + 1;
  const n = Math.min(max, Math.max(6, span));
  return Array.from({ length: n }, (_, i) => {
    const key = addMonths(endKey, i - (n - 1));
    return { key, stat: stats.get(key) ?? null };
  });
}

/** 올해 누적 저축과 연간 목표 (목표 = 1~12월 각 달 저축 목표의 합, 저장 안 된 달은 가장 최근 목표로 가정) */
export function yearProgress(stats: Map<string, MonthStat>, endKey: string, fallbackGoal: number) {
  const year = endKey.slice(0, 4);
  let saved = 0;
  let goal = 0;
  let monthsCounted = 0;
  let lastGoal = fallbackGoal;
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, "0")}`;
    const st = stats.get(key);
    if (st) lastGoal = st.goal;
    goal += st ? st.goal : lastGoal;
    if (st && key <= endKey) {
      saved += st.savings;
      monthsCounted++;
    }
  }
  return { year, saved, goal, monthsCounted };
}

export type Slice = { label: string; value: number };

/** 지출 비중: 항목별(상위 5 + 기타) */
export function expenseByItem(d: MonthData, top = 5): Slice[] {
  const rows = d.items
    .map((i) => ({ label: i.label, value: i.actual_amount ?? i.planned_amount }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  if (rows.length <= top + 1) return rows;
  const rest = rows.slice(top).reduce((a, r) => a + r.value, 0);
  return [...rows.slice(0, top), { label: "기타", value: rest }];
}

/** 지출 비중: 고정 / 필수·준고정 / 변동 */
export function expenseByCategory(d: MonthData): Slice[] {
  return CATEGORIES.map((c: Category) => ({
    label: CATEGORY_META[c].label,
    value: d.items.filter((i) => i.category === c).reduce((a, i) => a + (i.actual_amount ?? i.planned_amount), 0),
  })).filter((s) => s.value > 0);
}

/** 변동 수입(남편 급여 등) 기준액 vs 실수령 */
export function variableIncomeRows(months: MonthData[], endKey: string, n = 6) {
  return months
    .filter((d) => toMonthKey(d.month) <= endKey)
    .slice(-n)
    .map((d) => {
      const vars = d.incomes.filter((i) => i.is_variable);
      const planned = vars.reduce((a, i) => a + i.planned_amount, 0);
      const confirmed = vars.length > 0 && vars.every((i) => i.actual_amount !== null);
      const actual = confirmed ? vars.reduce((a, i) => a + (i.actual_amount ?? 0), 0) : null;
      return { key: toMonthKey(d.month), label: vars.map((v) => v.label).join(", "), planned, actual };
    })
    .filter((r) => r.planned > 0 || r.actual !== null);
}

/** 기간이 정해진 지출(아버지 송금 등) 현황 */
export function installments(d: MonthData, monthKey: string) {
  return d.items
    .map((it) => ({ it, prog: installmentProgress(it, monthKey) }))
    .filter((x): x is { it: typeof x.it; prog: NonNullable<typeof x.prog> } => x.prog !== null && x.prog.end >= monthKey)
    .map(({ it, prog }) => ({
      label: it.label,
      amount: it.planned_amount,
      ...prog,
      remainingTotal: prog.remainingAfterThis * it.planned_amount,
    }));
}
