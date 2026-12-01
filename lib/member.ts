import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Member = { email: string; displayName: string } | { email: string; displayName: null };

// 로그인한 사용자 + 부부 구성원 여부 (한 요청 안에서는 한 번만 조회)
export const getMember = cache(async (): Promise<Member> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const email = (auth?.claims?.email as string | undefined)?.toLowerCase();
  if (!email) redirect("/login");

  const { data } = await supabase
    .from("household_members")
    .select("display_name")
    .eq("email", email)
    .maybeSingle();

  return { email, displayName: data?.display_name ?? null };
});
