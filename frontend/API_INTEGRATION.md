# RelayForge Frontend → Backend Integration Map

Everything below was verified against the running backend (`npm run dev`, port 5000) with live
requests, not inferred from filenames. The frontend was built **only** from these contracts; no
backend file was modified.

Base URL: `VITE_API_BASE_URL` (default `http://localhost:5000`)
Application prefix: `/relayforge` (except `/metrics` and `/`)

## Feature ↔ endpoint map

| Feature | Backend endpoint | Method | Authentication | Status |
|---|---|---|---|---|
| Register | `/relayforge/auth/register` | POST | none | **Available** — returns `{ user }`, **no token** |
| Login | `/relayforge/auth/login` | POST | none | **Available** — returns `{ user, token }` |
| Current user | `/relayforge/users/me` | GET | Bearer JWT | **Available** |
| Projects (list) | `/relayforge/projects` | GET | Bearer JWT | **Available** |
| Projects (create) | `/relayforge/projects` | POST | Bearer JWT | **Available** |
| Project (read) | `/relayforge/projects/:projectId` | GET | Bearer JWT | **Available** |
| Project (update) | `/relayforge/projects/:projectId` | PUT | Bearer JWT | **Available** |
| Project (delete) | `/relayforge/projects/:projectId` | DELETE | Bearer JWT | **Available** |
| Endpoints (list) | `/relayforge/projects/:projectId/endpoints` | GET | Bearer JWT | **Available** |
| Endpoints (create) | `/relayforge/projects/:projectId/endpoints` | POST | Bearer JWT | **Available** |
| Endpoints (delete) | `/relayforge/endpoints/:endpointId` | DELETE | Bearer JWT | **Available** |
| Endpoint (edit / activate) | — | — | — | **Missing** (no PUT/PATCH route) |
| API key (create) | `/relayforge/projects/:projectId/api-keys` | POST | Bearer JWT | **Available** — plaintext key returned **once** |
| API keys (list / revoke) | — | — | — | **Missing** (no GET, no DELETE) |
| Event ingestion | `/relayforge/events` | POST | **Project API key** (`Bearer rf_live_…`) | **Available** |
| Events (list / read) | — | — | — | **Missing** |
| Deliveries (list) | — | — | — | **Missing** (404) |
| Delivery (detail) | — | — | — | **Missing** (404) |
| Delivery attempts | — | — | — | **Missing** (404) |
| Metrics (API process) | `/metrics` | GET | none | **Available** — Prometheus **text**, not JSON |
| Metrics (worker process) | `http://localhost:9464/metrics` | GET | none | **Inaccessible from browser** — no CORS headers |
| API health | `/` | GET | none | **Available** |

## Verified request / response shapes

### Authentication

```http
POST /relayforge/auth/register
{ "name": "Ada Lovelace", "email": "ada@example.com", "password": "min8chars" }

201 → { "success": true, "message": "User registered successfully",
        "data": { "user": { "id": "...", "name": "...", "email": "..." } } }

400 → { "success": false, "message": "Invalid registration data" }   // zod failure
409 → { "success": false, "message": "Email is already registered" }
```

Because registration returns no token, the console performs a real `POST /auth/login`
immediately afterwards. If that second call fails, the user is sent to the login screen — no
token is invented.

```http
POST /relayforge/auth/login
{ "email": "...", "password": "..." }

200 → { "success": true, "data": { "user": {...}, "token": "<jwt, 1 day, sub = user id>" } }
401 → { "success": false, "message": "Invalid email or password" }
```

The JWT is sent as `Authorization: Bearer <token>` and stored in `localStorage`
(`relayforge.jwt`). There is no refresh or logout endpoint, so every `401` on a non-auth
request clears the token and returns the user to `/login`.

### Projects

```http
GET /relayforge/projects
200 → { "success": true, "count": 1, "data": [{
        "id": "<uuid>", "user_id": "<uuid>", "name": "Orders",
        "description": null, "created_at": "2026-12-20T04:37:16.467Z",
        "updated_at": "2026-12-20T04:37:16.467Z" }] }

POST /relayforge/projects   { "name": "1–100 chars", "description": "optional | null" }
POST body rule: name is trimmed server-side, description optional string
201 → { "success": true, "message": "...", "data": { ...project } }

PUT /relayforge/projects/:id    same body as POST, `name` is required again (full replace)
DELETE /relayforge/projects/:id
200 → { "success": true, "message": "Project deleted successfully" }
```

