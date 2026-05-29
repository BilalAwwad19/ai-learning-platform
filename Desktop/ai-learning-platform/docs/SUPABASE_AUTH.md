# Supabase authentication setup (PyLearn)

## Problem: signup shows “check your inbox” but no email arrives

Supabase’s built-in email sender is rate-limited and not reliable for production. For local development and MVP, **disable email confirmation** so users get a session immediately after signup.

## Option A (recommended for dev / MVP)

1. Open [Supabase Dashboard](https://supabase.com/dashboard) → your project → **Authentication** → **Providers** → **Email**.
2. Turn **off** “Confirm email” (wording may be “Enable email confirmations”).
3. Save.
4. Under **Authentication** → **URL configuration**, set:
   - **Site URL**: `http://localhost:3000` (or your production URL)
   - **Redirect URLs** (add each):
     - `http://localhost:3000/auth/callback`
     - `http://localhost:3000/auth/confirm`
     - Production equivalents when deployed

After this, `signUp` returns a **session** and the app redirects to the dashboard (or `/admin` for admin users).

## Option B (keep email confirmation)

1. Configure SMTP under **Authentication** → **SMTP** (e.g. [Resend](https://resend.com), SendGrid, or Amazon SES).
2. Keep “Confirm email” **on**.
3. Ensure redirect URLs include `/auth/callback` and `/auth/confirm` as above.
4. Confirmation links use `/auth/confirm?token_hash=...&type=signup` (handled by this app).

Users must click the link in email before `signInWithPassword` works.

## Profiles RLS (required for signup)

Run `lib/supabase/migrations/profiles-rls-policies.sql` in the Supabase SQL Editor so authenticated users can insert their own row (`auth.uid() = id`).

## What the app does after signup

- Creates a row in `profiles` via `ensureUserProfile` when possible (skips if it already exists; never blocks signup).
- If a session exists → redirect via `getPostLoginPath` (dashboard or admin).
- If confirmation is required → shows a clear message; profile is created when possible; full access after confirm + login or OAuth callback.

## Environment variables

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

Restart the Next.js dev server after changing Supabase auth settings.
