-- =====================================================================
--  미니멀 부부 가계부 — Supabase 스키마 v1
--  Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run.
--
--  원칙
--   * 월(YYYY-MM) 단위만 관리. 일별 내역 테이블 없음.
--   * 적금/저축은 지출 항목으로 넣지 않음 (category 체크 제약으로 강제).
--     월 저축 가능액 = 총 수입 - 총 지출  (monthly_summary 뷰에서 계산)
--   * 변동 수입(남편 급여)은 planned_amount(기준·예상액)와
--     actual_amount(실수령 확정액)를 따로 저장.
--     예산은 기준액으로 짜고, 실수령이 들어오면 결산값이 자동으로 바뀜.
--   * 금액은 모두 원(KRW) 정수(bigint).
--
--  보안
--   * 모든 테이블 RLS 켬. anon(비로그인)은 아무것도 못 읽고 못 씀.
--   * 방식 A (매직링크): household_members 에 등록된 이메일로 로그인한
--     사용자만 읽기/쓰기 가능.
--   * 방식 B (PIN): Next.js 서버에서만 service_role 키로 접근
--     (service_role 은 RLS 를 우회하므로 키는 절대 브라우저로 보내지 않음).
--   * 두 방식 모두 이 SQL 하나로 동작.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. 공통: updated_at 자동 갱신 트리거 함수
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


-- ---------------------------------------------------------------------
-- 1. 가구 구성원 (매직링크 로그인 허용 목록)
-- ---------------------------------------------------------------------
create table if not exists public.household_members (
  email        text primary key check (email = lower(email)),
  display_name text not null,
  role         text not null check (role in ('self', 'spouse')),
  created_at   timestamptz not null default now()
);

comment on table public.household_members is
  '매직링크 로그인을 허용할 부부 이메일 2개. 앱에서는 수정 불가, SQL Editor 에서만 관리.';

-- 현재 로그인 사용자가 구성원인지 확인 (RLS 정책에서 사용)
create or replace function public.is_household_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members m
    where m.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke execute on function public.is_household_member() from public, anon;
grant  execute on function public.is_household_member() to authenticated, service_role;


-- ---------------------------------------------------------------------
-- 2. 월별 예산 (한 달 = 한 행)
-- ---------------------------------------------------------------------
create table if not exists public.monthly_budgets (
  id           uuid primary key default gen_random_uuid(),
  month        date not null unique
               check (extract(day from month) = 1),          -- 항상 그 달 1일로 저장 (2026-12-01)
  savings_goal bigint not null default 500000 check (savings_goal >= 0),
  status       text not null default 'planning'
               check (status in ('planning', 'closed')),     -- planning: 예산 중 / closed: 결산 완료
  memo         text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  updated_by   text
);

drop trigger if exists trg_monthly_budgets_touch on public.monthly_budgets;
create trigger trg_monthly_budgets_touch
  before update on public.monthly_budgets
  for each row execute function public.touch_updated_at();


-- ---------------------------------------------------------------------
-- 3. 월별 수입 (본인 / 배우자, 고정·변동 구분)
-- ---------------------------------------------------------------------
create table if not exists public.budget_incomes (
  id             uuid primary key default gen_random_uuid(),
  budget_id      uuid not null references public.monthly_budgets(id) on delete cascade,
  earner         text not null check (earner in ('self', 'spouse', 'other')),
  label          text not null,
  planned_amount bigint not null default 0 check (planned_amount >= 0),  -- 기준액(예상). 예산은 이 값으로 짬
  actual_amount  bigint check (actual_amount >= 0),                      -- 실수령 확정액. 모르면 NULL
  is_variable    boolean not null default false,                         -- 변동 수입 여부 (남편 급여 = true)
  sort_order     int not null default 0,
  created_at     timestamptz not null default now()
);

create index if not exists idx_budget_incomes_budget on public.budget_incomes(budget_id);


