"""HTTP API serving the timelapse data, the precomputed stats and live leaderboards.

Run: uv run uvicorn pixelwar.api:app --port 8765
"""

import json
import threading
from contextlib import asynccontextmanager
from functools import lru_cache
from typing import Annotated

import duckdb
import numpy as np
from fastapi import FastAPI, HTTPException, Path, Query, Response
from fastapi.staticfiles import StaticFiles

from .canvas import CanvasStore
from .config import DB_PATH, HEATMAP_PATH, META_PATH, ROOT, SIZE, STATS_PATH

MAX_EVENT_SPAN_MS = 60 * 60 * 1000

@asynccontextmanager
async def lifespan(_: FastAPI):
    # The full-event leaderboards take a few seconds: compute them in the background.
    def warm_cache() -> None:
        _leaderboard_users(0, END_T, 50)
        _leaderboard_pixels(0, END_T, 50)
        _leaderboard_colors(0, END_T)

    threading.Thread(target=warm_cache, daemon=True).start()
    yield


app = FastAPI(title="Pixel War 2022", lifespan=lifespan)

store = CanvasStore()
db = duckdb.connect(str(DB_PATH), read_only=True)
meta = json.loads(META_PATH.read_text())
END_T = meta["endT"] + 1

TimeFrom = Annotated[int, Query(alias="from", ge=0)]
TimeTo = Annotated[int | None, Query(alias="to", ge=0)]
Limit = Annotated[int, Query(ge=1, le=500)]


def binary(data: bytes) -> Response:
    return Response(content=data, media_type="application/octet-stream")


def query(sql: str, params: list) -> list[dict]:
    cur = db.cursor().execute(sql, params)
    names = [d[0] for d in cur.description]
    return [dict(zip(names, r)) for r in cur.fetchall()]


@app.get("/api/meta")
def get_meta() -> dict:
    return meta


@app.get("/api/stats")
def get_stats() -> Response:
    return Response(content=STATS_PATH.read_bytes(), media_type="application/json")


@app.get("/api/canvas")
def get_canvas(t: Annotated[int, Query(ge=0)]) -> Response:
    """Canvas state at t (events strictly before t), one palette index per pixel."""
    return binary(store.state_at(t).tobytes())


@app.get("/api/events")
def get_events(start: TimeFrom, end: TimeTo = None) -> Response:
    """Events in [from, to): uint32 count, then count times, then count packed pixels."""
    end = END_T if end is None else end
    if end < start or end - start > MAX_EVENT_SPAN_MS:
        raise HTTPException(400, f"La plage doit être positive et durer au plus {MAX_EVENT_SPAN_MS} ms")
    t, p = store.events_between(start, end)
    header = np.array([len(t)], dtype=np.uint32)
    return binary(header.tobytes() + t.tobytes() + p.tobytes())


@app.get("/api/heatmap")
def get_heatmap() -> Response:
    """Changes per pixel as a percentile rank on one byte (histogram equalization: each
    shade covers the same share of pixels). X-Quantiles lists the counts at 0, 25, 50, 75,
    90, 99 and 100 %."""
    heat = heatmap()
    levels = np.percentile(heat, np.linspace(0, 100, 256))
    scaled = np.searchsorted(levels, heat, side="right") - 1
    response = binary(scaled.clip(0, 255).astype(np.uint8).tobytes())
    quantiles = np.percentile(heat, [0, 25, 50, 75, 90, 99, 100])
    response.headers["X-Quantiles"] = ",".join(str(int(q)) for q in quantiles)
    return response


@lru_cache(maxsize=1)
def heatmap() -> np.ndarray:
    return np.fromfile(HEATMAP_PATH, dtype=np.uint32)


def time_range(start: int, end: int | None) -> tuple[int, int]:
    return start, END_T if end is None else end


@app.get("/api/leaderboard/users")
def leaderboard_users(start: TimeFrom = 0, end: TimeTo = None, limit: Limit = 50) -> list[dict]:
    return _leaderboard_users(*time_range(start, end), limit)


