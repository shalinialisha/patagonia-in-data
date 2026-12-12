// Line poster: each trail seen from above, as a single line from
// OpenStreetMap, colored by elevation along the way.
//
// Big idea: a MAP PROJECTION turns latitude/longitude into paper.
// For areas a few km across, a flat map is accurate enough if we treat
// degrees as kilometers, with one correction: lines of longitude get closer
// together away from the equator, so an east-west degree is shorter.
//   km north = degrees of latitude  x 111.2
//   km east  = degrees of longitude x 111.2 x cos(latitude)
// At 49-51°S, cos(latitude) is about 0.65, so without it every trail would
// look half again too wide.
//
// Every panel uses the SAME map scale, so the trails' sizes compare, and
// north is up in every panel. chooseScale() picks the largest round scale
// that fits the 16 x 20 in page.
//
// Color = smoothed elevation from the pipeline (the same line the Range
// poster draws), on one shared scale: ELEVATION_RAMP in shared/style.js.
//
// index.html?sheet=testprint draws a US Letter check sheet instead: the two
// lowest trails and the color key at the poster's exact size, to print at
// 100% and judge how the pale end of the color scale holds up on paper.

// ✏️ TRY THIS: the line weight in points. Thicker reads better from across
// a room; thinner shows the switchbacks. Try 2 or 4.
const LINE_PT = 3;

// Round map scales to try, largest first. 1:65,000 means 1 cm on paper is
// 65,000 cm (650 m) on the ground.
const ROUND_SCALES = [45000, 50000, 55000, 60000, 65000, 70000, 75000, 80000, 90000, 100000];
let SCALE;
let IN_PER_KM;
function setScale(scale) {
  SCALE = scale;
  IN_PER_KM = 100000 / 2.54 / scale; // 1 km is 100,000 cm; 2.54 cm to the inch
}

// Panels, grouped by region. Torres del Paine runs west to east.
// startAt / endAt: which side of the point its label sits on, chosen by eye
// so no label crosses its own line (right, left, above or below).
const BANDS = [
  [
    {
      id: "laguna_de_los_tres", route: "El Chaltén → Laguna de los Tres",
      start: "El Chaltén", startAt: "left", end: "Laguna de los Tres", endAt: "below",
    },
    {
      id: "laguna_torre", route: "El Chaltén → Laguna Torre",
      start: "El Chaltén", startAt: "above", end: "Laguna Torre", endAt: "left",
    },
  ],
  [
    {
      id: "glaciar_grey", route: "Paine Grande → Mirador Grey",
      start: "Paine Grande", startAt: "below", end: "Mirador Grey", endAt: "right",
    },
    {
      id: "valle_frances", route: "Paine Grande → Mirador Británico",
      start: "Paine Grande", startAt: "right", end: "Mirador Británico", endAt: "right",
    },
    {
      id: "base_de_las_torres", route: "Welcome Center → Mirador Base Torres",
      start: "Welcome Center", startAt: "above", end: "Mirador Base Torres", endAt: "left",
    },
  ],
];

// --- Layout, in inches ---------------------------------------------------------
const MARGIN = 1.25;
const BOTTOM_MARGIN = 1.25; // the credit line ends here, same as the sides
const TEXT_W = POSTER_W_IN - 2 * MARGIN;
const PANEL_GAP = 0.5; // smallest gap between panels in a band
const LABEL_MIN_W = 3.3; // a narrow trail still gets a one-line label
const FIRST_BAND_TOP = 3.0; // where the first region heading's rule sits
const BAND_GAP = 0.5; // from the bottom of one band's maps to the next rule
const LABEL_H = 1.15; // from under a region heading to the top of its maps
const LABEL_GAP = 0.3; // between a panel label and the top of its map
const KEY_H = 0.75; // height of the key row
const KEY_GAP = 0.3; // between the key and the footnotes
const NOTE_GAP = 1.5; // between the two footnote columns
const NOTE_W = (TEXT_W - NOTE_GAP) / 2;
const NOTE_PT = 8.5;
const CREDIT_PT = 7.5;
const CREDIT_GAP = 0.35;

