"""Turn the raw r/place 2022 CSV dumps into the files the app serves.

Usage: uv run python -m pixelwar.preprocess [db] [events] [keyframes] [stats]
(no argument runs every step, in order).
"""

import json
import sys
import time

import duckdb
import numpy as np

from .canvas import apply_events
from .config import (
    DB_PATH,
    DUCKDB_MEMORY_LIMIT,
    EVENTS_P_PATH,
    EVENTS_T_PATH,
    HEATMAP_PATH,
    KEYFRAME_INTERVAL_MS,
    KEYFRAMES_PATH,
    META_PATH,
    OUT_DIR,
    PALETTE,
    RAW_DIR,
    SIZE,
    STATS_PATH,
    WHITE,
    pack,
)
from .stats import compute_stats


def log(msg: str, since: float) -> None:
    print(f"[{time.time() - since:7.1f}s] {msg}", flush=True)


def build_db(start: float) -> None:
    """Load the CSVs into DuckDB with compact types: users and placements tables."""
    DB_PATH.unlink(missing_ok=True)
    con = duckdb.connect(str(DB_PATH))
    con.execute(f"SET temp_directory = '{OUT_DIR / 'tmp'}'")
    con.execute("SET preserve_insertion_order = false")
    con.execute(f"SET memory_limit = '{DUCKDB_MEMORY_LIMIT}'")

    con.execute("CREATE TABLE palette (color UTINYINT, hex VARCHAR)")
    con.executemany("INSERT INTO palette VALUES (?, ?)", list(enumerate(PALETTE)))

    con.execute(f"""
        CREATE TEMP TABLE parsed AS
        SELECT
            -- Timestamps come with 0 to 3 fractional digits, all castable once ' UTC' is dropped.
            epoch_ms(CAST(replace(timestamp, ' UTC', '') AS TIMESTAMP)) AS ms,
            user_id,
            pixel_color,
            CAST(string_split(coordinate, ',') AS SMALLINT[]) AS c
        FROM read_csv('{RAW_DIR}/*.csv.gzip', compression = 'gzip', header = true,
            columns = {{'timestamp': 'VARCHAR', 'user_id': 'VARCHAR',
                        'pixel_color': 'VARCHAR', 'coordinate': 'VARCHAR'}})
    """)
    log("CSV loaded", start)

    t0 = con.execute("SELECT min(ms) FROM parsed").fetchone()[0]
    unknown = con.execute(
        "SELECT DISTINCT pixel_color FROM parsed ANTI JOIN palette ON hex = pixel_color"
    ).fetchall()
    if unknown:
        raise ValueError(f"Colors missing from the palette: {unknown}")

    # Users are numbered by order of first placement: user 0 placed the first pixel.
    con.execute(f"""
        CREATE TABLE users AS
        SELECT
            CAST(row_number() OVER (ORDER BY first_ms, user_id) - 1 AS INTEGER) AS user,
            user_id AS hash,
            CAST(n AS INTEGER) AS n,
            CAST(first_ms - {t0} AS INTEGER) AS first_t,
            CAST(last_ms - {t0} AS INTEGER) AS last_t
        FROM (
            SELECT user_id, count(*) AS n, min(ms) AS first_ms, max(ms) AS last_ms
            FROM parsed GROUP BY user_id
        )
    """)
    log("users table built", start)

    con.execute(f"""
        CREATE TABLE placements AS
        SELECT
            CAST(p.ms - {t0} AS INTEGER) AS t,
            u.user,
            pal.color,
            p.c[1] AS x, p.c[2] AS y,
            p.c[3] AS x2, p.c[4] AS y2  -- only set for moderator rectangles (inclusive)
        FROM parsed p
        JOIN users u ON u.hash = p.user_id
        JOIN palette pal ON pal.hex = p.pixel_color
        ORDER BY t
    """)
    con.execute("DROP TABLE parsed")
    con.execute(
        "CREATE TABLE meta AS SELECT CAST(? AS BIGINT) AS t0_epoch_ms", [t0]
    )
    con.close()
    log("placements table built", start)


