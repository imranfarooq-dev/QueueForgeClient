# Self-hosted runner setup (macOS)

The Deploy workflow (`.github/workflows/deploy.yml`) runs on a **self-hosted
runner on your own Mac** instead of over SSH. On every push to `main` (and on
manual dispatch) the runner checks out the repo, logs in to GHCR, and runs
`docker compose pull && docker compose up -d` locally.

Until you register a runner, deploy jobs simply **queue and wait** (and newer
runs cancel older queued ones via the workflow's concurrency group) — they never
fail red. Nothing else is required to keep CI green.

## Prerequisites

- **Docker Desktop installed and running** on the Mac (the runner shells out to `docker`).
- The shared `edge` network exists: `docker network create edge` (run once; safe to repeat).

## Register the runner

1. In GitHub, open **Settings → Actions → Runners → New self-hosted runner**, and
   choose **macOS**. GitHub shows a download block and a registration token — the
   token is yours to generate and is single-use/short-lived.
2. Download and unpack the runner (follow the commands GitHub shows), then configure it:

   ```bash
   ./config.sh --url https://github.com/imranfarooq-dev/QueueForgeClient --token <THEIR_TOKEN> --labels self-hosted
   ```

3. Start it. Either run it in the foreground:

   ```bash
   ./run.sh
   ```

   or install it as a background service that survives logout/reboot:

   ```bash
   ./svc.sh install
   ./svc.sh start
   ```

## Verify

- The runner shows as **Idle** under Settings → Actions → Runners.
- Push to `main` (or run **Deploy** from the Actions tab via "Run workflow"); the
  job picks up on your Mac and runs `docker compose pull` / `up -d`.

## Notes

- The workflow authenticates to GHCR with the built-in `GITHUB_TOKEN`
  (`packages: read`) — no personal access token or SSH key is stored.
- Keep Docker Desktop running whenever a deploy may fire; a stopped Docker daemon
  is the usual cause of a failed deploy step.
- To stop deploying from this Mac, stop the service (`./svc.sh stop`) or remove
  the runner in Settings → Actions → Runners.