// Test-print sheet (US Letter), in inches. Everything on it is the same
// size as on the poster, so it must be printed at 100%.
const SHEET = new URLSearchParams(location.search).get("sheet");
const TEST_W = 8.5;
const TEST_H = 11;
const TEST_MARGIN = 0.5;
if (SHEET === "testprint") {
  document.head.insertAdjacentHTML("beforeend", `<style>@page { size: ${TEST_W}in ${TEST_H}in; margin: 0; }</style>`);
}

let trails = {};
let blockShift = 0; // pixels the maps move down from FIRST_BAND_TOP

function preload() {
  for (const band of BANDS) {
    for (const p of band) trails[p.id] = loadJSON(`../../data/processed/trails/${p.id}.json`);
  }
}

function setup() {
  const test = SHEET === "testprint";
  createCanvas(inch(test ? TEST_W : POSTER_W_IN), inch(test ? TEST_H : POSTER_H_IN), SVG);
  noLoop();
  chooseScale(); // always the poster's scale, even on the test sheet
  loadPosterFonts().then(() => {
    if (test) drawTestPrint();
    else drawPoster();
    document.body.dataset.layout = JSON.stringify(layoutReport());
    document.body.dataset.done = "1";
  });
}

function draw() {}

// The largest round scale at which every band fits the page width and all
// the maps end above the key. Spare height goes half under the header and
// half above the key, as on the Range poster, never between bands.
function chooseScale() {
  blockShift = 0;
  for (const scale of ROUND_SCALES) {
    setScale(scale);
    if (roomLeft() >= 0 && BANDS.every((band) => bandWidthIn(band) <= TEXT_W)) break;
  }
  blockShift = Math.max(0, roomLeft()) / 2;
}

// Pixels between the bottom of the maps and the top of the key.
function roomLeft() {
  const tops = bandTops();
  const last = BANDS.length - 1;
  return keyTop() - inch(KEY_GAP) - (mapTop(tops[last]) + bandHeight(BANDS[last]));
}

function keyTop() {
  return footerTop() - inch(KEY_GAP) - inch(KEY_H);
}

function bandHeight(band) {
  return Math.max(...band.map((p) => inch(projection(trails[p.id]).heightIn)));
}

function panelWidthIn(p) {
  return Math.max(projection(trails[p.id]).widthIn, LABEL_MIN_W);
}

function bandWidthIn(band) {
  return band.reduce((sum, p) => sum + panelWidthIn(p), 0) + PANEL_GAP * (band.length - 1);
}

// Where each band's region heading rule sits.
function bandTops() {
  const tops = [inch(FIRST_BAND_TOP) + blockShift];
  for (let b = 1; b < BANDS.length; b++) {
    tops.push(mapTop(tops[b - 1]) + bandHeight(BANDS[b - 1]) + inch(BAND_GAP));
  }
  return tops;
}

function mapTop(bandTop) {
  return bandTop + regionHeadingHeight() + inch(LABEL_H);
}

// What the layout came to, in inches.
function layoutReport() {
  const r2 = (v) => Math.round(v * 100) / 100;
  return {
    scale: SCALE,
    in_per_km: r2(IN_PER_KM),
    band_widths_in: BANDS.map((b) => r2(bandWidthIn(b))),
    spare_height_in: r2((roomLeft() + blockShift) / PPI),
    block_shift_in: r2(blockShift / PPI),
  };
}

function drawPoster() {
  background(PALETTE.paper);
  textFont(FONT);
  posterHeader(
    MARGIN,
    "Five trails from above",
    "Each hike as one line from OpenStreetMap, north up, all at the same map scale; " +
      "the color shows how high the trail is along the way.",
    12.5,
  );

  const tops = bandTops();
  BANDS.forEach((band, b) => {
    const top = tops[b];
    regionHeading(trails[band[0].id], inch(MARGIN), top + regionHeadingHeight(), TEXT_W);
    // Panels share out the band's width, each as wide as its trail at the
    // shared scale, so the last one ends at the right margin.
    const used = band.reduce((sum, p) => sum + panelWidthIn(p), 0);
    const gap = band.length > 1 ? Math.min((TEXT_W - used) / (band.length - 1), 2) : 0;
    let x = inch(MARGIN);
    for (const p of band) {
      const t = trails[p.id];
      const proj = projection(t);
      const yMap = mapTop(top);
      drawPanelLabel(t, p.route, x, yMap - inch(LABEL_GAP));
      drawTrail(t, p, proj, x, yMap);
      x += inch(panelWidthIn(p) + gap);
    }
  });

  drawLegend(keyTop() + pt(10));
  drawFooter(footerTop());
}

