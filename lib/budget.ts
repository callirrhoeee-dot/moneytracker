// 가계부 도메인 타입·기본값·계산 함수 (schema.sql 과 1:1 대응)

export type Earner = "self" | "spouse" | "other";
export type Category = "fixed" | "essential" | "variable";
export type Status = "planning" | "closed";

export type Income = {
  key: string; // 화면용 임시 키 (DB 저장 안 함)
  earner: Earner;
  label: string;
  planned_amount: number;
  actual_amount: number | null;
  is_variable: boolean;
};

export type Item = {
  key: string;
  category: Category;
  label: string;
  planned_amount: number;
  actual_amount: number | null;
  slider_max: number | null;
  starts_month: string | null; // 'YYYY-MM-01'
  ends_month: string | null; // 'YYYY-MM-01'
};

export type MonthData = {
  month: string; // 'YYYY-MM-01'
  savings_goal: number;
  status: Status;
  memo: string | null;
  incomes: Income[];
  items: Item[];
  updated_at?: string | null;
  updated_by?: string | null;
};

export const CATEGORY_META: Record<Category, { label: string; hint: string }> = {
  fixed: { label: "고정 지출", hint: "매달 금액이 정해진 지출" },
  essential: { label: "필수·준고정", hint: "꼭 나가지만 조금씩 달라지는 지출" },
  variable: { label: "변동 지출", hint: "줄이거나 늘릴 수 있는 지출" },
};

export const CATEGORIES: Category[] = ["fixed", "essential", "variable"];

export const EARNER_LABEL: Record<Earner, string> = {
  self: "나",
  spouse: "남편",
  other: "기타",
};

export const DEFAULT_SAVINGS_GOAL = 500_000;
const DEFAULT_SLIDER_MIN_MAX = 1_000_000;

let seq = 0;
export const newKey = () => `k${Date.now().toString(36)}${(seq++).toString(36)}`;

// schema.sql 의 2026-12 시드와 같은 기본값. DB 에 아무 달도 없을 때만 사용.
export function defaultMonth(month: string): MonthData {
  return {
    month,
    savings_goal: DEFAULT_SAVINGS_GOAL,
    status: "planning",
    memo: null,
    incomes: [
      { key: newKey(), earner: "self", label: "본인 급여", planned_amount: 3_600_000, actual_amount: null, is_variable: false },
      { key: newKey(), earner: "spouse", label: "남편 급여", planned_amount: 3_200_000, actual_amount: null, is_variable: true },
    ],
    items: [
      item("fixed", "주담대 원리금", 2_300_000),
      { ...item("fixed", "아버지 송금", 800_000), starts_month: "2026-04-01", ends_month: "2031-04-01" },
      item("essential", "관리비·공과금·통신비", 450_000),
      item("essential", "보험료·의료비", 400_000),
      item("essential", "교통비·주유비", 350_000),
      item("variable", "식비·장보기·외식", 1_100_000),
      item("variable", "부부 용돈·여가", 600_000),
      item("variable", "경조사·생활용품·예비비", 300_000),
    ].filter((it) => it.ends_month === null || it.ends_month >= month),
  };
}

export function item(category: Category, label: string, planned_amount: number): Item {
  return {
    key: newKey(),
    category,
    label,
    planned_amount,
    actual_amount: null,
    slider_max: null,
    starts_month: null,
    ends_month: null,
  };
}

// ---------- 월 계산 ----------

/** 'YYYY-MM' → 'YYYY-MM-01' */
export const toMonthDate = (key: string) => `${key}-01`;
/** 'YYYY-MM-01' → 'YYYY-MM' */
export const toMonthKey = (date: string) => date.slice(0, 7);

export function isMonthKey(v: string | undefined | null): v is string {
  return !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
}

