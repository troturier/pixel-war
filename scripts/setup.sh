#!/usr/bin/env bash
# One-shot setup: checks prerequisites, downloads the dataset, preprocesses it and builds
# the frontend. Safe to run again: completed steps are skipped (use --force to redo the
# preprocessing). Then start the app with ./scripts/start.sh.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
data="${PIXELWAR_DATA_DIR:-$root/data}"
force=false
[[ "${1:-}" == "--force" ]] && force=true

step() { printf '\n\033[1m==> %s\033[0m\n' "$1"; }
fail() { printf '\033[31mError: %s\033[0m\n' "$1" >&2; exit 1; }

step "Checking prerequisites"
for cmd in curl gzip uv node npm; do
  command -v "$cmd" >/dev/null || fail "'$cmd' is required (see README.md)."
done
node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=12)||(a===20&&b>=19)?0:1)' \
  || fail "Node.js 20.19+ or 22.12+ is required (found $(node --version))."

mkdir -p "$data"
if [[ ! -f "$data/processed/stats.json" || "$force" == true ]]; then
  free_gb=$(df -BG --output=avail "$data" | tail -1 | tr -dc '0-9')
  needed=$(( $(find -L "$data/raw" -name '*.csv.gzip' 2>/dev/null | wc -l) == 79 ? 8 : 20 ))
  (( free_gb >= needed )) || fail "${needed} GB of free disk space needed in $data, ${free_gb} GB available."
fi
echo "OK"

step "Downloading the dataset (~12 GB, resumable)"
"$root/scripts/download.sh"

step "Installing Python dependencies"
(cd "$root/backend" && uv sync)

step "Preprocessing (about 2 minutes on 16 cores)"
if [[ -f "$data/processed/stats.json" && "$force" == false ]]; then
  echo "Already done (run with --force to redo it)."
else
  (cd "$root/backend" && uv run python -m pixelwar.preprocess)
fi

step "Building the frontend"
(cd "$root/frontend" && npm ci && npm run build)

step "Done"
echo "Start the app with ./scripts/start.sh, then open http://localhost:${PORT:-8765}"
