-- Migration: roles (office_manager) + petty cash tables
-- Run this in Supabase SQL Editor if you already ran an older schema.sql.

-- 1) Roles: make enum change safe in one run
-- We avoid ALTER TYPE ... ADD VALUE followed by UPDATE in the same transaction.
-- Instead, we create a new enum type and swap the column over with a mapping.
do $$
begin
  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'user_role'
  ) then
    raise exception 'user_role type does not exist. Run supabase/schema.sql first.';
  end if;

  -- Create v2 enum (idempotent).
  if not exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'user_role_v2'
  ) then
    execute 'create type public.user_role_v2 as enum (''employee'', ''office_manager'', ''owner'')';
  end if;

  -- Drop default temporarily to allow type swap.
  begin
    execute 'alter table public.profiles alter column role drop default';
  exception when undefined_column then null;
  end;

  -- Convert existing values, mapping 'manager' -> 'office_manager'.
  execute $sql$
    alter table public.profiles
    alter column role type public.user_role_v2
    using (
      case
        when role::text = 'manager' then 'office_manager'
        else role::text
      end
    )::public.user_role_v2
  $sql$;

  -- Restore default.
  execute 'alter table public.profiles alter column role set default ''employee''::public.user_role_v2';

  -- Replace old type with v2.
  -- (Drop depends-on functions later in this script via CREATE OR REPLACE where needed.)
  execute 'alter type public.user_role rename to user_role_old';
  execute 'alter type public.user_role_v2 rename to user_role';
end
$$;

-- 2) Petty cash types
do $$ begin
  create type public.petty_cash_entry_type as enum ('topup', 'payout', 'adjustment');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.topup_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

-- 3) Tables
create table if not exists public.petty_cash_ledger (
  id uuid primary key default gen_random_uuid(),
  entry_type public.petty_cash_entry_type not null,
  amount numeric(12,2) not null,
  request_id uuid references public.requests(id) on delete set null,
  actor_id uuid references public.profiles(id),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists petty_cash_ledger_created_at_idx on public.petty_cash_ledger(created_at desc);
create index if not exists petty_cash_ledger_request_idx on public.petty_cash_ledger(request_id);

create table if not exists public.petty_cash_topup_requests (
  id uuid primary key default gen_random_uuid(),
  office_manager_id uuid not null references public.profiles(id),
  requested_amount numeric(12,2) not null check (requested_amount > 0),
  status public.topup_status not null default 'pending',
  owner_id uuid references public.profiles(id),
  owner_comment text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists petty_cash_topup_created_at_idx on public.petty_cash_topup_requests(created_at desc);
create index if not exists petty_cash_topup_status_idx on public.petty_cash_topup_requests(status);

-- 4) RLS (enable + policies)
alter table public.petty_cash_ledger enable row level security;
alter table public.petty_cash_topup_requests enable row level security;

-- Drop policies that depend on role helper functions before redefining them.
drop policy if exists "profiles: read manager/owner" on public.profiles;
drop policy if exists "profiles: read office_manager/owner" on public.profiles;
drop policy if exists "profiles: owner manage" on public.profiles;
drop policy if exists "requests: manager/owner read all" on public.requests;
drop policy if exists "requests: office_manager/owner read all" on public.requests;
drop policy if exists "requests: manager approve" on public.requests;
drop policy if exists "requests: office_manager approve" on public.requests;
drop policy if exists "audit: read requester or manager/owner" on public.request_audit;
drop policy if exists "audit: read requester or office_manager/owner" on public.request_audit;
drop policy if exists "items: owner write" on public.items;
drop policy if exists "items: owner update" on public.items;
drop policy if exists "items: owner delete" on public.items;

-- Storage policies may also depend on role helpers. Drop them if possible.
do $$
begin
  begin
    execute 'drop policy if exists "receipts: read manager/owner and owner" on storage.objects';
    execute 'drop policy if exists "receipts: read office_manager/owner and owner" on storage.objects';
  exception
    when insufficient_privilege then
      raise notice 'Skipping: cannot drop storage.objects receipt policies (insufficient privileges).';
  end;
end
$$;

-- Ensure core role helpers return the *new* enum type (and not user_role_old).
-- Some Postgres versions don't allow changing return types via CREATE OR REPLACE,
-- so we drop first for paste-safe migrations.
drop function if exists public.current_role();
create function public.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'employee'::public.user_role);
$$;

