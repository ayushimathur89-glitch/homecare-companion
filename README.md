# HomeCare Companion

An AI-powered home-service memory and planning assistant. HomeCare Companion helps households keep track of past services, understand upcoming maintenance needs, manage reminders, and prepare for their next service visit.

> **Product boundaries:** HomeCare Companion never books services, contacts providers, accesses external customer accounts, scrapes third-party sites, or offers subscriptions/coupons. It is independently usable without any Urban Company integration.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui (Radix primitives), Zod, React Hook Form, TanStack Query
- **Backend:** Python, FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2
- **Database:** PostgreSQL
- **Authentication:** Supabase Auth (JWT verified on the backend via JWKS or HS256 secret)
- **AI:** OpenAI API (`gpt-4o-mini` by default) with a transparent rule-based fallback when no API key is configured
- **Deployment:** Render (`render.yaml`)

---

## Project Structure

```
homecare-companion/
├── backend/
│   ├── alembic/              # Database migrations
│   ├── app/
│   │   ├── api/              # FastAPI routers (account, homes, services, reminders, ai)
│   │   ├── core/             # Config, SQLAlchemy engine/session, Supabase JWT verification
│   │   ├── services/         # Catalog, rule engine, AI client, prep briefs, demo seeder
│   │   ├── main.py           # FastAPI application entrypoint
│   │   ├── models.py         # SQLAlchemy ORM models
│   │   └── schemas.py        # Pydantic schemas
│   ├── tests/                # Pytest suite (auth, isolation, recurrence, AI fallback)
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/       # AppShell, ServiceDialog, ReminderDialog, DemoBanner, ui/
│   │   ├── hooks/            # Auth context, metadata hooks
│   │   ├── lib/              # API client, Supabase client, Zod schemas, utils
│   │   └── pages/            # Landing, Auth, Dashboard, History, Reminders, Insights, Prepare, Home, Settings
│   ├── .env.example
│   └── package.json
└── render.yaml
```

---

## Local Development Setup

### 1. Prerequisites

- Node.js 20+ and npm
- Python 3.9+ (3.11 recommended)
- PostgreSQL 15+ (local or a free Supabase/Render Postgres database)
- A Supabase project for authentication (Email/Password enabled)
- *(Optional)* An OpenAI API key for AI-enriched suggestions, prep briefs, and quick-capture parsing

### 2. Backend Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env with your DATABASE_URL, SUPABASE_URL (and SUPABASE_JWT_SECRET if using HS256), and optional OPENAI_API_KEY
```

Run database migrations:

```bash
alembic upgrade head
```

Start the API server:

```bash
uvicorn app.main:app --reload --port 8000
```

Run backend tests:

```bash
pytest -q
```

### 3. Frontend Setup

```bash
cd frontend
npm install

cp .env.example .env.local
# Edit .env.local with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
# Leave VITE_API_URL blank in dev (Vite proxies /api -> http://localhost:8000)

npm run dev
```

Open `http://localhost:5173`.

---

## Deploying to Render

This repository includes a `render.yaml` Blueprint that provisions:
1. **PostgreSQL** (`homecare-companion-db`)
2. **FastAPI Web Service** (`homecare-companion-api`) — runs `alembic upgrade head` in `preDeployCommand`
3. **Static Site** (`homecare-companion-web`) — builds the Vite app and rewrites `/*` to `/index.html`

### Deployment Steps

1. Push this repository to GitHub/GitLab.
2. In Render, choose **New + → Blueprint** and select your repository.
3. Fill in the prompted environment variables:
   - **API service (`homecare-companion-api`):**
     - `SUPABASE_URL`: your Supabase project URL (`https://<ref>.supabase.co`)
     - `SUPABASE_JWT_SECRET`: *(only if your Supabase project uses legacy HS256 JWTs)*
     - `CORS_ORIGINS`: the URL of your deployed Render static site (e.g. `https://homecare-companion-web.onrender.com`)
     - `OPENAI_API_KEY`: *(optional)* your OpenAI API key
   - **Static site (`homecare-companion-web`):**
     - `VITE_SUPABASE_URL`: your Supabase project URL
     - `VITE_SUPABASE_ANON_KEY`: your Supabase anon/publishable key
     - `VITE_API_URL`: the URL of your deployed Render API service (e.g. `https://homecare-companion-api.onrender.com`)
4. Trigger a deploy on the static site after setting `VITE_*` variables so Vite bakes them into the bundle.
