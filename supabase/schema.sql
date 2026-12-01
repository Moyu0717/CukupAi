-- CukupAI schema. Run once in the Supabase SQL editor.
-- All money is stored as integer sen (RM1 = 100 sen).

create table if not exists profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  language text default 'mixed',
  balance_sen integer not null default 0,
  daily_essential_sen integer not null default 0 check (daily_essential_sen >= 0),
  emergency_reserve_sen integer not null default 0 check (emergency_reserve_sen >= 0),
  next_income_date date,
  next_income_sen integer,
  updated_at timestamptz not null default now()
);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  date date not null,
  budget_sen integer not null check (budget_sen >= 0),
  paid_sen integer not null default 0 check (paid_sen >= 0),
  status text not null default 'planned' check (status in ('planned','cancelled','completed')),
  created_at timestamptz not null default now()
);

create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('expense','income')),
  amount_sen integer not null check (amount_sen > 0),
  category text not null default 'other',
  note text,
  occurred_on date not null,
  source text not null default 'manual' check (source in ('voice','chat','manual')),
  event_id uuid references events(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists receivables (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  who text not null,
  amount_sen integer not null check (amount_sen > 0),
  received_sen integer not null default 0 check (received_sen >= 0),
  expected_date date,
  status text not null default 'pending' check (status in ('pending','settled')),
  created_at timestamptz not null default now()
);

create table if not exists pending_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tool_name text not null,
  args jsonb not null,
  status text not null default 'proposed' check (status in ('proposed','confirmed','rejected')),
  result jsonb,
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_idx on transactions(user_id, created_at desc);
create index if not exists events_user_idx on events(user_id, date);
create index if not exists receivables_user_idx on receivables(user_id, status);

-- Row level security: every user only sees their own rows.
alter table profiles enable row level security;
alter table events enable row level security;
alter table transactions enable row level security;
alter table receivables enable row level security;
alter table pending_actions enable row level security;

do $$
declare t text;
begin
  foreach t in array array['profiles','events','transactions','receivables','pending_actions'] loop
    execute format('drop policy if exists own_rows on %I', t);
    execute format('create policy own_rows on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Explicit grants, so the API works even when "Grant API access to new tables
-- automatically" was left unticked when the project was created. RLS above still
-- limits every signed-in user to their own rows; anon gets no table access.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on profiles, events, transactions, receivables, pending_actions to authenticated;
