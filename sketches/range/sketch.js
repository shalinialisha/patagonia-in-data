// Range poster: every hike's elevation profile stacked like a mountain range.
//
// Big idea: two SCALES turn real-world units into paper.
//   - Across: kilometres along the trail -> pixels (same for every row, so
//     a longer hike really is a longer line).
//   - Up: metres of elevation -> pixels (also the same for every row).
// Each row has its own baseline at sea level (0 m); a profile is drawn
// upward from it. p5's y axis points DOWN, so "higher" means a smaller y:
// y = baseline - height_in_pixels.
//
// Rows are drawn BACK TO FRONT, like a painter: the top row first, then
// each row below it on top. Every ridge is filled with a solid colour, so
// a nearer (lower) ridge that rises into the row above hides what's behind.
//
// Data: data/processed/trails/<id>.json from the Python pipeline. Each
// sample is [lat, lon, metres from start, raw elevation m, smoothed m].
// We draw the smoothed column, and every number printed on the poster
// describes that drawn line (start and end are the same in both columns).
//
// Colours: open index.html?colors=tint or index.html?colors=ink.

// ✏️ TRY THIS: how much taller than "true scale" the heights are drawn.
// 1 = a metre up is as long as a metre across (the hikes look almost flat).
// Bigger numbers make taller ridges that overlap the row above more.
// The poster's scale note and scale bar update themselves.
const VERTICAL_STRETCH = 4;

// Which trails, back (top) to front (bottom), with a short route line for
// each label. Within a region the lower hikes sit behind the taller ones,
// so the tall ridges overlap the row behind them, like a real range.
// Names, numbers and lines all come from the JSON; only the route
// wordings live here.
const ROWS = [
  { id: "laguna_torre", route: "El Chaltén → Laguna Torre" },
  { id: "laguna_de_los_tres", route: "El Chaltén → Laguna de los Tres" },
  { id: "glaciar_grey", route: "Paine Grande → Mirador Grey" },
  { id: "valle_frances", route: "Paine Grande → Mirador Británico" },
  { id: "base_de_las_torres", route: "Welcome Center → Mirador Base Torres" },
];

const MODE = new URLSearchParams(location.search).get("colors") === "ink" ? "ink" : "tint";

// --- Layout, in inches (see inch() in shared/style.js) -------------------
const MARGIN = 1.25; // left and right page margin
const LABEL_COL = 3.6; // width of the text column left of the profiles
const LABEL_W = 3.3; // text in that column wraps to this width
const PLOT_X0 = MARGIN + LABEL_COL; // where 0 km sits
const PLOT_X1 = POSTER_W_IN - MARGIN - 0.6; // right edge of the plot (scale bar beyond)
const AXIS_KM = 14; // the axis runs 0..14 km (longest hike is 13.45 km)
const FIRST_BASELINE = 6.1; // sea level of the back row
const ROW_PITCH = 3.05; // distance between baselines
const REGION_GAP = 0.3; // extra space where the region changes
const TEXT_W = POSTER_W_IN - 2 * MARGIN; // full text width, margin to margin
const NOTE_W = 7.0; // each footnote column
const NOTE_GAP = TEXT_W - 2 * NOTE_W; // space between the two columns

// The scales. Everything else is measured with these two functions.
const PX_PER_KM = inch(PLOT_X1 - PLOT_X0) / AXIS_KM;
const PX_PER_M = (PX_PER_KM / 1000) * VERTICAL_STRETCH;
function xKm(km) {
  return inch(PLOT_X0) + km * PX_PER_KM;
}
function up(m) {
  return m * PX_PER_M; // height in pixels above a baseline
}

let trails = {};

function preload() {
  // loadJSON in preload() finishes before setup() starts.
  for (const row of ROWS) {
    trails[row.id] = loadJSON(`../../data/processed/trails/${row.id}.json`);
  }
}

function setup() {
  // SVG renderer (p5.js-svg): every shape becomes a vector element.
  createCanvas(inch(POSTER_W_IN), inch(POSTER_H_IN), SVG);
  noLoop();
  // Draw only once the fonts are in, then tell the export script we're done.
  loadPosterFonts().then(() => {
    drawPoster();
    document.body.dataset.done = "1";
  });
}

function draw() {} // everything happens once, in drawPoster()