-- ---------------------------------------------------------------------
-- 4. 월별 지출 항목 (3개 대분류만 허용 — 저축/적금 카테고리 없음)
-- ---------------------------------------------------------------------
create table if not exists public.budget_items (
  id             uuid primary key default gen_random_uuid(),
  budget_id      uuid not null references public.monthly_budgets(id) on delete cascade,
  category       text not null
                 check (category in ('fixed', 'essential', 'variable')), -- 고정 / 필수·준고정 / 변동
  label          text not null,
  planned_amount bigint not null default 0 check (planned_amount >= 0),
  actual_amount  bigint check (actual_amount >= 0),                      -- 결산 시 실제 지출 (선택)
  slider_max     bigint check (slider_max is null or slider_max > 0),    -- 슬라이더 최대값 (NULL = 앱 기본값)
  ends_month     date check (ends_month is null or extract(day from ends_month) = 1), -- 마지막 납입 월 (아버지 송금 카운트다운)
  sort_order     int not null default 0,
  created_at     timestamptz not null default now()
);

-- 기간이 정해진 항목의 시작 월 (회차 진행률 표시용). 이미 테이블을 만든 경우에도 추가되도록 분리.
alter table public.budget_items
  add column if not exists starts_month date
  check (starts_month is null or extract(day from starts_month) = 1);

create index if not exists idx_budget_items_budget on public.budget_items(budget_id);


-- ---------------------------------------------------------------------
-- 5. RLS
-- ---------------------------------------------------------------------
alter table public.household_members enable row level security;
alter table public.monthly_budgets   enable row level security;
alter table public.budget_incomes    enable row level security;
alter table public.budget_items      enable row level security;

-- 구성원은 자기 행만 조회 (로그인 후 "허용된 사용자인지" 확인용)
drop policy if exists "member reads own row" on public.household_members;
create policy "member reads own row" on public.household_members
  for select to authenticated
  using (email = lower(coalesce((select auth.jwt()) ->> 'email', '')));

-- 예산/수입/지출: 구성원만 전체 권한
drop policy if exists "members full access" on public.monthly_budgets;
create policy "members full access" on public.monthly_budgets
  for all to authenticated
  using ((select public.is_household_member()))
  with check ((select public.is_household_member()));

drop policy if exists "members full access" on public.budget_incomes;
create policy "members full access" on public.budget_incomes
  for all to authenticated
  using ((select public.is_household_member()))
  with check ((select public.is_household_member()));

drop policy if exists "members full access" on public.budget_items;
create policy "members full access" on public.budget_items
  for all to authenticated
  using ((select public.is_household_member()))
  with check ((select public.is_household_member()));

-- anon 에게는 정책이 없으므로 모든 접근 차단. 혹시 모를 기본 권한도 회수.
revoke all on public.household_members, public.monthly_budgets,
              public.budget_incomes, public.budget_items from anon;


-- ---------------------------------------------------------------------
-- 6. 월별 요약 뷰 (저축 가능액·저축률 — 예산 기준 / 결산 기준)
--    security_invoker = 조회하는 사람의 RLS 가 그대로 적용됨
-- ---------------------------------------------------------------------
create or replace view public.monthly_summary
with (security_invoker = true) as
select
  b.id                                   as budget_id,
  to_char(b.month, 'YYYY-MM')            as month_key,
  b.month,
  b.status,
  b.savings_goal,

  -- 수입
  coalesce(i.income_planned, 0)          as income_planned,     -- 기준액 합계
  coalesce(i.income_settled, 0)          as income_settled,     -- 실수령 있으면 실수령, 없으면 기준액
  coalesce(i.variable_planned, 0)        as variable_income_planned,
  i.variable_actual                      as variable_income_actual, -- 변동 수입 실수령 (미입력 시 NULL)
  coalesce(i.unconfirmed_count, 0)       as unconfirmed_income_count,

  -- 지출
  coalesce(e.expense_planned, 0)         as expense_planned,
  coalesce(e.expense_settled, 0)         as expense_settled,
  coalesce(e.fixed_planned, 0)           as fixed_planned,
  coalesce(e.essential_planned, 0)       as essential_planned,
  coalesce(e.variable_planned, 0)        as variable_expense_planned,

  -- 저축 가능액 = 수입 - 지출 (적금은 지출이 아님)
  coalesce(i.income_planned, 0) - coalesce(e.expense_planned, 0) as savings_planned,
  coalesce(i.income_settled, 0) - coalesce(e.expense_settled, 0) as savings_settled,

  case when coalesce(i.income_planned, 0) > 0
       then round((coalesce(i.income_planned, 0) - coalesce(e.expense_planned, 0)) * 100.0
                  / i.income_planned, 1)
  end                                    as savings_rate_planned,
  case when coalesce(i.income_settled, 0) > 0
       then round((coalesce(i.income_settled, 0) - coalesce(e.expense_settled, 0)) * 100.0
                  / i.income_settled, 1)
  end                                    as savings_rate_settled,

  b.updated_at
