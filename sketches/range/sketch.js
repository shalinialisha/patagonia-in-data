// Range poster: every hike's elevation profile stacked like a mountain range.
//
// Big idea: two SCALES turn real-world units into paper.
//   - Across: kilometers along the trail -> pixels (same for every row, so
//     a longer hike really is a longer line).
//   - Up: meters of elevation -> pixels (also the same for every row).
// Each row has its own baseline at sea level (0 m); a profile is drawn
// upward from it. p5's y axis points DOWN, so "higher" means a smaller y:
// y = baseline - height_in_pixels.
//
// Rows are drawn BACK TO FRONT, like a painter: the top row first, then
// each row below it on top. Every ridge is filled with a solid color, so
// a nearer (lower) ridge that rises into the row above hides what's behind.
// Within a region, rows further back are paler, as distant hills are; that
// keeps same-colored ridges apart. The paleness shows depth, not data.
//
// Data: data/processed/trails/<id>.json from the Python pipeline. Each
// sample is [lat, lon, meters from start, raw elevation m, smoothed m].
// We draw the smoothed column, and every number printed on the poster
// describes that drawn line (start and end are the same in both columns).
//
// Colors: open index.html?colors=tint, ?colors=ink or ?colors=dubois (the
// Du Bois edition, in the palette of W.E.B. Du Bois's 1900 data portraits).
// Page size: add &size=WIDTHxHEIGHT in inches, e.g. ?colors=tint&size=16x20.

// ✏️ TRY THIS: how much taller than "true scale" the heights are drawn.
// 1 = a meter up is as long as a meter across (the hikes look almost flat).
// Bigger numbers make taller ridges; the rows space themselves so no
// ridgeline is ever hidden (see rowBaselines).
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

const QUERY = new URLSearchParams(location.search);
const MODE = ["ink", "dubois"].includes(QUERY.get("colors")) ? QUERY.get("colors") : "tint";
// The Du Bois edition repaints everything, header and footnotes included,
// with the Du Bois palette (DUBOIS in shared/style.js).
if (MODE === "dubois") {
  Object.assign(PALETTE, { paper: DUBOIS.paper, ink: DUBOIS.ink, muted: DUBOIS.muted, faint: DUBOIS.faint });
}
// Du Bois fills by depth, front row first: crimson, then gold, then tan.
// Like the tints, they show depth, not data.
const DUBOIS_DEPTH = [DUBOIS.crimson, DUBOIS.gold, DUBOIS.tan];

// The page size in inches. The drawing is laid out to fit whatever this is.
const [PAGE_W, PAGE_H] = (QUERY.get("size") || `${POSTER_W_IN}x${POSTER_H_IN}`).split("x").map(Number);
// Tell the browser's print engine the same size, for the PDF export.
document.head.insertAdjacentHTML("beforeend", `<style>@page { size: ${PAGE_W}in ${PAGE_H}in; margin: 0; }</style>`);

// --- Layout, in inches (see inch() in shared/style.js) -------------------
const MARGIN = 1.25; // left and right page margin
const LABEL_COL = 3.25; // width of the text column left of the profiles
const LABEL_W = 3.0; // text in that column wraps to this width
const PLOT_X0 = MARGIN + LABEL_COL; // where 0 km sits
const SCALE_STRIP = 0.55; // room right of the plot for the scale bar
const AXIS_KM = 13.5; // the axis runs 0..13.5 km (longest hike is 13.45 km)
const PLOT_TOP = 3.1; // highest point any ridge (or its label) may reach
// A nearer ridge must stay at least this far below any ridge behind it, so
// every ridgeline stays in view and the high-point labels have room.
const RIDGE_CLEARANCE = 0.7;
const LABEL_GAP = 0.3; // space between one row's label block and the next
const BOTTOM_MARGIN = 1.25; // the credit line ends here, same as the side margins
const MAX_PLOT_W = PAGE_W - 2 * MARGIN - LABEL_COL - SCALE_STRIP; // widest the margins allow
const FOOTER_GAP = 0.5; // between the scale note and the footnotes
const AXIS_GAP = 0.3; // between the front row's baseline and the km axis
const TEXT_W = PAGE_W - 2 * MARGIN; // full text width, margin to margin
const NOTE_GAP = 1.5; // space between the two footnote columns
const NOTE_W = (TEXT_W - NOTE_GAP) / 2; // each footnote column