function drawPoster() {
  background(PALETTE.paper);
  textFont(FONT);

  const baselines = rowBaselines();
  const lastBase = baselines[baselines.length - 1];

  drawHeader();
  drawKmGrid(inch(FIRST_BASELINE - 3.0), lastBase);

  // Back to front: each row paints over the rows drawn before it.
  ROWS.forEach((row, i) => {
    const t = trails[row.id];
    drawProfile(t, baselines[i]);
    const labelTop = drawRowLabel(t, row.route, baselines[i]);
    const isFirstOfRegion = i === 0 || trails[ROWS[i - 1].id].region !== t.region;
    if (isFirstOfRegion) drawRegionHeader(t, labelTop - inch(0.35));
  });

  drawScaleBar(lastBase);
  drawKmAxis(lastBase + inch(0.3));
  drawFooter();
}

// Baselines top to bottom, with a gap when the region changes.
function rowBaselines() {
  const out = [];
  let y = FIRST_BASELINE;
  ROWS.forEach((row, i) => {
    if (i > 0) {
      y += ROW_PITCH;
      if (trails[row.id].region !== trails[ROWS[i - 1].id].region) y += REGION_GAP;
    }
    out.push(inch(y));
  });
  return out;
}

// --- Text helpers -----------------------------------------------------------
// Lines of a paragraph go DOWN from y (y is the first line's top) and wrap
// to a fixed width in inches. Returns the y just below the last line.
function paragraph(s, x, y, widthIn, sizePt, leading = 1.4) {
  textSize(pt(sizePt));
  textAlign(LEFT, BASELINE);
  const lead = pt(sizePt) * leading;
  const lines = wrapToWidth(s, widthIn, sizePt);
  lines.forEach((l, i) => text(l, x, y + pt(sizePt) + i * lead));
  return y + lines.length * lead;
}

// --- Header -----------------------------------------------------------------
function drawHeader() {
  noStroke();
  fill(PALETTE.muted);
  textStyle(NORMAL);
  textSize(pt(11));
  textAlign(LEFT, BASELINE);
  text("PATAGONIA IN DATA", inch(MARGIN), inch(1.0));

  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(54));
  text("Five trails, one scale", inch(MARGIN), inch(1.75));

  fill(PALETTE.muted);
  textStyle(NORMAL);
  paragraph(
    "Elevation profiles of five day hikes for January 2027, each drawn one-way from trailhead (left) " +
      "to viewpoint, all at the same scale so their lengths and heights compare.",
    inch(MARGIN),
    inch(1.95),
    12.5,
    14,
  );
}

// Region name on one line, park and country on the next (no measuring).
function drawRegionHeader(t, bottom) {
  const big = MODE === "ink"; // in the ink version, type carries the regions
  const nameSize = big ? 16 : 11;
  noStroke();
  textAlign(LEFT, BASELINE);
  fill(PALETTE.muted);
  textStyle(NORMAL);
  textSize(pt(10));
  text(`${t.park}, ${t.country}`, inch(MARGIN), bottom);
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(nameSize));
  text(t.region_name.toUpperCase(), inch(MARGIN), bottom - pt(10) * 1.5);
  if (big) {
    stroke(PALETTE.ink);
    strokeWeight(1);
    const ruleY = bottom - pt(10) * 1.5 - pt(nameSize) - pt(8);
    line(inch(MARGIN), ruleY, inch(MARGIN + LABEL_W), ruleY);
  }
  textStyle(NORMAL);
}

// --- Grid, scale bar and axis -------------------------------------------------
function drawKmGrid(top, bottom) {
  // Light vertical lines every km, drawn first: the solid ridges cover
  // them, so they only show in the sky.
  stroke(PALETTE.faint);
  strokeWeight(0.75);
  for (let km = 0; km <= AXIS_KM; km++) {
    line(xKm(km), top, xKm(km), bottom);
  }
}

// One vertical bar beside the front row: 0 to 1000 m at the shared scale.
function drawScaleBar(base) {
  const x = xKm(AXIS_KM) + inch(0.25);
  stroke(PALETTE.ink);
  strokeWeight(1);
  line(x, base, x, base - up(1000));
  noStroke();
  fill(PALETTE.ink);
  textSize(pt(8));
  textAlign(LEFT, CENTER);
  for (const m of [0, 500, 1000]) {
    stroke(PALETTE.ink);
    line(x - pt(3), base - up(m), x + pt(3), base - up(m));
    noStroke();
    text(`${m} m`, x + pt(6), base - up(m));
  }
}

