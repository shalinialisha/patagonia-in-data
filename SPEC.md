# Patagonia in Data — spec

## 1. What we're building

Generative posters of the hikes on my January 2027 Patagonia trip, made from open data **before** I go. After the trip, I add my own GPS tracks and turn the series into a portfolio piece.

This is a fun creative-coding project and a warm-up for creative technologist work. I want to learn the drawing side properly (p5.js and SVG), not just get pictures.

### Hikes (my trip isn't final; keep this list in `config/trails.yaml` so I can change it)

- El Chaltén (Argentina): Laguna de los Tres (Fitz Roy): town trailhead at the north end of Av. San Martín → Laguna de los Tres; Laguna Torre: town → Laguna Torre / Mirador Maestri if mapped
- Torres del Paine (Chile): Base of the Towers: Welcome Center → Mirador Las Torres; French Valley: Paine Grande → Mirador Británico; Grey Glacier: Paine Grande → Mirador Grey (the viewpoint, not Refugio Grey)
- El Calafate: Perito Moreno Glacier walkways: map-only companion piece, no elevation profile

Trip window: roughly mid-December 2026 to mid-January 2027; the Patagonia hikes are in January 2027. **Before-trip posters done by Dec 8.**

### Principles

1. **Real data, honestly labeled.** Every poster has a small, legible credit line: data sources, dates, and the exact attribution each source asks for (OpenStreetMap, Open-Meteo CC BY 4.0, Copernicus DEM, ERA5 / Copernicus Climate Change Service; wording in `docs/data-notes.md`). Don't fake a trail line or invent a number to make something prettier. If a trail isn't in OpenStreetMap the way we expect, tell me.
2. **Print first.** Posters are designed at real print size (16 × 20 in for the whole series; the Perito Moreno companion is 11 × 14 in) and exported as vector (SVG/PDF) for print; a 300 dpi PNG only as a fallback or preview and exported as print-ready files; the screen is a preview.
3. **Reproducible.** One command fetches the data (cached locally, with fetch dates) and one renders every poster.
4. **Readable code for a learner.** Small sketches, commented in plain English, so I can change them myself.

## 2. Data (all free; confirm details in Phase 0)

| Layer | Source | Notes |
|---|---|---|
| Trail lines | OpenStreetMap via the Overpass API (`https://overpass-api.de/api/interpreter`) | Trails may be split into many ways or grouped into route relations. Find each trail by name in Phase 0 and show me what was found before using it. Follow the Overpass usage policy: few, cached queries. License: ODbL, credit "© OpenStreetMap contributors". The Perito Moreno companion also uses OSM viewpoints and one extra query for the lake shore and glacier outlines around the walkways (approved 2026-11-13). |
| Elevation | Open-Meteo Elevation API (`https://api.open-meteo.com/v1/elevation`) | Copernicus DEM GLO-90 (90 m grid, a surface model: includes forest canopy and ice); up to 100 coordinates per request (verified Phase 0). Resample each trail to evenly spaced points (e.g., every 25 m) first, then smooth or apply a threshold before counting elevation gain. Alternative if it's too coarse: Copernicus 30 m tiles; ask before switching. |
| Daylight | Computed from latitude, longitude and date | Use a small astronomy library (propose one; ask before adding). Sunrise, sunset, civil twilight for every trip day at each location. Both regions are UTC−3 all year; use explicit time zones. Near 49–51°S in early January astronomical twilight can last all night (on some nights, depending on latitude and date; computed per night); handle "never ends" explicitly. Until the itinerary is fixed, use placeholder January dates clearly marked as placeholders. |
| Weather | Open-Meteo Historical Weather API (`https://archive-api.open-meteo.com/v1/archive`) | Past Januaries (e.g., the last 10) at each trailhead: daily wind speed and gusts, temperature, precipitation. Verify parameters and attribution in Phase 0. Reanalysis on a grid several km wide: the posters must say "regional climate pattern, not a forecast". |
| My tracks (after trip) | GPX files I export from my phone | Kept in `data/gpx/`, never committed if they reveal where I stayed; ask me. |

## 3. Posters (v1 set; I'll pick and refine)

