# Data notes

What each source is, its limits, and the exact attribution the posters must carry.
All raw responses are cached in `data/raw/` with their fetch time (`fetched_at`).

## Credit line (draft for every poster)

> Trails: © OpenStreetMap contributors (ODbL). Elevation: produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Weather: Open-Meteo.com (CC BY 4.0), generated using Copernicus Climate Change Service information [year]; ERA5 / ECMWF. Data fetched [date].

Only include the parts a poster actually uses. Open-Meteo asks for a link to https://open-meteo.com/ wherever its data is shown; in print, write the URL.

The Perito Moreno companion uses OpenStreetMap only, credited as: "Walkways, viewpoints, lake and glacier outlines: © OpenStreetMap contributors (ODbL), openstreetmap.org/copyright."

The Daylight poster uses no outside data beyond the OSM coordinates of its three places, credited as: "Places: © OpenStreetMap contributors (ODbL), openstreetmap.org/copyright. Sun times: computed from each place's coordinates with astral 3.2 (Apache-2.0), no outside data."

The Wind poster's weather credit (resolves the `[year]` above): "Weather: Open-Meteo.com (CC BY 4.0), open-meteo.com, daily values summarized here; ERA5 reanalysis, Hersbach et al. (2023), doi.org/10.24381/cds.adbb2d47. Contains modified Copernicus Climate Change Service information 2026. Neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains." The year is the year the data was retrieved; the licence doesn't define it (see `decisions.md`, 2026-11-14).

## OpenStreetMap (Overpass API)

- Endpoint: `https://overpass-api.de/api/interpreter` (POST, Overpass QL).
- One query per region (`pipeline/osm.py`): hiking route relations and every path/footway/track/steps/bridleway with geometry, plus named places (trailheads, tourism features, named lakes and glaciers, Av. San Martín).
- License: ODbL 1.0. Credit: "© OpenStreetMap contributors".
- Fetched 2026-10-24 (OSM data timestamps 06:20–06:24 UTC). See `decisions.md` for what was found per trail.
- **Second query, Perito Moreno only** (`osm.build_surroundings_query`): every lake and glacier crossing the El Calafate search box, with outlines cut to the box (`out geom(box)`; points outside come back as null), plus named bays and straits as centre points. Fetched 2026-11-13 22:32 UTC (OSM data as of 22:31:27 UTC). The first try that day got HTTP 502: the public server was "at capacity" and asks clients to back off and retry.

## Elevation: Open-Meteo Elevation API

- Endpoint: `https://api.open-meteo.com/v1/elevation?latitude=a,b&longitude=c,d`. Response: `{"elevation": [...]}` in whole meters.
- **Up to 100 coordinates per request.**
- **Rate limit (observed 2026-10-24):** 8 full batches in ~10 s, then HTTP 429 Too Many Requests. The free tier appears to count points toward a per-minute limit. The pipeline now waits 10 s between batches (~600 points/min) and, on a 429, waits for `Retry-After` (or 65 s) before retrying, at most 3 times.
- Data: **Copernicus DEM 2021 release GLO-90, 90 m resolution.** A surface model: includes forest canopy and glacier ice, so beech forest can add false climbing; count gain only after smoothing / a threshold.
- Source docs: https://open-meteo.com/en/docs/elevation-api
- Copernicus DEM attribution (adapted/modified data): "Produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved." DOI for citation: https://doi.org/10.5270/ESA-c5d3d65
  - Wording from the ESA Copernicus DEM license as reproduced by https://registry.opendata.aws/copernicus-dem/ and https://dataspace.copernicus.eu/node/1306 — re-check against the ESA license PDF before the first print.

## Weather: Open-Meteo Historical Weather API

- Endpoint: `https://archive-api.open-meteo.com/v1/archive`.
- Daily variables used: `temperature_2m_max`, `temperature_2m_min`, `precipitation_sum`, `wind_speed_10m_max`, `wind_gusts_10m_max`, `wind_direction_10m_dominant`. Wind in km/h (also `ms`, `mph`, `kn`). `timezone` set explicitly per region.
- Datasets: ERA5 (0.25°, ~25 km), ERA5-Land (0.1°, ~11 km), ECMWF IFS (9 km, 2017+). Default `best_match` blends IFS HRES, ERA5 and ERA5-Land and the response does not say which was used.
- **We pin `models=era5` for all 10 years.** A probe (2025-01-01→07, El Chaltén trailhead) returned null `wind_speed_10m_max` and `wind_gusts_10m_max` for `era5_land` and full values for `era5`. ERA5's nearest grid point was (−49.25, −73.00), ~11 km from the trailhead.
- The probe returned a grid point ~8 km from the requested trailhead, and an `elevation` equal to the 90 m DEM value there. These are **regional climate patterns, not a forecast and not what a trail feels like**; reanalysis smooths out mountain gusts.
- Wind direction is circular: never take a plain mean/median of degrees. The pipeline uses a vector (circular) mean, a "steadiness" score (0..1) and a 16-point rose.
- **ERA5 grid cells (0.25°):** both El Chaltén trailheads fall in the same cell (−49.25, −73.00), centered ~11 km from town toward the Fitz Roy massif, so they share identical wind data. Torres del Paine: Welcome Center → (−51.00, −72.75); Paine Grande → (−51.00, −73.00).
- **Caveats seen in the numbers (Januaries 2017–2026):**
  - Median daily gust (55–67 km/h) is ~5× the median daily max sustained wind (11–12 km/h). That ratio is unusually high: ERA5 gusts are a model estimate, and sustained wind on a 25 km grid is probably understated in this terrain. Don't present either as measured wind at the trail.
  - El Chaltén's cell has 226 of 310 days with ≥1 mm of rain, which reflects the mountains more than the town.
  - ERA5 gusts here are higher than the Phase 0 `best_match` probe (median 67 vs 54 km/h at El Chaltén): different model, different grid.
