# 우리 가계부 — 세팅·배포 가이드

Supabase 세팅 → (내 컴퓨터에서 확인) → GitHub 업로드 → Vercel 배포 → 실제 주소 접속까지 순서대로 따라 하면 됩니다.
전부 무료 요금제(Supabase Free · GitHub 비공개 저장소 · Vercel Hobby)로 끝납니다.

> 화면 메뉴 이름은 서비스 업데이트로 조금씩 바뀔 수 있어요. 비슷한 이름의 메뉴를 찾으면 됩니다.

---

## 0. 준비물

| 준비물 | 용도 |
|---|---|
| Supabase 계정 | 데이터베이스 + 로그인 (supabase.com) |
| GitHub 계정 | 코드 보관 (github.com) |
| Vercel 계정 (Hobby) | 사이트 주소로 배포 (vercel.com) — GitHub 계정으로 로그인하면 편함 |
| 부부 이메일 2개 | 로그인용 |
| (선택) Node.js 20.9 이상 | 내 컴퓨터에서 먼저 띄워보기 — nodejs.org 에서 LTS 설치 |
| (선택) Git 또는 GitHub Desktop | 코드 업로드 |

---

## 1단계. Supabase 세팅

### 1-1. 프로젝트 만들기
1. supabase.com → **New project**
2. Name: `couple-budget` / Database Password: 아무 긴 비밀번호 (따로 적어두기) / Region: **Northeast Asia (Seoul)**
3. Plan 은 **Free** 그대로 → Create. 1~2분 기다리면 준비 완료.

### 1-2. 테이블 만들기 (schema.sql)
1. 왼쪽 메뉴 **SQL Editor** → **New query**
2. 이 프로젝트의 `supabase/schema.sql` 내용을 통째로 붙여넣기
3. 맨 아래 **9. 초기 설정**의 부부 이메일 블록에서 앞의 `--` 를 지우고 실제 이메일로 고치기 (소문자로)

   ```sql
   insert into public.household_members (email, display_name, role) values
     ('나의이메일@gmail.com',  '나',   'self'),
     ('남편이메일@gmail.com',  '남편', 'spouse')
   on conflict (email) do nothing;
   ```
4. **Run** → `Success` 가 나오면 끝. 2026년 12월 기본 예산도 이때 함께 들어갑니다.

> 1단계에서 이미 schema.sql 을 실행했다면 위 이메일 등록 블록만 따로 Run 하면 됩니다. 다시 통째로 실행해도 안전합니다.

### 1-3. 로그인할 사용자 2명 만들기 (회원가입 기능 없음)
앱에는 회원가입 버튼이 없어서, 두 사람 계정을 여기서 직접 만듭니다.

1. **Authentication** → **Users** → **Add user** → **Create new user**
2. Email: 위에 등록한 이메일 / Password: 아무 값 (쓰지 않음) / **Auto Confirm User 체크**
3. 남편 이메일도 같은 방법으로 한 번 더.

### 1-4. 낯선 사람 가입 막기
**Authentication** → **Sign In / Providers**(또는 Settings)에서
- **Allow new users to sign up** → **끄기**
- **Email** 제공자는 켜진 상태 유지

### 1-5. 로그인 메일 내용 바꾸기 (중요)
기본 메일 링크는 “요청한 브라우저와 같은 브라우저”에서만 열려서, 휴대폰 메일 앱에서 누르면 실패할 수 있어요.
아래처럼 바꾸면 **링크는 어디서 열어도 되고, 6자리 코드로도** 로그인됩니다.

**Authentication** → **Emails**(Email Templates) → **Magic Link** 탭 → Subject 와 Body 교체 → Save

- Subject: `우리 가계부 로그인`
- Body:

```html
<h2>우리 가계부 로그인</h2>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">여기를 눌러 로그인</a></p>
<p>또는 앱 화면에 아래 코드를 입력하세요.</p>
<p style="font-size:24px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
<p>본인이 요청하지 않았다면 이 메일은 무시하세요.</p>
```

### 1-6. 주소 설정 (일단 내 컴퓨터용)
**Authentication** → **URL Configuration**
- Site URL: `http://localhost:3000` (Vercel 배포 후 4-3 에서 바꿈)
- Redirect URLs → Add URL: `http://localhost:3000/**`

