-- ShopRequest (Kanuga Auto) - Supabase schema
-- Run in Supabase SQL Editor.

-- Extensions
create extension if not exists "pgcrypto";

-- Enums
do $$ begin
  create type public.user_role as enum ('employee', 'office_manager', 'owner');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.request_status as enum (
    'submitted',
    'pending_manager',
    'pending_owner',
    'approved',
    'rejected',
    'paid_out',
    'funds_received',
    'receipt_submitted',
    'closed'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.petty_cash_entry_type as enum ('topup', 'payout', 'adjustment');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.topup_status as enum ('pending', 'approved', 'rejected');
exception
  when duplicate_object then null;
end $$;

-- Helper updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role public.user_role not null default 'employee',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles(role);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''), 'employee')
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Role helper (RLS-safe)
create or replace function public.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'employee'::public.user_role);
$$;

create or replace function public.is_manager_or_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_role() in ('office_manager'::public.user_role, 'owner'::public.user_role);
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_role() = 'owner'::public.user_role;
$$;

-- Items (catalog)
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  unit text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists items_category_idx on public.items(category);
create unique index if not exists items_name_category_uq on public.items(lower(name), lower(category));

drop trigger if exists trg_items_updated_at on public.items;
create trigger trg_items_updated_at
before update on public.items
for each row execute function public.set_updated_at();

-- Requests
create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id),
  -- Free-form purchase request details (catalog not required)
  category text not null,
  item_name text not null,
  -- Legacy: keep item_id optional for anyone still using the catalog
  item_id uuid references public.items(id),
  quantity numeric(12,3) not null check (quantity > 0),
  reason text not null,
  total_cost numeric(12,2) not null check (total_cost >= 0),
  status public.request_status not null default 'submitted',

  manager_id uuid references public.profiles(id),
  manager_comment text,
  manager_approved_at timestamptz,

  owner_id uuid references public.profiles(id),
  owner_comment text,
  owner_approved_at timestamptz,

  receipt_url text,
  receipt_declared_amount numeric(12,2),
  receipt_review_flag boolean not null default false,
  receipt_review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists requests_requester_idx on public.requests(requester_id);
create index if not exists requests_status_idx on public.requests(status);
create index if not exists requests_created_at_idx on public.requests(created_at desc);
create index if not exists requests_item_idx on public.requests(item_id);
create index if not exists requests_category_idx on public.requests(category);

drop trigger if exists trg_requests_updated_at on public.requests;
create trigger trg_requests_updated_at
before update on public.requests
for each row execute function public.set_updated_at();

-- Audit log (paper trail)
create table if not exists public.request_audit (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  action text not null,
  from_status public.request_status,
  to_status public.request_status,
  comment text,
  created_at timestamptz not null default now()
);

create index if not exists request_audit_request_idx on public.request_audit(request_id, created_at desc);

-- Petty cash ledger (append-only)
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

-- Petty cash top-up requests (office manager → owner)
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

create or replace function public.log_request_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  act text := 'update';
begin
  if tg_op = 'INSERT' then
    act := 'create';
    insert into public.request_audit(request_id, actor_id, action, from_status, to_status, comment)
    values (new.id, actor, act, null, new.status, null);
    return new;
  end if;

  if new.status is distinct from old.status then
    act := 'status_change';
    insert into public.request_audit(request_id, actor_id, action, from_status, to_status, comment)
    values (new.id, actor, act, old.status, new.status, null);
  end if;

  if new.manager_comment is distinct from old.manager_comment and new.manager_comment is not null then
    insert into public.request_audit(request_id, actor_id, action, from_status, to_status, comment)
    values (new.id, actor, 'manager_comment', old.status, new.status, new.manager_comment);
  end if;

  if new.owner_comment is distinct from old.owner_comment and new.owner_comment is not null then
    insert into public.request_audit(request_id, actor_id, action, from_status, to_status, comment)
    values (new.id, actor, 'owner_comment', old.status, new.status, new.owner_comment);
  end if;

  return new;
end;
$$;

drop trigger if exists trg_requests_audit on public.requests;
create trigger trg_requests_audit
after insert or update on public.requests
for each row execute function public.log_request_change();

-- Enable Realtime (Requests + Audit)
alter publication supabase_realtime add table public.requests;
alter publication supabase_realtime add table public.request_audit;

-- Storage bucket for receipts
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

-- RLS
alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.requests enable row level security;
alter table public.request_audit enable row level security;
alter table public.petty_cash_ledger enable row level security;
alter table public.petty_cash_topup_requests enable row level security;

-- PROFILES policies
drop policy if exists "profiles: read self" on public.profiles;
create policy "profiles: read self"
on public.profiles
for select
to authenticated
using (id = auth.uid());

drop policy if exists "profiles: read office_manager/owner" on public.profiles;
create policy "profiles: read office_manager/owner"
on public.profiles
for select
to authenticated
using (public.is_manager_or_owner());

