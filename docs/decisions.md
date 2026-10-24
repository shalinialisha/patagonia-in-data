# Decisions

Context, decision, alternatives, why. Newest first.

## Open questions

None open. Phase 1 plan pending approval.

## 2026-10-24 — Phase 0: trail confirmation

Confirmed by you; OSM pieces recorded in `config/trails.yaml` (`osm:` blocks).

- **Laguna de los Tres:** relation r4485261 via Laguna Capri; the bypass way w650838008 is excluded.
- **Laguna Torre:** ends at the lake viewpoint (8.73 km). The Mirador Maestri extension (w674139281 + w650622039, ~1.94 km) is kept as a separate **optional, dashed** segment.
- **Grey:** ends at node 336095935 "Mirador Grey" near Refugio Grey (11.65 km). The northern n4777902422 is not used.
- **Base of the Towers:** starts at the Welcome Center (10.30 km).
- **Distances on posters:** print the OSM-measured one-way distance; the official figure and its source go in the credit notes. The APN table dates from Dec 2017 (noted in `data-notes.md`).
- **Weather model: `era5` for all 10 years.**
  - Context: `best_match` blends models and doesn't say which; you asked for one model, `era5_land` if it has gusts, else `era5`.
  - Check: one probe request (#6, `models=era5,era5_land`, 2025-01-01→07, El Chaltén trailhead). `era5_land` returned null for both `wind_speed_10m_max` and `wind_gusts_10m_max`; `era5` returned both.
  - Why: gusts matter most for the Wind poster, and only ERA5 gives them here.
  - Trade-off: ERA5 is the coarser grid (0.25°, ~25 km); nearest point (−49.25, −73.00) is ~11 km from the trailhead. The poster's "regional climate pattern" label covers this.
  - The Phase 0 `best_match` probe stays in `data/raw/` for reference only; Phase 1 fetches with `era5`.

## 2026-10-24 — Phase 0: setup, trail search, API checks

### Agreed before starting

- **Start/end points** per hike as in SPEC §1 (now recorded in `config/trails.yaml`). Perito Moreno is a map-only companion piece, no elevation profile.
- **Published distances** come from official park pages (APN for Los Glaciares, CONAF for Torres del Paine), cited in `docs/data-notes.md` with one-way vs round-trip stated.
- **Range poster:** one-way lines; round-trip figure labeled as such.
- **Dates:** weather = last 10 Januaries (2017–2026). Daylight uses placeholder January dates, marked as placeholders, until the itinerary is fixed. Deadline moved from Dec 15 to **Dec 8** (SPEC updated).
- **User-Agent:** `patagonia-in-data/0.1 (personal art project)`. No email; repo URL to be added later.
- **Credit line** includes OSM, Open-Meteo (CC BY 4.0), Copernicus DEM and ERA5/C3S with their exact wording (draft in `data-notes.md`).
- **Elevation gain:** smooth or threshold before counting (method chosen in Phase 1).
- **Wind poster** says "regional climate pattern, not a forecast".
- **Daylight:** handle all-night astronomical twilight; explicit UTC−3 time zones (`America/Argentina/Rio_Gallegos`, `America/Punta_Arenas`).
- **Print:** vector output (library to be proposed in Phase 2).
- **Dependencies:** `httpx`, `pyyaml`; dev `pytest` (approved).

### Overpass: one query per region, not per trail

- Context: trails may be unnamed, split into many ways, or only part of a bigger route.
- Decision: one bounding-box query per region (3 total) for all hiking relations, all footpaths and named places; search locally.
- Alternatives: one name query per trail (more requests, misses unnamed connectors).
- Why: fewer requests, and it exposes connectors and alternatives a name search would hide.

### Requests made (6 total, all cached in `data/raw/`)

| # | API | What | Result |
|---|---|---|---|
| 1 | Overpass | El Chaltén box [-49.37, -73.10, -49.22, -72.86] | 676 ways, 219 nodes, 14 relations; 1.2 MB |
| 2 | Overpass | Torres del Paine box [-51.10, -73.30, -50.90, -72.80] | 381 ways, 73 nodes, 16 relations; 1.3 MB |
| 3 | Overpass | Perito Moreno box [-50.50, -73.08, -50.44, -72.98] | 119 ways, 14 nodes, 3 relations |
| 4 | Open-Meteo Elevation | 5 OSM points | `[401, 750, 723, 1170, 864]` m |
| 5 | Open-Meteo Archive | El Chaltén trailhead, 2017-01-01→2026-01-31, daily | 3318 days, 310 January days, nothing missing |
| 6 | Open-Meteo Archive | Model probe `era5,era5_land`, 2025-01-01→07, wind max + gusts | era5: values; era5_land: all null |

### What OSM has, per trail (lengths are shortest path along the chosen ways, one-way, computed locally)

| Trail | OSM pieces | OSM one-way | Official one-way | Notes |
|---|---|---|---|---|
| Laguna de los Tres | relation r4485261 "Sendero Laguna de los Tres" (91 ways) | 11.10 km | 10 km (APN) | Starts at "Sendero Monte Fitz Roy" sign n11240129505 (north end of Av. San Martín); ends ~320 m from the centre of the lake (OSM name "Lago de los Tres"). One loop: Capri vs bypass w650838008. |
| Laguna Torre (lake) | relation r9051398 "Senda Laguna Torre" (26 ways) | 8.73 km | 10 km (APN) | Starts at "Laguna Torre Trailhead" n2031899561; ends 15 m from "Mirador Laguna Torre" n4753539121. |
| Laguna Torre (Maestri) | r9051398 + unnamed w674139281 + part of w650622039 "Camino al Mirador Maestri" | 10.67 km | 12 km (APN) | The Maestri way isn't joined to the relation; w674139281 connects them. |
| Base of the Towers | no hike relation; W Trek r2203617 stage "Las Torres a Chileno" + 14 unnamed paths | 10.30 km from Welcome Center n5201266721 | 9.4 km from Hotel Las Torres (CONAF section sum) | Ends at "Mirador Base Torres" n349097979. All pieces are path/footway/steps plus one short track. |
| French Valley | "Campamento Italiano a Paine Grande" + "Valle del Francés" + short connectors | 13.45 km | 12.9 km (CONAF section sum) | Start: Refugio Paine Grande n317917047; end: Mirador Británico n605044715. |
| Grey Glacier | "Campamento Grey a Paine Grande" (30 ways) + short connectors | 11.65 km to n336095935 | 11 km Paine Grande–Guardería Grey (CONAF) | Mirador Grey ambiguous (see open questions). |
| Perito Moreno | ~110 footway/steps/path ways; named "Paseo de la Costa / Inferior / del Bosque / Central" | n/a | n/a | Viewpoints: Primer/Segundo Balcón, Balcón Norte, Balcón Inferior, Miradores 1–3. |

OSM vs official differences are within about ±15%. The Torre one is the largest (OSM shorter by 1.3 km). Phase 1 resampling will tell us more; the official figures are rounded to whole km.

### Open-Meteo findings

- Elevation: 100 coordinates per request; Copernicus GLO-90 (90 m). At 25 m resampling, ~4 requests per trail.
- Weather: grid point returned (−49.385, −72.835) is ~8 km from the trailhead. January medians 2017–2026: daily max wind 16.2 km/h, max gust 53.6 km/h (max 91.4). `best_match` doesn't report the model used → resolved: pin `era5` (see trail confirmation above).