def build_events(start: float) -> None:
    """Export the sorted event log, moderator rectangles expanded into pixels."""
    con = duckdb.connect(str(DB_PATH), read_only=True)
    cols = con.execute(
        "SELECT t, x, y, color FROM placements WHERE x2 IS NULL ORDER BY t"
    ).fetchnumpy()
    t = cols["t"].astype(np.uint32)
    p = pack(cols["x"].astype(np.uint32), cols["y"].astype(np.uint32), cols["color"].astype(np.uint32))
    del cols
    log(f"{len(t):,} single-pixel events", start)

    rect_t, rect_p = [], []
    for rt, x1, y1, x2, y2, color in con.execute(
        "SELECT t, x, y, x2, y2, color FROM placements WHERE x2 IS NOT NULL"
    ).fetchall():
        xs, ys = np.meshgrid(np.arange(x1, x2 + 1), np.arange(y1, y2 + 1))
        rect_p.append(pack(xs.ravel().astype(np.uint32), ys.ravel().astype(np.uint32), np.uint32(color)))
        rect_t.append(np.full(xs.size, rt, dtype=np.uint32))
    con.close()

    if rect_t:
        t = np.concatenate([t, *rect_t])
        p = np.concatenate([p, *rect_p])
        order = np.argsort(t, kind="stable")
        t, p = t[order], p[order]
    t.tofile(EVENTS_T_PATH)
    p.tofile(EVENTS_P_PATH)
    log(f"{len(t):,} events written ({len(rect_t)} rectangles expanded)", start)


def build_keyframes(start: float) -> None:
    """Snapshot the canvas every KEYFRAME_INTERVAL_MS, and count changes per pixel."""
    t = np.fromfile(EVENTS_T_PATH, dtype=np.uint32)
    p = np.fromfile(EVENTS_P_PATH, dtype=np.uint32)
    count = int(t[-1]) // KEYFRAME_INTERVAL_MS + 2
    frames = np.memmap(KEYFRAMES_PATH, dtype=np.uint8, mode="w+", shape=(count, SIZE * SIZE))

    canvas = np.full(SIZE * SIZE, WHITE, dtype=np.uint8)
    bounds = np.searchsorted(t, np.arange(count) * KEYFRAME_INTERVAL_MS, side="left")
    for k in range(count):
        if k > 0:
            apply_events(canvas, p[bounds[k - 1] : bounds[k]])
        frames[k] = canvas
    frames.flush()
    log(f"{count} keyframes written", start)

    pix = (p & 0x7FF) + ((p >> 11) & 0x7FF) * SIZE
    heat = np.bincount(pix, minlength=SIZE * SIZE).astype(np.uint32)
    heat.tofile(HEATMAP_PATH)

    # The canvas grew twice: to 2000x1000, then to 2000x2000.
    x, y = p & 0x7FF, (p >> 11) & 0x7FF
    con = duckdb.connect(str(DB_PATH), read_only=True)
    t0 = con.execute("SELECT t0_epoch_ms FROM meta").fetchone()[0]
    con.close()
    meta = {
        "t0EpochMs": int(t0),
        "endT": int(t[-1]),
        "size": SIZE,
        "keyframeIntervalMs": KEYFRAME_INTERVAL_MS,
        "palette": PALETTE,
        "expansions": [
            {"t": 0, "width": 1000, "height": 1000},
            {"t": int(t[np.argmax(x >= 1000)]), "width": 2000, "height": 1000},
            {"t": int(t[np.argmax(y >= 1000)]), "width": 2000, "height": 2000},
        ],
    }
    META_PATH.write_text(json.dumps(meta, indent=2))
    log("heatmap and meta written", start)


def build_stats(start: float) -> None:
    con = duckdb.connect(str(DB_PATH), read_only=True)
    heat = np.fromfile(HEATMAP_PATH, dtype=np.uint32)
    stats = compute_stats(con, heat)
    con.close()
    STATS_PATH.write_text(json.dumps(stats))
    log("stats written", start)


STEPS = {
    "db": build_db,
    "events": build_events,
    "keyframes": build_keyframes,
    "stats": build_stats,
}


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    steps = sys.argv[1:] or list(STEPS)
    start = time.time()
    for name in steps:
        STEPS[name](start)


if __name__ == "__main__":
    main()
