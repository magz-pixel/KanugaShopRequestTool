drop policy if exists "requests: employee attach receipt" on public.requests;
create policy "requests: employee attach receipt"
on public.requests
for update
to authenticated
using (requester_id = auth.uid() and status = 'funds_received'::public.request_status)
with check (requester_id = auth.uid() and status = 'receipt_submitted'::public.request_status);

update public.requests
set status = 'receipt_submitted'
where status = 'funds_received'
  and receipt_url is not null;

-- notify pgrst, 'reload schema';
