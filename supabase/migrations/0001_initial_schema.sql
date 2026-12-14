-- LeanTrack initial Postgres schema with strict RLS
-- Follows Supabase Postgres best practices: explicit grants, indexed FK/date columns,
-- and (select auth.uid()) = user_id predicates for all user-owned tables.

create extension if not exists pgcrypto;

-- 1. User profile & nutrition targets
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  sex text check (sex in ('male', 'female')) default 'male',
  birth_year integer check (birth_year between 1920 and 2020),
  height_cm numeric(5,1) check (height_cm between 100 and 250),
  activity_level text not null default 'moderate'
    check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'athlete')),
  goal_weight_kg numeric(5,2),
  goal_body_fat_pct numeric(4,1),
  weekly_loss_kg numeric(3,2) not null default 0.50,
  protein_per_kg_lbm numeric(3,2) not null default 2.20,
  bmr_source text not null default 'katch_mcardle'
    check (bmr_source in ('katch_mcardle', 'report', 'mifflin')),
  calorie_target integer not null default 2000,
  protein_g integer not null default 150,
  carbs_g integer not null default 190,
  fat_g integer not null default 65,
  fiber_g integer not null default 30,
  water_target_ml integer not null default 2500,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Body composition reports (InBody / DEXA / smart scale / manual)
create table if not exists public.body_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at date not null default current_date,
  source_type text not null default 'manual'
    check (source_type in ('inbody', 'dexa', 'smart_scale', 'manual')),
  weight_kg numeric(5,2) not null,
  body_fat_pct numeric(4,1),
  fat_mass_kg numeric(5,2),
  lean_body_mass_kg numeric(5,2),
  skeletal_muscle_mass_kg numeric(5,2),
  total_body_water_kg numeric(5,2),
  visceral_fat_level numeric(4,1),
  bmr_kcal integer,
  bmi numeric(4,1),
  notes text,
  raw_report_text text,
  created_at timestamptz not null default now()
);

create index if not exists body_reports_user_date_idx
  on public.body_reports (user_id, measured_at desc, created_at desc);

-- 3. Daily meal & calorie logs
create table if not exists public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_date date not null default current_date,
  meal_slot text not null default 'snack'
    check (meal_slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null,
  serving_desc text,
  calories integer not null check (calories >= 0),
  protein_g numeric(6,1) not null default 0,
  carbs_g numeric(6,1) not null default 0,
  fat_g numeric(6,1) not null default 0,
  fiber_g numeric(6,1) not null default 0,
  source text not null default 'manual'
    check (source in ('manual', 'ai_text', 'ai_photo', 'food_search', 'favorite')),
  logged_at timestamptz not null default now()
);

create index if not exists meal_logs_user_date_idx
  on public.meal_logs (user_id, logged_date desc, logged_at asc);

-- 4. Saved favorite meals & custom presets
create table if not exists public.favorite_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  serving_desc text,
  calories integer not null check (calories >= 0),
  protein_g numeric(6,1) not null default 0,
  carbs_g numeric(6,1) not null default 0,
  fat_g numeric(6,1) not null default 0,
  fiber_g numeric(6,1) not null default 0,
  default_slot text check (default_slot in ('breakfast', 'lunch', 'dinner', 'snack')),
  use_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists favorite_meals_user_use_idx
  on public.favorite_meals (user_id, use_count desc, created_at desc);

-- 5. Daily weight, water & activity check-ins
create table if not exists public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  checkin_date date not null default current_date,
  weight_kg numeric(5,2),
  water_ml integer not null default 0 check (water_ml >= 0),
  steps integer check (steps is null or steps >= 0),
  notes text,
  updated_at timestamptz not null default now(),
  unique (user_id, checkin_date)
);

create index if not exists daily_checkins_user_date_idx
  on public.daily_checkins (user_id, checkin_date desc);

-- Grants for authenticated API role
grant select, insert, update, delete on public.user_profiles to authenticated;
grant select, insert, update, delete on public.body_reports to authenticated;
grant select, insert, update, delete on public.meal_logs to authenticated;
grant select, insert, update, delete on public.favorite_meals to authenticated;
grant select, insert, update, delete on public.daily_checkins to authenticated;

-- Enable Row Level Security on every exposed table
alter table public.user_profiles enable row level security;
alter table public.body_reports enable row level security;
alter table public.meal_logs enable row level security;
alter table public.favorite_meals enable row level security;
alter table public.daily_checkins enable row level security;

-- user_profiles policies
create policy "user_profiles_select_own" on public.user_profiles
  for select to authenticated
  using ((select auth.uid()) = id);
create policy "user_profiles_insert_own" on public.user_profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);
create policy "user_profiles_update_own" on public.user_profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
create policy "user_profiles_delete_own" on public.user_profiles
  for delete to authenticated
  using ((select auth.uid()) = id);

-- body_reports policies
create policy "body_reports_select_own" on public.body_reports
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "body_reports_insert_own" on public.body_reports
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "body_reports_update_own" on public.body_reports
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "body_reports_delete_own" on public.body_reports
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- meal_logs policies
create policy "meal_logs_select_own" on public.meal_logs
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "meal_logs_insert_own" on public.meal_logs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "meal_logs_update_own" on public.meal_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "meal_logs_delete_own" on public.meal_logs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- favorite_meals policies
create policy "favorite_meals_select_own" on public.favorite_meals
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "favorite_meals_insert_own" on public.favorite_meals
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "favorite_meals_update_own" on public.favorite_meals
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "favorite_meals_delete_own" on public.favorite_meals
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- daily_checkins policies
create policy "daily_checkins_select_own" on public.daily_checkins
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "daily_checkins_insert_own" on public.daily_checkins
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "daily_checkins_update_own" on public.daily_checkins
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "daily_checkins_delete_own" on public.daily_checkins
  for delete to authenticated
  using ((select auth.uid()) = user_id);
