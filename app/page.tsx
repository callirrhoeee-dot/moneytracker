import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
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

export default async function Home({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const monthKey = isMonthKey(m) ? m : currentMonthKey();
  const monthDate = toMonthDate(monthKey);

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const email = (auth?.claims?.email as string | undefined)?.toLowerCase();
  if (!email) redirect("/login");

  // 허용된 부부 이메일인지 확인 (household_members)
  const { data: member } = await supabase
    .from("household_members")
    .select("display_name")
    .eq("email", email)
    .maybeSingle();

  if (!member) return <NotMember email={email} />;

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
    return (
      <main className="mx-auto max-w-lg p-6 text-sm text-warn">
        데이터를 불러오지 못했어요: {error.message}
      </main>
    );
  }

  const saved = row ? fromDb(row as unknown as DbMonth) : null;

  return (
    <BudgetEditor
      key={`${monthKey}:${saved?.updated_at ?? "new"}`}
      monthKey={monthKey}
      initial={saved ?? defaultMonth(monthDate)}
      isSaved={Boolean(saved)}
      prevMonthKey={prev ? toMonthKey(prev.month as string) : null}
      userName={member.display_name}
      email={email}
    />
  );
}

function NotMember({ email }: { email: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <h1 className="text-xl font-bold">등록되지 않은 이메일이에요</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        <b className="text-ink">{email}</b> 은(는) 가계부 구성원으로 등록되어 있지 않습니다. Supabase SQL Editor 에서{" "}
        <code>household_members</code> 에 이 이메일을 추가하세요.
      </p>
      <form action="/auth/signout" method="post" className="mt-6">
        <button className="flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-2 text-sm">
          <LogOut className="size-4" /> 로그아웃
        </button>
      </form>
    </main>
  );
}
