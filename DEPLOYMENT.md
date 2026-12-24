# Deployment — QueueForgeClient

The Angular 21 SSR frontend of the QueueForge system. It is shipped as a Docker
image, run with Docker Compose, and published/deployed through GitHub Actions.

## Architecture

QueueForge is a three-service system that shares one Docker network, `edge`:

```
                         edge (shared Docker network)
   ┌───────────────┐        ┌───────────────┐        ┌────────────────────┐
   │ client        │        │ api           │        │ worker             │
   │ Angular SSR   │        │ QueueForge API│        │ QueueForgeWorker   │
   │ node :4000    │        │ :8080         │        │                    │
   └───────┬───────┘        └───────▲───────┘        └────────────────────┘
           │                        │
      reverse proxy ────────────────┘  (/api → http://api:8080)
```

- **client** (this repo) — Angular SSR served by Node (`dist/queue-frontend/server/server.mjs`) on port **4000**, as the user `node` (non-root).
- **api** — the backend REST API, reachable inside `edge` at **`http://api:8080`**.
- **worker** — background job processor.

### How the client reaches the API

Angular bakes its configuration at **build time** (`src/environments/environment.ts`),
so the production build sets `apiBaseUrl = /api`. The browser therefore calls the
API at the relative path `/api/...`, and a reverse proxy on the `edge` network
forwards those requests to **`http://api:8080`**.

Because all three services join the shared `edge` network, Docker's embedded DNS
resolves the service name `api` to the API container, so both the reverse proxy
and any server-side (SSR) call can reach `http://api:8080` without hardcoded IPs.
The published host port `4000` is a development convenience; in production the
client sits behind the proxy.

## Image

- Registry: `ghcr.io/imranfarooq-dev/queueforgeclient`
- Tags: `latest` (default branch) and the commit `:<sha>`; git tags `v*` publish that tag too.
- Build: multi-stage — `node:20` runs `npm ci` + `npm run build`; a `node:20-slim`
  runtime copies only `dist/`, runs as `node`, exposes `4000`, and has a
  `HEALTHCHECK` that probes `/health`.

## Local usage

```bash
make build      # docker build -t ghcr.io/imranfarooq-dev/queueforgeclient:latest .
make up         # create the edge network (if missing) and docker compose up -d --build
make logs       # follow the client logs
make down       # stop and remove the client containers
make publish    # build and push :latest and :<sha> to GHCR
```

`make up` publishes `http://localhost:4000` (health at `http://localhost:4000/health`).
Copy `.env.example` to `.env` to override `CLIENT_PORT`, `NODE_ENV` or `IMAGE_TAG`.

The `edge` network is **external** (shared by api, client and worker). Create it
once per host:

```bash
docker network create edge
```

## CI/CD (GitHub Actions)

- **`ci.yml`** (pre-existing) — `npm ci` + `npm run build` on every push/PR to `main`.
- **`docker-publish.yml`** — on push to `main`, on `v*` tags, or manual dispatch:
  logs in to GHCR with the built-in `GITHUB_TOKEN`, builds the image with GitHub
  Actions layer cache, and pushes `:latest` and `:<sha>`. Needs no manual secrets.
- **`deploy.yml`** — **manual only** (`workflow_dispatch`, `environment: production`).
  SSHes to the server and runs `docker compose pull && docker compose up -d` in
  `DEPLOY_PATH`.

### Required GitHub secrets (deploy)

Configure these on the `production` environment before running the Deploy workflow:

| Secret | Purpose |
| --- | --- |
| `SERVER_HOST` | Deployment host (IP or DNS) |
| `SERVER_USER` | SSH user on the host |
| `SSH_PRIVATE_KEY` | Private key for that user |
| `DEPLOY_PATH` | Directory on the host holding `docker-compose.yml` and `.env` |

`docker-publish.yml` needs no extra secrets — it uses the automatic `GITHUB_TOKEN`
with `packages: write`.

### Server prerequisites

- Docker + Compose installed; the `edge` network created (`docker network create edge`).
- `docker-compose.yml` and a populated `.env` present in `DEPLOY_PATH`.
- The GHCR package must be public, or run `docker login ghcr.io` on the host once
  so `docker compose pull` can fetch the image.
