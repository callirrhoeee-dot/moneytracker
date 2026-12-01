import { isSupabaseConfigured } from "@/lib/supabase/env";
import LoginForm from "./LoginForm";
import { Logo } from "@/components/Sidebar";

export const metadata = { title: "로그인 · 우리 가계부" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[radial-gradient(circle_at_20%_10%,#e3e8ff_0,transparent_40%),radial-gradient(circle_at_85%_90%,#f6e3f6_0,transparent_45%)] px-5 py-12">
      <div className="w-full max-w-sm rounded-3xl bg-card p-8 shadow-soft">
      <Logo />
      <h1 className="mt-8 text-2xl font-bold tracking-tight">다시 오셨네요</h1>
      <p className="mt-1 text-sm text-muted">등록된 부부 계정으로만 로그인할 수 있어요.</p>

      {!isSupabaseConfigured ? (
        <div className="mt-8 rounded-xl border border-warn/30 bg-warn-soft p-4 text-sm leading-relaxed text-warn">
          Supabase 연결 정보가 없습니다.
          <br />
          로컬이라면 <code>.env.local</code>, Vercel 이라면 프로젝트 Settings &gt; Environment Variables 에{" "}
          <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> 를 넣고 다시
          배포하세요.
        </div>
      ) : (
        <LoginForm linkError={error === "link"} />
      )}
      </div>
    </main>
  );
}