// --- Test-print sheet --------------------------------------------------------------
// Grey Glacier and French Valley at the poster's scale and line weight, with
// the color key and a one-inch bar to confirm it printed at 100%.
function drawTestPrint() {
  background(PALETTE.paper);
  textFont(FONT);
  const x0 = inch(TEST_MARGIN);
  noStroke();
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(14));
  textAlign(LEFT, BASELINE);
  text("Line poster test print: print at 100% (Actual size)", x0, inch(0.8));
  textStyle(NORMAL);
  fill(PALETTE.muted);
  textSize(pt(9));
  text(`Same scale (1:${SCALE.toLocaleString("en-US")}) and line weight (${LINE_PT} pt) as the 16 × 20 in poster. Not a poster.`, x0, inch(1.02));
  // The bar should measure exactly one inch on the printed page.
  const barY = inch(1.2);
  stroke(PALETTE.ink);
  strokeWeight(1);
  line(x0, barY, x0 + inch(1), barY);
  line(x0, barY - pt(3), x0, barY + pt(3));
  line(x0 + inch(1), barY - pt(3), x0 + inch(1), barY + pt(3));
  noStroke();
  fill(PALETTE.ink);
  textSize(pt(8.5));
  textAlign(LEFT, CENTER);
  text("this bar should measure exactly 1 in", x0 + inch(1) + pt(6), barY);

  const panels = BANDS[1].filter((p) => p.id === "glaciar_grey" || p.id === "valle_frances");
  const mapY = inch(2.25);
  let x = x0;
  let bottom = mapY;
  for (const p of panels) {
    const t = trails[p.id];
    const proj = projection(t);
    drawPanelLabel(t, p.route, x, mapY - inch(LABEL_GAP));
    drawTrail(t, p, proj, x, mapY);
    bottom = Math.max(bottom, mapY + inch(proj.heightIn));
    x += inch(panelWidthIn(p) + PANEL_GAP);
  }

  const keyY = bottom + inch(0.45);
  drawColorKey(x0, keyY);
  drawScaleKey(inch(TEST_W - TEST_MARGIN), keyY);
  fill(PALETTE.ink);
  noStroke();
  textStyle(NORMAL);
  paragraph(
    creditLine(["osm", "elevation"], fetchDates(panels.map((p) => trails[p.id]))),
    x0,
    inch(TEST_H) - inch(TEST_MARGIN) - inch(0.5),
    TEST_W - 2 * TEST_MARGIN,
    CREDIT_PT,
  );
}

// --- Projection -------------------------------------------------------------------
// Every point of a trail (main line and extensions), in km east and km
// north of the trail's own south-west corner.
function projection(t) {
  const lines = [t.line, ...(t.extensions || []).map((e) => e.line)];
  const all = lines.flat();
  const lat0 = all.reduce((s, p) => s + p[0], 0) / all.length; // the trail's middle latitude
  const kmPerDegLat = ((Math.PI / 180) * EARTH_RADIUS_M) / 1000;
  const kmPerDegLon = kmPerDegLat * Math.cos(radians(lat0));
  const east = (p) => p[1] * kmPerDegLon;
  const north = (p) => p[0] * kmPerDegLat;
  const minE = Math.min(...all.map(east));
  const maxN = Math.max(...all.map(north));
  return {
    // Paper position (in inches from the panel's top-left) of a [lat, lon].
    x: (p) => (east(p) - minE) * IN_PER_KM,
    y: (p) => (maxN - north(p)) * IN_PER_KM, // north up: further north, smaller y
    widthIn: (Math.max(...all.map(east)) - minE) * IN_PER_KM,
    heightIn: (maxN - Math.min(...all.map(north))) * IN_PER_KM,
  };
}