drop function if exists public.is_manager_or_owner();
create function public.is_manager_or_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  -- Cast to text to avoid enum-operator issues during migrations.
  select public.current_role()::text in ('office_manager', 'owner');
$$;

drop function if exists public.is_owner();
create function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_role()::text = 'owner';
$$;

-- Policies that depended on the old enum value(s) must be recreated.
create policy "profiles: read office_manager/owner"
on public.profiles
for select
to authenticated
using (public.is_manager_or_owner());

create policy "profiles: owner manage"
on public.profiles
for update
to authenticated
using (public.is_owner())
with check (public.is_owner());

create policy "items: owner write"
on public.items
for insert
to authenticated
with check (public.is_owner());

create policy "items: owner update"
on public.items
for update
to authenticated
using (public.is_owner())
with check (public.is_owner());

create policy "items: owner delete"
on public.items
for delete
to authenticated
using (public.is_owner());

drop policy if exists "requests: manager/owner read all" on public.requests;
drop policy if exists "requests: office_manager/owner read all" on public.requests;
create policy "requests: office_manager/owner read all"
on public.requests
for select
to authenticated
using (public.is_manager_or_owner());

drop policy if exists "requests: manager approve" on public.requests;
drop policy if exists "requests: office_manager approve" on public.requests;
create policy "requests: office_manager approve"
on public.requests
for update
to authenticated
using (public.current_role() in ('office_manager'::public.user_role, 'owner'::public.user_role))
with check (public.current_role() in ('office_manager'::public.user_role, 'owner'::public.user_role));

drop policy if exists "audit: read requester or manager/owner" on public.request_audit;
drop policy if exists "audit: read requester or office_manager/owner" on public.request_audit;
create policy "audit: read requester or office_manager/owner"
on public.request_audit
for select
to authenticated
using (
  public.is_manager_or_owner()
  or exists (
    select 1
    from public.requests r
    where r.id = request_audit.request_id
      and r.requester_id = auth.uid()
  )
);

-- Finally, drop the old enum type once nothing depends on it.
do $$
begin
  if exists (
    select 1
    from pg_type t
    join pg_namespace n on n.oid = t.typnamespace
    where n.nspname = 'public' and t.typname = 'user_role_old'
  ) then
    execute 'drop type public.user_role_old';
  end if;
end
$$;

drop policy if exists "petty_cash_ledger: read office_manager/owner" on public.petty_cash_ledger;
create policy "petty_cash_ledger: read office_manager/owner"
on public.petty_cash_ledger
for select
to authenticated
using (public.is_manager_or_owner());

drop policy if exists "petty_cash_ledger: owner write" on public.petty_cash_ledger;
create policy "petty_cash_ledger: owner write"
on public.petty_cash_ledger
for insert
to authenticated
with check (public.is_owner());

drop policy if exists "petty_cash_ledger: office_manager payout" on public.petty_cash_ledger;
create policy "petty_cash_ledger: office_manager payout"
on public.petty_cash_ledger
for insert
to authenticated
with check (
  public.current_role() = 'office_manager'::public.user_role
  and entry_type = 'payout'::public.petty_cash_entry_type
  and amount < 0
);

drop policy if exists "petty_cash_topup: office_manager create" on public.petty_cash_topup_requests;
create policy "petty_cash_topup: office_manager create"
on public.petty_cash_topup_requests
for insert
to authenticated
with check (public.current_role() = 'office_manager'::public.user_role);

drop policy if exists "petty_cash_topup: read office_manager/owner" on public.petty_cash_topup_requests;
create policy "petty_cash_topup: read office_manager/owner"
on public.petty_cash_topup_requests
for select
to authenticated
using (
  public.is_owner()
  or (public.current_role() = 'office_manager'::public.user_role and office_manager_id = auth.uid())
);

drop policy if exists "petty_cash_topup: owner decide" on public.petty_cash_topup_requests;
create policy "petty_cash_topup: owner decide"
on public.petty_cash_topup_requests
for update
to authenticated
using (public.is_owner())
with check (public.is_owner());

