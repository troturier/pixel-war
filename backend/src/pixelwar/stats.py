"""Precomputed statistics for the stats view (written once to stats.json)."""

import duckdb
import numpy as np

from .config import SIZE

BUCKET_MS = 5 * 60 * 1000
HOUR_MS = 60 * 60 * 1000

# Placements per user, as (label, lower bound inclusive, upper bound inclusive).
USER_BUCKETS = [
    ("1", 1, 1), ("2-5", 2, 5), ("6-10", 6, 10), ("11-25", 11, 25),
    ("26-50", 26, 50), ("51-100", 51, 100), ("101-250", 101, 250),
    ("251-500", 251, 500), ("501+", 501, None),
]


def rows(con: duckdb.DuckDBPyConnection, sql: str) -> list[dict]:
    cur = con.execute(sql)
    names = [d[0] for d in cur.description]
    return [dict(zip(names, r)) for r in cur.fetchall()]


def compute_stats(con: duckdb.DuckDBPyConnection, heat: np.ndarray) -> dict:
    summary = rows(con, """
        SELECT
            (SELECT count(*) FROM placements) AS placements,
            (SELECT count(*) FROM placements WHERE x2 IS NOT NULL) AS modRectangles,
            (SELECT max(t) FROM placements) AS durationMs,
            count(*) AS users,
            avg(n) AS meanPerUser,
            median(n) AS medianPerUser,
            max(n) AS maxPerUser,
            count(*) FILTER (WHERE n = 1) AS singlePixelUsers
        FROM users
    """)[0]
    summary["pixelChanges"] = int(heat.sum())
    summary["pixelsTouched"] = int((heat > 0).sum())
    summary["canvasPixels"] = SIZE * SIZE

    peak = rows(con, """
        SELECT t // 60000 * 60000 AS t, count(*) AS placements, count(DISTINCT user) AS users
        FROM placements GROUP BY 1 ORDER BY placements DESC LIMIT 1
    """)[0]
    summary["peakMinute"] = peak

    activity = rows(con, f"""
        WITH a AS (
            SELECT t // {BUCKET_MS} AS b, count(*) AS placements, count(DISTINCT user) AS users
            FROM placements GROUP BY b
        ), n AS (
            SELECT first_t // {BUCKET_MS} AS b, count(*) AS newUsers FROM users GROUP BY b
        )
        SELECT a.b * {BUCKET_MS} AS t, placements, users, coalesce(newUsers, 0) AS newUsers
        FROM a LEFT JOIN n USING (b) ORDER BY t
    """)

    colors = rows(con, """
        SELECT color, count(*) AS placements, count(DISTINCT user) AS users
        FROM placements GROUP BY color ORDER BY color
    """)
    color_hours = rows(con, f"""
        SELECT t // {HOUR_MS} * {HOUR_MS} AS t, color, count(*) AS placements
        FROM placements GROUP BY ALL ORDER BY t, color
    """)

    cases = " ".join(
        f"WHEN n BETWEEN {lo} AND {hi} THEN '{label}'" if hi else f"WHEN n >= {lo} THEN '{label}'"
        for label, lo, hi in USER_BUCKETS
    )
    hist = {r["bucket"]: r["users"] for r in rows(con, f"""
        SELECT CASE {cases} END AS bucket, count(*) AS users FROM users GROUP BY 1
    """)}
    user_hist = [{"bucket": label, "users": hist.get(label, 0)} for label, _, _ in USER_BUCKETS]

    # Users still placing pixels long after their first one.
    retention = rows(con, f"""
        SELECT (last_t - first_t) // {HOUR_MS} AS hours, count(*) AS users
        FROM users GROUP BY 1 ORDER BY 1
    """)

    top = np.argpartition(heat, -25)[-25:]
    top = top[np.argsort(heat[top])[::-1]]
    hot_pixels = [
        {"x": int(i % SIZE), "y": int(i // SIZE), "changes": int(heat[i])} for i in top
    ]

    return {
        "summary": summary,
        "bucketMs": BUCKET_MS,
        "activity": activity,
        "colors": colors,
        "colorHours": color_hours,
        "userHistogram": user_hist,
        "activeSpanHours": retention,
        "hotPixels": hot_pixels,
    }