// --- One trail ----------------------------------------------------------------------
function drawTrail(t, panel, proj, left, top) {
  const px = (p) => left + inch(proj.x(p));
  const py = (p) => top + inch(proj.y(p));
  // The optional extension first (dashed), so the main line sits on top.
  for (const ext of t.extensions || []) {
    coloredLine(ext.line, ext.samples, px, py, true);
    const end = ext.line[ext.line.length - 1];
    endDot(px(end), py(end));
    pointLabel("Mirador Maestri (optional)", px(end), py(end), "right");
  }
  coloredLine(t.line, t.samples, px, py);
  const first = t.line[0];
  const last = t.line[t.line.length - 1];
  startRing(px(first), py(first));
  endDot(px(last), py(last));
  pointLabel(panel.start, px(first), py(first), panel.startAt);
  pointLabel(panel.end, px(last), py(last), panel.endAt);
}

// A start or end point's name, in small type beside its mark.
function pointLabel(s, x, y, side) {
  const off = pt(8);
  noStroke();
  fill(PALETTE.muted);
  textStyle(NORMAL);
  textSize(pt(8.5));
  if (side === "right") {
    textAlign(LEFT, CENTER);
    text(s, x + off, y);
  } else if (side === "left") {
    textAlign(RIGHT, CENTER);
    text(s, x - off, y);
  } else if (side === "above") {
    textAlign(RIGHT, BOTTOM); // ends at the mark, so it can't pass the margin
    text(s, x + pt(5), y - off);
  } else {
    textAlign(LEFT, TOP);
    text(s, x - pt(3), y + off);
  }
}

