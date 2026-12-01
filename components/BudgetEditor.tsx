"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  CopyPlus,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import MoneyInput from "./MoneyInput";
import {
  CATEGORIES,
  CATEGORY_META,
  EARNER_LABEL,
  addMonths,
  installmentProgress,
  item as newItem,
  manwon,
  monthTitle,
  newKey,
  sliderMaxFor,
  summarize,
  toMonthDate,
  toMonthKey,
  toSaveArgs,
  won,
  type Category,
  type Earner,
  type Income,
  type Item,
  type MonthData,
} from "@/lib/budget";

type Props = {
  monthKey: string;
  initial: MonthData;
  isSaved: boolean;
  prevMonthKey: string | null;
  userName: string;
  email: string;
};

type Toast = { kind: "ok" | "err"; text: string } | null;

export default function BudgetEditor({ monthKey, initial, isSaved, prevMonthKey, userName }: Props) {
  const router = useRouter();
  const [data, setData] = useState<MonthData>(initial);
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);
  const [confirmCopy, setConfirmCopy] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const [, startTransition] = useTransition();

  const baseline = useMemo(() => JSON.stringify(toSaveArgs(initial)), [initial]);
  const dirty = !isSaved || JSON.stringify(toSaveArgs(data)) !== baseline;
  const s = summarize(data);
  const closed = data.status === "closed";

  // 저장 안 한 채로 창을 닫으려 하면 경고
  useEffect(() => {
    if (!dirty || !isSaved) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty, isSaved]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  // ---------- 변경 함수 ----------
  const patch = (p: Partial<MonthData>) => setData((d) => ({ ...d, ...p }));
  const setIncome = (key: string, p: Partial<Income>) =>
    setData((d) => ({ ...d, incomes: d.incomes.map((i) => (i.key === key ? { ...i, ...p } : i)) }));
  const setItem = (key: string, p: Partial<Item>) =>
    setData((d) => ({ ...d, items: d.items.map((i) => (i.key === key ? { ...i, ...p } : i)) }));
  const removeIncome = (key: string) => setData((d) => ({ ...d, incomes: d.incomes.filter((i) => i.key !== key) }));
  const removeItem = (key: string) => setData((d) => ({ ...d, items: d.items.filter((i) => i.key !== key) }));
  const addIncome = () =>
    setData((d) => ({
      ...d,
      incomes: [
        ...d.incomes,
        { key: newKey(), earner: "other", label: "", planned_amount: 0, actual_amount: null, is_variable: false },
      ],
    }));
  const addItem = (c: Category) => setData((d) => ({ ...d, items: [...d.items, newItem(c, "", 0)] }));

  // ---------- 서버 ----------
  async function save() {
    setSaving(true);
    const { error } = await createClient().rpc("save_month", toSaveArgs(data));
    setSaving(false);
    if (error) {
      setToast({ kind: "err", text: `저장 실패: ${error.message}` });
      return;
    }
    setToast({ kind: "ok", text: "저장했어요" });
    startTransition(() => router.refresh());
  }

  async function copyPrev(overwrite: boolean) {
    setCopying(true);
    const { error } = await createClient().rpc("copy_from_previous_month", {
      p_month: toMonthDate(monthKey),
      p_overwrite: overwrite,
    });
    setCopying(false);
    setConfirmCopy(false);
    if (error) {
      setToast({ kind: "err", text: error.message });
      return;
    }
    setToast({ kind: "ok", text: "지난달 설정을 불러왔어요" });
    startTransition(() => router.refresh());
  }

  function goMonth(key: string) {
    if (dirty && isSaved && !window.confirm("저장하지 않은 변경이 있어요. 이동할까요?")) return;
    router.push(`/budget?m=${key}`);
  }

  return (
    <div className="pb-32">
      {/* 헤더 */}
      <header className="z-20 border-b border-line bg-paper/90 px-4 py-3 backdrop-blur sm:px-8 lg:sticky lg:top-0">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between">
          <div className="flex items-center gap-1">
            <IconButton label="이전 달" onClick={() => goMonth(addMonths(monthKey, -1))}>
              <ChevronLeft className="size-5" />
            </IconButton>
            <h1 className="min-w-28 text-center text-lg font-bold">{monthTitle(monthKey)}</h1>
            <IconButton label="다음 달" onClick={() => goMonth(addMonths(monthKey, 1))}>
              <ChevronRight className="size-5" />
            </IconButton>
          </div>
          <p className="hidden text-sm text-muted sm:block">
            {userName}님 · 금액 칸에 &lsquo;120만&rsquo;처럼 입력해도 돼요
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-5 px-4 pt-5 sm:px-8">
        {/* 저장 안 된 달 안내 / 지난달 불러오기 */}
        {!isSaved ? (
          <div className="rounded-3xl border border-dashed border-brand/40 bg-brand-soft p-5 text-sm">
            <p className="font-medium">이 달은 아직 저장되지 않았어요.</p>
            {prevMonthKey ? (
              <>
                <p className="mt-1 text-muted">
                  {monthTitle(prevMonthKey)} 설정을 그대로 가져오면 끝난 송금은 빠지고 실수령·실지출은 비워집니다.
                </p>
                <button
                  onClick={() => copyPrev(false)}
                  disabled={copying}
                  className="mt-3 flex items-center gap-2 rounded-xl bg-brand px-4 py-2 font-semibold text-white disabled:opacity-60"
                >
                  {copying ? <Loader2 className="size-4 animate-spin" /> : <CopyPlus className="size-4" />}
                  {monthTitle(prevMonthKey)} 설정 불러오기
                </button>
              </>
            ) : (
              <p className="mt-1 text-muted">기본값으로 채워 두었어요. 고친 뒤 저장하세요.</p>
            )}
          </div>
        ) : (
          prevMonthKey && (
            <div className="text-right text-xs text-muted">
              {confirmCopy ? (
                <span className="inline-flex items-center gap-2">
                  지금 내용을 {monthTitle(prevMonthKey)} 설정으로 덮어쓸까요?
                  <button onClick={() => copyPrev(true)} className="font-semibold text-warn" disabled={copying}>
                    덮어쓰기
                  </button>
                  <button onClick={() => setConfirmCopy(false)}>취소</button>
                </span>
              ) : (
                <button onClick={() => setConfirmCopy(true)} className="underline underline-offset-2">
                  지난달 설정으로 다시 채우기
                </button>
              )}
            </div>
          )
        )}

        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          <div className="space-y-5">
        {/* 요약 */}
        <section className="rounded-3xl bg-card p-6 shadow-soft">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-muted">이번 달 저축 가능액</p>
              <p className={`mt-1 text-3xl font-bold tabular-nums ${s.savingsPlanned < 0 ? "text-warn" : ""}`}>
                {won(s.savingsPlanned)}
              </p>
              {s.ratePlanned !== null && (
                <p className="mt-1 text-sm text-muted">수입의 {s.ratePlanned.toFixed(1)}%</p>
              )}
            </div>
            <StatusToggle value={data.status} onChange={(v) => patch({ status: v })} />
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <Stat label="총 수입(기준)" value={won(s.incomePlanned)} />
            <Stat label="총 지출(예산)" value={won(s.expensePlanned)} />
          </dl>

          <GoalBar savings={s.savingsPlanned} goal={data.savings_goal} />
          <div className="mt-2 flex items-center justify-end gap-2 text-sm">
            <span className="text-muted">저축 목표</span>
            <MoneyInput
              aria-label="저축 목표"
              value={data.savings_goal}
              onChange={(v) => patch({ savings_goal: v ?? 0 })}
              className="w-32"
            />
          </div>

          {(closed || s.incomeSettled !== s.incomePlanned || s.expenseSettled !== s.expensePlanned) && (
            <div className="mt-4 rounded-xl bg-paper p-3 text-sm">
              <p className="font-medium">결산 기준 (실수령·실지출 반영)</p>
              <p className="mt-1 tabular-nums">
                {won(s.incomeSettled)} − {won(s.expenseSettled)} ={" "}
                <b className={s.savingsSettled < 0 ? "text-warn" : "text-brand"}>{won(s.savingsSettled)}</b>
                {s.rateSettled !== null && <span className="text-muted"> ({s.rateSettled.toFixed(1)}%)</span>}
              </p>
              {s.unconfirmed > 0 && (
                <p className="mt-1 text-xs text-muted">실수령 미입력 수입 {s.unconfirmed}건은 기준액으로 계산했어요.</p>
              )}
            </div>
          )}
        </section>

        {/* 수입 */}
        <Section title="수입" total={s.incomePlanned} hint="변동 수입은 기준액으로 예산을 짜고, 실수령이 들어오면 입력">
          {data.incomes.map((inc) => (
            <div key={inc.key} className="space-y-2 border-b border-line py-3 last:border-0">
              <div className="flex items-center gap-2">
                <select
                  aria-label="받는 사람"
                  value={inc.earner}
                  onChange={(e) => setIncome(inc.key, { earner: e.target.value as Earner })}
                  className="rounded-lg border border-line bg-card px-1.5 py-1.5 text-sm"
                >
                  {(Object.keys(EARNER_LABEL) as Earner[]).map((k) => (
                    <option key={k} value={k}>
                      {EARNER_LABEL[k]}
                    </option>
                  ))}
                </select>
                <LabelInput value={inc.label} onChange={(v) => setIncome(inc.key, { label: v })} placeholder="수입 이름" />
                <MoneyInput
                  aria-label={`${inc.label} 기준액`}
                  value={inc.planned_amount}
                  onChange={(v) => setIncome(inc.key, { planned_amount: v ?? 0 })}
                  className="w-32"
                />
                <DeleteButton onClick={() => removeIncome(inc.key)} />
              </div>
              <div className="flex items-center justify-between gap-2 pl-1 text-sm">
                <label className="flex items-center gap-1.5 text-muted">
                  <input
                    type="checkbox"
                    checked={inc.is_variable}
                    onChange={(e) => setIncome(inc.key, { is_variable: e.target.checked })}
                    className="accent-brand"
                  />
                  변동 수입
                </label>
                {(inc.is_variable || closed || inc.actual_amount !== null) && (
                  <span className="flex items-center gap-2">
                    <span className="text-muted">실수령</span>
                    <MoneyInput
                      aria-label={`${inc.label} 실수령`}
                      value={inc.actual_amount}
                      allowEmpty
                      placeholder="미확정"
                      onChange={(v) => setIncome(inc.key, { actual_amount: v })}
                      className="w-32"
                    />
                  </span>
                )}
              </div>
              {inc.is_variable && inc.actual_amount !== null && inc.actual_amount !== inc.planned_amount && (
                <p className={`text-right text-xs ${inc.actual_amount < inc.planned_amount ? "text-warn" : "text-brand"}`}>
                  기준액보다 {won(Math.abs(inc.actual_amount - inc.planned_amount))}{" "}
                  {inc.actual_amount < inc.planned_amount ? "적게" : "많이"} 들어왔어요
                </p>
              )}
            </div>
          ))}
          <AddButton onClick={addIncome}>수입 추가</AddButton>
        </Section>

        <section className="rounded-3xl bg-card p-5 shadow-soft">
          <label htmlFor="memo" className="text-sm font-semibold">
            메모
          </label>
          <textarea
            id="memo"
            rows={2}
            value={data.memo ?? ""}
            onChange={(e) => patch({ memo: e.target.value })}
            placeholder="이번 달 특이사항"
            className="mt-2 w-full resize-none rounded-lg border border-line bg-card p-2 text-sm outline-none focus:border-brand"
          />
        </section>
          </div>
          <div className="space-y-5">
        {/* 지출 3분류 */}
        {CATEGORIES.map((cat) => (
          <Section key={cat} title={CATEGORY_META[cat].label} total={s.byCat[cat]} hint={CATEGORY_META[cat].hint}>
            {data.items
              .filter((it) => it.category === cat)
              .map((it) => (
                <ItemRow
                  key={it.key}
                  it={it}
                  monthKey={monthKey}
                  closed={closed}
                  onChange={(p) => setItem(it.key, p)}
                  onRemove={() => removeItem(it.key)}
                />
              ))}
            <AddButton onClick={() => addItem(cat)}>항목 추가</AddButton>
          </Section>
        ))}

          </div>
        </div>


        {initial.updated_at && (
          <p className="text-center text-xs text-muted">
            마지막 저장 {new Date(initial.updated_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}
            {initial.updated_by && ` · ${initial.updated_by}`}
          </p>
        )}
      </main>

      {/* 하단 저장 바 */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur sm:px-8 lg:left-64">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {toast ? (
              <span className={toast.kind === "ok" ? "text-brand" : "text-warn"} role="status">
                {toast.text}
              </span>
            ) : dirty ? (
              "저장하지 않은 변경이 있어요"
            ) : (
              <span className="flex items-center gap-1">
                <Check className="size-4" /> 저장됨
              </span>
            )}
          </p>
          <button
            onClick={save}
            disabled={saving || !dirty}
            className="flex items-center gap-2 rounded-xl bg-brand px-6 py-3 font-semibold text-white shadow-soft disabled:opacity-40"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            저장하기
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------

function ItemRow({
  it,
  monthKey,
  closed,
  onChange,
  onRemove,
}: {
  it: Item;
  monthKey: string;
  closed: boolean;
  onChange: (p: Partial<Item>) => void;
  onRemove: () => void;
}) {
  const [showPeriod, setShowPeriod] = useState(false);
  const max = sliderMaxFor(it);
  const fill = `${Math.min(100, (it.planned_amount / max) * 100)}%`;
  const prog = installmentProgress(it, monthKey);
  const ended = prog && toMonthKey(it.ends_month!) < monthKey;

  return (
    <div className="border-b border-line py-3 last:border-0">
      <div className="flex items-center gap-2">
        <LabelInput value={it.label} onChange={(v) => onChange({ label: v })} placeholder="항목 이름" />
        <MoneyInput
          aria-label={`${it.label} 예산`}
          value={it.planned_amount}
          onChange={(v) => onChange({ planned_amount: v ?? 0 })}
          className="w-28"
        />
        <button
          type="button"
          aria-label="기간 설정"
          aria-pressed={showPeriod}
          onClick={() => setShowPeriod((v) => !v)}
          className={`rounded-lg p-1.5 ${it.ends_month ? "text-brand" : "text-muted"} hover:bg-line/60`}
        >
          <CalendarRange className="size-4" />
        </button>
        <DeleteButton onClick={onRemove} />
      </div>

      <div className="mt-1 flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={max}
          step={10_000}
          value={it.planned_amount}
          onChange={(e) => onChange({ planned_amount: Number(e.target.value) })}
          aria-label={`${it.label} 슬라이더`}
          style={{ ["--fill" as string]: fill }}
        />
        <span className="w-12 shrink-0 text-right text-xs text-muted">{manwon(max)}</span>
      </div>

      {prog && (
        <p className={`mt-1 text-xs ${ended ? "text-warn" : "text-muted"}`}>
          {ended ? (
            <>{monthTitle(prog.end)}에 끝난 항목이에요. 삭제해도 됩니다.</>
          ) : (
            <>
              {prog.total !== null && (
                <b className="text-brand">
                  {prog.current} / {prog.total}회차
                </b>
              )}
              {prog.total !== null && " · "}
              {monthTitle(prog.end)}까지
              {prog.remainingAfterThis > 0 ? ` · 이번 달 뒤로 ${prog.remainingAfterThis}회 남음` : " · 이번 달이 마지막"}
            </>
          )}
        </p>
      )}

      {showPeriod && (
        <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-paper p-3 text-xs">
          <label className="space-y-1">
            <span className="text-muted">시작 월</span>
            <input
              type="month"
              value={it.starts_month ? toMonthKey(it.starts_month) : ""}
              onChange={(e) => onChange({ starts_month: e.target.value ? toMonthDate(e.target.value) : null })}
              className="w-full rounded-lg border border-line bg-card px-2 py-1"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted">마지막 월</span>
            <input
              type="month"
              value={it.ends_month ? toMonthKey(it.ends_month) : ""}
              onChange={(e) => onChange({ ends_month: e.target.value ? toMonthDate(e.target.value) : null })}
              className="w-full rounded-lg border border-line bg-card px-2 py-1"
            />
          </label>
          <p className="col-span-2 text-muted">마지막 월이 지나면 &lsquo;지난달 불러오기&rsquo;에서 자동으로 빠져요.</p>
        </div>
      )}

      {closed && (
        <div className="mt-2 flex items-center justify-end gap-2 text-sm">
          <span className="text-muted">실제 지출</span>
          <MoneyInput
            aria-label={`${it.label} 실제 지출`}
            value={it.actual_amount}
            allowEmpty
            placeholder="예산과 같음"
            onChange={(v) => onChange({ actual_amount: v })}
            className="w-32"
          />
        </div>
      )}
    </div>
  );
}

function Section({
  title,
  total,
  hint,
  children,
}: {
  title: string;
  total: number;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl bg-card px-5 pt-5 pb-2 shadow-soft">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">{title}</h2>
        <span className="font-semibold tabular-nums">{won(total)}</span>
      </div>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      <div className="mt-1">{children}</div>
    </section>
  );
}

function StatusToggle({ value, onChange }: { value: "planning" | "closed"; onChange: (v: "planning" | "closed") => void }) {
  return (
    <div role="radiogroup" aria-label="상태" className="flex rounded-lg bg-paper p-0.5 text-xs">
      {(
        [
          ["planning", "예산 중"],
          ["closed", "결산"],
        ] as const
      ).map(([v, label]) => (
        <button
          key={v}
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`rounded-md px-2.5 py-1 ${value === v ? "bg-card font-semibold shadow-sm" : "text-muted"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function GoalBar({ savings, goal }: { savings: number; goal: number }) {
  const pct = goal > 0 ? Math.max(0, Math.min(100, (savings / goal) * 100)) : 100;
  const reached = savings >= goal;
  return (
    <div className="mt-4">
      <div className="flex justify-between text-xs text-muted">
        <span>저축 목표 달성</span>
        <span className={reached ? "font-semibold text-brand" : "text-warn"}>
          {reached ? `목표보다 ${won(savings - goal)} 여유` : `목표까지 ${won(goal - savings)} 부족`}
        </span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full ${reached ? "bg-brand" : "bg-warn"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-paper p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function LabelInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 py-1.5 text-sm outline-none hover:border-line focus:border-brand focus:bg-card"
    />
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button aria-label={label} onClick={onClick} className="rounded-lg p-2 hover:bg-line/60">
      {children}
    </button>
  );
}

function DeleteButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label="삭제" onClick={onClick} className="rounded-lg p-1.5 text-muted hover:bg-warn-soft hover:text-warn">
      <Trash2 className="size-4" />
    </button>
  );
}

function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center justify-center gap-1 py-2.5 text-sm text-brand">
      <Plus className="size-4" /> {children}
    </button>
  );
}
