import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { loadAllMonths } from "@/lib/data";
import { manwon, monthTitle, won } from "@/lib/budget";
import { monthStat, type MonthStat } from "@/lib/stats";

export const metadata = { title: "월별 기록 · 우리 가계부" };

export default async function HistoryPage() {
  const { months, error } = await loadAllMonths();
  if (error) return <main className="p-8 text-sm text-warn">데이터를 불러오지 못했어요: {error}</main>;

  const stats = months.map(monthStat).reverse(); // 최근 달이 위
  const byYear = new Map<string, MonthStat[]>();
  for (const s of stats) {
    const y = s.key.slice(0, 4);
    byYear.set(y, [...(byYear.get(y) ?? []), s]);
  }

  return (
    <main className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 sm:px-8 lg:py-8">
      <header>
        <h1 className="text-lg font-semibold">월별 기록</h1>
        <p className="text-sm text-muted">저장된 달을 모아 봤어요. 줄을 누르면 그 달 예산으로 이동해요.</p>
      </header>

      {stats.length === 0 && (
        <div className="rounded-3xl bg-card p-10 text-center text-sm text-muted shadow-soft">아직 저장된 달이 없어요.</div>
      )}

      {[...byYear.entries()].map(([year, rows]) => {
        const income = rows.reduce((a, r) => a + r.income, 0);
        const expense = rows.reduce((a, r) => a + r.expense, 0);
        const savings = rows.reduce((a, r) => a + r.savings, 0);
        return (
          <section key={year} className="overflow-hidden rounded-3xl bg-card shadow-soft">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-6 py-5">
              <h2 className="text-base font-semibold">{year}년</h2>
              <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <YearStat label="수입 합계" value={income} />
                <YearStat label="지출 합계" value={expense} />
                <YearStat label="저축 합계" value={savings} strong />
              </dl>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="px-6 py-3 font-medium">월</th>
                    <th className="px-3 py-3 text-right font-medium">수입</th>
                    <th className="px-3 py-3 text-right font-medium">지출</th>
                    <th className="px-3 py-3 text-right font-medium">저축 가능액</th>
                    <th className="px-3 py-3 font-medium">목표 달성</th>
                    <th className="px-3 py-3 font-medium">상태</th>
                    <th className="px-3 py-3 font-medium">마지막 저장</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const pct = r.goal > 0 ? Math.max(0, Math.min(100, (r.savings / r.goal) * 100)) : 100;
                    const reached = r.savings >= r.goal;
                    return (
                      <tr key={r.key} className="group border-t border-line hover:bg-paper/60">
                        <td className="px-6 py-3.5 font-medium">
                          <Link href={`/budget?m=${r.key}`} className="hover:text-brand">
                            {monthTitle(r.key).slice(6)}
                          </Link>
                        </td>
                        <td className="px-3 py-3.5 text-right tabular-nums">{won(r.income)}</td>
                        <td className="px-3 py-3.5 text-right tabular-nums">{won(r.expense)}</td>
                        <td
                          className={`px-3 py-3.5 text-right font-semibold tabular-nums ${r.savings < 0 ? "text-warn" : ""}`}
                        >
                          {won(r.savings)}
                          {r.rate !== null && (
                            <span className="ml-1 text-xs font-normal text-muted">({r.rate.toFixed(1)}%)</span>
                          )}
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 rounded-full bg-line">
                              <div
                                className={`h-full rounded-full ${reached ? "bg-teal" : "bg-rose"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-xs text-muted">목표 {manwon(r.goal)}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          {r.status === "closed" ? (
                            <span className="rounded-full bg-good-soft px-2.5 py-1 text-xs font-semibold text-good">
                              결산 완료
                            </span>
                          ) : (
                            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">
                              예산 중
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-xs text-muted">
                          {r.updatedAt
                            ? new Date(r.updatedAt).toLocaleDateString("ko-KR", {
                                timeZone: "Asia/Seoul",
                                month: "numeric",
                                day: "numeric",
                              })
                            : "-"}
                          {r.updatedBy && <span className="ml-1">· {r.updatedBy.split("@")[0]}</span>}
                        </td>
                        <td className="pr-4 text-muted">
                          <Link href={`/budget?m=${r.key}`} aria-label={`${monthTitle(r.key)} 예산 열기`}>
                            <ChevronRight className="size-4 group-hover:text-brand" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </main>
  );
}

function YearStat({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className={`tabular-nums ${strong ? "font-bold text-brand" : "font-semibold"}`}>{won(value)}</dd>
    </div>
  );
}
