import { createClient } from "@/lib/supabase/server";
import { MONTH_SELECT, fromDb, type DbMonth, type MonthData } from "@/lib/budget";

/** 저장된 모든 달 (오래된 달 → 최근 달). 부부 둘이 쓰는 규모라 한 번에 불러와도 충분히 가벼움. */
export async function loadAllMonths(): Promise<{ months: MonthData[]; error: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("monthly_budgets")
    .select(MONTH_SELECT)
    .order("month", { ascending: true });
  if (error) return { months: [], error: error.message };
  return { months: (data as unknown as DbMonth[]).map(fromDb), error: null };
}