// The scales. Everything else is measured with these two functions.
// fitPlot() sets them once the trail data has loaded.
let plotW = MAX_PLOT_W; // width of the km axis on paper, in inches
let PX_PER_KM, PX_PER_M;
function setPlotWidth(widthIn) {
  plotW = widthIn;
  PX_PER_KM = inch(plotW) / AXIS_KM;
  PX_PER_M = (PX_PER_KM / 1000) * VERTICAL_STRETCH;
}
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
  createCanvas(inch(PAGE_W), inch(PAGE_H), SVG);
  noLoop();
  fitPlot();
  // Draw only once the fonts are in, then tell the export script we're done.
  loadPosterFonts().then(() => {
    drawPoster();
    document.body.dataset.layout = JSON.stringify(layoutReport());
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
  drawKmGrid(inch(PLOT_TOP) + blockShift, lastBase);

  // Back to front: each row paints over the rows drawn before it.
  ROWS.forEach((row, i) => {
    const t = trails[row.id];
    drawProfile(t, baselines[i], rowsBehindFront(i));
    const labelTop = drawRowLabel(t, row.route, baselines[i]);
    if (isFirstOfRegion(i)) drawRegionHeader(t, labelTop - inch(0.35));
  });

  drawScaleBar(lastBase);
  drawKmAxis(lastBase + inch(AXIS_GAP));
  drawFooter(footerTop());
}

// The km axis is as wide as the margins allow, unless that makes the block
// too tall for the page. Heights grow with the km scale (the stretch is fixed),
// so then we narrow the plot until the block just fits above the footnotes.
function fitPlot() {
  blockShift = 0;
  setPlotWidth(MAX_PLOT_W);
  overflowAtFullWidth = -roomLeft();
  if (roomLeft() >= 0) {
    // Spare height never goes between rows: half opens up under the header,
    // half stays above the footnotes.
    blockShift = roomLeft() / 2;
    return;
  }
  let lo = 1;
  let hi = MAX_PLOT_W;
  for (let i = 0; i < 40; i++) {
    setPlotWidth((lo + hi) / 2);
    if (roomLeft() >= 0) lo = plotW;
    else hi = plotW;
  }
  setPlotWidth(lo);
}
let overflowAtFullWidth = 0; // pixels the block would run over at full width
let blockShift = 0; // pixels the whole block moves down from PLOT_TOP

// Pixels to spare between the scale note and the footnote gap (negative = too tall).
function roomLeft() {
  const b = rowBaselines();
  return footerTop() - inch(FOOTER_GAP) - axisBlockHeight() - b[b.length - 1];
}

// What the layout came to, in inches, for comparing page sizes.
function layoutReport() {
  const b = rowBaselines();
  const r2 = (v) => Math.round(v * 100) / 100;
  return {
    page: `${PAGE_W}x${PAGE_H}`,
    plot_in: r2(plotW),
    max_plot_in: r2(MAX_PLOT_W),
    in_per_km: r2(PX_PER_KM / PPI),
    in_per_1000m: r2(up(1000) / PPI),
    block_top_to_scale_note_in: r2((b[b.length - 1] + axisBlockHeight()) / PPI - PLOT_TOP),
    overflow_at_full_width_in: r2(Math.max(0, overflowAtFullWidth) / PPI),
    spare_height_in: r2((roomLeft() + blockShift) / PPI),
    block_shift_in: r2(blockShift / PPI),
    pitches_in: b.slice(1).map((y, i) => r2((y - b[i]) / PPI)),
    overlap_in: b.slice(1).map((y, i) => r2((up(maxSmoothed(trails[ROWS[i + 1].id])) - (y - b[i])) / PPI)),
  };
}

// Where each row's baseline goes, worked out from the data. The back row sits
// just low enough for its tallest point to clear PLOT_TOP, and each nearer row
// moves down only as far as it must:
//   - its ridge stays RIDGE_CLEARANCE below every ridge behind it, so no line
//     is hidden (only fills are), and
//   - its label block (and region heading) fits under the row above's label.
function rowBaselines() {
  const out = [];
  ROWS.forEach((row, i) => {
    const t = trails[row.id];
    if (i === 0) {
      out.push(inch(PLOT_TOP) + blockShift + up(maxSmoothed(t)) + inch(LABEL_GAP));
      return;
    }
    let base = out[i - 1] + labelHeight(t, row.route) + inch(LABEL_GAP);
    if (isFirstOfRegion(i)) base += regionHeadingHeight() + inch(0.35);
    for (let j = 0; j < i; j++) {
      base = Math.max(base, out[j] + maxRise(t, trails[ROWS[j].id]) + inch(RIDGE_CLEARANCE));
    }
    out.push(base);
  });
  return out;
}

// How many rows of the same region sit in front of row i (0 = the front row
// of its region). Further back means paler; see depthTint in shared/style.js.
function rowsBehindFront(i) {
  return ROWS.filter((row, k) => k > i && trails[row.id].region === trails[ROWS[i].id].region).length;
}

function isFirstOfRegion(i) {
  return i === 0 || trails[ROWS[i - 1].id].region !== trails[ROWS[i].id].region;
}

// Every [km, smoothed m] point of a trail, extensions included.
function profilePoints(t) {
  const pts = t.samples.map((s) => [s[2] / 1000, s[4]]);
  for (const ext of t.extensions || []) {
    for (const s of ext.samples) pts.push([t.length_km + s[2] / 1000, s[4]]);
  }
  return pts;
}

function maxSmoothed(t) {
  return Math.max(...profilePoints(t).map((p) => p[1]));
}

// Height of a profile at any km, by straight-line interpolation between
// samples; null where the trail doesn't reach.
function heightAt(pts, km) {
  for (let k = 1; k < pts.length; k++) {
    const [a, ha] = pts[k - 1];
    const [b, hb] = pts[k];
    if (a <= km && km <= b) return b > a ? ha + ((hb - ha) * (km - a)) / (b - a) : ha;
  }
  return null;
}

// How far (in pixels) the front trail rises above the back trail at the
// worst km where both exist. If the rows were this close, they'd touch.
function maxRise(front, back) {
  const backPts = profilePoints(back);
  let rise = -Infinity;
  for (const [km, h] of profilePoints(front)) {
    const hb = heightAt(backPts, km);
    if (hb !== null) rise = Math.max(rise, up(h - hb));
  }
  return Math.max(rise, 0);
}

// --- Header -----------------------------------------------------------------
function drawHeader() {
  posterHeader(
    MARGIN,
    "Five trails, one scale",
    "Elevation profiles of five day hikes for January 2027, each drawn one-way from trailhead (left) " +
      "to viewpoint, all at the same scale so their lengths and heights compare." +
      (MODE === "dubois"
        ? " Du Bois edition: in the colors of W.E.B. Du Bois's data portraits for the 1900 Paris Exposition."
        : ""),
    12.5,
  );
}

function drawRegionHeader(t, bottom) {
  regionHeading(t, inch(MARGIN), bottom, LABEL_W);
}

// --- Grid, scale bar and axis -------------------------------------------------
function drawKmGrid(top, bottom) {
  // Light vertical lines every km, drawn first: the solid ridges cover
  // them, so they only show in the sky.
  stroke(PALETTE.faint);
  strokeWeight(0.75);
  for (let km = 0; km <= Math.floor(AXIS_KM); km++) {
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
  for (let km = 0; km <= Math.floor(AXIS_KM); km++) {
    stroke(PALETTE.ink);
    line(xKm(km), y, xKm(km), y + pt(4));
    noStroke();
    text(km, xKm(km), y + pt(6));
  }
  fill(PALETTE.ink);
  paragraph("km from trailhead, one-way", xKm(0), y + pt(20), 6, 10);
  fill(PALETTE.muted);
  paragraph(scaleNote(), xKm(0), y + pt(SCALE_NOTE_TOP_PT), plotW, SCALE_NOTE_PT);
}

// The exaggeration, stated in numbers worked out from the scales.
const SCALE_NOTE_TOP_PT = 36; // below the axis line
const SCALE_NOTE_PT = 9;
function scaleNote() {
  const inPerKm = PX_PER_KM / PPI;
  const inPer1000m = up(1000) / PPI;
  const depth = {
    ink: "",
    tint: " Paler ridges are further back; the tint shows depth, not data.",
    dubois: " Front to back, ridges are crimson, gold, then tan; the colors show depth, not data.",
  }[MODE];
  return (
    `Same scales in every row: 1 km across = ${inPerKm.toFixed(2)} in; 1,000 m up = ${inPer1000m.toFixed(2)} in, ` +
    `so heights are drawn ${VERTICAL_STRETCH}× the horizontal scale. Each baseline is sea level; ` +
    `nearer (lower) ridges hide the ones behind.${depth}`
  );
}

// From the front row's baseline to the end of the scale note, in pixels.
function axisBlockHeight() {
  const lines = wrapToWidth(scaleNote(), plotW, SCALE_NOTE_PT).length;
  return inch(AXIS_GAP) + pt(SCALE_NOTE_TOP_PT) + lines * pt(SCALE_NOTE_PT) * 1.4;
}

// --- One profile ----------------------------------------------------------------
function drawProfile(t, base, rowsBack) {
  const regionFill = PALETTE.regions[t.region].fill;
  const fills = {
    ink: [PALETTE.paper, PALETTE.inkLight],
    tint: [depthTint(regionFill, rowsBack), depthTint(regionFill, rowsBack + 1)],
    dubois: [DUBOIS_DEPTH[rowsBack], DUBOIS_DEPTH[rowsBack + 1]],
  }[MODE];
  const needed = (t.extensions || []).length ? fills : fills.slice(0, 1);
  if (needed.some((f) => !f)) throw new Error(`${t.id}: no ${MODE} fill ${rowsBack} rows back`);
  const [mainFill, extFill] = fills;

  // 1. Solid fills first: the main ridge, then any optional extension
  //    (Laguna Torre -> Mirador Maestri), which starts where the main
  //    trail ends and is filled with a lighter tint of the same color.
  ridge(t.samples, base, mainFill, null, 0);
  for (const ext of t.extensions || []) ridge(ext.samples, base, extFill, null, t.length_km);

  // 2. The baseline (sea level) under this trail only, so it doesn't run on
  //    as a stray line through the rows in front; nearer rows cover it.
  const endKm = t.length_km + (t.extensions || []).reduce((sum, e) => sum + e.length_km, 0);
  stroke(PALETTE.muted);
  strokeWeight(0.75);
  line(xKm(0), base, xKm(endKm), base);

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
function ridge(samples, base, fillColor, strokeColor, offsetKm) {
  const x = (s) => xKm(offsetKm + s[2] / 1000);
  const y = (s) => base - up(s[4]); // s[4] = smoothed elevation
  if (fillColor) {
    noStroke();
    fill(fillColor);
    beginShape();
    vertex(x(samples[0]), base);
    for (const s of samples) vertex(x(s), y(s));
    vertex(x(samples[samples.length - 1]), base);
    endShape(CLOSE);
  }
  if (strokeColor) {
    noFill();
    stroke(strokeColor);
    strokeWeight(1.6);
    strokeJoin(ROUND);
    beginShape();
    for (const s of samples) vertex(x(s), y(s));
    endShape();
  }
}

// A dot at the top of the drawn (smoothed) line, labeled with that height,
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
const NAME_PT = 20;

function labelLines(t, route) {
  const st = t.stats;
  const lines = [
    { s: route, size: 10, color: PALETTE.muted },
    { s: `${fmtKm(t.length_km)} km one-way · ${fmtKm(t.round_trip_km)} km round trip`, size: 10 },
    {
      s: `Start ${Math.round(st.start_m)} m · High ${Math.round(st.max_smoothed_m)} m · Net ${signed(st.net_m)} m`,
      size: 10,
    },
  ];
  for (const ext of t.extensions || []) {
    const total = t.length_km + ext.length_km;
    lines.push({
      s: `Dashed: on to ${ext.name.replace(" (optional)", "")}, ${fmtKm(total)} km one-way, high ${Math.round(ext.stats.max_smoothed_m)} m`,
      size: 9,
      color: PALETTE.muted,
    });
  }
  return lines;
}

// Height of the whole label block, name included, in pixels.
function labelHeight(t, route) {
  let h = pt(3) + pt(NAME_PT);
  for (const l of labelLines(t, route)) h += wrapToWidth(l.s, LABEL_W, l.size).length * pt(l.size) * 1.4;
  return h;
}

// Stacked upward from the baseline; returns the y of the block's top.
function drawRowLabel(t, route, base) {
  const lines = labelLines(t, route);
  const x = inch(MARGIN);
  let y = base;
  noStroke();
  textAlign(LEFT, BASELINE);
  textStyle(NORMAL);
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i];
    fill(l.color || PALETTE.ink);
    textSize(pt(l.size));
    const wrapped = wrapToWidth(l.s, LABEL_W, l.size);
    const lead = pt(l.size) * 1.4;
    wrapped.forEach((w, k) => text(w, x, y - (wrapped.length - 1 - k) * lead));
    y -= wrapped.length * lead;
  }
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(NAME_PT));
  text(t.name, x, y - pt(3));
  textStyle(NORMAL);
  return y - pt(3) - pt(NAME_PT);
}

