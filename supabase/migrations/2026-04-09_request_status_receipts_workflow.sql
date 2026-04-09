-- Migration: request status workflow for receipts (funds received → receipt → closed)
-- Paste/run in Supabase SQL Editor.
--
-- Adds new statuses:
-- - paid_out: office manager paid out from petty cash
-- - funds_received: employee acknowledged funds
-- - closed: receipt attached and finalized
--
-- After running, reload PostgREST schema:
--   notify pgrst, 'reload schema';

do $$
begin
  -- Add enum values if they don't exist yet.
  begin
    alter type public.request_status add value if not exists 'paid_out';
  exception
    when duplicate_object then null;
    when invalid_parameter_value then null;
  end;

  begin
    alter type public.request_status add value if not exists 'funds_received';
  exception
    when duplicate_object then null;
    when invalid_parameter_value then null;
  end;

  begin
    alter type public.request_status add value if not exists 'closed';
  exception
    when duplicate_object then null;
    when invalid_parameter_value then null;
  end;
end
$$;

-- Optional backfill: if you have existing requests with receipt_url already attached while paid_out,
-- you may want to move them to funds_received to allow closing via the UI.
-- update public.requests set status = 'funds_received' where status = 'paid_out' and receipt_url is not null;

