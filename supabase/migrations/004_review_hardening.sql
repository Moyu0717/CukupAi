-- 004: review hardening (safe to run twice)
-- 1. Money RPCs keep Postgres' default PUBLIC execute grant; RLS still protects
--    the rows, but revoke it so only authenticated callers can invoke them.
revoke execute on function add_transaction(text, integer, text, text, date, text, uuid) from public;
revoke execute on function delete_transaction(uuid) from public;
revoke execute on function settle_receivable(uuid, integer) from public;
revoke execute on function reset_demo() from public;

-- 2. reset_demo's ON CONFLICT list (002) predates the v2 profile columns:
--    income_cadence, display_name and language survive a demo reset and keep
--    shifting the projection. Add them to the update.
create or replace function reset_demo() returns void
language plpgsql security invoker as $$
declare
  today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  bday date := today + 15;
begin
  delete from pending_actions where user_id = auth.uid();
  delete from notification_events where user_id = auth.uid();
  delete from transactions where user_id = auth.uid();
  delete from events where user_id = auth.uid();
  delete from receivables where user_id = auth.uid();
  delete from calendar_periods where user_id = auth.uid();
  delete from people where user_id = auth.uid();

  insert into profiles (user_id, display_name, language, balance_sen, daily_essential_sen,
                        emergency_reserve_sen, next_income_date, next_income_sen,
                        country, state_code, break_daily_sen, auto_record_notifications,
                        income_cadence)
  values (auth.uid(), 'Demo', 'mixed', 45000, 2500, 0, today + 10, 50000, 'MY', 'MLK', 1500, false,
          null)
  on conflict (user_id) do update set
    language = excluded.language,
    balance_sen = excluded.balance_sen,
    daily_essential_sen = excluded.daily_essential_sen,
    emergency_reserve_sen = excluded.emergency_reserve_sen,
    next_income_date = excluded.next_income_date,
    next_income_sen = excluded.next_income_sen,
    country = excluded.country,
    state_code = excluded.state_code,
    break_daily_sen = excluded.break_daily_sen,
    auto_record_notifications = excluded.auto_record_notifications,
    income_cadence = excluded.income_cadence,
    updated_at = now();

  insert into receivables (user_id, who, amount_sen, expected_date)
  values (auth.uid(), 'Ali', 8000, today + 4);

  insert into calendar_periods (user_id, kind, label, start_date, end_date) values
    (auth.uid(), 'term', 'Semester 1', today - 60, today + 13),
    (auth.uid(), 'exam', 'Final exam', today + 14, today + 27),
    (auth.uid(), 'break', 'Semester break', today + 28, today + 70);

  insert into people (user_id, name, relation, birth_month, birth_day, budget_sen)
  values (auth.uid(), 'Mum', 'parent', extract(month from bday)::smallint, extract(day from bday)::smallint, 5000);
end $$;
grant execute on function reset_demo() to authenticated;
