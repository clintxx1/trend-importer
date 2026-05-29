# Trend Importer — Supabase setup

The app needs a Supabase project (Auth + Postgres + Storage). These steps are
one-time and only you can do them (creating accounts / handling secret keys).

## 1. Create the project
- Create a project at supabase.com.
- **Auth → keys/JWT**: enable **asymmetric JWT signing keys** (lets the app
  verify sessions locally — faster, fewer network calls).

## 2. Database
- Open **SQL Editor** and run `supabase/migrations/0001_trends.sql`.
  It creates the `trends` table, row-level-security policies, indexes, and the
  Storage write policies.

## 3. Storage
- **Storage → New bucket** → create **`trends-raw`** (Private).
- Create **`trends-parsed`** (Private).
- (The storage RLS policies were applied by the migration in step 2.)

## 4. Auth (magic link)
The app uses **email + password** sign-in (no emails sent, so no rate limits).

- **Auth → Sign In / Providers → Email**: enable it, and **turn OFF "Confirm
  email"** (a.k.a. "Enable email confirmations"). With it off, sign-up creates a
  usable session immediately — no confirmation email.
- If you previously created a passwordless (magic-link) user with your email,
  delete it under **Auth → Users** first, then sign up again with a password
  (the same email can't be re-registered).
- Password reset emails would still use email (and the shared sender's limit) —
  not wired up yet; add custom SMTP later if you need it.

## 5. Environment variables
- Copy `.env.example` → `.env.local` and fill in:
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — from
    **Project Settings → API** (URL + anon/publishable key).
  - `SUPABASE_SERVICE_ROLE_KEY` — the **service_role** secret (Project Settings
    → API). Server-only; never commit it or prefix with `NEXT_PUBLIC_`.
  - `CRON_SECRET` — any long random string (e.g. `openssl rand -hex 32`).
- Add the same four to **Vercel → Project → Settings → Environment Variables**
  (mark the two secrets as Production/Preview only).

## 6. Run
```
npm install
npm run dev
```
Visit `/` → create an account (email + password) → upload a file → copy the
`/embed?t=...` link. The embed works in any browser, no login required.

## Notes
- Free tier: ≤50 MB per uploaded file, 1 GB storage, 5 GB egress/month.
- Every trend auto-deletes 3 days after upload (daily cron + a runtime expiry
  check), or immediately via "Delete now".
