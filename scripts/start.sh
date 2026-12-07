#!/usr/bin/env bash
# Serves the API and the built frontend on http://localhost:$PORT (default 8765).
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root/backend"
exec uv run uvicorn pixelwar.api:app --host 127.0.0.1 --port "${PORT:-8765}"
