# 우리 가계부

부부 두 사람이 쓰는 월 단위 예산 가계부. Next.js 16 (App Router) · TypeScript · Tailwind 4 · Lucide · Supabase · Vercel.

- 월(YYYY-MM) 단위 수입·지출 예산, 저축 가능액 = 수입 − 지출
- 변동 수입은 기준액으로 예산, 실수령 입력 시 결산값 자동 반영
- 지난달 설정 불러오기 (만기 지난 항목 자동 제외)
- 매직링크 + 6자리 코드 로그인, 등록된 부부 이메일만 접근 (RLS)

**처음 세팅·배포는 [docs/SETUP.md](docs/SETUP.md) 를 순서대로 따라 하세요.**

```bash
cp .env.example .env.local   # 값 채우기
npm install
npm run dev                  # http://localhost:3000
```
