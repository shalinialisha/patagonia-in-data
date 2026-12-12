# Decisions

Context, decision, alternatives, why. Newest first.

## Open questions

- **Du Bois edition:** lettering it in capitals with a centered title, as Du Bois's plates are, is dropped for now at your request (2026-11-14). The draft keeps the series' Plex type and left-aligned header.
- **Daylight with real dates:** waits for the itinerary. Layout chosen (2026-12-11): only my days in each place, one ring per day, as SPEC §3 says. Until then the poster keeps its marked placeholder January.
- **Recording dry run:** waits for a test walk with the app you'll use on the trail (`docs/recording.md`).

## 2026-12-11 — Published on GitHub

- **Repository:** [github.com/shalinialisha/patagonia-in-data](https://github.com/shalinialisha/patagonia-in-data), public; GitHub Pages is free only for public repositories.
- **Merged** `phase-3` and `phase-4` into `main` (your answer, 2026-12-11), so `main` has every poster and the portfolio page. Only `main` is pushed; the phase branches stay on this Mac.
- **Site:** GitHub Pages from `main`, `/` (root), at [shalinialisha.github.io/patagonia-in-data](https://shalinialisha.github.io/patagonia-in-data/). The whole repository is the site because the portfolio page loads fonts from `sketches/shared/` and the sketches load `data/processed/`. A front page (`index.html`) forwards to `portfolio/`, and `.nojekyll` skips GitHub's Jekyll step, since the site is plain files.
- **Commits** are attributed to your GitHub account through its no-reply address (`123770923+shalinialisha@users.noreply.github.com`), so no personal email appears. The history was rewritten once before the first push so every commit carries it. It's also set in this repository's git config for future commits.
- **User-Agent** now names the repository, as SPEC §6 planned.
- **Not published:** `data/raw/` (API caches), `data/gpx/` (recordings) and `export/` (print files) are gitignored.

## 2026-12-11 — Phase 4a: plan, GPX pipeline, recording check, portfolio page

### Agreed before starting

- Phase 4 needs tracks from the trip, so Phase 4a is the part that can be done before leaving: a GPX pipeline with offline tests, a recording dry run with a checklist, and a draft portfolio page in this repo. Your answers on 2026-12-11: GPX pipeline, dry run and Daylight dates yes; merge not ticked; no dates yet; Daylight "only my days"; portfolio page now, in this repo.
- Branch `phase-4`, from `phase-3`.

### GPX pipeline: `pipeline/gpx.py`, `cli tracks`, `cli gpx-check`

- **Reading:** Python's built-in XML parser, so no new dependency. GPX 1.0 and 1.1; times converted to UTC; each `<trkseg>` kept as a segment number.
- **Privacy clip:** keep the stretch from the first to the last point within 50 m of the planned line (`CORRIDOR_M`, the same 50 m the OSM line's ends must snap within). The walk between lodging and the trailhead is cut before anything is written.
  - Alternative: cut at 50 m around the trail's two ends. Rejected: a hike that joins the trail in the middle (from Campamento Italiano, say) would lose everything before the far end.
- **Matching:** the closest spot on the planned line, on a flat local map (the Line poster's projection), searched in order from the previous match.
  - Found by the switchback test: "closest spot within a window" crept onto the next leg near a turn and ended 45 m too far along (235 m for a walker at 190 m).
  - Now a spot pays one meter of score for every meter it lies along the line beyond 3 × the straight step between fixes.
  - Alternative: a full map-matching model (hidden Markov). More than these trails need.
- **Stops:** 2 minutes or more within 25 m of one spot (`STOP_MIN_S` is the marked tweak). Moving time is elapsed time minus stops. A stop includes the last ~25 m walked into it (about 20 s at walking pace).
- **Pace:** minutes per km for each km of the planned line, out and back separately, so it lines up with the Range profiles. A km with under 250 m covered gets no pace. A last piece under 500 m joins the km before it (Laguna de los Tres: 10–11.1 km), so no thin sliver ends up with a noisy pace.
- **Distance:** `out_km` and `back_km` measure how far along the line I went, not the sum of GPS steps.
  - Checked on a throwaway synthetic walk along Laguna de los Tres: 1 s fixes with 4 m random error in each direction, out and back with a 30 min stop. It was never saved.
  - Adding up steps gave 149–173 km for a 22.2 km walk. Counting along-line progress in 10 m steps still gave 39 km. Out and back along the line gave 11.1 + 11.1.
  - In the same run, 24,009 points matched in 0.5 s, and pace came out at 16.3–17.0 min/km for a true 16.7.
- **Jumps** in `gpx-check` are steps over 50 m faster than 20 km/h. The first version counted every step over 20 km/h, and 1 s GPS wobble alone made 15,010 of them on the synthetic walk.
- **Extensions** (Mirador Maestri) join the line after the trail's end, as on the Range km axis; `reached` says which ends I got to.
- **Output:** `data/processed/tracks/<trail>.json`, points thinned to every ~10 m (270 KB for the synthetic 6 h 40 min walk). GPX files stay in gitignored `data/gpx/`, and track files get committed only after you OK it.
- **`gpx-check` prints no coordinates:** a test walk usually starts at home, and the output may be pasted into a chat.
- **Tests:** 10 new, offline, on made-up lines (straight and zigzag) and walks; 49 pass.

### Portfolio page draft: `portfolio/index.html`

- **Where:** in this repo, as you chose. It's a static page with no JavaScript, set in the posters' paper, ink and IBM Plex (the sketches' self-hosted fonts). Serve the repo root (`python -m http.server`) and open `/portfolio/`. Moving it to shalinialisha.github.io later means copying the folder plus `sketches/shared/fonts.css` and its font files.
- **Images:** `scripts/portfolio_images.sh` turns the 300 dpi PNG previews in `export/` (rendered from the PDFs) into 1600 px wide sRGB JPEGs with macOS's `sips`, so no new tool or dependency. Six posters, 2.1 MB in all, committed because `export/` is gitignored.
- **Text:** first person. Every number comes from the posters, `summary.md` or this log: Grey's 1,036 vs 547 m of gain, park distances up to 12% off, 252 of 310 gusty days. Credits use the posters' exact wording, with links where Open-Meteo asks for one.
- **Marked tweak:** `--columns`, posters per row.
- **Checked:** rendered in headless Chrome at 1280 px (three per row) and 540 px (one per row). Plex loads and nothing overflows. At 400 px, headless Chrome laid out wider than its window, so that width wasn't checked.
- **Left for after the trip:** the "After the trip" section says what will come. It has no placeholder images.

## 2026-11-14 — Round 2 approved

- **Decision (yours, "yes to all"):** Wind's wide day boxes, and the darker glacier ice with the glacier's name in the darker blue, stay as drawn. With the Daylight test print settled, every Phase 3 poster (Range, Line, Perito Moreno, Daylight, Wind, Du Bois edition) has an approved draft.
- **Check:** every sketch and variant re-exported (`./scripts/export.sh <sketch> all`). All ten SVGs are byte-identical to the files already in `export/`, so the print files are current. Every PDF is one page with Plex embedded as TrueType.

## 2026-11-14 — Daylight test print approved; glacier ice darker

- **Decision (yours):** on the printed test sheet (`export/daylight_testprint.pdf`), daylight (gold `#f8e1aa`) and civil twilight (`#b7d3f6`) stay apart, so Daylight's colors stay as drawn.
- **Decision (yours):** the glacier ice on Perito Moreno should be a bit darker. `#e1e8ec` → `#d4dbdf`: same hue and chroma, OKLab lightness 0.927 → 0.887. The paper is 0.950, so the step from paper to ice grows from 0.023 to 0.063.
- **What followed (mine):** on the darker ice, the glacier's name in the lake labels' blue (`#327fde`, 11 pt italic) would drop from 3.24:1 to 2.87:1. So the glacier's name alone moves one step darker on the same blue ramp: `#1859a7`, 4.96:1 on the ice. The lake's name stays `#327fde` (3.47:1 on paper).
- **Alternatives:** a smaller step (`#d7dee2`, L 0.897, which would leave the old label blue at 2.95:1); both water names in the darker blue (changes a label that was fine on paper).
- **Checks:** the map stays at 1:7,500; PDF one page, Plex embedded as TrueType.

## 2026-11-14 — Round 2: Wind, Daylight test print, Perito Moreno

### Wind: the empty strip beside each grid

- **Context:** each grid was 10 squares of 0.22 in, about 2.5 in of a 4.1 in column, which left an empty strip beside every grid (your note).
- **Decision:** a day is now a box as wide as the column allows (0.38 in) and as tall as before (0.22 in), so each grid fills its column and the poster's height doesn't change. Years are written in full ("2017"), and a caption under each grid's counts says what they count ("days over 50 km/h in each January"). The rose sits at the column's left, under the grid, with its numbers to its right. The comments and key say "boxes", not "squares".
- **Alternatives:** 0.38 in squares (each grid would be 31 × 0.38 ≈ 11.8 in tall, more than the page has); squares centered in the column (two narrower strips instead of one); the rose in the strip (1.3 in is too narrow for a readable rose).
- **Why:** the data fills the space instead of a decoration, and a column of boxes still reads as one January.

### Daylight: a Letter test print

- **Decision:** `./scripts/export.sh daylight testprint` → `export/daylight_testprint.pdf`: US Letter, one page, El Chaltén's dial at exactly its poster size (5.56 in across), the five colors' key, a 1 in bar to confirm it printed at 100%, and the credit line. It's for checking on paper that daylight (gold `#f8e1aa`) and civil twilight (pale blue `#b7d3f6`) stay apart.
- **How the size stays exact:** the sheet runs the poster's own dial-size calculation rather than a copied number. A new `posterHeaderBottom()` in `sketches/shared/style.js` says where the poster's subtitle ends without drawing it, and `posterHeader()` now uses the same two constants. Every poster re-exported after the change has a byte-identical SVG (Range, Range Du Bois, Line, Perito Moreno, Daylight, Wind).
- **Alternatives:** the whole poster tiled on Letter pages (many pages for one question); a crop of the poster PDF (would need a new tool).
- **Why:** the same kind of sheet as the Line test print you already used.

### Perito Moreno: the Paseo Central label

- **Correction:** I said its pointer ended where Paseo Central meets the path from Segundo Balcón. Checked against the data, that diagonal from Segundo Balcón *is* Paseo Central: OSM way 41821342 runs from near Balcón norte, past Segundo Balcón, down to a junction with stairs. The pointer was on the right path, but at its very end, which is a junction.
- **Decision:** the leader now touches the path 80% of the way along, in the middle of that diagonal, and ends in a small dot on the line. Viewpoint labels are unchanged.

### Perito Moreno: glacier ice

- **Decision:** the glacier is shaded a pale, cool gray (`#e1e8ec`). The two OSM ways that are both glacier and lake edge (the ice front, ways 395905358 and 818153220) are cut to the frame, joined into one line, and closed along the frame's edge on the side away from the walkways. New key row "glacier ice"; the second footnote says the ice beyond the front is shaded.
- **Guard:** this only works while no other edge of the glacier enters the frame. The sketch checks that the glacier-only outlines (ways 818625564, 818625565, 1394565418) all stay outside it, and stops the export if one doesn't, or if the front doesn't join into one line ending on the frame's edge.
- **Alternatives:** fill the glacier's full OSM outline (one more Overpass request and ring assembly, for the same shape inside this frame); hatching (busier, and it would compete with the step ticks).
- **Footnote length:** the longer note first pushed the frame below the height 1:7,500 needs, so the map dropped to 1:10,000 and labels collided. I shortened the note (it no longer says "not a survey"; it still says the front is where mappers last drew it), and the map is back at 1:7,500.

## 2026-11-14 — Line test print: Grey approved

- **Decision (yours):** Grey Glacier holds up on the printed test page (`export/line_testprint.pdf`), so the color scale's light end stays `#b7d3f6`. The fallback `#9ec5f4` isn't needed, and nothing changes in the Line poster.
- **Also settled by this:** the Perito Moreno shore and ice-front blue (the ramp's 300 m stop) and Daylight's four blues (fixed values copied from the ramp) stay as they are.

## 2026-11-14 — Du Bois edition, first draft

### Agreed before starting

- From the Phase 3 plan (2026-10-24): Range as the base, palette values taken from `~/Desktop/projects/dubois-charts` (read only; nothing there was changed), with the source file noted here. You said "keep going" after the Wind draft, so I took Wind as approved and moved on.

### Where the colors came from (dubois-charts, read only)

- **Paper `#ded7c9`:** `dubois_charts/charts/_common.py`, `COLOR_CREAM`, the cream every dubois-charts chart is drawn on. Its measured Plate 51 paper is `#d9d2c6` (`colors.py`, `DUBOIS_VERIFIED_PLATE51`), which the charts render as `#ded7c9`.
- **Ink `#1d1d1d`:** `dubois_charts/colors.py`, `DUBOIS_VERIFIED_PLATE51["black"]`, measured from a scan of Plate 51.
- **Crimson `#DC143C`, gold `#D4AF37`, tan `#D2B48C`:** `dubois_charts/colors.py`, `DUBOIS_PRIMARY`. That file says these are "in the spirit of Du Bois", not measured from a plate, so the poster says "in the colors of" his data portraits rather than claiming exact plate colors.
- **Muted text `#595753` and grid lines `#c0baae` are mine,** mixed from the ink and the paper in OKLab, because the series' grays nearly vanish on the darker cream (muted text would drop to 3.9:1; the new one is 5.0:1).
- They live in `DUBOIS` in `sketches/shared/style.js`, with the same notes.

### Drawing

- **A Range variant, not a new sketch:** `index.html?colors=dubois`, exported with `./scripts/export.sh range dubois` as `export/range_dubois.*`. Same layout, rows, scales and footnotes as Range at 16 × 20; only the colors change, plus one sentence in the subtitle naming the edition.
- **Fills by depth, like the tints:** each region's front row crimson, the row behind it gold, the next tan (Laguna de los Tres crimson, Laguna Torre gold, its Maestri extension tan; Base of the Towers crimson, French Valley gold, Grey tan). The scale note says the colors show depth, not data. Gold and tan are close in lightness (OKLab 0.77 and 0.79) but differ in saturation, and every ridge has its ink line, so they stay apart where they meet.
- **Checks:** PDF one page, Plex embedded as TrueType. `range` (tint) and `range_ink` re-exported after the change are byte-identical.
- **Not done, to ask you:** Du Bois's plates are hand-lettered in capitals with centered titles. The draft keeps the series' Plex type and left-aligned header so it still reads as part of the set.

## 2026-11-14 — Wind poster, first draft

### Agreed before starting

- From the Phase 3 plan (2026-10-24): one poster with all three ERA5 cells so they compare directly; lead with gusts, labeled "model estimate (ERA5)" and "regional climate pattern, not a forecast"; a grid of every January day 2017–2026 colored by the day's strongest gust; the count of days over 50 km/h; a wind rose (data confirmed the day before); the shared El Chaltén cell counted once; rain labeled as the mountain cell, not the town. 16 × 20 in. You approved the Daylight draft without changes, so I moved on.

### Why 50 km/h

- **Where it came from:** your suggestion on 2026-10-24 ("days in Januaries 2017–2026 with gusts over 50 km/h"). The pipeline counts strictly over 50, because ERA5 has days of exactly 50.0.
- **What it means:** 50 km/h is the top of Beaufort force 6, "strong" (41–51 km/h: "umbrellas used with difficulty"), just below force 7 (52–62 km/h: "inconvenience felt when walking against the wind"), in the Hong Kong Observatory's land criteria (https://my.weather.gov.hk/en/education/weather/wind-and-pressure/00112a-Beaufort_Land_Sea_Criterion.html, read 2026-11-14). The poster says that the Beaufort scale describes the average wind and these are peak gusts, so the comparison is a guide, not an equivalence.
- **What it does to the counts:** 252, 230 and 194 of 310 days, so most January days count. The squares' shades still separate a 55 km/h day from a 110 km/h one. `THRESHOLD_KMH` is the marked tweak; the counts, squares and key follow it (60 and 80 are worth trying).
- **Alternatives:** 60 or 80 km/h (the pipeline already counts both: 60 is mid force 7, 80 is force 9 "gale"); a per-cell percentile (wouldn't compare across cells).

### Layout and drawing

- **Three columns, one per ERA5 cell:** the El Chaltén mountain cell (both trailheads; one column, counted once), Paine Grande and the Welcome Center, under their region headings. Each column: the cell's name, its hikes and how far away the model's grid point is, the big count, a calendar grid, then the rose with the median and strongest gust and the cell's wet days beside it.
- **First tried horizontal bands** (years as rows, days as columns): the squares came out the same size but left about 3 in of empty page. Columns fill the page at the same square size (0.22 in) and put the three counts side by side.
- **Calendar grid:** each column of squares is one January (labeled ’17 to ’26; a four-digit year is wider than a square), each square one day, 1 January at the top. Days at or under the threshold are a pale neutral `#e7e2da`; days over it run through one warm hue in even steps of OKLab lightness, `#f0ca96` (L 0.86) to `#692f1a` (L 0.38), from 50 to 125 km/h (the strongest gust is 122 km/h). Lightness carries the order, so it survives grayscale and color blindness; my own calculation, as the dataviz validator is gone from this machine. Each January's count is under its column.
- **Wind rose:** 16 petals pointing to where the wind came from (meteorological convention), length = share of the 310 days, on one scale for all three roses (the longest petal on the poster sets it), with rings at 25% and 50%. The wind comes mostly from the west-northwest quarter everywhere: El Chaltén NW 152 and WNW 139 days; Paine Grande WNW 190 (61%), W 74; Welcome Center WNW 118, W 111.
- **Checks:** the sketch recounts the days over 50 km/h and the strongest gust from the daily values and stops if they disagree with the pipeline. PDF one page, Plex embedded as TrueType. Range, Line, Daylight and Perito Moreno re-exported after the shared `style.js` change are byte-identical.

### Weather credit

- **Copernicus:** the licence (Licence to Use Copernicus Products, v1.2, Nov 2019) asks for "Contains modified Copernicus Climate Change Service information [Year]" where products are adapted (clause 5.1.2; our counts and medians are), plus a statement that neither the European Commission nor ECMWF is responsible for any use of the data (5.1.3). The ERA5 catalogue entry gives the same wording with "<YYYY>". Neither defines the year; I used the year the data was retrieved, 2026. The alternative reading is the years the data covers (2017–2026).
- **ERA5 citation**, as the Climate Data Store entry gives it: Hersbach et al. (2023), ERA5 hourly data on single levels from 1940 to present, DOI 10.24381/cds.adbb2d47.
- **Open-Meteo** (CC BY 4.0): credited with its URL, and "daily values summarized here" to indicate changes, as CC BY asks.
- New `weather` entry in `CREDITS`; the poster also carries the `places` (OpenStreetMap) credit for the trailhead coordinates. Fetch date 2026-10-24.

## 2026-11-13 — Wind poster: data check before drawing

- **The wind rose can stay.** You asked me to confirm that the archive has a daily dominant wind direction before drawing a rose. It does: the cached ERA5 answers include `wind_direction_10m_dominant` for all 310 January days (2017–2026) in each of the three cells (El Chaltén mountain cell −49.25, −73.0; Paine Grande −51.0, −73.0; Welcome Center −51.0, −72.75), with no gaps. The pipeline already turns it into a 16-point rose per cell. No new request was needed.
- The 50 km/h threshold is logged in the entry above.

## 2026-11-13 — Daylight poster, first draft

### Agreed before starting

- From the Phase 3 plan (2026-10-24): three dials on one poster, one ring per day, 24-hour clock with 12:00 at the top, local clock time (UTC−3), sunrise and sunset marked, all-night twilight drawn as its own case, and a short note on why solar noon falls near 13:55. 16 × 20 in like the series. You replied "ok" to the Perito Moreno first draft without changes, so I moved on to this one.

### Pipeline: each day on a 24-hour clock

- `daylight.json` gains `clock` for every day: the pieces of one calendar day, midnight to midnight, in minutes after midnight, each with the sun's state (`night`, `astronomical`, `nautical`, `civil`, `day`). `daylight.clock_day()` builds them from the day's own events plus the day before's dusks that fall after midnight (so it also computes 31 December for 1 January's first hours). Every event moves the state exactly one step, or the pipeline stops with an error. The sketch only turns minutes into angles; no astronomy in JavaScript.
- **Why calendar days, not nights:** each ring reads midnight to midnight, the way a clock does. A night is split across two rings: its first hours end one ring, the rest begin the next. So the rings with no fully dark minute run one day past the nights flagged `astronomical_twilight_all_night`: El Chaltén 1–4 January (nights after 1–3), El Calafate 1–12 (1–11), Torres del Paine 1–15 (1–14). The poster states the ring days, which is what it draws.
- Tests: the pieces cover the day without gaps; a previous evening's dusk after midnight opens the next day (Torres del Paine, 2 January, nautical twilight until 00:02); a day between two never-dark nights has no night. 39 pass.

### Layout and drawing

- **Dials** north to south: El Chaltén and El Calafate side by side, Torres del Paine centered below, with the key to its left and the solar-noon note to its right. Each dial is 5.56 in square; outer ring radius 2.33 in; the middle 30% is empty (`HOLE`, the marked tweak). 31 rings of 3.8 pt with a 0.5 pt paper gap, so every day shows as its own ring. Pieces overlap by 0.002 radians (under half a minute) so no hairline seams show in the PDF.
- **Clock:** angle = minutes after midnight on a 24-hour circle, noon up, clockwise; hour ticks every hour, labels every 3 hours, pushed out at the sides so they clear their ticks.
- **Colors:** daylight a pale gold `#f8e1aa`; the twilights and night are the series' blue ramp at even steps of OKLab lightness: civil `#b7d3f6` (L 0.86), nautical `#5c9cea` (0.68), astronomical `#2165b9` (0.51), night `#0d366b` (0.34). Lightness alone orders the blues, so they survive grayscale and color blindness. Daylight and civil twilight are close in lightness (0.92 vs 0.86) but differ in hue, and the sunrise and sunset lines mark that boundary anyway. The dataviz skill's palette validator is no longer on this machine, so these numbers come from my own OKLab calculation.
- **Lines:** sunrise and sunset as 1.25 pt ink lines through each ring's times; solar noon as a dashed 0.75 pt line.
- **Text from the data:** each dial's heading (the series' region heading), its place and coordinates, sunrise, sunset and daylight on 1 and 31 January, and the days with no fully dark minute. The noon note computes the mean solar noon from the places' average longitude (72.9° W: 4 h 52 min behind Greenwich, about 13:52 on a UTC−3 clock) and quotes astral's January range, 13:54 to 14:05. It doesn't quote equation-of-time minutes, because the stored times are cut to the minute.
- **Credit:** new `places` and `sun` entries: "Places: © OpenStreetMap contributors (ODbL) …" (the coordinates are OSM trail points) and "Sun times: computed from each place's coordinates with astral 3.2 (Apache-2.0), no outside data", with the OSM fetch date.
- **Checks:** PDF is one page with Plex embedded as TrueType; I looked at the full-resolution rings for seams.

## 2026-11-13 — Perito Moreno companion, first draft

### Agreed before starting

- Your answers to the three design questions: add the viewpoints to the pipeline (from the cached OSM answer, no new request); make **one new Overpass request** for the lake and glacier outlines; draw stairs with **fine cross-ticks**. Size 11 × 14 in, as confirmed on 2026-10-31.

### Request made (Overpass, 1 request)

- **What was asked** (`osm.build_surroundings_query`): every lake and glacier (`natural=water|glacier`, ways and relations) that crosses the El Calafate search box `[-50.50, -73.08, -50.44, -72.98]`, with outlines **cut to that box** (`out body geom(box)`: points outside come back as null), plus the names and centre points of any named bays or straits in the box (for labels).
- **First try failed:** HTTP 502 from overpass-api.de; its backend said it was "at capacity" and asked for retries with exponential backoff. The pipeline's cache retries only on 429, so I retried by hand a few minutes later, and that try succeeded. Nothing was cached from the failed try.
- **What came back** (fetched 2026-11-13 22:32:38 UTC; OSM data as of 22:31:27 UTC; 328 KB; cached as `data/raw/osm/el_calafate_surroundings.json`):

| OSM element | What it is | In the box |
|---|---|---|
| relation 2426420 "Lago Argentino" (`natural=water`, lake) | 309 member ways | 16 ways with points in the box (15 outer, 1 inner) |
| relation 5944197 "Glaciar Perito Moreno" (`natural=glacier`, tidewater) | 17 member ways | 5 |
| relation 9448622 "Campo de Hielo Patagónico Sur" (icefield) | 532 member ways | the same 5 ways as Perito Moreno |
| way 1237776124 (`natural=water`, no name) | a small pond 3.7 km east | outside the frame |
| relations 11224802 "Canal de los Témpanos", 11248070 "Brazo Rico" (`natural=bay`) | names and centre points only | |

- **The ice front** is the two ways that belong to both the lake and the glacier: 395905358 and 818153220. The pipeline lists each outline way once with every kind it belongs to (`surroundings.outlines` in `perito_moreno.json`), splitting cut outlines at the nulls so no straight line is drawn across a gap.

### Pipeline

- `perito_moreno.json` gains `viewpoints` (named `tourism=viewpoint` nodes within `within_m`, 1 km, of Segundo Balcón: Primer and Segundo Balcón, Balcón norte, Balcón Inferior, Miradores 1–3; Velo De Novia, 3.7 km away across the lake, is left out), `surroundings` (search box, outlines, named bays) and `sources.surroundings_fetched_at`. Switched on by `surroundings: true` in the trail's `osm:` block.
- Tests: one end-to-end test from trimmed real answers (`tests/fixtures/raw/osm/el_calafate.json` whole; `el_calafate_surroundings.json` with each relation cut down to the 9 member ways near the walkways) and one for gap splitting and the ice front. 36 pass.

### Layout and drawing

- **Scale 1:7,500** (1 km = 5.25 in), from `chooseScale()`: the largest round scale at which every walkway plus 60 m of ground on each side fits the frame (5,000 doesn't fit; the walkways are 7.94 in tall at 7,500, in a frame 8.62 in tall).
- **Frame:** 6.85 × 8.62 in, showing 1.30 × 1.64 km of ground. The walkways sit near its right edge, so the extra width shows the water and the ice front to the west. A thin rule closes the frame, so cut outlines end on a line. The key sits in a 2 in column to the right, with the scale bar and north arrow at its foot.
- **Lines:** walkways in the series' darkest blue `#0d366b` at 2 pt (`LINE_PT`, the marked tweak; about 5 m of ground). Stairs: 0.6 pt cross-ticks every 3.2 pt, 5.2 pt long. Shore 0.75 pt and ice front 2.25 pt, both in the ramp's 300 m blue `#70aaf0`, so the walkways read first.
- **Labels** are placed by eye (`VIEWPOINT_LABELS`, `PATH_LABELS`), with a thin leader when a label sits more than 0.15 in from its mark. Viewpoint names are 8 pt (8.5 on Line) so the three miradores fit between the walkway and the shore. Each path name sits beside its longest OSM way. "Lago Argentino" and "Glaciar Perito Moreno" come from the relations' names and are set in open water and on the ice.
- **No text halos.** Outlined (stroked) text came out of Chrome as Type 3 fonts, and the export's font check failed it, so labels sit in clear space instead.
- **Credit:** a new `osmMap` entry, "Walkways, viewpoints, lake and glacier outlines: © OpenStreetMap contributors (ODbL), openstreetmap.org/copyright.", with both fetch dates. The footnotes' numbers and names (106 ways, 5.0 km, 37 stairs over 641 m, 2.0 km unnamed, the two bays, the 7 × 7 km search box) are computed from the data.
- **Checks:** PDF is one page with Plex embedded as TrueType. Range and Line SVGs re-exported after the shared `style.js` change are byte-identical.

## 2026-10-31 — Line test print, American spelling, export fixes

- **Test print:** `./scripts/export.sh line testprint` → `export/line_testprint.pdf`: US Letter, one page, Grey Glacier and French Valley panels plus the color key. It uses the poster's scale (1:65,000), line weight and paper color, and has a 1 in bar to confirm it printed at 100%. If Grey doesn't hold up on paper, the light end of the ramp moves to `#9ec5f4`. Your call after printing.
- **American spelling** across sketches, scripts, pipeline, tests, SPEC.md and `docs/data-notes.md`, including identifiers (`elevationColor`). Kept: "Grey" where it names the glacier or places, the `licence` in Open-Meteo's URL, and this dated log as written. Checked: Range SVGs are identical; Line's SVG differs only in its two "color" sentences; the credit text had nothing to change. The JSON data is unchanged apart from the date in `summary.md`.
- **Blank second page fixed in every PDF.** Every earlier export, including the Range PDF, had an empty page 2: p5's wrapper div and the SVG are both inline, and the small gap below them spilled over a page exactly as tall as the drawing. Both are now `display: block`. `check_pdf_fonts.py` now also fails any PDF that isn't one page.
- **Export no longer hangs.** Headless Chrome sometimes exits non-zero or hangs when launched right after another run; one run hung with no limit. `export.sh` now kills Chrome after 60 s, tries up to three times, and checks what was written rather than the exit code.

## 2026-10-30 — Series size 16 × 20; Range final layout; Line round 2

### Series page size

- **16 × 20 in portrait for the whole series** (Range, Line, Daylight, Wind, Du Bois edition). `POSTER_W_IN` / `POSTER_H_IN` in `shared/style.js`; SPEC.md updated. Perito Moreno stays a smaller companion, proposed **11 × 14 in** (to confirm when that poster starts).
- This closes round 5's pending choice: option 2, portrait 16 × 20. Landscape and the other sizes were rejected for the reasons in the round 5 table; `?size=` remains in the Range sketch, but the `landscape` and `portrait` export variants are gone.

### Range at 16 × 20

- Tight rows and atmospheric tints kept. The 1.71 in of spare height is split, 0.86 in under the header and 0.86 in above the footnotes (`blockShift`), never between rows. 1 km = 0.72 in; 1,000 m = 2.87 in; 4× stretch. Overlap: Laguna de los Tres 1.63 in, Base of the Towers 0.64 in; French Valley stops 0.13 in short of Grey's row.

### Line at 16 × 20

- **Map scale 1:65,000** (1 km = 0.61 in), down from 1:45,000. `chooseScale()` tries round scales largest first. Height is the limit, not width: the two tallest panels stack (4.85 + 10.03 km). It fits with `BAND_GAP` trimmed from 0.55 to 0.50 in (without that, 1:70,000); 0.05 in of height is left, split as on Range. Round scales tried: every 5,000 up to 80,000, then 90,000 and 100,000.
- **Colour ramp widened:** `#b7d3f6` (0 m), `#70aaf0` (300), `#327fde` (600), `#1859a7` (900), `#0d366b` (1200). Darkest stop unchanged; stops evenly spaced in OKLab lightness; lightness range 0.858–0.338, was 0.717–0.338.
- **Validator** (`--ordinal --surface #F3EEE3`): monotone lightness, adjacent gaps and single hue (spread 3°) pass. Light-end contrast **fails by design** at 1.33:1 against the 2:1 floor, because you asked for a pale end just darker than the paper. `#cde2fb` (1.14:1) was rejected as too close to the paper; `#9ec5f4` (1.55:1) was the less extreme alternative.
- **Consequence on the poster (contrast on paper at lowest / median / highest drawn elevation):** Grey 1.40 / 1.58 / 1.99; French Valley 1.40 / 1.64 / 4.52; Base of the Towers 1.59 / 2.60 / 5.66; Laguna Torre 2.54 / 3.31 / 3.71; Laguna de los Tres 2.45 / 4.39 / 10.03. Grey stays under 2:1 everywhere, so it needs checking on a printed proof.
- **Start and end points labelled** in the same 8.5 pt muted type as "Mirador Maestri (optional)". Sides are set per point in `BANDS`. `LINE_PT` was already 3.
- Panels now spread across the band (gap capped at 2 in). The label's minimum width (3.3 in) keeps it to one line. Footer pinned to the bottom margin. Check sheet numbers now come from the data.

## 2026-10-30 — Range poster, round 5: tight rows, fit the page to the drawing

- **Tight row spacing is back; round 4's wide spacing is dropped.** You: the overlap is what makes it a range. Atmospheric tints stay. Spacing is the closest allowed (`RIDGE_CLEARANCE` 0.7 in, labels fit), with no padding.
- **Page size is now a parameter** (`?size=WxH`). The km axis takes the full width unless the block would be too tall; then `fitPlot()` narrows it until the block fits, because at a fixed 4× stretch heights grow with the km scale. The sketch reports its layout in `data-layout`. Footnotes stay pinned to the 1.25 in bottom margin.
- **Measured at tight spacing, 4×** (spare = height left beyond the normal 0.5 in gap above the footnotes):

| Page (in) | Plot wide (of max) | 1 km | Spare height | Overlap: Tres / French Valley / Base |
|---|---|---|---|---|
| 24 × 18 | 10.0 (of 17.7) | 0.74 | 0; 4.72 too tall at full width | 1.70 / −0.11 / 0.68 |
| 18 × 24 | 11.7 | 0.87 | 4.44 | 2.11 / −0.01 / 0.92 |
| 16 × 20 | 9.7 | 0.72 | 1.71 | 1.63 / −0.13 / 0.64 |
| 20 × 24 | 13.7 | 1.01 | 3.34 | 2.59 / 0.11 / 1.20 |
| 24 × 30 | 17.7 | 1.31 | 7.28 | 3.55 / 0.34 / 1.75 |
| 18 × 18 | 8.97 (of 11.7) | 0.66 | 0; 1.56 too tall at full width | 1.45 / −0.17 / 0.54 |
| 20 × 20 | 12.65 (of 13.7) | 0.94 | 0; 0.66 too tall at full width | 2.34 / 0.04 / 1.05 |
| 12 × 18 | 5.7 | 0.42 | 1.09 | 0.67 / −0.36 / 0.09 |

- **Option 1, landscape 24 × 18:** full-width km scale doesn't fit. Fitted plot is 10.0 in, leaving a column about 7.7 × 12 in empty on the right.
- **Option 2, portrait 16 × 20:** recommended portrait size; a 2.2 in band remains above the footnotes (1.71 spare + the 0.5 gap).
- **Page choice pending at the time** (settled in the entry above). `range` stayed 18 × 24 until then; variants `landscape` and `portrait` export `range_24x18.*` and `range_16x20.*`. No new data added. El Chaltén trailhead to Welcome Center is 182 km (from the trail files).

## 2026-10-30 — Range poster, round 4

- **Atmospheric tints.** Within a region, each row further back is one step paler (`depthTint`, `DEPTH_STEP` 0.04 of OKLab lightness; hue unchanged, so tints don't drift grey). Front rows keep the region colours. Steps: Laguna de los Tres → Laguna Torre → Maestri; Base of the Towers → French Valley → Grey. Separations are OKLab 4.0, 4.0, then 4.4 to the paper. The scale note says the tint shows depth, not data. Replaces the palette's `light` entries. These are small tonal steps, so check them on the press proof.
- **Footer pinned to the bottom margin** (1.25 in, same as the sides; lowest text baseline 22.71 in). Its height is computed before drawing.
- **Filled by row spacing, not by scaling.** Stretch stays 4×, and the plot was already as wide as the margins and label column allow (1 km = 0.87 in), so ridges are the same size as round 3. The ~4.4 in of spare space is shared equally between same-region rows; the El Chaltén–Torres del Paine gap keeps its closest spacing. This reverses round 3's choice of overlap over filling the page, as you asked.
- **Effect on overlap (measured from the SVG):** Laguna de los Tres into Torre's row 2.1 → 0.63 in; Base of the Towers into French Valley's row 0.9 in → none (0.56 in clear); French Valley reached Grey's baseline in round 3 → 1.49 in clear. Only one overlap remains.
- **Correction:** the round 3 report gave Laguna de los Tres's overlap as ~1.6 in; it was ~2.1 in (pitch 2.0 in, ridge 4.1 in).

## 2026-10-24 — Phase 3: Line poster, first draft

- **Layout:** 18 × 24 in. Two bands with region headings: El Chaltén (Laguna de los Tres, Laguna Torre + dashed Maestri), then Torres del Paine west to east (Grey, French Valley, Base of the Towers). Panels sit side by side for comparison, not in their real positions (the footnote says so).
- **One true map scale, 1:45,000** (1 km = 0.875 in), chosen so the three Torres del Paine trails fit side by side in the margins. North up everywhere, with a 0–2 km scale bar and a north arrow.
- **Projection:** flat map per trail; east-west km = degrees of longitude × 111.2 × cos(the trail's middle latitude). Same Earth radius as `pipeline/geo.py`. Over a trail's ~0.1° of latitude the cosine changes by about 0.1%.
- **Geometry:** the OSM line exactly as stitched by the pipeline (not the 25 m samples). Each piece is coloured by the smoothed elevation at its middle, read from the samples by distance along the line (haversine, as in the pipeline).
- **Dashes:** the dash pattern restarts on every short coloured piece and looked solid, so the Maestri extension is cut into dashes along its whole length, each dash coloured by its middle elevation.
- **Marks:** start = open ring, end = filled dot (paper halo on both). Line weight 3 pt (`LINE_PT`, the marked tweak).
- **Facts in the footnotes are computed from the data:** El Chaltén trailheads 1.1 km apart; French Valley and Grey share the Paine Grande start.
- `regionHeading()` and `haversineM()` moved to the shared module; Range re-exported and checked unchanged.

## 2026-10-24 — Phase 3: plan and setup

### Agreed before starting

- Order: Line → Perito Moreno companion → Daylight → Wind → Du Bois edition, one at a time, stopping after each PNG preview.
- **Line:** elevation by colour, one shared single-hue light-to-dark scale, printable and colorblind-safe; palette shown before the poster. **Perito Moreno:** its own small companion poster ("walkways, map only"). **Daylight:** three dials on one poster, plus a note on why solar noon is near 13:55. **Wind:** one poster with all three ERA5 cells; confirm the daily dominant direction exists before drawing a rose; log the 50 km/h threshold. **Du Bois:** Range as the base, palette read from `~/Desktop/projects/dubois-charts` (read-only), source file noted here.
- Range is done; phase-2 merged into main.

### Setup

- Shared helpers moved to `sketches/shared/style.js`: `paragraph()`, `posterHeader()`, the elevation ramp, and OKLab colour helpers.
- `scripts/export.sh <sketch> [variant|all]` replaces `export_range.sh`. Each sketch lists its outputs in `exports.txt`; the SVG size is read from the drawing.
- Check: Range SVGs re-exported after the refactor draw exactly the same as before (identical apart from the `<svg>` size attribute's formatting).

### Line poster: elevation palette

- **Ramp:** blue, steps 300→700 of the dataviz skill's validated reference ramp: `#6da7ec` (0 m), `#3987e5` (300), `#256abf` (600), `#184f95` (900), `#0d366b` (1200 m). Blended in OKLab between stops. One scale for all trails.
- **Validation** (`validate_palette.js --ordinal --surface #F3EEE3`): one hue (spread 3°), lightness steps monotone, light end 2.16:1 on the paper. Starting at step 250 failed (1.82:1, low trails would fade into the paper).
- **Colorblind / print:** only lightness changes, so the order holds under protan, deutan and tritan simulation (Machado 2009) and in greyscale (all shown on the check sheet, `export/line_palette.png`). The 300 m stop is the most saturated colour and may sit at the edge of a print shop's CMYK range. Lightness still carries the order, but a press proof is worth asking for.
- **Line weight tried:** 3 pt.

## 2026-10-24 — Phase 2: Range poster, round 3

- **Region tints chosen.** Tint is the default export (`export/range.*`). Single ink stays as an alternate (`./scripts/export_range.sh ink` → `range_ink.*`). Both use the larger region headings with a rule above.
- **Overlap vs filling the page.** At `VERTICAL_STRETCH` 4 the margins cap how far the range can scale. Measured on the real profiles, tighter rows left ~4 in empty, and spacing rows to fill the page kept today's overlap. You chose overlap, with the footnotes moving up: the space left over becomes bottom margin. Rejected: filling the page with today's overlap; moving labels into the plot; a bigger stretch.
- **Row spacing is computed, not set.** The back row sits just under `PLOT_TOP`. Each nearer row moves down only as far as it must: its ridge stays `RIDGE_CLEARANCE` (0.7 in) below every ridge behind it at every km, so no ridgeline is hidden, only fills; and its label block and region heading fit under the row above. 0.35 in was tried first: the lines nearly touched and the 1182 m label crowded Torre's dashed line.
- **Width taken where it fits:** label column 3.6 → 3.25 in (label text 10 pt, wrapped to 3.0 in), axis ends at 13.5 km, scale bar strip 0.55 in. 1 km = 0.87 in (was 0.81); 1,000 m = 3.47 in.
- **Baselines stop at each trail's end**, so none runs on as a stray line through the rows in front.
- **Footer flows:** footnotes start 0.5 in under the scale note, and the credit line follows the footnotes.

## 2026-10-24 — Phase 2: Range poster, round 2

Your notes on the first draft, and what changed.

- **A real range.** Rows are drawn back to front with opaque fills, so nearer ridges hide farther ones. `VERTICAL_STRETCH` starts at **4**. Within each region the rows now run low to tall, back to front: Torre behind Laguna de los Tres; Grey, French Valley, Base of the Towers. That way the tall ridges rise into the row behind them. Overlap at stretch 4: Laguna de los Tres ~0.8 in into Torre's row, French Valley and Base of the Towers slightly.
- **Shared scales kept.** The per-row 500/1000 m lines are gone (they would cut across overlapping ridges). One 0–1000 m scale bar sits beside the front row. The scale note gives the numbers (1 km across = 0.81 in; 1,000 m up = 3.23 in; heights 4×). They're computed from the scales, so the note follows the tweak.
- **Fills.** Tint version: ridges get their region's tint; Maestri gets a lighter tint of the same hue (`light` in the palette), not grey. Ink version: ridges are filled with the paper colour, and the Maestri extension gets a faint ink wash. Region names are set larger, with a rule above.
- **Text.** All wrapping is by character count at fixed widths (`wrapToWidth`, 0.56 em per character, generous for Plex and Helvetica-like fallbacks). Nothing depends on measuring the font. Footnotes are two fixed 7 in columns with a 1.5 in gap. The credit line wraps to the margins. Region headers are two lines, not measured side by side. The first draft's collisions came from viewers that swapped in a wider fallback font for text wrapped to Plex measurements.
- **Fonts self-hosted.** Static IBM Plex Sans WOFF2 (Regular, Italic, SemiBold, Bold) from the `@ibm/plex-sans` 1.1.0 npm package. They're in `sketches/shared/fonts/` with the OFL `LICENSE.txt`; "Plex" is a Reserved Font Name, and we don't modify the files. PDFs now embed the fonts as TrueType (Type0/CIDFontType2). `scripts/check_pdf_fonts.py` fails the export on any Type 3 or unembedded font. The SVG embeds the fonts too (base64 `@font-face`): browsers show Plex, while design apps need Plex installed.
- **High points: label the drawn line.** The dot and the label column both show the smoothed line's high point (`stats.max_smoothed_m`, new in the pipeline). Every printed number now describes the drawn line, since start and net are the same raw or smoothed. The footnote lists the highest raw model samples and says they are up to 14 m higher. That figure is computed from the data. Rejected: the raw label on a dot below it (number and line disagree); a dot at the raw height (it floats off the line).
- **Previews come from the PDF.** `scripts/pdf_to_png.swift` renders the PDF with macOS CoreGraphics at 300 dpi, so the preview shows the print file, not the browser. Outputs: `export/range_{tint,ink}.{pdf,svg,png}`.

## 2026-10-24 — Phase 2: Range poster, first draft

### Agreed before starting

- p5.js + p5.js-svg from CDNs, pinned. **p5.js-svg 1.5.x only supports p5.js 1.6.x** (its README), so p5.js is **1.6.0**, not the 1.11 first proposed.
- Font: IBM Plex Sans (OFL) from Google Fonts. You approved "IBM Plex Sans or Inter" without picking, so I took the first.
- Export with headless Chrome (installed app, not a project dependency): `scripts/export_range.sh` → `export/range.svg`, `range.pdf`, `range_preview_300dpi.png`.

### Layout and drawing

- 18 × 24 in, drawn in CSS px (96 per inch). One km scale (0–14 km) and one height scale for all rows. Each row's baseline is sea level. Heights are drawn 2× the horizontal scale (`VERTICAL_STRETCH`, the marked tweak), and the poster says so.
- Rows: El Chaltén (Laguna de los Tres, Laguna Torre + dashed Maestri), then Torres del Paine (Base of the Towers, French Valley, Grey). Labels: name, route, one-way and round-trip km, start / high point / net. A dot marks the high point on the smoothed line, labelled with the raw value.
- Only the route wordings ("El Chaltén → Laguna Torre") are typed into the sketch. Names, numbers, park/country and fetch dates come from the JSON. The pipeline now writes `park`, `country` and `elevation_fetched_at` into each trail file.
- Published distances go in the footnote, grouped by source (APN, CONAF). The credit line uses `data-notes.md` wording for OSM and the Copernicus DEM via Open-Meteo (CC BY 4.0).
- Text is wrapped by our own code, not p5's boxed text, so line positions are predictable.

### Export checks

- PDF: MediaBox 1296 × 1728 pt (18 × 24 in), no raster images. **Fonts are embedded as Type 3** (Chrome/Skia), which is vector but which some print shops' preflight flags. Possible fix: self-host static Plex TTFs (OFL) instead of the Google Fonts CSS. Ask before doing this.
- SVG: width/height in inches with a px viewBox. Text stays live text that names the font, so the SVG is for editing; the PDF is the file to print.

## 2026-10-24 — After the Phase 1 check: elevation numbers and wind framing

### No cumulative elevation gain on posters

- Context: the three gain counts differ by up to nearly 2× (Grey: 1036 / 547 / 1001 m). With a 90 m surface model (tree tops, ice) sampled every 25 m, the number mostly reflects the counting method. The APN "level" figures match OSM **net** change, not gain.
- Decision: posters print **start elevation, high point and net change**. The profile shows the ups and downs and is drawn from the **smoothed** line (5-point, ~100 m moving average), stored as the 5th column of each sample (`[lat, lon, m from start, raw m, smoothed m]`). All three gain numbers stay in `summary.md` for checking, with a note on why they aren't on posters.
- Printed numbers are raw DEM values (`stats.start_m`, `max_m`, `net_m`); `max_index` points at the high-point sample. Smoothing keeps both ends, so start and net match the drawn line exactly. The high point can sit a few metres above the drawn peak (Laguna de los Tres 1187 vs 1182; Base of the Towers 884 vs 870).
- Check render (not a poster): Laguna de los Tres raw vs smoothed, shown to you before Phase 2. The raw line steps in plateaus and jumps where 25 m samples cross 90 m grid cells. Those steps are what inflate raw gain.
- Alternatives: pick one gain method and print it (rejected: the number depends on the method more than on the trail); threshold-tuned to match official figures (rejected: that's fitting, not measuring).

### Wind: lead with gusts, as model estimates

- Decision: the Wind poster leads with **daily max gusts**, labeled "model estimate (ERA5)", compared **across trailheads and days**, never presented as trail measurements.
- New count: `gust_days_over_50kmh` (strictly over 50; ERA5 has days of exactly 50.0, which don't count), total and per year. Januaries 2017–2026, 310 days per cell: El Chaltén mountain cell 252, Paine Grande cell 230, Welcome Center cell 194.
- **One shared cell counts once.** Both El Chaltén trailheads fall in ERA5 cell (−49.25, −73.0). Their wind, gusts, direction and rain are identical day by day. Only temperature differs (Open-Meteo adjusts it to each point's height). Each weather file now has `cell_id` and `cell_label`. `summary.md` shows one row per cell, with temperature in a separate table per trailhead. Posters group by `cell_id`.
- **Rain label:** the El Chaltén cell's grid point is ~11 km NW of town, toward the mountains. Its rain is labeled "ERA5 mountain cell NW of El Chaltén (not the town)" (`settings.weather.cell_labels` in `config/trails.yaml`). The Torres del Paine cells have no plain-words label yet and show their coordinates.

## 2026-10-24 — Phase 1: pipeline

### Agreed before starting

- Dependency `astral` (daylight). Fixtures: trimmed real API answers committed under `tests/fixtures/raw/` (OSM data with ODbL credit). Resample spacing 25 m.

### Requests made (Phase 1)

- Elevation: 26 batch requests (2,293 points over 6 segments), plus one HTTP 429 response. Weather: 4 requests (`models=era5`, 2017-01-01→2026-01-31, daily). Overpass: 0 (cached).
- **Rate limit:** the first fetch hit 429 after 8 elevation batches in ~10 s. Fix: 10 s between elevation batches, and on 429 wait `Retry-After`/65 s, retry up to 3 times. One more 429 at the restart (same minute), then clean.

### Pipeline decisions

- **Cache keyed by request, not just name.** A cached file made by a different request (e.g. a changed line → different elevation points) counts as missing. `cli compute` and the tests run offline: a missing file is an error, never a request.
- **Trail lines** = shortest path between configured start/end over the configured ways; start/end must snap within 50 m. Each line is checked against `phase0_km` (±0.05 km).
- **Correction (Phase 0 bookkeeping):** Laguna Torre is 8.76 km (the full relation from its true end), not 8.73 (measured from ~30 m inside). The Maestri extension is therefore 1.91 km, not 1.94; the total to Maestri (10.67 km) is unchanged. Config updated.
- **Resampling:** if the line's end is within 1 cm of the last 25 m sample, that sample moves to the exact end instead of adding a near-duplicate (found by a test).
- **Elevation gain:** three versions reported side by side (raw; 5-point moving average then raw; 5 m hysteresis threshold). Not tuned to match official figures. The APN "level" figures match the OSM **net** height difference closely (Laguna de los Tres: 750 vs +769 m; Torre: 250 vs +218 m), so "level" is net difference, not cumulative gain. Maestri doesn't match as well (300 vs +398 m).
- **Weather:** one ERA5 request per distinct trailhead; trailheads sharing a grid cell are marked (`shares_grid_with`). Summaries: quantiles, gust-day counts (≥60, ≥80 km/h), wet days, per-year values, circular mean direction with steadiness, a 16-point rose, plus every January day for per-day marks.
- **Daylight:** twilight found by bisection on the sun's height between solar noon and midnight. astral files events by calendar date and lost a dusk at 00:00 (El Chaltén, Jan 31); the first fix (look on the next date) still failed at the midnight crossover. Each day's dusk is the first after its noon, even past midnight.
- **Correction (Phase 0 claim):** astronomical twilight doesn't last all January night near 50°S. It does on some nights: El Chaltén after Jan 1–3, Torres del Paine after Jan 1–14, El Calafate after Jan 1–11. SPEC updated.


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
