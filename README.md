# Pixel War

A local explorer for the [r/place 2022 dataset](https://www.reddit.com/r/place/comments/txvk2d/rplace_datasets_april_fools_2022/):
160 million pixel placements by 10.4 million users over 83 hours of Reddit's collaborative canvas.

- **Timelapse**: replay the canvas at any moment, with play/pause, speed (×1 to ×3600),
  jump to a date and time, zoom and pan, and the full history of any pixel.
- **Statistics**: key figures, activity over time, color usage, user distribution,
  a heatmap of the most contested areas, and leaderboards (users, pixels, colors)
  over any time range.
- **About**: the rules of the event (checked against the data), how communities coordinated
  to draw complex shapes, and a translated summary of Reddit's dataset announcement.

The interface is available in French and English (toggle in the header; the browser language is
used by default).

## Requirements

- Linux or macOS with `bash`, `curl` and `gzip`, or Windows 10/11 with
  [PowerShell 7](https://learn.microsoft.com/powershell/scripting/install/installing-powershell-on-windows)
  (`curl.exe` ships with Windows)
- [uv](https://docs.astral.sh/uv/getting-started/installation/) (it installs Python 3.13 if needed)
- [Node.js](https://nodejs.org/) 20.19+ or 22.12+, with `npm`
- About **20 GB of free disk space**: 12 GB for the compressed dataset, 5 GB for the preprocessed files
- **12 GB of RAM** for the preprocessing step (measured peak: 8.5 GB). DuckDB is capped at 8 GB
  and spills to disk beyond that; lower `PIXELWAR_MEMORY_LIMIT` on a smaller machine (slower)

## Quick start

```bash
git clone https://github.com/troturier/pixel-war.git
cd pixel-war
./scripts/setup.sh
./scripts/start.sh
```

On Windows, from PowerShell 7 (`pwsh`):

```powershell
git clone https://github.com/troturier/pixel-war.git
cd pixel-war
.\scripts\setup.ps1
.\scripts\start.ps1
```

Then open <http://localhost:8765>.

`setup.sh` checks the prerequisites, then:

1. downloads the 79 dataset files into `data/raw/` and checks each archive (resumable: run it
   again after an interruption, complete files are skipped);
2. installs the Python dependencies with `uv sync`;
3. preprocesses the dataset into `data/processed/` (about 2 minutes on 16 cores);
4. installs and builds the frontend.

It can be run again safely. `./scripts/setup.sh --force` (`.\scripts\setup.ps1 -Force` on
Windows) redoes the preprocessing.

The PowerShell scripts (`setup.ps1`, `download.ps1`, `start.ps1`) mirror the shell ones. If
PowerShell refuses to run them because of the execution policy, run
`pwsh -ExecutionPolicy Bypass -File .\scripts\setup.ps1` instead. Environment variables are set
with `$env:PORT = 9000` before calling the script.

Options, as environment variables:

| Variable | Default | Effect |
|---|---|---|
| `PIXELWAR_DATA_DIR` | `data/` | Where the raw and processed data live (e.g. on another disk) |
| `PIXELWAR_MEMORY_LIMIT` | `8GB` | Memory cap for DuckDB during preprocessing |
| `PORT` | `8765` | Port used by `start.sh` |

## Manual setup

```bash
./scripts/download.sh                                    # dataset into data/raw/
cd backend && uv run python -m pixelwar.preprocess       # data/processed/
cd ../frontend && npm ci && npm run build                # frontend/dist/
cd ../backend && uv run uvicorn pixelwar.api:app --port 8765
```

The preprocessing steps can also be run one at a time:
`uv run python -m pixelwar.preprocess db events keyframes stats`.

## Development

Run the API as above, then `npm run dev` in `frontend/`: Vite serves the app on
<http://localhost:5173> and proxies `/api` to port 8765. The API does not reload on
code changes; restart it after editing the backend.

## How it works

The stack is Python (DuckDB, NumPy, FastAPI) for the data and the API, and React with
TypeScript, Vite and Recharts for the interface.

Preprocessing (`backend/src/pixelwar/preprocess.py`) produces:

| File | Content |
|---|---|
| `pixelwar.duckdb` | `placements` (time, user, color, coordinates) and `users` tables, for statistics and leaderboards |
| `events_t.u32`, `events_p.u32` | every pixel change sorted by time, packed as `x \| y << 11 \| color << 22`; moderator rectangles are expanded into pixels |
| `keyframes.u8` | a snapshot of the 2000×2000 canvas every 10 minutes |
| `heatmap.u32` | number of changes per pixel |
| `meta.json`, `stats.json` | palette, canvas expansions and precomputed statistics |

To show the canvas at time *t*, the API takes the previous keyframe and applies the events
in between. During playback the browser downloads events ahead of the playhead and applies
them itself, so only one full canvas is transferred per seek.

Times are milliseconds since the first placement (2022-04-01 12:44:10 UTC). Users are
numbered by order of first placement; the dataset only provides anonymized hashes.

## Data

The dataset is published by Reddit; see the
[announcement post](https://www.reddit.com/r/place/comments/txvk2d/rplace_datasets_april_fools_2022/)
for its description. It is not included in this repository.

## License

The code is released under the [MIT License](LICENSE). The dataset is not covered by this
license; it is distributed by Reddit.