from public.monthly_budgets b
left join lateral (
  select
    sum(planned_amount)                                        as income_planned,
    sum(coalesce(actual_amount, planned_amount))               as income_settled,
    sum(planned_amount) filter (where is_variable)             as variable_planned,
    sum(actual_amount)  filter (where is_variable)             as variable_actual,
    count(*)            filter (where actual_amount is null)   as unconfirmed_count
  from public.budget_incomes
  where budget_id = b.id
) i on true
left join lateral (
  select
    sum(planned_amount)                                        as expense_planned,
    sum(coalesce(actual_amount, planned_amount))               as expense_settled,
    sum(planned_amount) filter (where category = 'fixed')      as fixed_planned,
    sum(planned_amount) filter (where category = 'essential')  as essential_planned,
    sum(planned_amount) filter (where category = 'variable')   as variable_planned
  from public.budget_items
  where budget_id = b.id
) e on true;

revoke all on public.monthly_summary from anon;
grant select on public.monthly_summary to authenticated, service_role;


-- ---------------------------------------------------------------------
-- 7. 한 달 저장 (월 + 수입 + 지출을 한 번에, 트랜잭션으로)
--    앱의 '저장하기' 버튼이 호출. 같은 달이 있으면 덮어씀.
--
--    p_incomes 예: [{"earner":"spouse","label":"남편 급여","planned_amount":3200000,
--                    "actual_amount":null,"is_variable":true}]
--    p_items   예: [{"category":"fixed","label":"주담대 원리금","planned_amount":2300000}]
-- ---------------------------------------------------------------------
create or replace function public.save_month(
  p_month        date,
  p_savings_goal bigint,
  p_incomes      jsonb,
  p_items        jsonb,
  p_status       text default 'planning',
  p_memo         text default null
)
returns uuid
language plpgsql
security invoker            -- 호출자의 RLS 그대로 적용
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.monthly_budgets (month, savings_goal, status, memo, updated_by)
  values (date_trunc('month', p_month)::date,
          coalesce(p_savings_goal, 500000),
          coalesce(p_status, 'planning'),
          p_memo,
          auth.jwt() ->> 'email')
  on conflict (month) do update
    set savings_goal = excluded.savings_goal,
        status       = excluded.status,
        memo         = excluded.memo,
        updated_by   = excluded.updated_by
  returning id into v_id;

  delete from public.budget_incomes where budget_id = v_id;
  insert into public.budget_incomes
    (budget_id, earner, label, planned_amount, actual_amount, is_variable, sort_order)
  select v_id, x.earner, x.label,
         coalesce(x.planned_amount, 0), x.actual_amount,
         coalesce(x.is_variable, false), coalesce(x.sort_order, x.ord::int)
  from rows from (
         jsonb_to_recordset(coalesce(p_incomes, '[]'::jsonb))
           as (earner text, label text, planned_amount bigint, actual_amount bigint,
               is_variable boolean, sort_order int)
       ) with ordinality as x(earner, label, planned_amount, actual_amount,
                              is_variable, sort_order, ord);

  delete from public.budget_items where budget_id = v_id;
  insert into public.budget_items
    (budget_id, category, label, planned_amount, actual_amount, slider_max,
     starts_month, ends_month, sort_order)
  select v_id, x.category, x.label,
         coalesce(x.planned_amount, 0), x.actual_amount, x.slider_max,
         date_trunc('month', x.starts_month)::date,
         date_trunc('month', x.ends_month)::date,
         coalesce(x.sort_order, x.ord::int)
  from rows from (
         jsonb_to_recordset(coalesce(p_items, '[]'::jsonb))
           as (category text, label text, planned_amount bigint, actual_amount bigint,
               slider_max bigint, starts_month date, ends_month date, sort_order int)
       ) with ordinality as x(category, label, planned_amount, actual_amount,
                              slider_max, starts_month, ends_month, sort_order, ord);

  return v_id;
end;
$$;

revoke execute on function public.save_month(date, bigint, jsonb, jsonb, text, text) from public, anon;
grant  execute on function public.save_month(date, bigint, jsonb, jsonb, text, text) to authenticated, service_role;


