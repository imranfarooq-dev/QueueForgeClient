#!/usr/bin/env bash
set -euo pipefail

cd "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

tag="${1:-queueforgeclient:latest}"

echo "Building image: $tag"
docker build -t "$tag" .
