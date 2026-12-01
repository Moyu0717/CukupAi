-- Money-moving functions. Run after schema.sql.
-- security invoker: they run as the signed-in user, so RLS still applies,
-- and the balance and the record change in one transaction.

create or replace function add_transaction(
  p_type text,
  p_amount_sen integer,
  p_category text,
  p_note text,
  p_occurred_on date,
  p_source text,
  p_event_id uuid default null
) returns transactions
language plpgsql security invoker as $$
declare
  t transactions;
begin
  if p_amount_sen <= 0 then raise exception 'amount must be positive'; end if;

  insert into transactions (user_id, type, amount_sen, category, note, occurred_on, source, event_id)
  values (auth.uid(), p_type, p_amount_sen, coalesce(p_category, 'other'), p_note, p_occurred_on, p_source, p_event_id)
  returning * into t;

  update profiles
     set balance_sen = balance_sen + case when p_type = 'income' then p_amount_sen else -p_amount_sen end,
         updated_at = now()
   where user_id = auth.uid();
  if not found then raise exception 'profile not found'; end if;

  if p_event_id is not null and p_type = 'expense' then
    update events set paid_sen = paid_sen + p_amount_sen where id = p_event_id;
  end if;
  return t;
end $$;

create or replace function delete_transaction(p_id uuid) returns void
language plpgsql security invoker as $$
declare
  t transactions;
begin
  delete from transactions where id = p_id returning * into t;
  if not found then raise exception 'transaction not found'; end if;

  update profiles
     set balance_sen = balance_sen - case when t.type = 'income' then t.amount_sen else -t.amount_sen end,
         updated_at = now()
   where user_id = auth.uid();

  if t.event_id is not null and t.type = 'expense' then
    update events set paid_sen = greatest(0, paid_sen - t.amount_sen) where id = t.event_id;
  end if;
end $$;

create or replace function settle_receivable(p_id uuid, p_amount_sen integer) returns receivables
language plpgsql security invoker as $$
declare
  r receivables;
begin
  select * into r from receivables where id = p_id for update;
  if not found then raise exception 'receivable not found'; end if;
  if r.status = 'settled' then raise exception 'receivable already settled'; end if;
  if p_amount_sen <= 0 or p_amount_sen > r.amount_sen - r.received_sen then
    raise exception 'amount must be between 0 and the outstanding amount';
  end if;

  update receivables
     set received_sen = received_sen + p_amount_sen,
         status = case when received_sen + p_amount_sen >= amount_sen then 'settled' else 'pending' end
   where id = p_id
  returning * into r;

  update profiles set balance_sen = balance_sen + p_amount_sen, updated_at = now()
   where user_id = auth.uid();
  return r;
end $$;

-- Keep-alive for the free tier: a tiny real query the daily cron can call without signing in.
create or replace function ping() returns integer
language sql stable security definer set search_path = public as $$ select count(*)::integer from (select 1 from profiles limit 1) t $$;
grant execute on function ping() to anon;

grant execute on function add_transaction(text, integer, text, text, date, text, uuid) to authenticated;
grant execute on function delete_transaction(uuid) to authenticated;
grant execute on function settle_receivable(uuid, integer) to authenticated;
