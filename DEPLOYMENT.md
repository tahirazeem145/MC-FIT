# MC FIT TRICHY — Deployment Guide (Vercel + Supabase)

## 1. Supabase Production Configuration
1. **Database Migrations:** All schema, RLS, and RPC migrations live in `supabase/migrations/` and are already applied to your Supabase project (`axrmnyqmxwzgcbnkbzrp`).
2. **Authentication Redirect URLs:**
   - In Supabase Dashboard → **Authentication → URL Configuration**:
     - Set **Site URL** to your production URL (e.g., `https://mcfittrichy.vercel.app`).
     - Add `https://mcfittrichy.vercel.app/**` to **Redirect URLs**.
   - Ensure **Enable email signups** is **disabled** (or unused, since public signup is blocked and only Owner creates Trainers).
3. **Owner Password Security:**
   - Sign in as Owner (`mcfit@admin`) and immediately update your password in **Settings → Owner Account**.

## 2. Vercel Environment Variables
Add these in **Vercel Project → Settings → Environment Variables** (never commit `.env.local` to Git):

| Variable | Scope | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | All | Your Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | All | Supabase Publishable / Anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Production / Preview (Server-only) | Never prefix with `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_APP_URL` | Production | `https://mcfittrichy.vercel.app` |
| `CRON_SECRET` | Production | Strong random secret for `/api/cron/expiry-check` |

## 3. Scheduled Cron (Daily Expiry Checks)
- [vercel.json](file:///e:/project/MC%20Fit/vercel.json) schedules `/api/cron/expiry-check` daily at `03:00 UTC` (`08:30 AM IST`).
- Vercel automatically sends `Authorization: Bearer <CRON_SECRET>` when `CRON_SECRET` is configured.

## 4. Backup, Monitoring & Verification
- **Backups:** Enable Supabase automated daily backups in **Project Settings → Database → Backups**.
- **Monitoring:** Check **Vercel Logs** and **Supabase Logs Explorer** for any 5xx or Postgres errors.
- **Pre-deploy Check:** Run `npm run lint`, `npm run build`, and `npm run test:e2e`.