// Draw a line point to point, each short piece colored by the elevation
// at its middle. The OSM line has more points than the 25 m elevation
// samples, so we find each point's distance along the trail and read the
// smoothed height there from the samples.
//
// Dashed lines need care: a dash pattern restarts on every piece we draw,
// and most pieces are shorter than one dash, so it would look solid.
// Instead we walk along the whole line and cut it into dashes ourselves.
function coloredLine(pts, samples, px, py, dashed = false) {
  let d = 0;
  const dist = [0];
  for (let i = 1; i < pts.length; i++) {
    d += haversineM(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    dist.push(d);
  }
  strokeWeight(pt(LINE_PT));
  strokeCap(ROUND);
  noFill();
  if (!dashed) {
    for (let i = 1; i < pts.length; i++) {
      stroke(elevationColor(smoothedAt(samples, (dist[i - 1] + dist[i]) / 2)));
      line(px(pts[i - 1]), py(pts[i - 1]), px(pts[i]), py(pts[i]));
    }
    return;
  }
  // Dash and gap lengths in meters on the ground, from their size on paper.
  const mPerPx = 1000 / inch(IN_PER_KM);
  const dash = pt(LINE_PT) * 2.2 * mPerPx;
  const gap = pt(LINE_PT) * 1.8 * mPerPx;
  // Point at a distance along the line, by interpolating between vertices.
  const at = (m) => {
    let i = 1;
    while (i < dist.length - 1 && dist[i] < m) i++;
    const f = (m - dist[i - 1]) / (dist[i] - dist[i - 1] || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
  };
  for (let start = 0; start < d; start += dash + gap) {
    const end = Math.min(start + dash, d);
    stroke(elevationColor(smoothedAt(samples, (start + end) / 2)));
    beginShape();
    // The dash follows the trail: its two ends plus any vertices between.
    vertex(px(at(start)), py(at(start)));
    for (let i = 0; i < pts.length; i++) {
      if (dist[i] > start && dist[i] < end) vertex(px(pts[i]), py(pts[i]));
    }
    vertex(px(at(end)), py(at(end)));
    endShape();
  }
}

// Smoothed elevation at a distance (m) along the trail, interpolated
// between the two nearest samples ([lat, lon, m, raw, smoothed]).
function smoothedAt(samples, m) {
  if (m <= samples[0][2]) return samples[0][4];
  for (let i = 1; i < samples.length; i++) {
    if (m <= samples[i][2]) {
      const [a, b] = [samples[i - 1], samples[i]];
      return a[4] + ((b[4] - a[4]) * (m - a[2])) / (b[2] - a[2]);
    }
  }
  return samples[samples.length - 1][4];
}

// Start: an open ring. End: a filled dot. Both in ink, with a paper halo
// so they read on top of the line.
function startRing(x, y) {
  stroke(PALETTE.paper);
  strokeWeight(pt(LINE_PT) + 3);
  noFill();
  circle(x, y, pt(9));
  stroke(PALETTE.ink);
  strokeWeight(1.5);
  fill(PALETTE.paper);
  circle(x, y, pt(9));
}
function endDot(x, y) {
  stroke(PALETTE.paper);
  strokeWeight(2);
  fill(PALETTE.ink);
  circle(x, y, pt(8));
}

// Name, route and numbers above each map, on one line each.
function drawPanelLabel(t, route, x, bottom) {
  const st = t.stats;
  const stats = `${fmtKm(t.length_km)} km one-way · Start ${Math.round(st.start_m)} m · High ${Math.round(st.max_smoothed_m)} m`;
  noStroke();
  textAlign(LEFT, BASELINE);
  textStyle(NORMAL);
  textSize(pt(9.5));
  fill(PALETTE.ink);
  text(stats, x, bottom);
  fill(PALETTE.muted);
  text(route, x, bottom - pt(9.5) * 1.4);
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(16));
  text(t.name, x, bottom - pt(9.5) * 2.8 - pt(3));
  textStyle(NORMAL);
}

function fmtKm(km) {
  return km.toFixed(1);
}

// --- Key: elevation colors, start/end marks, scale bar, north -------------------------
function drawLegend(top) {
  const x0 = inch(MARGIN);
  const barW = inch(KEY_BAR_W);
  const barY = top + pt(8);
  const barH = inch(KEY_BAR_H);
  drawColorKey(x0, top);

  // Start / end marks.
  const midY = barY + barH / 2;
  const kx = x0 + barW + inch(0.65);
  startRing(kx, midY);
  noStroke();
  fill(PALETTE.ink);
  textSize(pt(9));
  textAlign(LEFT, CENTER);
  text("start", kx + pt(10), midY);
  endDot(kx + inch(0.85), midY);
  noStroke();
  fill(PALETTE.ink);
  text("end", kx + inch(0.85) + pt(10), midY);
  stroke(PALETTE.muted);
  strokeWeight(pt(LINE_PT));
  strokeCap(ROUND);
  drawingContext.setLineDash([pt(LINE_PT) * 2.2, pt(LINE_PT) * 1.8]);
  line(kx + inch(1.55), midY, kx + inch(2.0), midY);
  drawingContext.setLineDash([]);
  noStroke();
  text("optional extension", kx + inch(2.1), midY);

  drawScaleKey(inch(POSTER_W_IN - MARGIN), top);
}

const KEY_BAR_W = 3.6;
const KEY_BAR_H = 0.18;

function drawColorKey(x0, top) {
  noStroke();
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(10));
  textAlign(LEFT, BASELINE);
  text("Elevation along the trail", x0, top);
  textStyle(NORMAL);

  // Gradient bar from thin vector slices.
  const barW = inch(KEY_BAR_W);
  const barY = top + pt(8);
  const barH = inch(KEY_BAR_H);
  const n = 200;
  for (let i = 0; i < n; i++) {
    fill(elevationColor((i / (n - 1)) * 1200));
    rect(x0 + (i * barW) / n, barY, barW / n + 0.6, barH);
  }
  fill(PALETTE.ink);
  textSize(pt(8.5));
  textAlign(CENTER, TOP);
  for (let m = 0; m <= 1200; m += 300) {
    const x = x0 + (m / 1200) * barW;
    stroke(PALETTE.ink);
    strokeWeight(0.75);
    line(x, barY + barH, x, barY + barH + pt(3));
    noStroke();
    text(m === 1200 ? "1200 m" : m, x, barY + barH + pt(4));
  }
}

