# MC FIT TRICHY — Gym Management, Membership & Billing System

An internal, production-ready gym management and billing web application built for **MC FIT TRICHY — Gym & Fitness Studio** (Tiruchirappalli, Tamil Nadu, India).

---

## 1. Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS, `shadcn/ui`, Lucide React
- **Backend & Database:** Next.js Server Actions & Route Handlers, Supabase PostgreSQL, Supabase Auth, Supabase Storage, Row Level Security (RLS)
- **Forms & Validation:** React Hook Form + Zod (client & server validation)
- **Data, Charts & PDFs:** `date-fns` (IST `Asia/Kolkata` date math), Recharts, `@react-pdf/renderer`
- **Testing & Hosting:** Playwright E2E tests, Vercel (deployment + daily cron)

---

## 2. User Roles & Security

There is **no public signup** and **no customer login**. Only two internal staff roles exist, enforced by Supabase RLS and server-side checks:

- **Owner / Admin**
  - Signs in on the Owner tab (password-only login backed by Supabase Auth; password changeable in Settings).
  - Full access to all members, memberships, payments, bills, reminders, financial reports, gym settings, UPI QR configuration, and Trainer account management.
- **Trainer**
  - Signs in on the Trainer tab using their **Name** (or email/phone) + registered password.
  - Can register/edit/archive members, assign/renew memberships (at fixed plan prices), collect Cash/UPI installments, generate/print/share receipts, and send WhatsApp reminders.
  - **Strictly blocked** (in UI, API, and database) from viewing gym-wide revenue, monthly collection totals, overall outstanding balances, financial charts, Owner reports (`/reports`), or Gym settings (`/settings`).

---

## 3. Core Features

### A. Authentication & Navigation (`/login`, `/forgot-password`)
- Split-screen **MC FIT TRICHY** login with Owner/Admin and Trainer role tabs.
- Email-based password reset flow (`/forgot-password` and modal).
- Responsive app shell with role-filtered navigation, desktop top bar, mobile slide-out drawer, and a 5-item mobile bottom navigation bar (`Home`, `Members`, `Plans`, `Pay`, `More`).

### B. Owner Dashboard (`/dashboard`)
- **8 Live KPI Cards** (computed from real database records, clickable to filtered pages):
  - Total Members, Active Members, New This Month, Expiring Soon, Expired Memberships, Pending Payments, Total Outstanding (`₹`), Collection This Month (`₹`).
- **Monthly Collection Trend Chart:** Recharts stacked Cash vs UPI/GPay bar chart with `3M`, `6M`, and `12M` filters.
- **Membership Expiry Alerts:** Tabbed urgency list (`All`, `7 Days`, `3 Days`, `Today/1d`, `Expired`) with one-click **View**, **Renew**, **Pay**, and **WhatsApp Reminder** actions.
- **Recent Registrations** & **Recent Payment Activity** feeds, plus **Quick Actions** (`Add Member`, `Collect Payment`, `Renew`, `Send Reminder`).

### C. Trainer Operational Dashboard (`/dashboard`)
- Dedicated operational dashboard (no gym-wide revenue or financial charts):
  - **6 Operational KPIs:** Members Accessible, Active Members, New Registrations, Expiring Soon, Expired Memberships, Pending Member Balances (count only).
  - **Expiry Alerts**, **Recent Member Registrations**, and **Your Recent Collections** (filtered to payments collected by that Trainer).

### D. Member Management (`/members`, `/members/[id]`)
- Register and edit members with strictly unique 10-digit Indian mobile numbers, optional email/gender/notes, and IST joining date.
- Search by name or phone number, switch between **Active** and **Archived** tabs, with pagination.
- **Member Profile (`/members/[id]`):** Personal details, Current Plan, Total Fee / Total Paid / Outstanding Balance summary, full **Membership History**, and **Payments & Bills** history.
- Soft-archive/restore members while preserving all historical memberships and financial records.

