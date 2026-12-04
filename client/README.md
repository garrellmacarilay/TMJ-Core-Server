# TMJ Core: Frontend

Web client for the TMJ Core Deployment and Compliance Tracking System (DCTS), built for TMJ Manpower Services.
React 19, Vite, TypeScript, Tailwind CSS v4, TanStack Query, Supabase (auth). It is an installable app (PWA).

The backend lives in [TMJ-Core-Server](https://github.com/garrellmacarilay/TMJ-Core-Server) (`server/`).

## Run it

```bash
npm install
cp .env.example .env      # then fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev               # http://localhost:5173, proxies /api to http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Unit and source-level tests (`node --test`) |
| `npx tsc --noEmit` | Type check |

## Deploy (Vercel)

Import this repo in Vercel; `vercel.json` already sets the Vite preset, build, output and SPA routing. Set
`VITE_API_URL` (`https://<service>.onrender.com/api`), `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the project
settings. The build fails on Vercel if `VITE_API_URL` is missing. Full steps: `DEPLOYMENT.md` in TMJ-Core-Server.

## Roles

Applicant, Deployed Worker, HR Staff, HR Manager/Admin and Agency Owner. Each role gets its own screens, and access is
enforced by the server and the database, not by this client.

## Notes

- Never commit `.env` or any secret. Only the public Supabase anon key is used in the browser.
- The service worker (`public/sw.js`) is registered in production builds only and caches public static files, never
  API responses or personal data.