export function currentMonthKey(now = new Date()) {
  // 한국 시간 기준 이번 달
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function addMonths(key: string, n: number) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** a 부터 b 까지 몇 달 차이인지 (같은 달 = 0) */
export function monthDiff(a: string, b: string) {
  const [ay, am] = a.split("-").map(Number);
  const [by, bm] = b.split("-").map(Number);
  return (by - ay) * 12 + (bm - am);
}

export function monthTitle(key: string) {
  const [y, m] = key.split("-");
  return `${y}년 ${Number(m)}월`;
}

/** 기간이 정해진 항목의 진행 상황 (예: 아버지 송금 9 / 61회) */
export function installmentProgress(it: Item, monthKey: string) {
  if (!it.ends_month) return null;
  const end = toMonthKey(it.ends_month);
  const remainingAfterThis = Math.max(0, monthDiff(monthKey, end));
  if (!it.starts_month) return { total: null, current: null, remainingAfterThis, end };
  const start = toMonthKey(it.starts_month);
  const total = monthDiff(start, end) + 1;
  const current = Math.min(total, Math.max(1, monthDiff(start, monthKey) + 1));
  return { total, current, remainingAfterThis, end };
}

// ---------- 합계 (monthly_summary 뷰와 같은 계산) ----------

export function summarize(d: MonthData) {
  const incomePlanned = sum(d.incomes.map((i) => i.planned_amount));
  const incomeSettled = sum(d.incomes.map((i) => i.actual_amount ?? i.planned_amount));
  const unconfirmed = d.incomes.filter((i) => i.actual_amount === null).length;

  const byCat = Object.fromEntries(
    CATEGORIES.map((c) => [c, sum(d.items.filter((i) => i.category === c).map((i) => i.planned_amount))]),
  ) as Record<Category, number>;
  const expensePlanned = sum(d.items.map((i) => i.planned_amount));
  const expenseSettled = sum(d.items.map((i) => i.actual_amount ?? i.planned_amount));

  const savingsPlanned = incomePlanned - expensePlanned;
  const savingsSettled = incomeSettled - expenseSettled;

  return {
    incomePlanned,
    incomeSettled,
    unconfirmed,
    byCat,
    expensePlanned,
    expenseSettled,
    savingsPlanned,
    savingsSettled,
    ratePlanned: incomePlanned > 0 ? (savingsPlanned / incomePlanned) * 100 : null,
    rateSettled: incomeSettled > 0 ? (savingsSettled / incomeSettled) * 100 : null,
  };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

// ---------- 표시 ----------

export const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

/** 3,200,000 → "320만" / 450,000 → "45만" */
export function manwon(n: number) {
  const man = n / 10_000;
  return `${Number.isInteger(man) ? man.toLocaleString("ko-KR") : man.toFixed(1)}만`;
}

export function sliderMaxFor(it: Item) {
  if (it.slider_max) return Math.max(it.slider_max, it.planned_amount);
  // 기본값: 현재 금액의 2배를 10만원 단위로 올림, 최소 100만원
  const base = Math.max(DEFAULT_SLIDER_MIN_MAX, it.planned_amount * 2);
  return Math.ceil(base / 100_000) * 100_000;
}

/** "1,200,000" / "120만" 같은 입력 → 숫자 */
export function parseWon(input: string): number | null {
  const s = input.replace(/[,\s원]/g, "");
  if (s === "") return null;
  const m = s.match(/^(\d+(?:\.\d+)?)(만)?$/);
  if (!m) return null;
  const n = Number(m[1]) * (m[2] ? 10_000 : 1);
  return Number.isFinite(n) ? Math.round(n) : null;
}

// ---------- DB ↔ 화면 변환 ----------

type DbIncome = Omit<Income, "key"> & { sort_order: number };
type DbItem = Omit<Item, "key"> & { sort_order: number };
export type DbMonth = {
  month: string;
  savings_goal: number;
  status: Status;
  memo: string | null;
  updated_at: string | null;
  updated_by: string | null;
  budget_incomes: DbIncome[];
  budget_items: DbItem[];
};

export function fromDb(row: DbMonth): MonthData {
  const bySort = <T extends { sort_order: number }>(a: T, b: T) => a.sort_order - b.sort_order;
  return {
    month: row.month,
    savings_goal: Number(row.savings_goal),
    status: row.status,
    memo: row.memo,
    updated_at: row.updated_at,
    updated_by: row.updated_by,
    incomes: [...row.budget_incomes].sort(bySort).map((i) => ({
      key: newKey(),
      earner: i.earner,
      label: i.label,
      planned_amount: Number(i.planned_amount),
      actual_amount: i.actual_amount === null ? null : Number(i.actual_amount),
      is_variable: i.is_variable,
    })),
    items: [...row.budget_items].sort(bySort).map((i) => ({
      key: newKey(),
      category: i.category,
      label: i.label,
      planned_amount: Number(i.planned_amount),
      actual_amount: i.actual_amount === null ? null : Number(i.actual_amount),
      slider_max: i.slider_max === null ? null : Number(i.slider_max),
      starts_month: i.starts_month,
      ends_month: i.ends_month,
    })),
  };
}

/** save_month RPC 인자 */
export function toSaveArgs(d: MonthData) {
  return {
    p_month: d.month,
    p_savings_goal: d.savings_goal,
    p_status: d.status,
    p_memo: d.memo?.trim() ? d.memo.trim() : null,
    p_incomes: d.incomes.map((i, idx) => ({
      earner: i.earner,
      label: i.label.trim() || "수입",
      planned_amount: i.planned_amount,
      actual_amount: i.actual_amount,
      is_variable: i.is_variable,
      sort_order: idx,
    })),
    p_items: d.items.map((i, idx) => ({
      category: i.category,
      label: i.label.trim() || "지출",
      planned_amount: i.planned_amount,
      actual_amount: i.actual_amount,
      slider_max: i.slider_max,
      starts_month: i.starts_month,
      ends_month: i.ends_month,
      sort_order: idx,
    })),
  };
}

export const MONTH_SELECT =
  "month, savings_goal, status, memo, updated_at, updated_by, " +
  "budget_incomes(earner, label, planned_amount, actual_amount, is_variable, sort_order), " +
  "budget_items(category, label, planned_amount, actual_amount, slider_max, starts_month, ends_month, sort_order)";