@lru_cache(maxsize=64)
def _leaderboard_users(start: int, end: int, limit: int) -> list[dict]:
    # Rank on a plain count first, then compute the costly details for the top users only.
    return query("""
        WITH top AS (
            SELECT user, count(*) AS placements FROM placements
            WHERE t >= $1 AND t < $2 GROUP BY user ORDER BY placements DESC, user LIMIT $3
        )
        SELECT
            top.user, top.placements, left(u.hash, 8) AS hash,
            count(DISTINCT (p.x, p.y)) AS pixels,
            mode(p.color) AS favoriteColor,
            min(p.t) AS firstT, max(p.t) AS lastT,
            u.n AS totalPlacements
        FROM top
        JOIN placements p ON p.user = top.user AND p.t >= $1 AND p.t < $2
        JOIN users u ON u.user = top.user
        GROUP BY ALL
        ORDER BY top.placements DESC, top.user
    """, [start, end, limit])


@app.get("/api/leaderboard/pixels")
def leaderboard_pixels(start: TimeFrom = 0, end: TimeTo = None, limit: Limit = 50) -> list[dict]:
    return _leaderboard_pixels(*time_range(start, end), limit)


@lru_cache(maxsize=64)
def _leaderboard_pixels(start: int, end: int, limit: int) -> list[dict]:
    # Same two-pass approach as users: grouping on a single integer key is much
    # faster than counting distinct users for every pixel of the canvas.
    return query(f"""
        WITH top AS (
            SELECT x::INTEGER + y::INTEGER * {SIZE} AS k, count(*) AS changes FROM placements
            WHERE t >= $1 AND t < $2 AND x2 IS NULL GROUP BY k ORDER BY changes DESC, k LIMIT $3
        )
        SELECT
            top.k % {SIZE} AS x, top.k // {SIZE} AS y, top.changes,
            count(DISTINCT p.user) AS users, mode(p.color) AS favoriteColor
        FROM top
        JOIN placements p ON p.x = top.k % {SIZE} AND p.y = top.k // {SIZE}
            AND p.x2 IS NULL AND p.t >= $1 AND p.t < $2
        GROUP BY ALL
        ORDER BY top.changes DESC, y, x
    """, [start, end, limit])


@app.get("/api/leaderboard/colors")
def leaderboard_colors(start: TimeFrom = 0, end: TimeTo = None) -> list[dict]:
    return _leaderboard_colors(*time_range(start, end))


@lru_cache(maxsize=64)
def _leaderboard_colors(start: int, end: int) -> list[dict]:
    return query("""
        SELECT color, count(*) AS placements, count(DISTINCT user) AS users
        FROM placements WHERE t >= $1 AND t < $2
        GROUP BY color ORDER BY placements DESC
    """, [start, end])


# Not "/api/pixel?…": tracker blockers (Brave Shields, EasyPrivacy) block URLs shaped
# like tracking pixels, and the request then fails before leaving the browser.
@app.get("/api/history/{x}/{y}")
def pixel_history(
    x: Annotated[int, Path(ge=0, lt=SIZE)],
    y: Annotated[int, Path(ge=0, lt=SIZE)],
    before: Annotated[int | None, Query(ge=0)] = None,
    limit: Limit = 200,
) -> dict:
    """Placements on one pixel (moderator rectangles included), newest first.

    The history is limited to placements before `before` when given; the totals cover the whole event.
    """
    history = query("""
        SELECT p.t, p.user, left(u.hash, 8) AS hash, p.color, p.x2 IS NOT NULL AS rectangle
        FROM placements p JOIN users u USING (user)
        WHERE (p.x2 IS NULL AND p.x = $1 AND p.y = $2)
           OR (p.x2 IS NOT NULL AND $1 BETWEEN p.x AND p.x2 AND $2 BETWEEN p.y AND p.y2)
        ORDER BY p.t DESC
    """, [x, y])
    return {
        "x": x,
        "y": y,
        "changes": len(history),
        "users": len({h["user"] for h in history}),
        "history": [h for h in history if before is None or h["t"] < before][:limit],
    }


@app.get("/api/user/{user}")
def user_detail(user: int, limit: Limit = 200) -> dict:
    found = query("SELECT user, hash, n, first_t AS firstT, last_t AS lastT FROM users WHERE user = $1", [user])
    if not found:
        raise HTTPException(404, "Utilisateur inconnu")
    colors = query("""
        SELECT color, count(*) AS placements FROM placements WHERE user = $1
        GROUP BY color ORDER BY placements DESC
    """, [user])
    placements = query("""
        SELECT t, x, y, color FROM placements WHERE user = $1 ORDER BY t DESC LIMIT $2
    """, [user, limit])
    return {**found[0], "colors": colors, "placements": placements}


frontend = ROOT / "frontend" / "dist"
if frontend.is_dir():
    app.mount("/", StaticFiles(directory=frontend, html=True), name="frontend")
