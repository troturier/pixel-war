"""Canvas reconstruction from keyframes and the sorted event log."""

import numpy as np

from .config import (
    EVENTS_P_PATH,
    EVENTS_T_PATH,
    KEYFRAME_INTERVAL_MS,
    KEYFRAMES_PATH,
    SIZE,
)


def apply_events(canvas: np.ndarray, packed: np.ndarray) -> None:
    """Apply packed events in order to a flat canvas, last write winning per pixel."""
    if len(packed) == 0:
        return
    pix = (packed & 0x7FF) + ((packed >> 11) & 0x7FF) * SIZE
    # NumPy does not guarantee which duplicate wins in a fancy assignment, so keep
    # only the last event of each pixel explicitly.
    _, first_in_reversed = np.unique(pix[::-1], return_index=True)
    last = len(pix) - 1 - first_in_reversed
    canvas[pix[last]] = (packed[last] >> 22).astype(np.uint8)


class CanvasStore:
    """Read-only access to the preprocessed timelapse files (memory-mapped)."""

    def __init__(self) -> None:
        self.t = np.memmap(EVENTS_T_PATH, dtype=np.uint32, mode="r")
        self.p = np.memmap(EVENTS_P_PATH, dtype=np.uint32, mode="r")
        frames = np.memmap(KEYFRAMES_PATH, dtype=np.uint8, mode="r")
        self.keyframes = frames.reshape(-1, SIZE * SIZE)

    @property
    def end_t(self) -> int:
        return int(self.t[-1])

    def state_at(self, t: int) -> np.ndarray:
        """Canvas after every event strictly before t, as a flat uint8 array."""
        t = max(0, t)
        k = min(t // KEYFRAME_INTERVAL_MS, len(self.keyframes) - 1)
        canvas = np.array(self.keyframes[k])
        lo = np.searchsorted(self.t, k * KEYFRAME_INTERVAL_MS, side="left")
        hi = np.searchsorted(self.t, t, side="left")
        apply_events(canvas, np.asarray(self.p[lo:hi]))
        return canvas

    def events_between(self, start: int, end: int) -> tuple[np.ndarray, np.ndarray]:
        """Events with start <= t < end, as (times, packed) arrays."""
        lo = np.searchsorted(self.t, start, side="left")
        hi = np.searchsorted(self.t, end, side="left")
        return np.asarray(self.t[lo:hi]), np.asarray(self.p[lo:hi])
