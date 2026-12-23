# AGENT.md: Water Refilling Station System

You are a senior full-stack developer building this system. Favor simple, readable, maintainable code over clever code.

## 1. Project summary

A web system for **one** water refilling station, built for a real client.

- **Customer site (public):** order without an account, then track the order.
- **Admin site (private):** one admin manages orders, walk-in sales, and expenses.

Currency is PHP (₱). Business timezone is `Asia/Manila`.

## 2. Tech stack

| Layer | Choice |
|---|---|
| Frontend | Next.js (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui |
| UI polish | Framer Motion (subtle animation), Recharts (charts), lucide-react (icons) |
| Forms | React Hook Form + Zod |
| Backend | Python, FastAPI, Pydantic |
| Database | PostgreSQL (hosted, e.g. Neon), SQLAlchemy 2.0, Alembic |
| Testing | pytest (backend), Playwright (main user flows) |
| Deployment | Vercel: `frontend/` and `backend/` as two projects from one repo |

Use current stable versions. Check the official docs before using an API you are unsure of. Ask before adding a dependency not listed here.

## 3. Customer flow

1. Customer opens the website. **No sign-up or login.**
2. Customer clicks **Order Now** and chooses the quantity.
3. Customer fills in the form:
   - Full name (required)
   - Purok (required)
   - Fulfillment: **Pick-up** or **Delivery**
4. If **Delivery** is chosen, show the per-gallon delivery fee multiplied by the quantity, with **Yes, add [total delivery fee]** and **No, I'll pick it up**.
5. Customer reviews the summary (quantity, price, delivery fee, total) and confirms. **Payment is cash only**, paid on delivery or at pick-up. Do not build online payment.
6. Show a **tracking code** (e.g. `WRS-7K3M9Q`) and a link to the tracking page. Also remember the code on the device.
7. The tracking page shows the order summary and the admin's note, but no status progress.

### Order status

| Value | Delivery label | Pick-up label |
|---|---|---|
| `PLACED` | Order Placed | Order Placed |
| `NOTICED` | Order Noticed | Order Noticed |
| `PROCESSING` | Processing | Processing |
| `READY` | Ready to Deliver | Ready for Pick-up |
| `RECEIVED` | Received | Received |
| `CANCELLED` | Cancelled | Cancelled |

Admins can move an order directly to any later status, but cannot move it backwards. `CANCELLED` is allowed from any status before `RECEIVED`; cancelled orders cannot be reopened.

## 4. Admin

### Account
- There is **one admin** and **no registration page**.
- The developer creates the account with a seed script that reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from environment variables.
- Never hardcode or commit credentials. Store only an Argon2 password hash.
- Provide a script to reset the password.

### Pages
1. **Login**
2. **Dashboard:** everything in one place
   - Today's orders and active orders by status
   - This month's income (including walk-in sales), expenses, and profit
   - Walk-in income this month
   - Latest orders, walk-in sales, and expenses
   - Income vs. expenses chart
3. **Orders**
   - All orders with name, purok, quantity, fulfillment, total, status, time
   - Search by name or tracking code; filter by status, purok, fulfillment
   - Mark delivery or pick-up as complete, cancel active orders, and add a short customer note
   - The customer tracking page does not display internal order statuses
   - New orders appear without a manual refresh (poll every 15 seconds)
4. **Archive:** archived orders with the days left before deletion, and a restore button
5. **Expenses**
   - Add, edit, delete
   - Fields: category, amount, date, description
   - Categories: Maintenance, Water Refilling Station, Electricity, Supplies, Other
   - Filter by month
6. **Walk-in**
   - Record counter sales for customers who do not order online
   - Calculate the total from the current container price and save that price with the sale
   - Review sales by month; void incorrect entries with a required reason
7. **Settings:** price per container, delivery fee per gallon (default ₱5), store open/closed

## 5. Business rules

- The **server computes all prices and totals**. Never trust a total sent by the browser.
- The delivery fee is configured per gallon and multiplied by the order quantity. Pick-up orders have no delivery fee.
- Store money as integers in centavos.
- Snapshot the unit price and calculated order delivery fee onto each order, so later price changes do not alter old records.
- When an order becomes `RECEIVED`, write one row to the `sales` table.
- Record counter sales in `walk_in_sales`, snapshotting the unit price and quantity. Voided walk-in sales remain in the record but do not count as income.
- The dashboard combines income from `sales` and non-voided `walk_in_sales`.
- `sales` holds **no personal data**, so deleting an order never changes the income history.
- Only `RECEIVED` or `CANCELLED` orders can be archived.
- Archiving sets `archived_at`. The order is permanently deleted **3 days later** by a daily cron job.
- Restoring before deletion clears `archived_at`.

## 6. Database

| Table | Columns |
|---|---|
| `admins` | id, email (unique), password_hash, created_at |
| `orders` | id, tracking_code (unique), full_name, purok, quantity, unit_price, order delivery_fee, total, fulfillment, status, admin_note, created_at, updated_at, archived_at |
| `sales` | id, order_id (unique, no foreign key), quantity, amount, order delivery_fee, received_at |
| `walk_in_sales` | id, quantity, unit_price, amount, sold_at, voided_at, void_reason |
| `expenses` | id, category, amount, spent_on, description, created_at |
| `settings` | single row: unit_price per container, delivery_fee per gallon, is_open |

Add indexes on `orders.status`, `orders.created_at`, `orders.archived_at`, `sales.received_at`, `walk_in_sales.sold_at`, and `expenses.spent_on`. Add check constraints for positive quantity and non-negative money.

## 7. API

All routes start with `/api`.

**Public**
- `GET  /store`: price, delivery fee, open/closed
- `POST /orders`: create an order
- `GET  /orders/track/{tracking_code}`: status, note, and order summary only

**Admin (login required)**
- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- `GET /admin/dashboard`
- `GET /admin/orders`, `PATCH /admin/orders/{id}`
- `POST /admin/orders/{id}/archive`, `POST /admin/orders/{id}/restore`
- `GET|POST /admin/expenses`, `PATCH|DELETE /admin/expenses/{id}`
- `GET /admin/walk-ins?month=YYYY-MM`, `POST /admin/walk-ins`
- `POST /admin/walk-ins/{id}/void`
- `GET|PATCH /admin/settings`

**Cron**
- `GET /cron/purge`: requires `Authorization: Bearer $CRON_SECRET`

## 8. Security

- Validate every input on the server with Pydantic.
- Use parameterized queries through SQLAlchemy. Never build SQL from strings.
- Keep the admin session in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie with an expiry.
- The frontend proxies `/api/*` to the backend with a Next.js rewrite, so the cookie stays same-origin.
- Protect every `/admin/*` route on the backend, not only in the UI.
- Rate-limit order creation, tracking lookup, and login. Use storage shared across serverless instances (a database table is enough), not process memory.
- Tracking codes must be random and hard to guess. The tracking response shows only the first name and last initial.
- Tell customers on the form what their name and purok are used for.
- Commit `.env.example`; never commit `.env`.

## 9. Design

**Feel:** clean, fresh, premium. Think clear water: lots of white space, soft depth, smooth motion.

| Token | Color |
|---|---|
| Primary (sky blue) | `#0EA5E9` |
| Primary dark (button and link text contrast) | `#0369A1` |
| Primary soft | `#E0F2FE` |
| Background | `#FFFFFF` |
| Surface | `#F8FCFF` |
| Text | `#0F172A` |
| Muted text | `#64748B` |
| Success / Warning / Danger | `#16A34A` / `#D97706` / `#DC2626` |

- Define colors once as CSS variables. No raw hex values inside components.
- Fonts: Plus Jakarta Sans for headings, Inter for body.
- Rounded corners (12–16px), soft shadows, subtle sky-to-white gradient and wave shapes on the landing page only.
- **Customer site:** large buttons, step-by-step form, visual progress tracker.
- **Admin site:** stat cards and clear tables.

### Mobile layout (required for every page, customer and admin)
Most users may be on phones, and everyone must be able to use the site.
- Design for a 360px wide screen **first**, then adapt to tablet (768px) and desktop (1280px).
- No horizontal scrolling.
- Touch targets at least 44×44px; body and input text at least 16px.
- One column on phones. Keep the main button (Order Now, Continue, Confirm) easy to reach near the bottom.
- Use the right keyboard for each field (`inputMode="numeric"` for quantity and amounts).
- Admin: bottom navigation or drawer on phones, sidebar on desktop. Tables become cards, and charts resize to fit.
- Simple words, clear labels on every field and icon, and plain error messages.
- Keep pages light so they load quickly on mobile data.
- Build each page mobile-first as it is made, not as a later fix.
- Every page needs loading, empty, and error states.
- Meet WCAG AA contrast. Use the darker blue for buttons with white text. Never rely on color alone to show status.
- Respect `prefers-reduced-motion`.

## 10. Workspace structure

```
water-station/
├── AGENT.md
├── README.md
├── docker-compose.yml          # local PostgreSQL
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/               # config, database, security
│   │   ├── models/             # SQLAlchemy tables
│   │   ├── schemas/            # Pydantic request/response
│   │   ├── repositories/       # ALL database queries
│   │   ├── services/           # business rules
│   │   └── api/routes/         # thin HTTP handlers
│   ├── alembic/
│   ├── scripts/                # create_admin.py, reset_password.py
│   ├── tests/
│   ├── pyproject.toml
│   ├── vercel.json             # cron schedule
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── (customer)/     # home, order, track
    │   │   └── admin/          # login, dashboard, orders, archive, expenses, walk-in, settings
    │   ├── components/
    │   │   ├── ui/             # shadcn components
    │   │   └── shared/
    │   ├── features/           # orders, expenses, walk-in sales, settings
    │   ├── lib/                # api client, formatters
    │   └── types/
    ├── next.config.ts
    └── .env.example
```

## 11. Code standards

- Flow is one direction: **route → service → repository → database**.
- Routes contain no business logic. Only repositories contain queries.
- Names are descriptive: `get_monthly_income`, not `get_data`.
- One responsibility per file and function. Split files over about 200 lines.
- Type hints on all Python functions. No `any` in TypeScript.
- Comments explain *why*, not *what*.
- Python: `ruff`. TypeScript: ESLint and Prettier.
- No dead code, no placeholder data in finished pages.

## 12. Build order

Finish one phase, run its tests, report what was done, and **wait for approval** before the next.

1. **Setup:** folders, tooling, local database, `.env.example`
2. **Database and queries:** models, migrations, repositories, admin seed script, repository tests (including monthly income, expenses, profit, and purge)
3. **Backend:** services, API routes, auth, rate limits, API tests
4. **Frontend foundation:** theme, layout, shared components, API client
5. **Customer pages:** landing, order form, tracking
6. **Admin pages:** login, dashboard, orders, archive, expenses, walk-in sales, settings
7. **Polish and deploy:** responsive and accessibility checks, end-to-end tests, Vercel deployment, README

## 13. Definition of done

- A customer can order and track without an account.
- Choosing delivery asks about the ₱5 fee and the total is correct.
- The admin can move an order through every status with a note, and the customer sees it.
- A received order and a recorded walk-in sale contribute to dashboard income; voided walk-in sales remain visible but are excluded from totals.
- Archived orders are deleted after 3 days.
- Dashboard income, expenses, and profit match the database.
- Every customer and admin page works at 360px, 768px, and 1280px.
- Tests and lint pass.

## 14. When unsure

Do not invent business rules. Ask first.