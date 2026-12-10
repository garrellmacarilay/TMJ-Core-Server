# Deployment and Docker

## Architecture

```
Browser ──► Vercel (client/, static Vite build) ──HTTPS + Bearer token──► Render (server/, Docker web service)
                                                                              │
                                                       Supabase (Postgres + Auth)   Backblaze B2 (files)
```

| Part | Repo | Where it runs | How it deploys |
|---|---|---|---|
| Frontend | TMJ-Core-Client (`client/`) | Vercel | Vercel Git integration, no Docker |
| Backend | TMJ-Core-Server (`server/`) | Render, Docker web service | Render Git integration, `render.yaml` |
| Database / auth | Supabase (hosted) | unchanged | migrations applied by hand, see below |
| Files | Backblaze B2 | unchanged | Render's disk is ephemeral, so nothing is stored locally |

Authentication is a Supabase JWT sent as `Authorization: Bearer ...`. There are no cookies, so there is no
SameSite or CSRF concern, and CORS runs without credentials mode.

## Prerequisites

Docker Desktop (local only), Node 24, a Vercel account, a Render account, and the existing Supabase and Backblaze B2 projects.

## Local development with Docker Compose

```bash
cp server/.env.example server/.env     # fill in Supabase + B2 values
cp client/.env.example client/.env     # fill in the public Supabase URL + anon key
docker compose up --build -d
```

| URL | What |
|---|---|
| http://localhost:5173 | Frontend (hot reload). `/api` is proxied to the backend container. |
| http://localhost:3000 | Backend directly. Health check: `/healthz` |

Change host ports with `CLIENT_PORT` / `SERVER_PORT` (shell env or a root `.env`). The browser always uses `localhost`; the
containers reach each other as `http://server:3000` on the `tmj` network.

```bash
docker compose logs -f server      # logs
docker compose ps                  # health status
docker compose down                # stop (add -v to drop the client node_modules volume)
```

Build the production backend image exactly as Render does:

```bash
docker build -t tmj-core-server ./server
docker run --rm -p 3000:3000 --env-file server/.env -e NODE_ENV=production -e CORS_ORIGINS=http://localhost:5173 tmj-core-server
```

## Environment variables

**Render (backend)**: set in the dashboard; `render.yaml` lists them with `sync: false`.

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` (set by `render.yaml`) |
| `PORT` | injected by Render, do not set |
| `CORS_ORIGINS` | `https://tmjcore.company` (production domain), no trailing slash, comma-separated for several. Unset in production blocks all browser access. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Supabase Project Settings > API |
| `SUPABASE_SERVICE_ROLE_KEY` | same page; secret, server only |
| `B2_ENDPOINT`, `B2_REGION`, `B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_BUCKET` | Backblaze B2 |
| `B2_SIGNED_URL_TTL_SECONDS` | optional, default 300 |

**Vercel (frontend)**: only public values. Anything `VITE_*` is readable by every visitor.

| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://<service>.onrender.com/api` (the build fails on Vercel if missing) |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key (never the service-role key) |

## Deploy the backend to Render

1. Render dashboard > **New > Blueprint**, pick the `TMJ-Core-Server` repo, branch `main`. It reads `render.yaml` (free plan, Docker, health check `/healthz`).
2. Fill in the secret variables when prompted.
3. After the first deploy, open `https://<service>.onrender.com/healthz`. It should return `{"status":"ok"}`.
4. Later pushes to `main` that touch `server/` redeploy automatically, but only after the GitHub Actions checks pass (`autoDeployTrigger: checksPass`).

Free-plan services sleep after about 15 minutes idle; the first request afterwards takes 30 to 60 seconds. A paid plan removes that.

## Deploy the frontend to Vercel

1. Vercel > **Add New > Project**, import `TMJ-Core-Client`. The `vercel.json` already sets framework Vite, `npm ci`, `npm run build`, output `dist`, and the SPA rewrite.
2. Add the three `VITE_*` variables. Scope `VITE_API_URL` to **Production** to the live backend. For **Preview**, point it at a staging backend or leave it unset (the build then fails on purpose); do not add preview URLs to the production `CORS_ORIGINS`, which keeps previews away from production data.
3. Production branch `main`. Every push redeploys; other branches get preview URLs.
4. Vercel > Project > **Settings > Domains**: add `tmjcore.company` and set the DNS records Vercel shows at the registrar.
5. Set Render's `CORS_ORIGINS` to `https://tmjcore.company` and redeploy the backend.
6. Supabase > **Authentication > URL Configuration**: Site URL `https://tmjcore.company`, and add `https://tmjcore.company/**` to Redirect URLs (password reset and Facebook login return to the page origin).

## CI/CD

```
Client:  git push -> GitHub Actions (tsc, tests, build) -> Vercel deploys from Git
Server:  git push -> GitHub Actions (build, tests, docker build) -> Render deploys after checks pass
```

Actions only validate. Deploys come from the native Vercel and Render integrations, so nothing deploys twice. To block
Vercel production deploys on failing checks, enable branch protection requiring the `Client CI` check on `main`.

## Database and migrations

Supabase stays the database. Migrations live in `server/supabase/migrations` and are **not** run on container start:
schema and RLS changes are governed changes and are applied by a person with `supabase db push` after approval.
Rolling a code deploy back never touches the schema; write migrations so the previous release still works (add before remove).

## Redeploy and rollback

- Redeploy: push to `main`, or Render > **Manual Deploy**, Vercel > **Redeploy**.
- Roll back the backend: Render service > **Events**, find the last good deploy, **Rollback**.
- Roll back the frontend: Vercel > **Deployments**, open the last good one, **Promote to Production**.
- Config mistakes: fix the env var in the dashboard; Render restarts, Vercel needs a redeploy for `VITE_*` changes.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Browser console: CORS error | `CORS_ORIGINS` on Render does not exactly match the page origin (scheme, host, no path). |
| API calls return the HTML page | `VITE_API_URL` missing at build time; set it and redeploy. |
| Render deploy loops / crashes on start | Missing `SUPABASE_URL` or `SUPABASE_ANON_KEY`: check the deploy logs. |
| Render health check fails | The app must listen on Render's `PORT`; it does by default, so check logs for a crash. |
| Compose: client stuck "waiting" | `docker compose ps`; the server must be healthy. `docker compose logs server`. |
| Compose: no hot reload on Windows | Both services poll for changes (Vite via `CHOKIDAR_USEPOLLING`, backend via nodemon `--legacy-watch`); make sure the repo is on a Docker-shared drive. |
| Compose: `failed to execute bake: read \|0: file already closed` | Docker Desktop 4.43 / Compose bug. Run `COMPOSE_BAKE=false docker compose up --build -d` (PowerShell: `$env:COMPOSE_BAKE = 'false'` first), or update Docker Desktop. |
