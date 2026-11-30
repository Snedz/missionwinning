begin;

insert into auth.users (id, email)
values ('00000000-0000-4000-a000-000000000012', 'coach-week@proof.invalid');

insert into public.profiles (id, coach_plan)
values (
  '00000000-0000-4000-a000-000000000012',
  '{"weekStart":"2026-07-06","revision":2,"sessions":[{"status":"done","exercises":[{"weight":27.5}]}]}'::jsonb
)
on conflict (id) do update set coach_plan = excluded.coach_plan;

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-a000-000000000012', true);

do $$
declare
  first_week record;
  traveled_week record;
begin
  if exists (select from public.coach_account_week('Not/A_Timezone')) then
    raise exception 'An invalid timezone established a week';
  end if;
  select * into strict first_week from public.coach_account_week('Pacific/Kiritimati');
  select * into strict traveled_week from public.coach_account_week('Pacific/Honolulu');
  if first_week.timezone <> 'Pacific/Kiritimati'
     or first_week.today <> (statement_timestamp() at time zone 'Pacific/Kiritimati')::date
     or first_week.week_start <> date_trunc('week', first_week.today::timestamp)::date
     or traveled_week is distinct from first_week then
    raise exception 'First write or travel changed the authoritative Coach week';
  end if;
end;
$$;

reset role;
update public.profiles set coach_plan = '{"weekStart":"2026-07-13","revision":1}'::jsonb
where id = '00000000-0000-4000-a000-000000000012';
update public.profiles set coach_plan = '{"weekStart":"2026-07-06","revision":99}'::jsonb
where id = '00000000-0000-4000-a000-000000000012';

set local role authenticated;
do $$
declare
  archived jsonb;
  current_week text;
begin
  select plan into strict archived from public.coach_plan_history where week_start = '2026-07-06';
  select coach_plan->>'weekStart' into strict current_week from public.profiles
    where id = '00000000-0000-4000-a000-000000000012';
  if archived #>> '{sessions,0,status}' is distinct from 'done'
     or archived #>> '{sessions,0,exercises,0,weight}' is distinct from '27.5'
     or current_week is distinct from '2026-07-13' then
    raise exception 'Rollover lost a completed workout, prescription, or current week';
  end if;
end;
$$;

select 'coach account week proof OK' as result;
rollback;
