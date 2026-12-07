#!/usr/bin/env bash
# Downloads the 79 r/place 2022 canvas history files (~12 GB) into $PIXELWAR_DATA_DIR/raw
# (default: data/raw). Files that are already complete are skipped; partial ones are resumed.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
dest="${PIXELWAR_DATA_DIR:-$root/data}/raw"
base_url="https://placedata.reddit.com/data/canvas-history"
mkdir -p "$dest"

fetch() {
  local file="2022_place_canvas_history-$1.csv.gzip"
  local path="$dest/$file"
  if [[ -f "$path" ]] && gzip -t "$path" 2>/dev/null; then
    echo "ok       $file"
    return
  fi
  curl -sS --fail --retry 5 --retry-delay 5 -C - -o "$path" "$base_url/$file"
  gzip -t "$path"
  echo "fetched  $file"
}
export -f fetch
export dest base_url

seq -f "%012g" 0 78 | xargs -P 4 -I{} bash -c 'fetch {}'
echo "$(find -L "$dest" -name '*.csv.gzip' | wc -l) / 79 files downloaded and verified in $dest"
