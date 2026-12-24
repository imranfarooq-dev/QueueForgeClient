#!/usr/bin/env bash
set -euo pipefail

cd "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

image="${1:-ghcr.io/imranfarooq-dev/queueforgeclient}"
tag="${2:-latest}"
sha="$(git rev-parse HEAD)"

echo "Building and pushing: $image:$tag and $image:$sha"
docker build -t "$image:$tag" -t "$image:$sha" .
docker push "$image:$tag"
docker push "$image:$sha"
