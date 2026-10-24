# Decisions

Context, decision, alternatives, why. Newest first.

## Open questions

Awaiting confirmation (end of Phase 0, 2026-10-24):

1. **Laguna de los Tres: Capri branch or bypass?** OSM relation r4485261 has one loop: the shortest line passes Laguna Capri campsite; a 1.6 km unnamed way (w650838008) bypasses it.
2. **Laguna Torre: end at the lake viewpoint (8.73 km) or Mirador Maestri (10.67 km)?**
3. **Which "Mirador Grey"?** Two OSM nodes share the name: n336095935 (near Refugio Grey, 11.65 km) and n4777902422 (≈2.7 km further north, 14.33 km). The W Trek relation ends ~250 m from the first.
4. **Base of the Towers start:** Welcome Center (10.30 km, as requested) confirmed? The W Trek relation itself starts at Hotel Las Torres (8.78 km).
5. **Weather model:** pin one model (proposal: `era5_land`, ~11 km, 1950→) for a consistent 10-year series instead of `best_match`?
6. Each trail's OSM pieces (see Phase 0 log below).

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

### Requests made (5 total, all cached in `data/raw/`)

| # | API | What | Result |
|---|---|---|---|
| 1 | Overpass | El Chaltén box [-49.37, -73.10, -49.22, -72.86] | 676 ways, 219 nodes, 14 relations; 1.2 MB |
| 2 | Overpass | Torres del Paine box [-51.10, -73.30, -50.90, -72.80] | 381 ways, 73 nodes, 16 relations; 1.3 MB |
| 3 | Overpass | Perito Moreno box [-50.50, -73.08, -50.44, -72.98] | 119 ways, 14 nodes, 3 relations |
| 4 | Open-Meteo Elevation | 5 OSM points | `[401, 750, 723, 1170, 864]` m |
| 5 | Open-Meteo Archive | El Chaltén trailhead, 2017-01-01→2026-01-31, daily | 3318 days, 310 January days, nothing missing |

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
- Weather: grid point returned (−49.385, −72.835) is ~8 km from the trailhead. January medians 2017–2026: daily max wind 16.2 km/h, max gust 53.6 km/h (max 91.4). `best_match` doesn't report the model used → open question 5.
