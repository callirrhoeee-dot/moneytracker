import { createClient } from "@/lib/supabase/server";
import { getMember } from "@/lib/member";
import {
  MONTH_SELECT,
  currentMonthKey,
  defaultMonth,
  fromDb,
  isMonthKey,
  toMonthDate,
  toMonthKey,
  type DbMonth,
} from "@/lib/budget";
import BudgetEditor from "@/components/BudgetEditor";

export const metadata = { title: "이번 달 예산 · 우리 가계부" };

export default async function BudgetPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const monthKey = isMonthKey(m) ? m : currentMonthKey();
  const monthDate = toMonthDate(monthKey);

  const member = await getMember();
  const supabase = await createClient();

  const [{ data: row, error }, { data: prev }] = await Promise.all([
    supabase.from("monthly_budgets").select(MONTH_SELECT).eq("month", monthDate).maybeSingle(),
    supabase
      .from("monthly_budgets")
      .select("month")
      .lt("month", monthDate)
      .order("month", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (error) {
    return <main className="p-8 text-sm text-warn">데이터를 불러오지 못했어요: {error.message}</main>;
  }

  const saved = row ? fromDb(row as unknown as DbMonth) : null;

  return (
    <BudgetEditor
      key={`${monthKey}:${saved?.updated_at ?? "new"}`}
      monthKey={monthKey}
      initial={saved ?? defaultMonth(monthDate)}
      isSaved={Boolean(saved)}
      prevMonthKey={prev ? toMonthKey(prev.month as string) : null}
      userName={member.displayName ?? ""}
      email={member.email}
    />
  );
}
