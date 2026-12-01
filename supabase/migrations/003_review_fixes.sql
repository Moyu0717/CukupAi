-- From the ILMUcode review: manual holidays (#9) and semester-based income such as PTPTN (#10).
-- Run once in the Supabase SQL editor after 002. Safe to run twice.

alter table calendar_periods drop constraint if exists calendar_periods_kind_check;
alter table calendar_periods add constraint calendar_periods_kind_check check (kind in ('term','break','exam','holiday'));

alter table profiles add column if not exists income_cadence text
  check (income_cadence in ('monthly','semester','none'));
