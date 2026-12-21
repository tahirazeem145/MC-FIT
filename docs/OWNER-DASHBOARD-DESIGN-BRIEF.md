# MC FIT TRICHY — Owner Dashboard UI Redesign Brief

> **Purpose:** This document describes every section, data field, interactive button, route link, and responsive requirement on the **Admin / Owner Dashboard** (`/dashboard`) so a UI/UX designer can redesign the visual layout without changing any backend logic, database queries, or functionality.

---

## 1. Golden Rules for the Redesign

1. **UI-Only Changes:** Only update JSX structure, layout, spacing, typography, cards, and styling inside the dashboard components.
2. **Keep All Data Props & Links Intact:** Do not rename or remove any data fields from `OwnerDashboardData` (`src/lib/dashboard/queries.ts`) or change target URLs (`/members`, `/memberships`, `/payments`, `/reminders`, `/reports`).
3. **No Hardcoded Numbers:** Every KPI, chart bar, alert row, and activity item comes from live Supabase PostgreSQL records.
4. **Responsive First:** Must work cleanly on **Desktop (`1280px+`)**, **Laptop (`1024px+`)**, **Tablet (`768px`)**, and **Android Mobile (`360px–390px`)** with zero horizontal overflow.

---

## 2. Files Involved

| File | Responsibility | Safe to Redesign UI? |
| :--- | :--- | :--- |
| `src/components/dashboard/owner-dashboard.tsx` | Main Owner Dashboard layout (Header, 8 KPIs, Chart, Alerts, Recent lists) | **Yes** |
| `src/components/dashboard/stat-card.tsx` | Reusable KPI card component | **Yes** |
| `src/components/dashboard/collection-chart.tsx` | Monthly Cash vs UPI bar chart (`3M / 6M / 12M` filters) | **Yes** |
| `src/components/dashboard/expiry-alerts-card.tsx` | Tabbed Membership Expiry Alerts (Desktop table + Mobile cards) | **Yes** |
| `src/components/layout/app-shell.tsx` | Fixed Desktop Sidebar (`w-64`) + Mobile Top Bar + 5-item Mobile Bottom Nav | Keep intact unless redesigning global shell |
| `src/lib/dashboard/queries.ts` | Server-side Supabase queries (`getOwnerDashboardData`) | **Do NOT modify** |

---

## 3. Current Brand & Design Tokens

- **Font:** `Inter` (`font-sans`, `tabular-nums` for numbers and `₹` currency)
- **Primary Black:** `#111111` (Sidebar, primary headings, Cash chart bar)
- **Secondary Black:** `#1C1C1C` (Sidebar hover states)
- **Accent Orange:** `#FF6B00` (Primary CTA buttons, active nav item, UPI chart bar, highlights)
- **Page Background:** `#F5F5F5`
- **Card Surface:** `#FFFFFF` with `#E5E5E5` border
- **Semantic Status Colors:**
  - **Success / Active / Paid:** `#16A34A` (emerald)
  - **Warning / Expiring Soon / Pending:** `#F59E0B` (amber)
  - **Danger / Expired / Overdue / Balance Due:** `#DC2626` (red)

---

## 4. Surrounding App Shell Context

Your dashboard renders inside `<main className="flex-1 p-4 pb-24 sm:p-6 lg:p-8 lg:pb-8">`:
- **Desktop (`lg:` / `1024px+`):** Fixed `256px` (`w-64`) left sidebar in `#111111` with 7 Owner navigation items (`Dashboard`, `Members`, `Memberships`, `Payments & Bills`, `Reminders`, `Reports`, `Settings`).
- **Mobile (`< 1024px`):** Sticky top header (`56px`) with hamburger menu + fixed bottom navigation bar (`56px`, 5 items: `Home`, `Members`, `Plans`, `Pay`, `More`).

---

## 5. Owner Dashboard Sections (Exact Inventory)

### Section A — Page Header & Quick Actions
- **Title:** `Owner Dashboard`
- **Subtitle:** `Complete gym operations, collections, and membership overview`
- **4 Quick Action Buttons** (currently 2×2 grid on mobile, inline flex row on desktop):
  1. **Add Member** (Primary Orange `#FF6B00`) → `/members?action=new`
  2. **Collect Payment** (Outline) → `/payments?action=collect`
  3. **Renew** (Outline) → `/memberships?action=renew`
  4. **Send Reminder** (Outline) → `/reminders`

---

### Section B — 8 Live KPI Stat Cards
Each card is clickable (navigates to the corresponding filtered page) and displays: **Title**, **Value**, optional **Subtitle**, and **Icon**.

