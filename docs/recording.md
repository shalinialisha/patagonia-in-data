# Recording my hikes

What the posters need from each recording, a dry run to test the app before the trip, and what to do with the files afterwards. The code is `pipeline/gpx.py`.

## What a recording needs

| Need | Why | If it's missing |
|---|---|---|
| A recorded track: GPX `<trkpt>` points, exported as `.gpx` | A "route" download from a hiking app is a plan with no times, not where I went. FIT and TCX files aren't read. | Nothing to draw. |
| A time on every point | Pace, stops and dates all come from the times. | No pace, stops or dates. |
| A point at least every 25 m (median) | The trails are sampled every 25 m; coarser tracks look jagged next to them. | The line looks jagged. |
| No gaps while moving | A gap means the app stopped recording while I walked (often when the screen locks). | A straight line across the gap, and that km's pace is off. |
| Elevation from the phone | Nice to have: posters take heights from the DEM, and the phone's are only compared with it. | Only that comparison is lost. |

## Dry run, before the trip

1. Pick the app I'll use in Patagonia.
2. Record a 20–30 minute walk the way I'll record on the trail: start it, lock the screen, phone in a pocket or bag, stand still for at least 2 minutes once, then stop the recording. If the phone will be in airplane mode on the trail, put it in airplane mode for the test too.
3. Export the walk as GPX and save it as `data/gpx/dry-run.gpx`. Git ignores `data/gpx/`.
4. Run `uv run python -m pipeline.cli gpx-check data/gpx/dry-run.gpx`. It prints no coordinates, so the output is safe to paste into a chat.
5. Fix anything marked `!` or `✗` (table below) and record again.

| The check says | Meaning | Try |
|---|---|---|
| ✗ no recorded track | The file is a route or waypoints. | Export the recorded activity, not the route. |
| ✗ points have no time | The export dropped the times. | Look for another export option in the app. |
| ! a point only every N m | The app records sparsely. | A higher recording rate, or turn off battery saving for the app. |
| ! gaps while moving | The app stopped while I walked. | Allow location access at all times, turn off battery saving for the app. |
| ! jumps over 50 m faster than 20 km/h | GPS glitches, or a ride. | A few are fine. |
| ! points have no elevation | Fine for the posters. | Nothing needed. |

## On the trail

- One recording per hike. Start at or before the trailhead and stop when I'm back: the walk between where I slept and the trailhead is cut off (below). If I do two trails in one loop (Laguna de los Tres and Laguna Torre, say), one recording can be named under both.
- Pause only when standing still. A pause while walking leaves a gap.
- Keep the exports: the Perito Moreno walkways aren't drawn from tracks yet, but the recording may be useful later.

## After the trip

1. Copy each export into `data/gpx/` as `YYYY-MM-DD_<trail id>.gpx` (trail ids are in `config/trails.yaml`).
2. Under that trail in `config/trails.yaml`, add `gpx: YYYY-MM-DD_<trail id>.gpx`.
3. Run `uv run python -m pipeline.cli compute` (if `data/processed/` isn't current), then `uv run python -m pipeline.cli tracks`. It writes `data/processed/tracks/<trail id>.json` and prints one line per trail.
4. Privacy: only the stretch from the first to the last point within 50 m of the planned line is kept, so town streets and lodging stay out of processed data. GPX files are never committed, and the track files only after you OK it.

## What a track file holds

| Field | What it is |
|---|---|
| `date`, `start_local`, `end_local` | In the region's time zone (UTC−3). |
| `out_km`, `back_km`, `farthest_m`, `reached` | How far along the planned line I went and came back, and which ends (the trail's, Mirador Maestri's) I reached, within 50 m. |
| `off_line_m` | How far from the mapped line I was: median, 90th percentile, max. |
| `elapsed_s`, `moving_s`, `stops` | Moving time leaves out stops: 2 minutes or more within 25 m of one spot. |
| `pace.out`, `pace.back` | Minutes per km for each km of the planned line, so they line up with the Range profiles. A last piece under 500 m joins the km before it. |
| `phone_vs_dem_m` | The phone's elevation minus the DEM line: median and median absolute difference. |
| `points` | The track every ~10 m: lat, lon, seconds since start, meters along the line, meters off it, phone elevation. |
