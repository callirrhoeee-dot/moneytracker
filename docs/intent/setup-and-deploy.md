# 의도 확정 — 부부 가계부 세팅·배포 가이드 + 2단계 코드

확정일: 2026-12-01

## 목표 (Why / Outcome)
- Supabase 세팅 → GitHub 업로드 → Vercel 배포 → 실제 주소 접속까지, 처음부터 따라 할 수 있는 단계별 사용 방법을 제공한다.
- 2단계 프론트엔드 전체 코드는 이 배포 흐름(GitHub + Vercel)에 맞춰 작성한다.

## 사용자 (Who)
- 부부 두 사람만 사용. 세팅은 사용자가 직접 진행.
- "남편 학습 사이트처럼" Git에 올려서 주소로 접속하는 방식.

## 완료 기준 (Success)
- `xxx.vercel.app` 주소로 휴대폰·PC에서 접속 → 로그인 → 월 예산 저장·불러오기가 동작하면 완료.

## 제약 (Constraint)
- 전부 무료 요금제: Supabase Free, GitHub(비공개 저장소 가능), Vercel Hobby.
- 1단계 `supabase/schema.sql` 그대로 사용 (변동 수입: 기준액/실수령, 아버지 송금 2026-04 ~ 2031-04).
- 로그인: 매직링크 추천 (PIN도 가능).
- 스택: Next.js(App Router) · TypeScript · Tailwind · Lucide · Supabase.

## 하지 않을 것 (Out of scope)
- 일별 상세 내역 입력
- 회원가입 기능
- 개인 도메인 연결
- 유료 기능·유료 요금제
- GitHub Pages 배포 (Vercel로 확정)