drop policy if exists "profiles: update self" on public.profiles;
create policy "profiles: update self"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "profiles: owner manage" on public.profiles;
create policy "profiles: owner manage"
on public.profiles
for update
to authenticated
using (public.is_owner())
with check (public.is_owner());

-- ITEMS policies (owner only write; everyone read)
drop policy if exists "items: read all authed" on public.items;
create policy "items: read all authed"
on public.items
for select
to authenticated
using (true);

drop policy if exists "items: owner write" on public.items;
create policy "items: owner write"
on public.items
for insert
to authenticated
with check (public.is_owner());

drop policy if exists "items: owner update" on public.items;
create policy "items: owner update"
on public.items
for update
to authenticated
using (public.is_owner())
with check (public.is_owner());

drop policy if exists "items: owner delete" on public.items;
create policy "items: owner delete"
on public.items
for delete
to authenticated
using (public.is_owner());

-- REQUESTS policies
drop policy if exists "requests: employee read own" on public.requests;
create policy "requests: employee read own"
on public.requests
for select
to authenticated
using (requester_id = auth.uid());

drop policy if exists "requests: office_manager/owner read all" on public.requests;
create policy "requests: office_manager/owner read all"
on public.requests
for select
to authenticated
using (public.is_manager_or_owner());

drop policy if exists "requests: employee create" on public.requests;
create policy "requests: employee create"
on public.requests
for insert
to authenticated
with check (requester_id = auth.uid());

drop policy if exists "requests: employee update draft-ish" on public.requests;
create policy "requests: employee update draft-ish"
on public.requests
for update
to authenticated
using (
  requester_id = auth.uid()
  and status in ('submitted'::public.request_status, 'pending_manager'::public.request_status)
)
with check (requester_id = auth.uid());

drop policy if exists "requests: employee acknowledge funds" on public.requests;
create policy "requests: employee acknowledge funds"
on public.requests
for update
to authenticated
using (requester_id = auth.uid() and status = 'paid_out'::public.request_status)
with check (requester_id = auth.uid() and status = 'funds_received'::public.request_status);

drop policy if exists "requests: employee attach receipt" on public.requests;
create policy "requests: employee attach receipt"
on public.requests
for update
to authenticated
using (requester_id = auth.uid() and status = 'funds_received'::public.request_status)
with check (requester_id = auth.uid() and status = 'receipt_submitted'::public.request_status);

drop policy if exists "requests: office_manager approve" on public.requests;
create policy "requests: office_manager approve"
on public.requests
for update
to authenticated
using (public.current_role() in ('office_manager'::public.user_role, 'owner'::public.user_role))
with check (public.current_role() in ('office_manager'::public.user_role, 'owner'::public.user_role));

-- AUDIT policies (read)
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

-- PETTY CASH policies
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

-- Storage RLS for receipts bucket
do $$
begin
  begin
    execute 'alter table storage.objects enable row level security';
  exception
    when insufficient_privilege then
      raise notice 'Skipping: cannot enable RLS on storage.objects (insufficient privileges). Configure Storage policies in Supabase Dashboard.';
  end;

  begin
    execute 'drop policy if exists "receipts: read manager/owner and owner" on storage.objects';
    execute $pol$
      create policy "receipts: read manager/owner and owner"
      on storage.objects
      for select
      to authenticated
      using (
        bucket_id = 'receipts'
        and (
          public.is_manager_or_owner()
          or owner = auth.uid()
        )
      )
    $pol$;
  exception
    when insufficient_privilege then
      raise notice 'Skipping: cannot create read policy on storage.objects (insufficient privileges).';
  end;

  begin
    execute 'drop policy if exists "receipts: upload own" on storage.objects';
    execute $pol$
      create policy "receipts: upload own"
      on storage.objects
      for insert
      to authenticated
      with check (bucket_id = 'receipts' and owner = auth.uid())
    $pol$;
  exception
    when insufficient_privilege then
      raise notice 'Skipping: cannot create insert policy on storage.objects (insufficient privileges).';
  end;

  begin
    execute 'drop policy if exists "receipts: update own" on storage.objects';
    execute $pol$
      create policy "receipts: update own"
      on storage.objects
      for update
      to authenticated
      using (bucket_id = 'receipts' and owner = auth.uid())
      with check (bucket_id = 'receipts' and owner = auth.uid())
    $pol$;
  exception
    when insufficient_privilege then
      raise notice 'Skipping: cannot create update policy on storage.objects (insufficient privileges).';
  end;

  begin
    execute 'drop policy if exists "receipts: delete own" on storage.objects';
    execute $pol$
      create policy "receipts: delete own"
      on storage.objects
      for delete
      to authenticated
      using (bucket_id = 'receipts' and owner = auth.uid())
    $pol$;
  exception
    when insufficient_privilege then
      raise notice 'Skipping: cannot create delete policy on storage.objects (insufficient privileges).';
  end;
end
$$;

