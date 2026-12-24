#!/usr/bin/env bash
set -euo pipefail

network="${1:-edge}"

if docker network inspect "$network" >/dev/null 2>&1; then
  echo "Docker network already exists: $network"
else
  echo "Creating Docker network: $network"
  docker network create "$network"
fi
