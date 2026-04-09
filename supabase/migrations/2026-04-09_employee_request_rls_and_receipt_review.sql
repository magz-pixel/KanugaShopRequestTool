-- Allow employees to acknowledge funds (paid_out -> funds_received) and attach receipts while status is funds_received.
-- Without these policies, RLS blocks updates and the UI appears "stuck".

alter table public.requests add column if not exists receipt_declared_amount numeric(12,2);
alter table public.requests add column if not exists receipt_review_flag boolean not null default false;
alter table public.requests add column if not exists receipt_review_note text;

drop policy if exists "requests: employee acknowledge funds" on public.requests;
create policy "requests: employee acknowledge funds"
on public.requests
for update
to authenticated
using (requester_id = auth.uid() and status = 'paid_out'::public.request_status)
with check (requester_id = auth.uid() and status = 'funds_received'::public.request_status);

-- After receipt_submitted migration: attach receipt moves funds_received -> receipt_submitted.
-- If you run this file before 2026-04-09_receipt_submitted_status.sql, add enum value receipt_submitted first.
drop policy if exists "requests: employee attach receipt" on public.requests;
create policy "requests: employee attach receipt"
on public.requests
for update
to authenticated
using (requester_id = auth.uid() and status = 'funds_received'::public.request_status)
with check (requester_id = auth.uid() and status = 'receipt_submitted'::public.request_status);

-- notify pgrst, 'reload schema';
