# RelayForge Console

The frontend for the RelayForge webhook infrastructure platform: projects, endpoints, project API
keys, event ingestion, delivery visibility and Prometheus-backed observability.

Fully isolated from the API — it has its own `package.json`, dependencies, config and build
output. The backend in `../src` was **not** modified (see the integration map in
[`API_INTEGRATION.md`](./API_INTEGRATION.md)).

## Stack

| Concern | Choice |
|---|---|
| Framework | React 19 + TypeScript |
| Build | Vite 7 |
| Styling | Tailwind CSS v4 (`@theme` tokens, no config file) |
| Routing | React Router 7 |
| HTTP | Axios with a single instance + interceptors |
| Forms | React Hook Form + Zod (schemas mirror the backend's zod schemas) |
| Charts | Recharts (response-class chart) + hand-built meters for route traffic |
| Icons | Lucide React |
| Toasts | Sonner |

## Run it

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_BASE_URL=http://localhost:5000
npm run dev                 # http://localhost:5173
```

Start the API separately from the repository root (`npm run dev`), and the worker if you want
deliveries to actually be attempted:

```bash
npm run dev                 # API on :5000
npx tsx src/queues/delivery.publisher.ts    # publisher
npx tsx src/queues/delivery.worker.ts       # BullMQ worker
```

> BullMQ requires Redis ≥ 5. A Redis-compatible server that reports `redis_version 3.0.504`
> will not run the worker (`BullMQ worker error: Redis version needs to be greater or equal
> than 5.0.0`); events still ingest and their deliveries stay `pending`.

Production build:

```bash
npm run build && npm run preview
```

## Configuration

| Variable | Required | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | yes | Base URL of the RelayForge API, no trailing slash |
| `VITE_WORKER_METRICS_URL` | no | CORS-enabled proxy of the worker's Prometheus endpoint (port 9464) |

Nothing is hardcoded: `src/api/client.ts` is the only place that reads the base URL.

## Architecture

```
src/
  api/          one module per backend resource + the Axios client and token store
  components/
    ui/         design-system primitives (Button, Input, Card, Table, Modal, States, …)
    charts/     Recharts wrappers / meters
    layout/     Sidebar, Topbar (project switcher, user menu)
    projects/   ProjectFormDialog, EndpointsPanel, ApiKeysPanel
  context/      AuthContext, ProjectsContext, SessionActivityContext
  hooks/        useAsyncData, useCopyToClipboard, useApiHealth, useWorkspaceOverview
  layouts/      AppLayout (sidebar shell), AuthLayout (split-screen auth)
  pages/        one file per route
  types/        wire types taken from the verified API payloads
  utils/        format, json, prometheus text parser, cn
```

Data flow rules:

- **API logic never lives in components** — pages call typed functions from `src/api/*`.
- **`useAsyncData`** gives every screen a loading / error / empty / success path, ignores
  superseded responses and never sets state after unmount.
- **Auth** hydrates from `/users/me` on boot, keeps the JWT in `localStorage`, and clears it on
  the first non-auth `401`.
- **Projects** load once per session and are updated locally after create/update/delete.

## Routes

| Route | Purpose |
|---|---|
| `/login`, `/register` | Auth (public only) |
| `/` | Overview: workspace counters, API traffic, session activity |
| `/projects` | Project list, search, create, edit, delete |
| `/projects/:projectId` | Project detail with Overview / Endpoints / API keys tabs |
| `/events` | Event tester (real POST to the ingestion API) |
| `/deliveries` | Delivery visibility, session-scoped, with detail drawer |
| `/metrics` | Prometheus metrics: routes, status classes, latency, raw exposition |

All routes except the auth screens are protected; unauthenticated visits redirect to `/login`
and return to the originally requested URL after sign-in.

## Known backend gaps (surfaced in the UI, never faked)

- No read API for events, deliveries or delivery attempts.
- No API-key list or revoke route.
- No endpoint update/activate route.
- Worker metrics (port 9464) are not CORS-readable from a browser.

Each of these is rendered as an explicit "not available" panel that names the missing route,
instead of an empty table or a fabricated number.
