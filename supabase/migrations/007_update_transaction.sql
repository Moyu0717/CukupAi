-- 007: update_transaction RPC (safe to run twice)
-- Atomically reverses the old row's effect on profiles.balance_sen and
-- events.paid_sen (same logic as delete_transaction in functions.sql), then
-- applies the new values (same as add_transaction). security invoker, so RLS
-- still applies and auth.uid() scopes every statement to the caller.

create or replace function update_transaction(
  p_id uuid,
  p_type text default null,
  p_amount_sen integer default null,
  p_category text default null,
  p_note text default null,
  p_occurred_on date default null,
  p_event_id uuid default null
) returns transactions
language plpgsql security invoker as $$
declare
  old_t transactions;
  new_t transactions;
  v_type text;
  v_amount_sen integer;
begin
  select * into old_t from transactions where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'transaction not found'; end if;

  -- ---- reverse the old row's effect (delete_transaction's logic) ----
  update profiles
     set balance_sen = balance_sen - case when old_t.type = 'income' then old_t.amount_sen else -old_t.amount_sen end,
         updated_at = now()
   where user_id = auth.uid();
  if not found then raise exception 'profile not found'; end if;

  if old_t.event_id is not null and old_t.type = 'expense' then
    update events set paid_sen = greatest(0, paid_sen - old_t.amount_sen) where id = old_t.event_id and user_id = auth.uid();
  end if;

  -- ---- apply the new values (add_transaction's logic) ----
  v_type := coalesce(p_type, old_t.type);
  v_amount_sen := coalesce(p_amount_sen, old_t.amount_sen);
  if v_type not in ('expense', 'income') then raise exception 'type must be expense or income'; end if;
  if v_amount_sen <= 0 then raise exception 'amount must be positive'; end if;

  update transactions
     set type = v_type,
         amount_sen = v_amount_sen,
         category = coalesce(p_category, old_t.category),
         note = coalesce(p_note, old_t.note),
         occurred_on = coalesce(p_occurred_on, old_t.occurred_on),
         event_id = coalesce(p_event_id, old_t.event_id)
   where id = p_id
  returning * into new_t;

  update profiles
     set balance_sen = balance_sen + case when v_type = 'income' then v_amount_sen else -v_amount_sen end,
         updated_at = now()
   where user_id = auth.uid();

  if new_t.event_id is not null and v_type = 'expense' then
    update events set paid_sen = paid_sen + v_amount_sen where id = new_t.event_id and user_id = auth.uid();
  end if;
  return new_t;
end $$;

-- like 004: only authenticated callers may invoke it
revoke execute on function update_transaction(uuid, text, integer, text, text, date, uuid) from public;
grant execute on function update_transaction(uuid, text, integer, text, text, date, uuid) to authenticated;