### E. Membership Plans & Renewals (`/memberships`)
- **Plans Management (Owner-only):** Create, edit, activate, and deactivate plans (1, 2, 3, 6, 12 Months, or Custom Days).
- **Registration & Renewal:**
  - Automatic IST end-date calculation (e.g., `20 Dec 2026` + `3 Months` = `20 Mar 2027`) with optional **Custom End Date** toggle.
  - **Early Renewal Stacking:** Renewing an active membership automatically stacks the new start date after the current plan's end date so members never lose remaining days.
  - **Immutable History:** Every renewal creates a new membership row linked via `renewed_from_id` without overwriting past records.
  - Owner can override/discount fees; Trainers use fixed plan prices.
- Live computed statuses: `Active`, `Expiring Soon` (configurable warning window, default 7 days), and `Expired`.

### F. Payments & Installments (`/payments`)
- Supports **Cash** and **UPI / GPay** (displays the gym's configured UPI QR code and UPI ID, with optional UTR/transaction reference and explicit confirmation).
- Supports **Full**, **Partial / Multiple Installments**, and **Pay Later (`Pending`)** registrations.
- Live payment statuses: `Paid`, `Partially Paid`, `Pending`, `Overdue` (after configurable grace period or promised due date).
- **Financial Safety:**
  - Atomic PostgreSQL `record_payment` RPC with row-level locking (`FOR UPDATE`) to prevent concurrent overpayments.
  - UUID `idempotency_key` to prevent duplicate payment submissions.
  - Controlled **Owner-only Refunds & Adjustments** (`payment_adjustments` table with mandatory reason and audit trail—past payments are never overwritten).

### G. Billing & PDF Receipts (`/payments/bills/[billId]`, `/api/receipts/[billId]`)
- Concurrency-safe, calendar-year-resetting unique bill numbers (`MC-2026-001`, `MC-2026-002`, etc.).
- Immutable JSONB receipt snapshot preserving member, plan, previously paid, current payment, total paid, balance, method, and collector details as of the payment date.
- **Receipt Actions:** Download A5 PDF (`@react-pdf/renderer`), Print Receipt, and Share summary via WhatsApp.

### H. WhatsApp Reminders (`/reminders`, `/api/cron/expiry-check`)
- **Action Needed Queue:** Filterable by `All`, `Expiring Soon`, `Expired`, and `Payment Due` with editable prefilled WhatsApp messages (`wa.me` click-to-chat).
- **Reminder History:** Logs channel, message, sender/automation source, timestamp, and status (`opened` / `queued`).
- **Scheduled Expiry Check:** Daily Vercel Cron endpoint (`/api/cron/expiry-check`, secured by `CRON_SECRET`) that queues reminders with same-day duplicate prevention when automated reminders are enabled.

### I. Owner Reports & Settings (`/reports`, `/settings`)
- **Financial & Membership Reports (`/reports`):** Owner-only analytics with `Current Month`, `Previous Month`, and custom date-range filters covering Total/Cash/UPI collections, adjustments, new registrations, renewals, active/expired counts, plan breakdown, transaction ledger, and **CSV Export**.
- **Gym Settings & Trainers (`/settings`):**
  - Update Gym Name, Address, Phone, Email, UPI ID, and upload **Gym Logo** & **UPI QR Code** to Supabase Storage (`gym-assets`).
  - Configure Expiry Warning Days, Payment Grace Days, and Automated Reminder queuing.
  - Create, activate, and deactivate **Trainer accounts** (preserving historical payment attribution).
  - Change Owner password.

### J. Audit Logging & Testing
- **Audit Trail (`audit_logs`):** Append-only log recording member, membership, payment, adjustment, plan, trainer, and settings actions.
- **Playwright E2E Suite (`tests/e2e/`):** Covers Owner registration/installments/PDF receipt flow, Trainer operational & security restrictions, and Desktop (`1280×800`), Tablet (`768×1024`), and Android Mobile (`390×844`) responsive viewports.