1. **Range:** every hike's elevation profile stacked top to bottom like a mountain range, same horizontal scale (km) so lengths compare. Lines are one-way (start → end); name, distance and elevation gain beside each, with the round-trip distance labeled as such.
2. **Line:** each trail drawn as a single line from above, from OSM, with elevation shown by line weight or color.
3. **Daylight:** one ring per trip day: the night portion vs. daylight (these latitudes get very long January days), sunrise and sunset marked. With real dates, each place's dial shows only my days there (decided 2026-12-11); until then, all of January, marked as placeholders.
4. **Wind:** a poster per region showing how windy past Januaries were at the trailheads.
5. **Du Bois edition:** one of the above in the W.E.B. Du Bois 1900 palette (crimson, gold, black, tan on cream), tying to my dubois-charts project. Built as a variant of Range (`?colors=dubois`, exported as `range_dubois`), with the palette copied from dubois-charts (see `docs/decisions.md`, 2026-11-14).

After the trip: overlay my GPS tracks on the planned lines (where I went vs. the map), my pace on the elevation profiles, and dated notes.

## 4. Architecture

```
patagonia-in-data/
├── SPEC.md
├── config/trails.yaml         # names, OSM search terms, trailhead coords, region
├── pipeline/                  # Python: fetch, clean, compute → JSON
│   ├── osm.py
│   ├── elevation.py
│   ├── daylight.py
│   ├── weather.py
│   ├── gpx.py                 # my recordings lined up with the planned lines
│   └── cli.py                 # fetch | compute | all | tracks | gpx-check
├── data/
│   ├── raw/                   # cached API responses with fetch dates (gitignored)
│   ├── gpx/                   # my recordings (gitignored)
│   └── processed/             # JSON the sketches read (committed, small); tracks/ after the trip
├── sketches/                  # p5.js, one folder per poster
│   ├── range/
│   ├── line/
│   ├── perito_moreno/         # 11 x 14 in companion: walkways, map only
│   ├── daylight/
│   └── wind/
├── export/                    # print files (gitignored)
├── portfolio/                 # the portfolio page and its web-size poster images
├── tests/
└── docs/
    ├── decisions.md
    ├── data-notes.md          # what each source is, its limits, attribution text
    └── recording.md           # what a recording needs; the dry run; after the trip
```

Stack: Python 3.12 with `uv` (`httpx`, `pyyaml`; dev: `pytest`; propose the rest and ask). Drawing: p5.js loaded from a CDN, run with a local server. For print, export SVG where possible (propose how; ask before adding a library) or a high-resolution PNG at 300 dpi. **Ask before adding any dependency.**

## 5. Phases

**Phase 0 — Setup and find the trails.** Skeleton, `uv` project, `config/trails.yaml`. Make careful Overpass queries for each trail by name near its trailhead and show me what came back: names, OSM ids, total length vs. the published distance. One elevation call and one weather call to confirm the APIs. Log everything in `decisions.md`. **Stop: I confirm each trail.**

**Phase 1 — Pipeline.** Fetch (cached), stitch each trail into one ordered line, resample, add elevation, compute distance and elevation gain, daylight for my trip dates, weather summaries. Tests run offline from saved responses. *Done when* `data/processed/` holds clean JSON for every trail and a summary table I can check against published trail stats.

**Phase 2 — First poster (Range).** A p5.js sketch at print size, exported, with the credit line. Show me a PNG. Then iterate with me on type, color and spacing.

**Phase 3 — The rest of the set.** Line, Daylight, Wind and the Du Bois edition, sharing one small style module (fonts, palette, credit line). *Done when* all print files are in `export/` by Dec 8.

**Phase 4a — Before the trip.** GPX pipeline with offline tests (`cli tracks`), a recording dry run with the app I'll use (`cli gpx-check`, `docs/recording.md`), and a draft portfolio page with the posters and the process (`portfolio/`).

**Phase 4b — After the trip.** Import my GPX, overlay tracks, Daylight with my real days, and finish the portfolio page.

## 6. How we work together

- **Start of each session:** read SPEC.md and `docs/decisions.md`; summarize; propose the plan for the phase; wait for my OK.
- **Small steps.** Test after each change; commit at each green checkpoint. Never push unless I explicitly say so.
- **Be polite to free APIs:** cache everything, few requests, User-Agent `patagonia-in-data/0.1 (personal art project; https://github.com/shalinialisha/patagonia-in-data)` (no email).
- **Show the picture.** Render a PNG and show me before calling any visual step done.
- **Never invent data.** No made-up trail lines, distances, elevations or weather.
- **Teach as you go.** Explain the p5.js and drawing ideas (coordinate systems, scales, map projection for small areas, resampling, print resolution) so I can make the next poster myself. Leave one small, clearly marked tweak in each sketch for me to try.