### 1-7. 연결 키 2개 복사해 두기
**Project Settings** → **API Keys** (또는 화면 상단 **Connect** 버튼)
- **Project URL** — `https://xxxx.supabase.co`
- **Publishable key** — `sb_publishable_...` (예전 프로젝트라면 **anon public** 키)

> ⚠️ **secret key / service_role key 는 어디에도 넣지 마세요.** 이 앱은 publishable 키만 씁니다. 데이터는 RLS(로그인한 부부만 허용)가 지킵니다.

---

## 2단계. 내 컴퓨터에서 먼저 띄워보기 (선택, 권장)

배포 전에 잘 되는지 확인하는 단계예요. 건너뛰고 3단계로 가도 됩니다.

1. 받은 `couple-budget.zip` 압축 풀기 → 터미널(맥: 터미널 / 윈도우: PowerShell)에서 그 폴더로 이동
2. `.env.example` 파일을 복사해서 이름을 `.env.local` 로 바꾸고, 1-7 의 두 값을 채우기

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx
   ```
3. 실행

   ```bash
   npm install
   npm run dev
   ```
4. 브라우저에서 `http://localhost:3000` → 이메일 입력 → 메일의 링크 클릭 또는 코드 입력 → **2026년 12월** 예산 화면이 나오면 성공.

---

## 3단계. GitHub 에 올리기

### 3-1. 비공개 저장소 만들기
github.com → 오른쪽 위 **+** → **New repository**
- Repository name: `couple-budget`
- **Private** 선택 (가계부라 비공개 권장)
- README·.gitignore 추가 체크는 **모두 해제** → Create repository

### 3-2. 코드 올리기 — 셋 중 편한 방법 하나

**방법 A. 명령어 (Git 설치됨)** — 프로젝트 폴더에서:

```bash
git init
git add .
git commit -m "부부 가계부 2단계: 프론트엔드"
git branch -M main
git remote add origin https://github.com/<내아이디>/couple-budget.git
git push -u origin main
```

**방법 B. GitHub Desktop** — File → Add local repository → 폴더 선택 → “create a repository” → Commit → Publish (Keep this code private 체크)

**방법 C. 웹에서 끌어다 놓기** — 저장소 첫 화면의 **uploading an existing file** → 압축 푼 폴더 안의 파일·폴더를 끌어다 놓기 → Commit changes
- 이때 `node_modules`, `.next`, `.env.local` 은 **올리지 않기** (2단계를 했다면 생겨 있음)

### 3-3. 확인
GitHub 저장소 화면에 `.env.local` 이 **없어야** 정상입니다. (`.gitignore` 가 자동으로 빼 줌)

---

## 4단계. Vercel 배포

### 4-1. 프로젝트 가져오기
vercel.com → **Add New…** → **Project** → GitHub 연결 → `couple-budget` 저장소 **Import**
- 비공개 저장소가 목록에 안 보이면 “Adjust GitHub App Permissions” 에서 이 저장소 접근을 허용

### 4-2. 환경변수 넣고 배포
설정 화면에서
- Framework Preset: **Next.js** (자동 인식)
- **Environment Variables** 펼치고 두 개 추가 (1-7 의 값)

  | Key | Value |
  |---|---|
  | `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` |
  | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_xxxx` |

- **Deploy** → 1~2분 뒤 완료되면 `https://couple-budget-xxxx.vercel.app` 같은 주소가 나옵니다. (프로젝트 **Domains** 에서 `couple-budget.vercel.app` 처럼 짧게 바꿀 수 있으면 바꿔도 됩니다 — 무료)

> 환경변수를 배포 후에 넣었거나 고쳤다면 **Deployments → 최신 배포 ⋯ → Redeploy** 해야 반영됩니다.

### 4-3. Supabase 에 실제 주소 알려주기 (빠뜨리기 쉬움)
Supabase → **Authentication** → **URL Configuration**
- Site URL: `https://내주소.vercel.app` 로 **변경**
- Redirect URLs 에 `https://내주소.vercel.app/**` **추가** (localhost 항목은 그대로 둬도 됨)

이걸 안 하면 로그인 메일의 링크가 localhost 로 연결됩니다. (6자리 코드는 상관없이 동작)

---

## 5단계. 접속해서 완료 확인

휴대폰과 PC 에서 각각:

