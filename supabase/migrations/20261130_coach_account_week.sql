create table if not exists public.coach_account_timezone (
  user_id uuid primary key references auth.users(id) on delete cascade,
  timezone text not null
);

alter table public.coach_account_timezone enable row level security;
revoke all on public.coach_account_timezone from public, anon, authenticated;

create or replace function public.coach_account_week(device_timezone text default null)
returns table (timezone text, today date, week_start date)
language plpgsql security definer set search_path = ''
as $$
declare
  athlete uuid := auth.uid();
  saved_zone text;
  local_today date;
begin
  if athlete is null then
    raise insufficient_privilege;
  end if;

  if device_timezone is not null and exists (
    select 1 from pg_catalog.pg_timezone_names z where z.name = device_timezone
  ) then
    insert into public.coach_account_timezone (user_id, timezone)
      values (athlete, device_timezone)
      on conflict (user_id) do nothing;
  end if;

  select t.timezone into saved_zone
    from public.coach_account_timezone t where t.user_id = athlete;
  if saved_zone is null then return; end if;

  local_today := (statement_timestamp() at time zone saved_zone)::date;
  return query select saved_zone, local_today, date_trunc('week', local_today::timestamp)::date;
end;
$$;

revoke all on function public.coach_account_week(text) from public, anon;
grant execute on function public.coach_account_week(text) to authenticated;

create table if not exists public.coach_plan_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start text not null,
  plan jsonb not null,
  primary key (user_id, week_start)
);

alter table public.coach_plan_history enable row level security;
revoke all on public.coach_plan_history from public, anon, authenticated;
grant select on public.coach_plan_history to authenticated;
create policy "Athletes read their past Coach plans" on public.coach_plan_history
  for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.keep_prior_coach_week()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  old_week text := old.coach_plan->>'weekStart';
  new_week text := new.coach_plan->>'weekStart';
begin
  if old_week ~ '^\d{4}-\d{2}-\d{2}$' and old_week is distinct from new_week then
    insert into public.coach_plan_history (user_id, week_start, plan)
      values (old.id, old_week, old.coach_plan)
      on conflict (user_id, week_start) do update set plan = excluded.plan;
    if new_week < old_week then
      new.coach_plan := old.coach_plan;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.keep_prior_coach_week() from public, anon, authenticated;
create trigger keep_prior_coach_week before update of coach_plan on public.profiles
  for each row execute function public.keep_prior_coach_week();
