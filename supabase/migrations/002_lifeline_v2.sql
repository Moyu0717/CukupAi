-- Lifeline v2: day types (academic calendar + public holidays), birthdays, habit model inputs,
-- notification capture. Run once in the Supabase SQL editor, after schema.sql / functions.sql.

alter table profiles add column if not exists country text not null default 'MY';
alter table profiles add column if not exists state_code text;            -- e.g. MLK, JHR, KUL
alter table profiles add column if not exists break_daily_sen integer check (break_daily_sen >= 0);
alter table profiles add column if not exists auto_record_notifications boolean not null default false;

alter table transactions drop constraint if exists transactions_source_check;
alter table transactions add constraint transactions_source_check
  check (source in ('voice','chat','manual','notification'));

create table if not exists calendar_periods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('term','break','exam')),
  label text,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table if not exists people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  relation text,
  birth_month smallint not null check (birth_month between 1 and 12),
  birth_day smallint not null check (birth_day between 1 and 31),
  budget_sen integer not null default 0 check (budget_sen >= 0),
  created_at timestamptz not null default now()
);

create table if not exists notification_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  package text,
  title text,
  text text,
  posted_at timestamptz,
  hash text not null,
  parsed jsonb,
  action_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, hash)
);

create index if not exists calendar_user_idx on calendar_periods(user_id, start_date);
create index if not exists people_user_idx on people(user_id);
create index if not exists tx_user_date_idx on transactions(user_id, occurred_on);

alter table calendar_periods enable row level security;
alter table people enable row level security;
alter table notification_events enable row level security;

do $$
declare t text;
begin
  foreach t in array array['calendar_periods','people','notification_events'] loop
    execute format('drop policy if exists own_rows on %I', t);
    execute format('create policy own_rows on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

grant select, insert, update, delete on calendar_periods, people, notification_events to authenticated;

-- Demo reset v2: same money numbers as before (RM450, RM25/day, income in 10 days, Ali owes RM80),
-- plus Melaka (UTeM) holidays, a sem break after the next income and Mum's birthday outside the
-- 10-day window, so the pitch numbers do not change.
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
                        country, state_code, break_daily_sen, auto_record_notifications)
  values (auth.uid(), 'Demo', 'mixed', 45000, 2500, 0, today + 10, 50000, 'MY', 'MLK', 1500, false)
  on conflict (user_id) do update set
    balance_sen = excluded.balance_sen,
    daily_essential_sen = excluded.daily_essential_sen,
    emergency_reserve_sen = excluded.emergency_reserve_sen,
    next_income_date = excluded.next_income_date,
    next_income_sen = excluded.next_income_sen,
    country = excluded.country,
    state_code = excluded.state_code,
    break_daily_sen = excluded.break_daily_sen,
    auto_record_notifications = excluded.auto_record_notifications,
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
