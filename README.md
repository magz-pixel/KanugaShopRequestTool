# ShopRequest (Kanuga Innovation & Trade Center)

Mobile-first office purchase requests, approvals, receipts, and petty cash tracking.

**Stack:** Next.js 15 (App Router) · Tailwind · shadcn/ui · Supabase (Auth, Postgres, Storage)

## Quick start (local)

```bash
cp .env.example .env.local   # Windows: copy .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Set variables in `.env.local` (see [Environment variables](#environment-variables)).

## Supabase setup

1. Create a project → copy **Project URL** and **anon public** key.
2. **SQL Editor:** run `supabase/schema.sql` (fresh database). If you already ran an older schema, apply migrations in order under `supabase/migrations/` (see filenames and comments—some steps must run in **separate** queries, e.g. new enum values).
3. Reload the API cache:

   ```sql
   notify pgrst, 'reload schema';
   ```

4. **Auth → URL Configuration**
   - **Site URL:** production URL (or `http://localhost:3000` locally).
   - **Redirect URLs:** include  
     `http://localhost:3000/auth/callback`  
     `https://<your-vercel-app>.vercel.app/auth/callback`  
     and the same for `/auth/reset` if you use password reset links.

5. First **owner:** sign up once, then in SQL:

   ```sql
   update public.profiles set role = 'owner' where email = 'you@example.com';
   ```

**Email without SMTP:** Auth → Email → you can turn off “Confirm email” for easier local testing. Magic links and password reset need SMTP to deliver.

## Environment variables

| Variable | Where | Purpose |
|----------|--------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | Client + server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + server | Public anon key |
| `NEXT_PUBLIC_APP_URL` | Server | Magic link / reset redirects (`/auth/callback`, `/auth/reset`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | User invites, signed receipt URLs for reviewers, storage delete on receipt reject |

Never commit `.env.local` or put the service role in `NEXT_PUBLIC_*`.

## Deploy (Vercel)

1. Push this repo to GitHub.
2. [Import the repo](https://vercel.com/new) into Vercel.
3. Set the same env vars; set `NEXT_PUBLIC_APP_URL` to `https://<your-deployment>.vercel.app` (or your custom domain).
4. Add production Supabase redirect URLs for `/auth/callback` and `/auth/reset`.
5. Deploy. Run `npm run build` locally before pushing if you change dependencies.

## App routes

| Route | Who |
|-------|-----|
| `/` | Landing |
| `/login` | Sign in / sign up |
| `/app` | Dashboard |
| `/app/requests`, `/app/requests/new`, `/app/requests/[id]` | Requests + receipt flow |
| `/app/approvals` | Office manager / owner |
| `/app/petty-cash` | Office manager / owner |
| `/app/admin/users` | Owner (invites / roles) |

Catalog and other legacy routes may exist but are optional for the office-purchase workflow.

## Scripts

```bash
npm run dev    # development
npm run build  # production check (run before release)
npm run lint
```
