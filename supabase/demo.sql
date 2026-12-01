-- Optional: demo data for the pitch video. Run after functions.sql.
-- reset_demo() wipes ONLY the calling user's data and loads the spec's demo numbers:
-- RM450, RM25/day, allowance in 10 days, friend owes RM80 in 4 days. No events yet
-- (the demo creates the KL trip by voice), so safe-to-spend starts at RM200.

create or replace function reset_demo() returns void
language plpgsql security invoker as $$
declare
  today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
begin
  delete from pending_actions where user_id = auth.uid();
  delete from transactions where user_id = auth.uid();
  delete from events where user_id = auth.uid();
  delete from receivables where user_id = auth.uid();

  insert into profiles (user_id, display_name, language, balance_sen, daily_essential_sen,
                        emergency_reserve_sen, next_income_date, next_income_sen)
  values (auth.uid(), 'Demo', 'mixed', 45000, 2500, 0, today + 10, 50000)
  on conflict (user_id) do update set
    balance_sen = excluded.balance_sen,
    daily_essential_sen = excluded.daily_essential_sen,
    emergency_reserve_sen = excluded.emergency_reserve_sen,
    next_income_date = excluded.next_income_date,
    next_income_sen = excluded.next_income_sen,
    updated_at = now();

  insert into receivables (user_id, who, amount_sen, expected_date)
  values (auth.uid(), 'Ali', 8000, today + 4);
end $$;
grant execute on function reset_demo() to authenticated;