function drawKmAxis(y) {
  stroke(PALETTE.ink);
  strokeWeight(1);
  line(xKm(0), y, xKm(AXIS_KM), y);
  noStroke();
  fill(PALETTE.ink);
  textStyle(NORMAL);
  textSize(pt(10));
  textAlign(CENTER, TOP);
  for (let km = 0; km <= AXIS_KM; km++) {
    stroke(PALETTE.ink);
    line(xKm(km), y, xKm(km), y + pt(4));
    noStroke();
    text(km, xKm(km), y + pt(6));
  }
  // The exaggeration, stated in numbers worked out from the scales.
  const inPerKm = PX_PER_KM / PPI;
  const inPer1000m = up(1000) / PPI;
  fill(PALETTE.ink);
  paragraph("km from trailhead, one-way", xKm(0), y + pt(20), 6, 10);
  fill(PALETTE.muted);
  paragraph(
    `Same scales in every row: 1 km across = ${inPerKm.toFixed(2)} in; 1,000 m up = ${inPer1000m.toFixed(2)} in, ` +
      `so heights are drawn ${VERTICAL_STRETCH}× the horizontal scale. Each baseline is sea level; ` +
      "nearer (lower) ridges hide the ones behind.",
    xKm(0),
    y + pt(36),
    PLOT_X1 - PLOT_X0,
    9,
  );
}

// --- One profile ----------------------------------------------------------------
function drawProfile(t, base) {
  const colours = PALETTE.regions[t.region];
  const mainFill = MODE === "ink" ? PALETTE.paper : colours.fill;
  const extFill = MODE === "ink" ? PALETTE.inkLight : colours.light;

  // 1. Solid fills first: the main ridge, then any optional extension
  //    (Laguna Torre -> Mirador Maestri), which starts where the main
  //    trail ends and is filled with a lighter tint of the same colour.
  ridge(t.samples, base, mainFill, null, 0);
  for (const ext of t.extensions || []) ridge(ext.samples, base, extFill, null, t.length_km);

  // 2. The baseline (sea level), on this row's fill; nearer rows cover it.
  stroke(PALETTE.muted);
  strokeWeight(0.75);
  line(xKm(0), base, xKm(AXIS_KM), base);

  // 3. Lines on top: dashed extension, then the main ridgeline.
  for (const ext of t.extensions || []) {
    drawingContext.setLineDash([6, 4]);
    ridge(ext.samples, base, null, PALETTE.ink, t.length_km);
    drawingContext.setLineDash([]);
    markHighPoint(ext, base, t.length_km);
    const last = ext.samples[ext.samples.length - 1];
    noStroke();
    fill(PALETTE.muted);
    textSize(pt(8.5));
    textAlign(LEFT, CENTER);
    text("Mirador Maestri (optional)", xKm(t.length_km + last[2] / 1000) + pt(6), base - up(last[4]));
  }
  ridge(t.samples, base, null, PALETTE.ink, 0);
  markHighPoint(t, base, 0);
}

// Draw a profile as a closed filled shape and/or an open line.
// offsetKm shifts it right (for an extension that starts mid-axis).
function ridge(samples, base, fillColour, strokeColour, offsetKm) {
  const x = (s) => xKm(offsetKm + s[2] / 1000);
  const y = (s) => base - up(s[4]); // s[4] = smoothed elevation
  if (fillColour) {
    noStroke();
    fill(fillColour);
    beginShape();
    vertex(x(samples[0]), base);
    for (const s of samples) vertex(x(s), y(s));
    vertex(x(samples[samples.length - 1]), base);
    endShape(CLOSE);
  }
  if (strokeColour) {
    noFill();
    stroke(strokeColour);
    strokeWeight(1.6);
    strokeJoin(ROUND);
    beginShape();
    for (const s of samples) vertex(x(s), y(s));
    endShape();
  }
}

// A dot at the top of the drawn (smoothed) line, labelled with that height,
// so the number and the line always agree.
function markHighPoint(seg, base, offsetKm) {
  const s = seg.samples[seg.stats.max_smoothed_index];
  const x = xKm(offsetKm + s[2] / 1000);
  const y = base - up(s[4]);
  noStroke();
  fill(PALETTE.ink);
  circle(x, y, 6);
  textSize(pt(8.5));
  textAlign(CENTER, BOTTOM);
  text(`${Math.round(seg.stats.max_smoothed_m)} m`, x, y - pt(5));
}