-- ---------------------------------------------------------------------
-- 8. '지난달 설정 그대로 불러오기'
--    p_month 이전의 가장 최근 달을 복사. 실수령/실지출(actual)은 비움.
--    만기(ends_month)가 지난 항목은 빼고 복사.
--    이미 데이터가 있는 달이면 p_overwrite = true 일 때만 덮어씀.
-- ---------------------------------------------------------------------
create or replace function public.copy_from_previous_month(
  p_month     date,
  p_overwrite boolean default false
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_target date := date_trunc('month', p_month)::date;
  v_src    public.monthly_budgets%rowtype;
  v_id     uuid;
begin
  select * into v_src
  from public.monthly_budgets
  where month < v_target
  order by month desc
  limit 1;

  if not found then
    raise exception '복사할 이전 달 데이터가 없습니다.' using errcode = 'P0002';
  end if;

  if exists (select 1 from public.monthly_budgets where month = v_target) and not p_overwrite then
    raise exception '% 데이터가 이미 있습니다. 덮어쓰려면 p_overwrite = true', to_char(v_target, 'YYYY-MM')
      using errcode = 'P0001';
  end if;

  insert into public.monthly_budgets (month, savings_goal, status, memo, updated_by)
  values (v_target, v_src.savings_goal, 'planning', null, auth.jwt() ->> 'email')
  on conflict (month) do update
    set savings_goal = excluded.savings_goal,
        status       = 'planning',
        memo         = null,
        updated_by   = excluded.updated_by
  returning id into v_id;

  delete from public.budget_incomes where budget_id = v_id;
  insert into public.budget_incomes
    (budget_id, earner, label, planned_amount, actual_amount, is_variable, sort_order)
  select v_id, earner, label, planned_amount, null, is_variable, sort_order
  from public.budget_incomes
  where budget_id = v_src.id;

  delete from public.budget_items where budget_id = v_id;
  insert into public.budget_items
    (budget_id, category, label, planned_amount, actual_amount, slider_max,
     starts_month, ends_month, sort_order)
  select v_id, category, label, planned_amount, null, slider_max,
         starts_month, ends_month, sort_order
  from public.budget_items
  where budget_id = v_src.id
    and (ends_month is null or ends_month >= v_target);   -- 만기 지난 송금은 자동 제외

  return v_id;
end;
$$;

revoke execute on function public.copy_from_previous_month(date, boolean) from public, anon;
grant  execute on function public.copy_from_previous_month(date, boolean) to authenticated, service_role;


-- =====================================================================
-- 9. 초기 설정 — 아래 두 블록은 본인 정보로 고친 뒤 실행
-- =====================================================================

-- (매직링크 방식일 때만) 부부 이메일 등록 — 소문자로
-- insert into public.household_members (email, display_name, role) values
--   ('me@example.com',     '나',   'self'),
--   ('spouse@example.com', '남편', 'spouse')
-- on conflict (email) do nothing;

-- 2026년 12월 기본 예산 (시드). 앱에서도 같은 기본값을 쓰지만,
-- DB 에 첫 달을 미리 만들어 두면 다음 달부터 '지난달 불러오기'가 바로 동작함.
-- 아버지 송금: 2026-04-25 첫 송금 ~ 2031-04-25 마지막 송금 (매월 25일, 총 61회).
select public.save_month(
  '2026-12-01',
  500000,
  '[
    {"earner":"self",   "label":"본인 급여", "planned_amount":3600000, "is_variable":false},
    {"earner":"spouse", "label":"남편 급여", "planned_amount":3200000, "is_variable":true}
  ]'::jsonb,
  '[
    {"category":"fixed",     "label":"주담대 원리금",            "planned_amount":2300000},
    {"category":"fixed",     "label":"아버지 송금",              "planned_amount":800000,
                                                                  "starts_month":"2026-04-01", "ends_month":"2031-04-01"},
    {"category":"essential", "label":"관리비·공과금·통신비",     "planned_amount":450000},
    {"category":"essential", "label":"보험료·의료비",            "planned_amount":400000},
    {"category":"essential", "label":"교통비·주유비",            "planned_amount":350000},
    {"category":"variable",  "label":"식비·장보기·외식",         "planned_amount":1100000},
    {"category":"variable",  "label":"부부 용돈·여가",           "planned_amount":600000},
    {"category":"variable",  "label":"경조사·생활용품·예비비",   "planned_amount":300000}
  ]'::jsonb
)
where not exists (select 1 from public.monthly_budgets where month = '2026-12-01');