| # | Card Title | Data Field (`stats.*`) | Format / Tone | Click Destination |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Total Members** | `stats.totalMembers` | Integer (`default`) | `/members` |
| 2 | **Active Members** | `stats.activeMembers` | Integer (`success` green) | `/memberships?status=active` |
| 3 | **New This Month** | `stats.newMembersThisMonth` | Integer (`orange`) | `/members` |
| 4 | **Expiring Soon** | `stats.expiringMemberships` | Integer (`warning` amber) | `/memberships?status=expiring_soon` |
| 5 | **Expired Memberships** | `stats.expiredMemberships` | Integer (`danger` red) | `/memberships?status=expired` |
| 6 | **Pending Payments** | `stats.pendingPaymentsCount` | Integer + `"Memberships with balance"` (`warning`) | `/payments?filter=pending` |
| 7 | **Total Outstanding** | `stats.totalOutstandingAmount` | `formatINR(...)` e.g. `₹12,000` (`danger` red) | `/payments?filter=pending` |
| 8 | **Collection This Month** | `stats.totalCollectionThisMonth` | `formatINR(...)` e.g. `₹45,500` (`orange`) | `/reports` |

---

### Section C — Monthly Collection Trend Chart (`CollectionChart`)
- **Title:** `Monthly Collection Trend`
- **Subtitle:** `Cash vs UPI / GPay collections`
- **Filter Toggle (Top Right):** `3M` | `6M` (default) | `12M`
- **Data Shape (`MonthlyCollectionPoint[]`):**
  - `label` (e.g. `"Dec 26"`)
  - `cash` (INR number — `#111111` bar)
  - `upi` (INR number — `#FF6B00` bar)
  - `total` (INR number)
- **Library:** `Recharts` (`ResponsiveContainer`, `BarChart`, `Bar`, `XAxis`, `YAxis`, `Tooltip`, `Legend`).

---

### Section D — Membership Expiry Alerts (`ExpiryAlertsCard`)
- **Title:** `Membership Expiry Alerts`
- **Subtitle:** `Memberships expiring soon or already expired`
- **5 Filter Tabs** (each shows live count):
  1. `All`
  2. `7 Days` (`0 <= daysRemaining <= 7`)
  3. `3 Days` (`0 <= daysRemaining <= 3`)
  4. `Today/1d` (`daysRemaining === 0 || daysRemaining === 1`)
  5. `Expired` (`daysRemaining < 0`)
- **Row Data (`ExpiryAlertItem`, max 8 shown):**
  - `memberName` + `memberPhone`
  - `planName`
  - `endDate` (formatted e.g. `25 Dec 2026`) + `daysRemaining` (`"5d left"`, `"Expires today"`, or `"3d overdue"`)
  - Status Badge: `Expiring Soon` (amber) or `Expired` (red)
- **4 Row Actions:**
  1. **View Member** → `/members/${item.memberId}`
  2. **Renew Membership** → `/memberships?renew=${item.memberId}`
  3. **View / Collect Payment** → `/payments?member=${item.memberId}`
  4. **Send WhatsApp Reminder** → External `https://wa.me/91...` prefilled message
- **Empty State:** Icon + `"No alerts in this category"`.
- **Mobile Requirement:** Uses a stacked card layout (`md:hidden`) with `44px` (`h-11`) buttons (`Renew`, `Pay`, `WhatsApp`).

---

### Section E — Bottom Two-Column Lists

#### 1. Recent Registrations (Left Card)
- **Header:** `Recent Registrations` + `View all` link (`/members`)
- **Items (`RecentRegistrationItem`, up to 6):**
  - Clicking a row navigates to `/members/${m.memberId}`
  - Shows: `fullName`, `phone`, `joiningDate` (`Joined DD MMM YYYY`), `planName` (or `"No plan"`), and `membershipStatus` badge (`active`, `expiring soon`, `expired`, `pending`).
- **Empty State:** `"No members yet"`.

#### 2. Recent Payment Activity (Right Card)
- **Header:** `Recent Payment Activity` + `View all` link (`/payments`)
- **Items (`RecentPaymentItem`, up to 6):**
  - Shows: `memberName`, `billNumber` (e.g. `MC-2026-001`), `paymentDate`, `collectedByName` (`Collected by ...`), `amount` (`formatINR` in green `#16A34A`), and `paymentMethod` badge (`CASH` or `UPI`).
- **Empty State:** `"No payments recorded"`.

---

## 6. Design Inspiration Ideas for Your Friend

When redesigning the Owner Dashboard UI, your friend can focus on:
- **Visual Hierarchy:** Grouping the 8 KPIs cleanly (e.g., 4 Financial/Membership Hero KPIs on top + 4 Operational KPIs, or a bold `#111111` dark hero summary card for *Collection This Month* alongside white cards).
- **Card Styling:** Clean border radius (`12px–16px`), subtle shadows, crisp `tabular-nums` typography, and clear orange (`#FF6B00`) focal points.
- **Chart Polish:** Custom Recharts tooltip card, rounded bar corners, and summary totals above the chart.
- **Mobile Comfort:** Ensuring `44px+` touch targets, `8px+` spacing between buttons, and zero horizontal scrolling on `390px` screens.