function fmtKm(km) {
  return km.toFixed(1);
}
function signed(m) {
  const r = Math.round(m);
  return (r > 0 ? "+" : r < 0 ? "−" : "±") + Math.abs(r);
}

// --- Footer: notes on the data, then the credit line ----------------------------------
// Pinned to the bottom margin, so its height is worked out before drawing.
const NOTE_PT = 8.5;
const CREDIT_PT = 7.5;
const CREDIT_GAP = 0.35; // between the footnotes and the credit line

function footerTop() {
  const { notes, credit } = footerText();
  const noteLines = Math.max(...notes.map((n) => wrapToWidth(n, NOTE_W, NOTE_PT).length));
  const creditLines = wrapToWidth(credit, TEXT_W, CREDIT_PT).length;
  const height = noteLines * pt(NOTE_PT) * 1.4 + inch(CREDIT_GAP) + creditLines * pt(CREDIT_PT) * 1.4;
  return inch(PAGE_H - BOTTOM_MARGIN) - height;
}

function footerText() {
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

  // Fetch dates come from the data files, never typed in by hand.
  const dates = new Set();
  for (const t of all) {
    dates.add(t.sources.osm_fetched_at.slice(0, 10));
    for (const seg of [t, ...(t.extensions || [])]) {
      for (const d of seg.elevation_fetched_at) dates.add(d.slice(0, 10));
    }
  }
  return { notes, credit: creditLine(["osm", "elevation"], [...dates].sort().join(", ")) };
}

function drawFooter(top) {
  const { notes, credit } = footerText();
  noStroke();
  fill(PALETTE.muted);
  textStyle(NORMAL);
  const notesBottom = Math.max(
    paragraph(notes[0], inch(MARGIN), top, NOTE_W, NOTE_PT),
    paragraph(notes[1], inch(MARGIN + NOTE_W + NOTE_GAP), top, NOTE_W, NOTE_PT),
  );
  fill(PALETTE.ink);
  paragraph(credit, inch(MARGIN), notesBottom + inch(CREDIT_GAP), TEXT_W, CREDIT_PT);
}
