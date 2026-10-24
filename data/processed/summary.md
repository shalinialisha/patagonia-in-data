# Pipeline summary

Generated 2026-10-24 by `python -m pipeline.cli compute`. Distances are one-way along OSM lines.
Gain: raw = every 25 m step; smoothed = 5-point (~100 m) moving average first; threshold = ignore wiggles under 5 m.

**Gain is for checking only, not for posters.** With a 90 m surface model (tree tops, ice) sampled every 25 m,
cumulative gain mostly measures how we count: the three methods differ by up to nearly 2× on the same line (Grey: 1036 vs 547 m).
Posters print start height, high point and net change, and draw the smoothed profile for the ups and downs.

| Trail | OSM km | Round trip km | Official km (from) | OSM vs official | Start m | End m | Min–max m | Net m | Gain raw / smoothed / threshold m | Official level m |
|---|---|---|---|---|---|---|---|---|---|---|
| Laguna de los Tres | 11.11 | 22.21 | 10 (trail start in El Chaltén) | +11% | 401 | 1170 | 401–1187 | +769 | 1266 / 976 / 1215 | 750 |
| Laguna Torre | 8.76 | 17.52 | 10 (trail start in El Chaltén) | -12% | 420 | 638 | 420–640 | +218 | 658 / 445 / 619 | 250 |
| Laguna Torre + Mirador Maestri (optional) | 10.67 | 21.33 | 12 (trail start in El Chaltén) | -11% | 420 | 818 | 420–830 | +398 | 934 / 645 / 885 | 300 |
| Base of the Towers | 10.30 | 20.61 | 9.4 (Hotel Las Torres (not the Welcome Center)) | +10% | 137 | 864 | 121–884 | +727 | 1441 / 1008 / 1417 |  |
| French Valley | 13.45 | 26.89 | 12.9 (Paine Grande) | +4% | 39 | 745 | 39–745 | +706 | 1376 / 914 / 1351 |  |
| Grey Glacier | 11.65 | 23.30 | 11 (Paine Grande, to Guardería Grey (not Mirador Grey)) | +6% | 39 | 77 | 39–274 | +38 | 1036 / 547 / 1001 |  |

Perito Moreno walkways: map-only, 106 walkway ways, 5.04 km of walkway in total.

## Warnings

None.

## Weather (January, ERA5, regional climate pattern — not a forecast)

Model estimates for a whole ~25 km grid cell, not measurements on the trail. Wind and rain are
the cell's, so trailheads in the same cell are one row. Days counted over Januaries 2017–2026.

| ERA5 cell | Trailheads (km to grid point) | Days | Days gust over 50 / ≥60 / ≥80 km/h | Gust median / p90 / max km/h | Wind max median km/h | Wet days ≥1 mm (cell) | Mean dominant direction (steadiness) |
|---|---|---|---|---|---|---|---|
| ERA5 mountain cell NW of El Chaltén (not the town) | El Chaltén, trailhead at the north end of Av. San Martín (11.0); El Chaltén town (11.8) | 310 | 252 / 203 / 87 | 67.2 / 89.4 / 122.0 | 12.4 | 226 | 303.9° (0.964) |
| ERA5 cell at -51.0,-72.75 | Welcome Center (8.8) | 310 | 194 / 131 / 32 | 55.1 / 80.6 / 97.9 | 11.7 | 216 | 283.4° (0.919) |
| ERA5 cell at -51.0,-73.0 | Paine Grande (10.4) | 310 | 230 / 177 / 58 | 62.8 / 87.1 / 110.5 | 10.8 | 245 | 289.5° (0.959) |

Temperature is adjusted to each trailhead's height, so it is listed per trailhead.

| Trailhead | ERA5 cell | Temp max median °C | Temp min median °C |
|---|---|---|---|
| El Chaltén, trailhead at the north end of Av. San Martín | ERA5 mountain cell NW of El Chaltén (not the town) | 14.0 | 6.1 |
| El Chaltén town | ERA5 mountain cell NW of El Chaltén (not the town) | 13.9 | 6.0 |
| Welcome Center | ERA5 cell at -51.0,-72.75 | 15.9 | 7.5 |
| Paine Grande | ERA5 cell at -51.0,-73.0 | 15.0 | 7.7 |