- Source docs: https://open-meteo.com/en/docs/historical-weather-api
- Attribution: Open-Meteo data are CC BY 4.0 (https://open-meteo.com/en/licence), example credit "Weather data by Open-Meteo.com" with a link. Copernicus: "Generated using Copernicus Climate Change Service information [year]." ERA5 citation: Hersbach et al. (2023), ERA5 hourly data on single levels from 1940 to present, ECMWF, DOI 10.24381/cds.adbb2d47.

## Published trail distances

**On posters:** print the OSM-measured one-way distance. The official figure and its source go in the credit notes (e.g. "Official: 10 km one-way, APN brochure, info updated Dec 2017").

### Los Glaciares (Parques Nacionales Argentina)

Source: APN brochure "Los Glaciares National Park — North Zone", trail table
https://argentina.gob.ar/sites/default/files/2019/06/folleto_senderos_zona_norte_pnlg_ingles_2024.pdf
(Spanish edition: https://argentina.gob.ar/sites/default/files/2019/06/folleto_senderos_zona_norte_pnlg_espanol.pdf). **The figures date from 2017:** the footer says "Información actualizada: Diciembre 2017" even though the file is named 2024. Cite it as "APN, North Zone trail brochure (info updated Dec 2017)".

The table's columns are "Duration one way (hs)", "Level (m)", "Distance (km)". Distances run from the trail start (a separate row gives 2 km from the Visitor Center to the start of the trails), so they are **one-way**.

| Trail | Distance (one-way) | Duration one way | Level (m) |
|---|---|---|---|
| Fitz Roy → Laguna de los Tres | 10 km | 5 h | 750 |
| Torre → Laguna Torre | 10 km | 3:30 h | 250 |
| Torre → Maestri Viewpoint | 12 km | 4:30 h | 300 |

"Level (m)" isn't defined in the brochure; it reads like elevation difference, not cumulative gain.

### Torres del Paine (CONAF)

Source: https://www.conaf.cl/parques/parque-nacional-torres-del-paine/ (fetched 2026-10-24). CONAF lists one-way **sections**, not whole hikes; the hike totals below are **my sums of CONAF sections**, labeled as such.

| Section (CONAF wording) | Longitud | Duración |
|---|---|---|
| Hotel Las Torres–Refugio Chileno | 5 km | 2 h |
| Refugio Chileno–Guardería Torres | 3 km | 90 min |
| Guardería Torres–Mirador Base Torres | 1,4 km | 1 h |
| Paine Grande–Guardería Italiano | 7,5 km | 2,5 h |
| Guardería Italiano–Mirador Británico | 5,4 km | 3 h |
| Guardería Grey–Guardería Paine Grande | 11 km | 3 h 30 min |

- Base of the Towers: Hotel Las Torres → Mirador = 9.4 km one-way (sum). CONAF gives no figure for Welcome Center → Hotel Las Torres.
- French Valley: Paine Grande → Mirador Británico = 12.9 km one-way (sum).
- Grey: Paine Grande ↔ Guardería Grey = 11 km one-way. CONAF gives no figure to Mirador Grey itself.

## Daylight

- Computed locally with `astral` 3.2 (no network). Sunrise/sunset use astral's standard refraction-corrected horizon; twilight uses the sun's geometric height (−6°, −12°, −18°).
- Each day's dusk is the first one after that day's solar noon, even after midnight; dawn is the last before solar noon. Times are found by bisection on the sun's height between solar noon and solar midnight, because astral files events by calendar date and loses dusks that fall right at midnight.
- Placeholder dates: every day of January 2027, flagged `placeholder_dates: true` in `daylight.json`.
- Nights where astronomical twilight lasts all night (January 2027): El Chaltén after Jan 1–3; Torres del Paine after Jan 1–14; El Calafate after Jan 1–11.
- **Each day on a 24-hour clock** (`clock` in `daylight.json`, for the Daylight poster): the pieces of one calendar day, midnight to midnight, with the sun's state in each. The first hours after midnight belong to the previous evening's twilight or night, so 31 December 2026 is computed too, for 1 January's first hours.
