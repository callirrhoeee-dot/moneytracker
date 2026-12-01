import { LogOut } from "lucide-react";
import Sidebar from "@/components/Sidebar";
import { getMember } from "@/lib/member";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const member = await getMember();

  if (!member.displayName) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
        <div className="rounded-3xl bg-card p-8 shadow-soft">
          <h1 className="text-xl font-bold">등록되지 않은 이메일이에요</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            <b className="text-ink">{member.email}</b> 은(는) 가계부 구성원으로 등록되어 있지 않습니다. Supabase SQL
            Editor 에서 <code>household_members</code> 에 이 이메일을 추가하세요.
          </p>
          <form action="/auth/signout" method="post" className="mt-6">
            <button className="flex items-center gap-2 rounded-xl border border-line px-4 py-2 text-sm">
              <LogOut className="size-4" /> 로그아웃
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-dvh">
      <Sidebar userName={member.displayName} />
      <div className="lg:pl-64">{children}</div>
    </div>
  );
}
