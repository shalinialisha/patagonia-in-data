# Pipeline summary

Generated 2026-10-24 by `python -m pipeline.cli compute`. Distances are one-way along OSM lines.
Gain: raw = every 25 m step; smoothed = 5-point (~100 m) moving average first; threshold = ignore wiggles under 5 m.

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

Trailheads in the same ERA5 grid cell share the same wind data; the Wind poster should show each cell once.

| Trailhead | Grid point (km away) | Days | Gust median / p90 / max km/h | Days gust ≥60 / ≥80 | Wind max median km/h | Temp max median °C | Temp min median °C | Wet days ≥1 mm | Mean dominant direction (steadiness) |
|---|---|---|---|---|---|---|---|---|---|
| El Chaltén, trailhead at the north end of Av. San Martín (same cell as laguna_torre_start) | -49.25, -73.0 (11.0) | 310 | 67.2 / 89.4 / 122.0 | 203 / 87 | 12.4 | 14.0 | 6.1 | 226 | 303.9° (0.964) |
| El Chaltén town (same cell as laguna_de_los_tres_start) | -49.25, -73.0 (11.8) | 310 | 67.2 / 89.4 / 122.0 | 203 / 87 | 12.4 | 13.9 | 6.0 | 226 | 303.9° (0.964) |
| Welcome Center | -51.0, -72.75 (8.8) | 310 | 55.1 / 80.6 / 97.9 | 131 / 32 | 11.7 | 15.9 | 7.5 | 216 | 283.4° (0.919) |
| Paine Grande | -51.0, -73.0 (10.4) | 310 | 62.8 / 87.1 / 110.5 | 177 / 58 | 10.8 | 15.0 | 7.7 | 245 | 289.5° (0.959) |