// --- Row label (left column) --------------------------------------------------------
// Stacked upward from the baseline; returns the y of the block's top.
function drawRowLabel(t, route, base) {
  const st = t.stats;
  const lines = [
    { s: route, size: 10, colour: PALETTE.muted },
    { s: `${fmtKm(t.length_km)} km one-way · ${fmtKm(t.round_trip_km)} km round trip`, size: 10.5 },
    {
      s: `Start ${Math.round(st.start_m)} m · High ${Math.round(st.max_smoothed_m)} m · Net ${signed(st.net_m)} m`,
      size: 10.5,
    },
  ];
  for (const ext of t.extensions || []) {
    const total = t.length_km + ext.length_km;
    lines.push({
      s: `Dashed: on to ${ext.name.replace(" (optional)", "")}, ${fmtKm(total)} km one-way, high ${Math.round(ext.stats.max_smoothed_m)} m`,
      size: 9,
      colour: PALETTE.muted,
    });
  }

  const x = inch(MARGIN);
  let y = base;
  noStroke();
  textAlign(LEFT, BASELINE);
  textStyle(NORMAL);
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i];
    fill(l.colour || PALETTE.ink);
    textSize(pt(l.size));
    const wrapped = wrapToWidth(l.s, LABEL_W, l.size);
    const lead = pt(l.size) * 1.4;
    wrapped.forEach((w, k) => text(w, x, y - (wrapped.length - 1 - k) * lead));
    y -= wrapped.length * lead;
  }
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(20));
  text(t.name, x, y - pt(3));
  textStyle(NORMAL);
  return y - pt(3) - pt(20);
}

function fmtKm(km) {
  return km.toFixed(1);
}
function signed(m) {
  const r = Math.round(m);
  return (r > 0 ? "+" : r < 0 ? "−" : "±") + Math.abs(r);
}

// --- Footer: notes on the data, then the credit line ----------------------------------
function drawFooter() {
  const top = inch(20.3);
  const all = ROWS.map((r) => trails[r.id]);

  // Published distances, grouped by where they come from (APN, CONAF).
  const groups = new Map();
  for (const t of all) {
    const key = t.official.url;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  const official = [...groups.values()]
    .map((ts) => {
      const same = (f) => ts.every((t) => t.official[f] === ts[0].official[f]);
      const agency = ts[0].official.source.split(",")[0];
      const label = same("source") ? ts[0].official.source : `${agency}, trail sections`;
      const items = ts.map((t) => {
        const o = t.official;
        let item = `${t.name} ${o.km_one_way} km`;
        if (o.maestri_km_one_way) item += ` (${o.maestri_km_one_way} km to Mirador Maestri)`;
        if (!same("from")) item += ` from ${o.from}`;
        return item;
      });
      return `${label}${same("from") ? `, from ${ts[0].official.from}` : ""}: ${items.join("; ")}.`;
    })
    .join(" ");

  // Highest single model samples, which the smoothing shaves a little off.
  const rawPeaks = all
    .map((t) => {
      let s = `${t.name} ${Math.round(t.stats.max_m)} m`;
      for (const ext of t.extensions || []) s += ` (Mirador Maestri ${Math.round(ext.stats.max_m)} m)`;
      return s;
    })
    .join("; ");
  const segs = all.flatMap((t) => [t, ...(t.extensions || [])]);
  const maxShave = Math.max(...segs.map((g) => Math.round(g.stats.max_m - g.stats.max_smoothed_m)));

  const notes = [
    "Distances are measured along OpenStreetMap trail lines, one-way; a round trip is twice that. " +
      `Published one-way figures, for comparison. ${official}`,
    "Elevation is sampled every 25 m from a 90 m surface model, which includes tree canopy and glacier ice, " +
      "then smoothed over about 100 m; small bumps at this scale are not real. Start, high point and net change " +
      `describe the drawn line. The highest single model samples are up to ${maxShave} m higher: ` +
      `${rawPeaks}. Total climbing is not shown: at this resolution it depends more on how it is counted ` +
      "than on the trail.",
  ];

  noStroke();
  fill(PALETTE.muted);
  textStyle(NORMAL);
  paragraph(notes[0], inch(MARGIN), top, NOTE_W, 8.5);
  paragraph(notes[1], inch(MARGIN + NOTE_W + NOTE_GAP), top, NOTE_W, 8.5);

  // Fetch dates come from the data files, never typed in by hand.
  const dates = new Set();
  for (const t of all) {
    dates.add(t.sources.osm_fetched_at.slice(0, 10));
    for (const seg of [t, ...(t.extensions || [])]) {
      for (const d of seg.elevation_fetched_at) dates.add(d.slice(0, 10));
    }
  }
  fill(PALETTE.ink);
  paragraph(
    creditLine(["osm", "elevation"], [...dates].sort().join(", ")),
    inch(MARGIN),
    inch(22.3),
    TEXT_W,
    7.5,
  );
}
