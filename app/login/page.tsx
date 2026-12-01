import { isSupabaseConfigured } from "@/lib/supabase/env";
import LoginForm from "./LoginForm";

export const metadata = { title: "로그인 · 우리 가계부" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-12">
      <h1 className="text-2xl font-bold tracking-tight">우리 가계부</h1>
      <p className="mt-1 text-sm text-muted">등록된 이메일로만 로그인할 수 있어요.</p>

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
    </main>
  );
}
