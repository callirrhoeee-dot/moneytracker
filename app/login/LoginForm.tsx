"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Step = "email" | "code";

export default function LoginForm({ linkError }: { linkError: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(
    linkError ? "로그인 링크가 만료됐거나 다른 브라우저에서 열렸어요. 다시 요청하거나 메일 속 6자리 코드를 입력하세요." : null,
  );

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    const addr = email.trim().toLowerCase();
    if (!addr) return;
    setBusy(true);
    setMessage(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: addr,
      options: {
        shouldCreateUser: false, // 회원가입 없음 — Supabase 에 미리 만든 사용자만
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
      },
    });
    setBusy(false);
    if (error) {
      setMessage(
        error.status === 429
          ? "요청이 너무 잦아요. 1분쯤 뒤에 다시 시도하세요."
          : "로그인 메일을 보낼 수 없어요. 등록된 이메일인지 확인하세요.",
      );
      return;
    }
    setEmail(addr);
    setStep("code");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    const token = code.replace(/\D/g, "");
    if (token.length < 6) return;
    setBusy(true);
    setMessage(null);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error) {
      setBusy(false);
      setMessage("코드가 맞지 않거나 만료됐어요. 메일을 다시 확인하세요.");
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="mt-8">
      {step === "email" ? (
        <form onSubmit={sendLink} className="space-y-3">
          <label className="block text-sm font-medium" htmlFor="email">
            이메일
          </label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="me@example.com"
            className="w-full rounded-xl border border-line bg-card px-4 py-3 text-base outline-none focus:border-brand"
          />
          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />}
            로그인 메일 받기
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="space-y-3">
          <p className="rounded-xl bg-brand-soft p-4 text-sm leading-relaxed">
            <b>{email}</b> 로 메일을 보냈어요.
            <br />
            메일 속 <b>링크를 누르거나</b>, 아래에 <b>6자리 코드</b>를 입력하세요.
          </p>
          <label className="block text-sm font-medium" htmlFor="code">
            인증 코드
          </label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456"
            className="w-full rounded-xl border border-line bg-card px-4 py-3 text-center text-xl tracking-[0.4em] outline-none focus:border-brand"
          />
          <button
            type="submit"
            disabled={busy || code.replace(/\D/g, "").length < 6}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            로그인
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setMessage(null);
            }}
            className="flex items-center gap-1 text-sm text-muted"
          >
            <ArrowLeft className="size-4" /> 이메일 다시 입력
          </button>
        </form>
      )}

      {message && (
        <p role="alert" className="mt-4 rounded-xl bg-warn-soft p-3 text-sm text-warn">
          {message}
        </p>
      )}
    </div>
  );
}
