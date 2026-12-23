# Water Refilling Station System

This repository is being built phase by phase according to [AGENT.md](./AGENT.md).

## Local setup

Requirements: Node.js, Python 3.11 or newer, and Docker Compose.

1. Copy the example environment files:

   ```powershell
   Copy-Item .env.example .env
   Copy-Item backend\.env.example backend\.env
   Copy-Item frontend\.env.example frontend\.env.local
   ```

2. Set a local development password in `.env` and use the same password in the
   backend `DATABASE_URL`.
3. Start PostgreSQL:

   ```powershell
   docker compose up -d db
   ```

   If port 5432 is already in use, set `POSTGRES_PORT=5433` in `.env` and use
   port 5433 in the backend `DATABASE_URL`.

4. Install backend tooling:

   ```powershell
   python -m venv backend\.venv
   & .\backend\.venv\Scripts\python.exe -m pip install -e "backend[dev]"
   ```

5. Copy `backend\.env.example` to `backend\.env`, set the database password to
   match `.env`, and set the admin email and password before running the admin
   scripts. Replace `SESSION_SECRET` with at least 32 random characters and set
   a private `CRON_SECRET`.
6. Apply the database migration and create the single admin account:

   ```powershell
   Set-Location backend
   & .\.venv\Scripts\alembic.exe upgrade head
   & .\.venv\Scripts\python.exe -m scripts.create_admin
   ```

   To reset the admin password, change `ADMIN_PASSWORD` in `backend\.env` and
   run `& .\.venv\Scripts\python.exe -m scripts.reset_password` from `backend`.
7. Start the API (from `backend`):

   ```powershell
   & .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
   ```

   API documentation is available at `http://localhost:8000/api/docs`. Configure
   the container price through the admin settings endpoint before opening the
   store. All API money amounts are integer centavos (for example, `1200` is
   ₱12.00).

8. Install and start the frontend:

   ```powershell
   Set-Location frontend
   npm install
   npm run dev
   ```

`frontend\.env.local` uses `BACKEND_API_URL=http://localhost:8000` by default.
Set it to the deployed backend origin when running the frontend against a
non-local API.

## Frontend pages

Customers can place an order and track it from the public home page. The admin
sign-in is at `/admin/login`; there is no registration page. Use the single
account created by the backend seed script. After signing in, the dashboard
shows income, expenses, profit, walk-in sales, and recent activity. Admin
navigation links to order management, the archive, expenses, walk-in sales,
and store settings. Use Walk-in to record sales made at the station; the
dashboard combines them with received online orders.
Admin routes require the backend session cookie, and the backend independently
protects every admin API endpoint.

On Windows, if the workspace path contains `&`, run this from the `frontend`
directory and keep the mapped drive until the dev server has stopped. This
avoids command-shell parsing issues with npm scripts:

```powershell
Set-Location ..
$workspace = (Get-Location).Path
subst Z: $workspace
Set-Location Z:\frontend
npm run dev
```

## Production deployment

Deploy the frontend to Vercel and the FastAPI backend to Render. Use a hosted
PostgreSQL database in the same Render region as the backend.

### Render backend

1. Create a Render PostgreSQL database and a **Web Service** connected to this
   repository. Set the service's Root Directory to `backend`, runtime to
   **Python 3**, build command to `pip install -e .`, and start command to
   `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
2. Set these environment variables on the Render web service:
   - `APP_ENV=production`
   - `DATABASE_URL`: the database's internal URL, using the
     `postgresql+psycopg://` scheme (the project installs the `psycopg` driver).
   - `FRONTEND_ORIGIN`: the deployed Vercel site origin, without a trailing
     slash.
   - `SESSION_SECRET`: a private random value with at least 32 characters.
   - `CRON_SECRET`: a private random value for authorizing the purge job.
3. After the first deploy, open the service Shell and run
   `alembic upgrade head`.
4. Create the admin account once with `python -m scripts.create_admin`, with
   `ADMIN_EMAIL` and `ADMIN_PASSWORD` available to that command. Do not commit
   credentials or leave the one-time password configured as an application
   environment variable.

### Vercel frontend

1. Create a Vercel project connected to this repository with Root Directory
   `frontend`. Vercel detects Next.js automatically.
2. Set `BACKEND_API_URL` to the Render web service's public origin, without a
   trailing slash. The frontend proxies `/api/*` to this URL, keeping admin
   cookies same-origin in the browser.
3. Deploy the frontend after setting the environment variable. If you use
   preview deployments, configure `BACKEND_API_URL` there as well.

### Initial setup and scheduled cleanup

Sign in at the deployed `/admin/login`, open Settings, and save the container
price and delivery fee per gallon. Delivery fees are multiplied by the number
of gallons in each order. Keep the store closed until its settings are correct,
then explicitly enable orders when ready. Production settings are separate
from local development data.

The backend's [vercel.json](./backend/vercel.json) cron schedule only runs when
the backend itself is deployed to Vercel. Since the backend is on Render, add a
Render Cron Job using the same repository and backend root directory. Schedule
it for `0 17 * * *` (01:00 in Manila) and run:

```sh
curl --fail --silent --show-error \
  -H "Authorization: Bearer $CRON_SECRET" \
  "$BACKEND_API_URL/api/cron/purge"
```

Set `CRON_SECRET` and `BACKEND_API_URL` on the cron job as well. Check its run
logs after the first scheduled invocation.

Run the browser end-to-end suite locally from `frontend` with
`npm run test:e2e`; the tests use mocked API responses and do not modify a
production database.

