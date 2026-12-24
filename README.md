# QueueForge — Frontend (Angular 21)

[![CI](https://github.com/imranfarooq-dev/QueueForgeClient/actions/workflows/ci.yml/badge.svg)](https://github.com/imranfarooq-dev/QueueForgeClient/actions/workflows/ci.yml)

A signals-based, SSR-enabled Angular 21 client for the **QueueForge** Spring Boot backend. Tailwind for styling, four routed pages: Dashboard, Jobs, Job detail, Admin.

This frontend is the **operator UI** for the producer-side of QueueForge. You can:
- Create jobs (which the backend persists in Postgres + pushes to a Redis list + publishes to Kafka)
- Browse / filter / paginate / drill into jobs
- Cancel, retry, patch status, delete
- Visualize Redis (info, keys, queue contents) and Kafka (topics, recent events) live

---

## Prerequisites

- Node 20+ and npm 10+ (or whatever Angular 21 expects locally)
- The backend running and reachable at the URL configured in `src/environments/environment.development.ts` — by default `http://localhost:8080`

> The backend is the Spring Boot project in the sibling directory `queueforge-parent/`. See its README for how to start it.

---

## Quick start

```bash
# 1. install
cd queue-frontend
npm install

# 2. start the backend (in another terminal)
cd ../queueforge-parent
docker compose up -d postgres redis kafka
./mvnw spring-boot:run

# 3. start the frontend
cd ../queue-frontend
npm start         # alias for `ng serve` — opens http://localhost:4200
```

---

## Configuration

Angular bakes its config in at **build time**. There is no runtime `.env` file — instead the build switches between two TypeScript files via `angular.json` `fileReplacements`:

| File | When it's active | Purpose |
|---|---|---|
| `src/environments/environment.ts` | Production builds (`ng build`) | Defaults for prod |
| `src/environments/environment.development.ts` | Dev (`ng serve`, `ng build --configuration development`) | Local defaults |

Both files export the same shape:

```ts
export const environment = {
  production: boolean,
  apiBaseUrl: string,   // base URL the browser uses to reach the backend
};
```

A `.env.example` is included for documentation — it shows the values you'd set, but to actually change them you edit `environment.ts` / `environment.development.ts`.

### Common overrides

| Scenario | What to set |
|---|---|
| Local dev, backend on host port 8080 | `apiBaseUrl: 'http://localhost:8080'` (already the dev default) |
| Frontend served behind nginx that reverse-proxies `/api` to backend | `apiBaseUrl: '/api'` (default in `environment.ts`) |
| Different backend host | Edit `apiBaseUrl` in `environment.development.ts` |

> **Don't forget CORS:** the backend allows `http://localhost:4200` by default. If you change the frontend port or host, set `CORS_ALLOWED_ORIGINS` in the backend's environment to match.

---

## Project layout

```
src/
├── environments/
│   ├── environment.ts                   (production default)
│   └── environment.development.ts       (replaces it during ng serve)
├── app/
│   ├── app.config.ts                    (provideHttpClient(withFetch()), provideRouter, ...)
│   ├── app.routes.ts                    (Dashboard, Jobs, Job detail, Admin — lazy-loaded)
│   ├── app.routes.server.ts             (SSR render modes)
│   ├── app.ts / app.html / app.css      (top-level shell with nav)
│   ├── api.service.ts                   (typed HttpClient calls to every backend endpoint)
│   ├── models.ts                        (TypeScript types mirroring the backend DTOs)
│   ├── components/
│   │   ├── status-badge.ts              (color-coded JobStatus chip)
│   │   └── notice.ts                    (success / error banner)
│   └── pages/
│       ├── dashboard.ts                 (stats + queue depth + Kafka events, polling)
│       ├── jobs.ts                      (table + filters + pagination + create form)
│       ├── job-detail.ts                (info + actions: PATCH status, cancel, retry, delete)
│       └── admin.ts                     (Redis info / keys / queue, Kafka topics / events)
├── index.html
├── main.ts / main.server.ts / server.ts (SSR entry points)
└── styles.css                           (`@import 'tailwindcss';`)
```

---

## End-to-end flow — what to click, what to expect

> Work through this top to bottom. Each step shows the UI action, the HTTP call it makes, and what's happening on the backend.

### 1. Open Dashboard (`/`)

URL: `http://localhost:4200/`. The shell redirects to `/dashboard`.

**On screen:** four metric cards (Total / Queue depth / Done / Failed), counts grouped by status and type, recent Kafka events. Auto-refreshes every 5 seconds.

**HTTP calls (every 5s):**
- `GET /jobs/stats`
- `GET /admin/queue/length`
- `GET /admin/kafka/events/recent`

If you see "Backend unreachable" → backend isn't running, or CORS is misconfigured. Check the backend logs.

---

### 2. Create a job (`/jobs`)

Click **Jobs** in the nav. There's a form at the top.

Fill in:
- **Type:** `EMAIL`
- **Payload:** `{"to":"abdul@libertysupply.com","subject":"Hi"}`

Click **Create job**. Three things happen on the backend in one transaction:
1. `INSERT INTO jobs ...` (Postgres)
2. `LPUSH queueforge:jobs <id>` (Redis)
3. `kafka.send('queueforge.jobs.events', {action: 'CREATED', ...})`

**HTTP call:** `POST /jobs` with `{type, payload}`. Frontend shows "Created job #N" and reloads the table. The new job appears at the top with a yellow `QUEUED` badge.

---

### 3. Filter and paginate

In the filter bar:
- Set **Status** to `QUEUED` → frontend issues `GET /jobs?status=QUEUED&page=0&size=20&sort=id,desc`
- Set **Type** to `EMAIL` → adds `&type=EMAIL`
- Set **Page size** to `10` → adds `&size=10`
- Use **Prev / Next** — page index is sent as `&page=`

Backend returns a `PageResponse<Job>` (content + page + size + totalElements + totalPages + last). The frontend shows page X of Y.

---

### 4. Open a job (`/jobs/:id`)

Click **Open** on any row. URL becomes `/jobs/123`. Page calls `GET /jobs/123` once and shows the full record.

**Action panel:**

| Button | Backend call | When enabled | What happens |
|---|---|---|---|
| Patch status | `PATCH /jobs/{id}/status` `{status:"PROCESSING"}` | always | Updates DB, evicts cache, publishes `STATUS_CHANGED` event |
| Cancel | `POST /jobs/{id}/cancel` | status is `QUEUED` or `PROCESSING` | Sets status to `CANCELLED` (otherwise 409) |
| Retry | `POST /jobs/{id}/retry` | status is `FAILED` | Sets status to `QUEUED`, increments retryCount, re-pushes to Redis |
| Delete | `DELETE /jobs/{id}` | always | 204 No Content; navigates back to `/jobs` |

> Until the **Worker Service** exists, "Patch status" is your manual worker simulator: walk a job through `QUEUED → PROCESSING → DONE` (or `FAILED` then click **Retry**) and watch the Kafka events stack up on the Dashboard.

---

### 5. Watch the system from `/admin`

Click **Admin**. Six live cards (auto-refresh every 5s):

| Card | Backend call | Shows |
|---|---|---|
| Redis info | `GET /admin/redis/info` | version, uptime, used memory, etc. |
| Redis keys | `GET /admin/redis/keys?pattern=queueforge:*` | keys via `SCAN` |
| Redis queue | `GET /admin/queue/length` + `GET /admin/queue` | depth + the actual list contents |
| Kafka topics | `GET /admin/kafka/topics` | topics via `AdminClient` |
| Recent Kafka events | `GET /admin/kafka/events/recent` | last 100 events the in-app `@KafkaListener` saw |

Create / cancel / retry a few jobs from `/jobs` and watch the Admin cards update.

---

### 6. Error handling

Frontend handles the backend's uniform `ApiError` shape:

```json
{
  "timestamp": "...",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "path": "/jobs",
  "details": ["type: type is required"]
}
```

Try it — submit the create form with an empty `type` (clear the input first). The backend returns 400 with `details`, and the frontend shows: *"Create failed: Validation failed — type: type is required"*.

---

## Scripts

```bash
npm start                            # ng serve, http://localhost:4200, dev environment
ng build                             # production build (uses environment.ts)
ng build --configuration development # development build (uses environment.development.ts)
ng test                              # vitest unit tests
```

---

## SSR notes

This app is bootstrapped with `provideClientHydration(withEventReplay())` and uses `outputMode: server`. Polling and live data fetching are gated with `afterNextRender` + `isPlatformBrowser` so the SSR pass doesn't try to fetch data — pages render their static shell on the server, hydrate in the browser, then start polling. If you don't need SSR you can drop `outputMode` from `angular.json`.

---

## Troubleshooting

- **Network tab shows CORS error** → backend isn't allowing `http://localhost:4200`. Set `CORS_ALLOWED_ORIGINS` in the backend `.env` (or `application.properties`).
- **Dashboard says "Backend unreachable"** → backend not running, or `apiBaseUrl` in `environment.development.ts` points at the wrong URL.
- **"Kafka not reachable"** in the Admin Kafka topics card → backend is up but Kafka container isn't healthy. `docker compose ps` and `docker compose logs kafka`.
- **Build fails with budget warnings on production build** → some pages are heavy from Tailwind class strings. Either bump `maximumWarning` in `angular.json` or extract static template strings to `templateUrl` files.
