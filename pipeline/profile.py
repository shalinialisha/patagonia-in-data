"""Elevation-profile numbers: climbing, descending, highs and lows.

Elevation gain is fragile. The ground model has a 90 m grid and counts tree
tops and ice, and we sample it every 25 m, so tiny ups and downs that aren't
real get added up. We report three versions side by side and let a human
pick.
None of them goes on a poster (see docs/decisions.md): posters print the
start height, the high point and the net change, and the drawn profile
(from the smoothed line) shows the ups and downs.


- raw:       every rise between neighbouring samples counts
- smoothed:  first average each sample with its neighbours (a moving
             window), then count every rise
- threshold: only count a climb once it has risen `threshold_m` above the
             last low point (and the same for descents), so wiggles
             smaller than that are ignored
"""

from __future__ import annotations


def raw_gain_loss(heights: list[float]) -> tuple[float, float]:
    """Total meters climbed and descended, counting every step."""
    gain = sum(max(0.0, b - a) for a, b in zip(heights, heights[1:]))
    loss = sum(max(0.0, a - b) for a, b in zip(heights, heights[1:]))
    return gain, loss


def moving_average(values: list[float], window: int) -> list[float]:
    """Average each value with its neighbours; `window` is an odd count.

    Near the ends the window shrinks so the first and last values are kept.
    """
    if window < 1 or window % 2 == 0:
        raise ValueError("window must be a positive odd number")
    half = window // 2
    out = []
    for i in range(len(values)):
        k = min(half, i, len(values) - 1 - i)
        chunk = values[i - k : i + k + 1]
        out.append(sum(chunk) / len(chunk))
    return out


def threshold_gain_loss(heights: list[float], threshold_m: float) -> tuple[float, float]:
    """Meters climbed and descended, ignoring wiggles smaller than threshold_m.

    We keep an "anchor" height. When the trail has risen at least
    threshold_m above it, that rise counts as gain and the anchor moves up;
    the same for falls. Smaller moves just wait.
    """
    if not heights:
        return 0.0, 0.0
    gain = loss = 0.0
    anchor = heights[0]
    for h in heights[1:]:
        if h - anchor >= threshold_m:
            gain += h - anchor
            anchor = h
        elif anchor - h >= threshold_m:
            loss += anchor - h
            anchor = h
    return gain, loss


def profile_stats(
    heights: list[float], smooth_window: int, threshold_m: float
) -> dict[str, float]:
    """All the numbers the posters and the summary table need."""
    smoothed = moving_average(heights, smooth_window)
    raw_g, raw_l = raw_gain_loss(heights)
    sm_g, sm_l = raw_gain_loss(smoothed)
    th_g, th_l = threshold_gain_loss(heights, threshold_m)
    high = max(range(len(heights)), key=lambda i: heights[i])
    high_sm = max(range(len(smoothed)), key=lambda i: smoothed[i])
    return {
        "start_m": heights[0],
        "end_m": heights[-1],
        "min_m": min(heights),
        "max_m": heights[high],
        "max_index": high,  # which sample is the high point (first if tied)
        # The high point of the smoothed line posters draw; a few meters
        # lower than max_m, because averaging shaves off single peaks.
        "max_smoothed_m": round(smoothed[high_sm], 1),
        "max_smoothed_index": high_sm,
        "net_m": heights[-1] - heights[0],
        "gain_raw_m": round(raw_g, 1),
        "loss_raw_m": round(raw_l, 1),
        "gain_smoothed_m": round(sm_g, 1),
        "loss_smoothed_m": round(sm_l, 1),
        "gain_threshold_m": round(th_g, 1),
        "loss_threshold_m": round(th_l, 1),
    }