1. `https://내주소.vercel.app` 접속 → 로그인 화면
2. 이메일 입력 → **로그인 메일 받기** → 메일의 링크를 누르거나 6자리 코드 입력
3. **2026년 12월** 화면에 수입 680만 · 지출 630만 · 저축 가능 50만이 보이면 불러오기 성공
4. 금액 하나를 바꾸고 **저장하기** → 새로고침해도, 다른 기기에서 열어도 바뀐 값이면 **저장 성공 = 완료**

**휴대폰 홈 화면에 앱처럼 추가**
- 아이폰 Safari: 공유 버튼 → **홈 화면에 추가**
- 안드로이드 Chrome: ⋮ → **홈 화면에 추가**

---

## 사용 방법 요약

| 기능 | 하는 법 |
|---|---|
| 달 이동 | 맨 위 `<` `>` |
| 새 달 시작 | 다음 달로 이동 → **“지난달 설정 불러오기”** (끝난 송금 자동 제외, 실수령·실지출은 비움) |
| 예산 조정 | 금액 칸에 직접 입력(“120만” 도 됨) 또는 슬라이더 (1만원 단위) |
| 남편 급여 실수령 | 수입의 **실수령** 칸에 입력 → 결산 기준 저축액이 자동 계산 |
| 결산 | 오른쪽 위 **결산** 선택 → 지출마다 **실제 지출** 칸이 생김 (비우면 예산과 같다고 계산) |
| 기간 있는 항목 | 항목 옆 달력 아이콘 → 시작·마지막 월 (아버지 송금: 2026-04 ~ 2031-04, 회차 표시) |
| 저장 | 아래 **저장하기** (두 사람이 동시에 고치면 나중에 저장한 쪽이 남음) |

---

## 이후 코드를 고치면

GitHub 에 다시 올리기만 하면 Vercel 이 자동으로 재배포합니다.

```bash
git add .
git commit -m "수정 내용"
git push
```

---

## 문제가 생기면

| 증상 | 확인할 것 |
|---|---|
| 로그인 화면에 “Supabase 연결 정보가 없습니다” | Vercel 환경변수 이름 철자 확인 → Redeploy |
| “로그인 메일을 보낼 수 없어요” | 1-3 에서 사용자를 만들었는지 / 이메일 오타 / 잠깐 뒤 재시도(무료 메일은 시간당 발송 수가 적음) |
| 메일 링크가 localhost 로 감 | 4-3 Site URL 변경 |
| 링크 눌렀는데 다시 로그인 화면 + 오류 문구 | 1-5 메일 템플릿 교체 여부 확인. 급하면 메일 속 6자리 코드 입력 |
| 메일 코드가 8자리 | 그대로 입력하면 됩니다 (Supabase 설정에 따라 6~10자리) |
| “등록되지 않은 이메일이에요” | 1-2 의 `household_members` 에 그 이메일이 소문자로 들어갔는지 |
| 저장 시 “permission denied” / 데이터가 안 보임 | 위와 같음 — RLS 는 구성원 이메일만 허용 |
| 한동안 안 썼더니 접속 안 됨 | Supabase 무료 프로젝트는 7일간 활동이 없으면 일시정지됨 → 대시보드에서 **Restore** |
| 메일이 안 옴 | 스팸함 확인. 계속 안 오면 Supabase Authentication → Logs 확인 |

---

## 폴더 구조

```
couple-budget/
├─ app/
│  ├─ page.tsx              # 메인 (월 예산 화면, 서버에서 데이터 불러옴)
│  ├─ login/                # 로그인 (메일 링크 + 6자리 코드)
│  ├─ auth/confirm/route.ts # 메일 링크 도착 처리
│  ├─ auth/signout/route.ts # 로그아웃
│  ├─ layout.tsx · globals.css · icon.svg · manifest.ts
├─ components/
│  ├─ BudgetEditor.tsx      # 예산 편집 화면 (요약·수입·지출·슬라이더·저장)
│  └─ MoneyInput.tsx        # 금액 입력칸
├─ lib/
│  ├─ budget.ts             # 타입·기본값·합계 계산·월 계산
│  └─ supabase/             # Supabase 연결 (브라우저/서버)
├─ proxy.ts                 # 로그인 안 했으면 /login 으로 (Next.js 16)
├─ supabase/schema.sql      # 1단계 DB 스키마
├─ docs/SETUP.md            # 이 문서
└─ .env.example             # 환경변수 예시
```
