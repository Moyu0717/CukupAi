-- Income ranges: allowance amounts vary between students and some don't know their
-- next date. income_min/income_max (RM) let the lifeline assume the low end monthly.
-- Run once in the Supabase SQL editor after 004. Safe to run twice.

alter table profiles add column if not exists income_min_sen bigint
  check (income_min_sen is null or income_min_sen >= 0);
alter table profiles add column if not exists income_max_sen bigint
  check (income_max_sen is null or income_max_sen >= 0);
alter table profiles drop constraint if exists profiles_income_range_check;
alter table profiles add constraint profiles_income_range_check
  check (income_min_sen is null or income_max_sen is null or income_min_sen <= income_max_sen);
