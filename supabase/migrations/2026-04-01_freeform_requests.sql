-- Migration: make requests free-form (no catalog required)
-- Run this in Supabase SQL Editor if you already ran an older schema.sql.

alter table public.requests
  add column if not exists category text,
  add column if not exists item_name text,
  alter column item_id drop not null;

-- Backfill from catalog where possible (older data)
do $$
begin
  -- Only run backfill once the columns exist (older projects may be mid-migration).
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'requests'
      and column_name in ('category', 'item_name')
  ) then
    update public.requests r
    set
      category = coalesce(r.category, i.category),
      item_name = coalesce(r.item_name, i.name)
    from public.items i
    where r.item_id = i.id;
  end if;
end
$$;

-- Ensure new columns are required going forward.
alter table public.requests
  alter column category set not null,
  alter column item_name set not null;

create index if not exists requests_category_idx on public.requests(category);

