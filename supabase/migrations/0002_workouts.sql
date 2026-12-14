-- Add workout_logs table for tracking exercise / calories burned

create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_date date not null default current_date,
  activity_name text not null,
  duration_min integer check (duration_min is null or duration_min >= 0),
  calories_burned integer not null check (calories_burned >= 0),
  source text not null default 'manual'
    check (source in ('manual', 'preset')),
  logged_at timestamptz not null default now()
);

create index if not exists workout_logs_user_date_idx
  on public.workout_logs (user_id, logged_date desc, logged_at asc);

grant select, insert, update, delete on public.workout_logs to authenticated;

alter table public.workout_logs enable row level security;

create policy "workout_logs_select_own" on public.workout_logs
  for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "workout_logs_insert_own" on public.workout_logs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "workout_logs_update_own" on public.workout_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "workout_logs_delete_own" on public.workout_logs
  for delete to authenticated
  using ((select auth.uid()) = user_id);
