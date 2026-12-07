"""Shared paths and constants."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DATA_DIR = Path(os.environ.get("PIXELWAR_DATA_DIR", ROOT / "data"))
RAW_DIR = DATA_DIR / "raw"
OUT_DIR = DATA_DIR / "processed"

DB_PATH = OUT_DIR / "pixelwar.duckdb"
EVENTS_T_PATH = OUT_DIR / "events_t.u32"  # ms since T0, sorted
EVENTS_P_PATH = OUT_DIR / "events_p.u32"  # x | y << 11 | color << 22
KEYFRAMES_PATH = OUT_DIR / "keyframes.u8"  # K frames of SIZE * SIZE palette indices
HEATMAP_PATH = OUT_DIR / "heatmap.u32"  # changes per pixel, SIZE * SIZE
META_PATH = OUT_DIR / "meta.json"
STATS_PATH = OUT_DIR / "stats.json"

# DuckDB takes 80 % of the RAM by default; above this limit it spills to disk instead.
DUCKDB_MEMORY_LIMIT = os.environ.get("PIXELWAR_MEMORY_LIMIT", "8GB")

SIZE = 2000
KEYFRAME_INTERVAL_MS = 10 * 60 * 1000

# Official r/place 2022 palette, in the order shown in the color picker.
PALETTE = [
    "#6D001A", "#BE0039", "#FF4500", "#FFA800", "#FFD635", "#FFF8B8",
    "#00A368", "#00CC78", "#7EED56", "#00756F", "#009EAA", "#00CCC0",
    "#2450A4", "#3690EA", "#51E9F4", "#493AC1", "#6A5CFF", "#94B3FF",
    "#811E9F", "#B44AC0", "#E4ABFF", "#DE107F", "#FF3881", "#FF99AA",
    "#6D482F", "#9C6926", "#FFB470", "#000000", "#515252", "#898D90",
    "#D4D7D9", "#FFFFFF",
]
WHITE = PALETTE.index("#FFFFFF")


def pack(x, y, color):
    return x | (y << 11) | (color << 22)


def unpack(p):
    return p & 0x7FF, (p >> 11) & 0x7FF, p >> 22
