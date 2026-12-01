import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// 메일 속 로그인 링크가 도착하는 곳.
//  - token_hash 방식(권장, 이메일 템플릿 수정 필요): 메일을 다른 기기/앱에서 열어도 동작
//  - code 방식(Supabase 기본 템플릿): 로그인 요청한 같은 브라우저에서 열어야 동작
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = (searchParams.get("type") ?? "email") as EmailOtpType;
  const code = searchParams.get("code");

  const supabase = await createClient();
  let error: unknown = null;

  if (tokenHash) {
    ({ error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash }));
  } else if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  } else {
    error = new Error("missing token");
  }

  if (error) {
    return NextResponse.redirect(`${origin}/login?error=link`);
  }
  return NextResponse.redirect(`${origin}/`);
}