### Endpoints

```http
GET /relayforge/projects/:projectId/endpoints
200 → { "success": true, "count": 1, "data": [{
        "id": "<uuid>", "project_id": "<uuid>", "url": "https://example.com/webhook",
        "secret": null, "is_active": true, "created_at": "..." }] }

POST /relayforge/projects/:projectId/endpoints   { "url": "http(s) URL" }
201 → { "success": true, "data": { ...endpoint } }
400 → invalid URL / non-http(s) scheme
404 → { "success": false, "message": "Project not found" }

DELETE /relayforge/endpoints/:endpointId
200 → { "success": true, "data": { ...deleted endpoint } }
```

`is_active` exists in the schema but **no route can change it**; the console shows the state and
offers no toggle rather than faking one. `secret` is returned by the API when present and is
masked behind a reveal control instead of being reconstructed.

### Project API keys

```http
POST /relayforge/projects/:projectId/api-keys   { "name": "1–100 chars" }
201 → { "success": true,
        "message": "API key generated successfully. Save it securely; it will not be shown again.",
        "data": { "id": "...", "project_id": "...", "name": "ci-server",
                  "is_active": true, "created_at": "...",
                  "apiKey": "rf_live_<64 hex>" } }
400 → name validation · 404 → project not found
```

Only the SHA-256 hash is persisted, so the plaintext key can never be fetched again. The console
never derives or guesses a key; keys created in the current tab are kept in `sessionStorage` so
the event tester can use them, and are labelled as session-only.

### Event ingestion (project API key)

```http
POST /relayforge/events
Authorization: Bearer rf_live_…            // API key, NOT the user JWT
{ "event_name": "1–150 chars", "payload": { /* JSON object, not array */ } }

201 → { "success": true, "message": "Event created successfully",
        "data": {
          "event": { "id", "project_id", "event_name", "payload", "created_at" },
          "deliveries": [{ "id", "event_id", "endpoint_id", "status": "pending",
                           "attempt_count": 0, "created_at", "updated_at",
                           "published_at": null }]
        } }

400 → invalid name / payload must be a JSON object
401 → { "success": false, "message": "Invalid or revoked API key" }
```

`deliveries[]` above is **the only delivery data any client can read**, which is why the
Deliveries page is scoped to "what this tab sent" and says so.

### Metrics

```http
GET /metrics
200, Content-Type: text/plain; version=0.0.4

# HELP relayforge_http_requests_total Total HTTP requests received
# TYPE relayforge_http_requests_total counter
relayforge_http_requests_total{method="GET",route="/",status_code="200",service="relayforge"} 1
relayforge_http_request_duration_seconds_bucket{le="0.01",service="relayforge",...} 1
...
```

Parsed in `src/utils/prometheus.ts` (labels, counters, histogram buckets, percentiles).
`cors()` is registered before the router, so the browser can read `/metrics`.

**Limitation:** the BullMQ worker runs in a separate process with its own `prom-client`
registry, exposed by `startWorkerMetricsServer(9464)`. The `/metrics` route on port 5000
therefore reports delivery counters that never move (they belong to the API process). The worker
port sends no CORS headers, so a browser cannot read it. The Metrics page states this and shows
delivery numbers as unavailable unless `VITE_WORKER_METRICS_URL` points at a CORS-enabled proxy.

## Error envelope

Every backend error uses one shape, which the Axios client normalises into an `ApiError`:

```json
{ "success": false, "message": "Human readable reason" }
```

Transport failures are turned into explicit messages ("Cannot reach the RelayForge API at …")
instead of surfacing Axios internals.

## CORS / browser constraints observed

- `app.use(cors())` → `Access-Control-Allow-Origin: *`, preflight `OPTIONS` returns 204, so all
  JWT and API-key calls work cross-origin from `http://localhost:5173`.
- `/metrics` is CORS-readable; the worker metrics server on `:9464` is not.
- `helmet()` sets `cross-origin-resource-policy: same-origin`, which does not affect `fetch`.

## What the frontend deliberately does not do

- No mock, seeded or invented delivery/event data anywhere.
- No "revoke key", "disable endpoint", "retry delivery" or "replay event" buttons — the backend
  has no route for any of them.
- No modification of backend code, config, schema, `.env` or dependencies.