// Scale bar (0-1-2 km) and north arrow, right-aligned to `right`.
function drawScaleKey(right, top) {
  const sy = top + pt(8) + inch(KEY_BAR_H);
  const sx = right - inch(2 * IN_PER_KM);
  stroke(PALETTE.ink);
  strokeWeight(1);
  line(sx, sy, right, sy);
  for (let k = 0; k <= 2; k++) line(sx + inch(k * IN_PER_KM), sy - pt(4), sx + inch(k * IN_PER_KM), sy);
  noStroke();
  fill(PALETTE.ink);
  textSize(pt(8.5));
  textAlign(CENTER, TOP);
  for (let k = 0; k < 2; k++) text(k, sx + inch(k * IN_PER_KM), sy + pt(3));
  textAlign(RIGHT, TOP);
  text("2 km", right, sy + pt(3));
  textAlign(RIGHT, BASELINE);
  text(`Scale 1:${SCALE.toLocaleString("en-US")} · north up`, right, top);
  // North arrow: a small triangle left of the scale bar.
  const ax = sx - inch(0.5);
  triangle(ax, sy - pt(18), ax - pt(5), sy, ax + pt(5), sy);
  textAlign(CENTER, BOTTOM);
  textStyle(BOLD);
  text("N", ax, sy - pt(19));
  textStyle(NORMAL);
}

// --- Footer -----------------------------------------------------------------------------------
// Pinned to the bottom margin, so its height is worked out before drawing.
function footerTop() {
  const { notes, credit } = footerText();
  const noteLines = Math.max(...notes.map((n) => wrapToWidth(n, NOTE_W, NOTE_PT).length));
  const creditLines = wrapToWidth(credit, TEXT_W, CREDIT_PT).length;
  const height = noteLines * pt(NOTE_PT) * 1.4 + inch(CREDIT_GAP) + creditLines * pt(CREDIT_PT) * 1.4;
  return inch(POSTER_H_IN - BOTTOM_MARGIN) - height;
}

function footerText() {
  const all = BANDS.flat().map((p) => trails[p.id]);
  const byId = (id) => trails[id];
  // Facts worked out from the data, not typed in.
  const startGapKm =
    haversineM(...byId("laguna_de_los_tres").line[0], ...byId("laguna_torre").line[0]) / 1000;
  const sameStart =
    haversineM(...byId("valle_frances").line[0], ...byId("glaciar_grey").line[0]) < 1;
  const notes = [
    "Trail lines are OpenStreetMap ways, joined into one line from trailhead to viewpoint and drawn exactly " +
      "as mapped (no smoothing of the route). Each panel is a flat map: east-west distances are scaled by the " +
      "cosine of the trail's middle latitude, which keeps distances true to well under 1% across a few km. " +
      "Panels are placed side by side for comparison, not in their real positions.",
    "Color shows the trail's elevation, sampled every 25 m from a 90 m surface model (which includes tree " +
      "canopy and glacier ice) and smoothed over about 100 m, the same line the Range poster draws. " +
      `In El Chaltén the two trailheads are ${startGapKm.toFixed(1)} km apart; ` +
      (sameStart ? "in Torres del Paine, French Valley and Grey Glacier both start at Paine Grande." : ""),
  ];
  return { notes, credit: creditLine(["osm", "elevation"], fetchDates(all)) };
}

// Fetch dates come from the data files, never typed in by hand.
function fetchDates(list) {
  const dates = new Set();
  for (const t of list) {
    dates.add(t.sources.osm_fetched_at.slice(0, 10));
    for (const seg of [t, ...(t.extensions || [])]) {
      for (const d of seg.elevation_fetched_at) dates.add(d.slice(0, 10));
    }
  }
  return [...dates].sort().join(", ");
}

function drawFooter(top) {
  const { notes, credit } = footerText();
  noStroke();
  fill(PALETTE.muted);
  textStyle(NORMAL);
  const bottom = Math.max(
    paragraph(notes[0], inch(MARGIN), top, NOTE_W, NOTE_PT),
    paragraph(notes[1], inch(MARGIN + TEXT_W - NOTE_W), top, NOTE_W, NOTE_PT),
  );
  fill(PALETTE.ink);
  paragraph(credit, inch(MARGIN), bottom + inch(CREDIT_GAP), TEXT_W, CREDIT_PT);
}
