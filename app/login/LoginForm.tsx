"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

// 이메일 + 비밀번호 로그인.
// 계정은 Supabase 대시보드(Authentication > Users)에서 미리 만든 두 사람만 있음 — 회원가입 없음.
export default function LoginForm({ linkError }: { linkError: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(
    linkError ? "로그인 링크가 만료됐어요. 이메일과 비밀번호로 로그인하세요." : null,
  );

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    const addr = email.trim().toLowerCase();
    if (!addr || !password) return;
    setBusy(true);
    setMessage(null);

    const { error } = await createClient().auth.signInWithPassword({ email: addr, password });

    if (error) {
      setBusy(false);
      setMessage(
        error.status === 429
          ? "시도가 너무 잦아요. 잠시 뒤에 다시 해 보세요."
          : "이메일 또는 비밀번호가 맞지 않아요.",
      );
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="mt-8">
      <form onSubmit={signIn} className="space-y-3">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium" htmlFor="email">
            이메일
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="me@example.com"
            className="w-full rounded-xl border border-line bg-card px-4 py-3 text-base outline-none focus:border-brand"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium" htmlFor="password">
            비밀번호
          </label>
          <div className="relative">
            <input
              id="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-line bg-card px-4 py-3 pr-12 text-base outline-none focus:border-brand"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"}
              className="absolute inset-y-0 right-0 flex items-center px-4 text-muted"
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
          로그인
        </button>
      </form>

      {message && (
        <p role="alert" className="mt-4 rounded-xl bg-warn-soft p-3 text-sm text-warn">
          {message}
        </p>
      )}

      <p className="mt-6 text-xs leading-relaxed text-muted">
        한 번 로그인하면 이 기기에서는 계속 로그인돼 있어요.
      </p>
    </div>
  );
}
