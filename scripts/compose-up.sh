#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

network="${NETWORK:-edge}"
"$root/scripts/ensure-network.sh" "$network"

docker compose up -d --build
docker compose ps
