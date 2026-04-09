-- Must run before 2026-04-09b_* (Postgres cannot use a new enum value in the same txn as ADD VALUE).

do $$
begin
  begin
    alter type public.request_status add value if not exists 'receipt_submitted';
  exception
    when duplicate_object then null;
    when invalid_parameter_value then null;
  end;
end
$$;
