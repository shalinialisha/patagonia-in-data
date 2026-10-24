# Data notes

What each source is, its limits, and the exact attribution the posters must carry.
All raw responses are cached in `data/raw/` with their fetch time (`fetched_at`).

## Credit line (draft for every poster)

> Trails: © OpenStreetMap contributors (ODbL). Elevation: produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Weather: Open-Meteo.com (CC BY 4.0), generated using Copernicus Climate Change Service information [year]; ERA5 / ECMWF. Data fetched [date].

Only include the parts a poster actually uses. Open-Meteo asks for a link to https://open-meteo.com/ wherever its data is shown; in print, write the URL.

## OpenStreetMap (Overpass API)

- Endpoint: `https://overpass-api.de/api/interpreter` (POST, Overpass QL).
- One query per region (`pipeline/osm.py`): hiking route relations and every path/footway/track/steps/bridleway with geometry, plus named places (trailheads, tourism features, named lakes and glaciers, Av. San Martín).
- License: ODbL 1.0. Credit: "© OpenStreetMap contributors".
- Fetched 2026-10-24 (OSM data timestamps 06:20–06:24 UTC). See `decisions.md` for what was found per trail.

## Elevation: Open-Meteo Elevation API

- Endpoint: `https://api.open-meteo.com/v1/elevation?latitude=a,b&longitude=c,d`. Response: `{"elevation": [...]}` in whole metres.
- **Up to 100 coordinates per request.**
- Data: **Copernicus DEM 2021 release GLO-90, 90 m resolution.** A surface model: includes forest canopy and glacier ice, so beech forest can add false climbing; count gain only after smoothing / a threshold.
- Source docs: https://open-meteo.com/en/docs/elevation-api
- Copernicus DEM attribution (adapted/modified data): "Produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved." DOI for citation: https://doi.org/10.5270/ESA-c5d3d65
  - Wording from the ESA Copernicus DEM licence as reproduced by https://registry.opendata.aws/copernicus-dem/ and https://dataspace.copernicus.eu/node/1306 — re-check against the ESA licence PDF before the first print.

## Weather: Open-Meteo Historical Weather API

- Endpoint: `https://archive-api.open-meteo.com/v1/archive`.
- Daily variables used: `temperature_2m_max`, `temperature_2m_min`, `precipitation_sum`, `wind_speed_10m_max`, `wind_gusts_10m_max`, `wind_direction_10m_dominant`. Wind in km/h (also `ms`, `mph`, `kn`). `timezone` set explicitly per region.
- Datasets: ERA5 (0.25°, ~25 km), ERA5-Land (0.1°, ~11 km), ECMWF IFS (9 km, 2017+). Default `best_match` blends IFS HRES, ERA5 and ERA5-Land and the response does not say which was used.
- **We pin `models=era5` for all 10 years.** A probe (2025-01-01→07, El Chaltén trailhead) returned null `wind_speed_10m_max` and `wind_gusts_10m_max` for `era5_land` and full values for `era5`. ERA5's nearest grid point was (−49.25, −73.00), ~11 km from the trailhead.
- The probe returned a grid point ~8 km from the requested trailhead, and an `elevation` equal to the 90 m DEM value there. These are **regional climate patterns, not a forecast and not what a trail feels like**; reanalysis smooths out mountain gusts.
- Wind direction is circular: never take a plain mean/median of degrees.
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
