// Line poster: each trail seen from above, as a single line from
// OpenStreetMap, coloured by elevation along the way.
//
// Big idea: a MAP PROJECTION turns latitude/longitude into paper.
// For areas a few km across, a flat map is accurate enough if we treat
// degrees as kilometres, with one correction: lines of longitude get closer
// together away from the equator, so an east-west degree is shorter.
//   km north = degrees of latitude  x 111.2
//   km east  = degrees of longitude x 111.2 x cos(latitude)
// At 49-51°S, cos(latitude) is about 0.65, so without it every trail would
// look half again too wide.
//
// Every panel uses the SAME map scale (1:45,000 on the 18 x 24 in print),
// so the trails' sizes compare, and north is up in every panel.
//
// Colour = smoothed elevation from the pipeline (the same line the Range
// poster draws), on one shared scale: ELEVATION_RAMP in shared/style.js.

// ✏️ TRY THIS: the line weight in points. Thicker reads better from across
// a room; thinner shows the switchbacks. Try 2 or 4.
const LINE_PT = 3;

// The map scale: 1 cm on paper = this many cm on the ground.
const SCALE = 45000;
const IN_PER_KM = 100000 / 2.54 / SCALE; // 1 km is 100,000 cm, so ~0.875 in

// Panels, grouped by region. Torres del Paine runs west to east.
const BANDS = [
  [
    { id: "laguna_de_los_tres", route: "El Chaltén → Laguna de los Tres" },
    { id: "laguna_torre", route: "El Chaltén → Laguna Torre" },
  ],
  [
    { id: "glaciar_grey", route: "Paine Grande → Mirador Grey" },
    { id: "valle_frances", route: "Paine Grande → Mirador Británico" },
    { id: "base_de_las_torres", route: "Welcome Center → Mirador Base Torres" },
  ],
];

// --- Layout, in inches ---------------------------------------------------------
const MARGIN = 1.25;
const TEXT_W = POSTER_W_IN - 2 * MARGIN;
const PANEL_GAP = 0.5; // between panels in a band
const LABEL_H = 0.9; // panel label block above each map
const LABEL_GAP = 0.3; // between a panel label and the top of its map
const FIRST_BAND_TOP = 3.15; // where the first region heading's rule sits
const BAND_GAP = 0.55; // from the bottom of one band's maps to the next rule

let trails = {};

function preload() {
  for (const band of BANDS) {
    for (const p of band) trails[p.id] = loadJSON(`../../data/processed/trails/${p.id}.json`);
  }
}

function setup() {
  createCanvas(inch(POSTER_W_IN), inch(POSTER_H_IN), SVG);
  noLoop();
  loadPosterFonts().then(() => {
    drawPoster();
    document.body.dataset.done = "1";
  });
}

function draw() {}

function drawPoster() {
  background(PALETTE.paper);
  textFont(FONT);
  posterHeader(
    MARGIN,
    "Five trails from above",
    "Each hike as one line from OpenStreetMap, north up, all at the same map scale; " +
      "the colour shows how high the trail is along the way.",
    12.5,
  );

  let bandBottom = 0;
  BANDS.forEach((band, b) => {
    const top = b === 0 ? inch(FIRST_BAND_TOP) : bandBottom + inch(BAND_GAP);
    regionHeading(trails[band[0].id], inch(MARGIN), top + regionHeadingHeight(), TEXT_W);
    // Panels side by side, each as wide as its trail at the shared scale.
    let x = inch(MARGIN);
    const mapTop = top + regionHeadingHeight() + inch(0.35) + inch(LABEL_H);
    for (const p of band) {
      const t = trails[p.id];
      const proj = projection(t);
      drawPanelLabel(t, p.route, x, mapTop - inch(LABEL_GAP), proj.widthIn);
      drawTrail(t, proj, x, mapTop);
      bandBottom = Math.max(bandBottom, mapTop + inch(proj.heightIn));
      x += inch(proj.widthIn + PANEL_GAP);
    }
  });

  const keyTop = bandBottom + inch(0.6);
  drawLegend(keyTop);
  drawFooter(keyTop + inch(1.2));
}

// --- Projection -------------------------------------------------------------------
// Every point of a trail (main line and extensions), in km east and km
// north of the trail's own south-west corner.
function projection(t) {
  const lines = [t.line, ...(t.extensions || []).map((e) => e.line)];
  const all = lines.flat();
  const lat0 = all.reduce((s, p) => s + p[0], 0) / all.length; // the trail's middle latitude
  const kmPerDegLat = (Math.PI / 180) * EARTH_RADIUS_M / 1000;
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
function drawTrail(t, proj, left, top) {
  const px = (p) => left + inch(proj.x(p));
  const py = (p) => top + inch(proj.y(p));
  // The optional extension first (dashed), so the main line sits on top.
  for (const ext of t.extensions || []) {
    colouredLine(ext.line, ext.samples, px, py, true);
    const end = ext.line[ext.line.length - 1];
    endDot(px(end), py(end));
    noStroke();
    fill(PALETTE.muted);
    textSize(pt(8.5));
    textAlign(LEFT, CENTER);
    text("Mirador Maestri (optional)", px(end) + pt(8), py(end));
  }
  colouredLine(t.line, t.samples, px, py);
  startRing(px(t.line[0]), py(t.line[0]));
  endDot(px(t.line[t.line.length - 1]), py(t.line[t.line.length - 1]));
}

// Draw a line point to point, each short piece coloured by the elevation
// at its middle. The OSM line has more points than the 25 m elevation
// samples, so we find each point's distance along the trail and read the
// smoothed height there from the samples.
//
// Dashed lines need care: a dash pattern restarts on every piece we draw,
// and most pieces are shorter than one dash, so it would look solid.
// Instead we walk along the whole line and cut it into dashes ourselves.
function colouredLine(pts, samples, px, py, dashed = false) {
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
      stroke(elevationColour(smoothedAt(samples, (dist[i - 1] + dist[i]) / 2)));
      line(px(pts[i - 1]), py(pts[i - 1]), px(pts[i]), py(pts[i]));
    }
    return;
  }
  // Dash and gap lengths in metres on the ground, from their size on paper.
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
    stroke(elevationColour(smoothedAt(samples, (start + end) / 2)));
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

// Name, route and numbers above each map, wrapped to the panel's width
// (at least 2.6 in, so a narrow trail still gets a readable label).
function drawPanelLabel(t, route, x, bottom, widthIn) {
  const w = Math.max(widthIn, 2.6);
  const st = t.stats;
  const lines = [
    { s: route, size: 9.5, colour: PALETTE.muted },
    { s: `${fmtKm(t.length_km)} km one-way · Start ${Math.round(st.start_m)} m · High ${Math.round(st.max_smoothed_m)} m`, size: 9.5 },
  ];
  let y = bottom;
  noStroke();
  textAlign(LEFT, BASELINE);
  textStyle(NORMAL);
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i];
    const wrapped = wrapToWidth(l.s, w, l.size);
    const lead = pt(l.size) * 1.4;
    fill(l.colour || PALETTE.ink);
    textSize(pt(l.size));
    wrapped.forEach((s, k) => text(s, x, y - (wrapped.length - 1 - k) * lead));
    y -= wrapped.length * lead;
  }
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(16));
  text(t.name, x, y - pt(3));
  textStyle(NORMAL);
}

function fmtKm(km) {
  return km.toFixed(1);
}

// --- Key: elevation colours, start/end marks, scale bar, north -------------------------
function drawLegend(top) {
  const x0 = inch(MARGIN);
  noStroke();
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(10));
  textAlign(LEFT, BASELINE);
  text("Elevation along the trail", x0, top);
  textStyle(NORMAL);

  // Gradient bar from thin vector slices.
  const barW = inch(5);
  const barY = top + pt(8);
  const barH = inch(0.18);
  const n = 200;
  for (let i = 0; i < n; i++) {
    fill(elevationColour((i / (n - 1)) * 1200));
    rect(x0 + (i * barW) / n, barY, barW / n + 0.6, barH);
  }
  fill(PALETTE.ink);
  textSize(pt(8.5));
  textAlign(CENTER, TOP);
  for (let m = 0; m <= 1200; m += 200) {
    const x = x0 + (m / 1200) * barW;
    stroke(PALETTE.ink);
    strokeWeight(0.75);
    line(x, barY + barH, x, barY + barH + pt(3));
    noStroke();
    text(m === 1200 ? "1200 m" : m, x, barY + barH + pt(4));
  }

  // Start / end marks.
  const kx = x0 + barW + inch(0.8);
  startRing(kx, barY + barH / 2);
  noStroke();
  fill(PALETTE.ink);
  textSize(pt(9));
  textAlign(LEFT, CENTER);
  text("start (trailhead)", kx + pt(10), barY + barH / 2);
  endDot(kx + inch(1.6), barY + barH / 2);
  noStroke();
  fill(PALETTE.ink);
  text("end (viewpoint)", kx + inch(1.6) + pt(10), barY + barH / 2);
  stroke(PALETTE.ink);
  strokeWeight(pt(LINE_PT));
  drawingContext.setLineDash([pt(LINE_PT) * 1.6, pt(LINE_PT) * 1.4]);
  line(kx + inch(3.05), barY + barH / 2, kx + inch(3.5), barY + barH / 2);
  drawingContext.setLineDash([]);
  noStroke();
  text("optional extension", kx + inch(3.6), barY + barH / 2);

  // Scale bar (0-1-2 km) and north arrow, right-aligned to the margin.
  const sx = inch(POSTER_W_IN - MARGIN) - inch(2 * IN_PER_KM);
  const sy = barY + barH;
  stroke(PALETTE.ink);
  strokeWeight(1);
  line(sx, sy, sx + inch(2 * IN_PER_KM), sy);
  for (let k = 0; k <= 2; k++) line(sx + inch(k * IN_PER_KM), sy - pt(4), sx + inch(k * IN_PER_KM), sy);
  noStroke();
  fill(PALETTE.ink);
  textSize(pt(8.5));
  textAlign(CENTER, TOP);
  for (let k = 0; k <= 2; k++) text(k === 2 ? "2 km" : k, sx + inch(k * IN_PER_KM), sy + pt(3));
  textAlign(LEFT, BASELINE);
  text(`Scale 1:${SCALE.toLocaleString("en-US")} · north up`, sx, top);
  // North arrow: a small triangle above the scale bar's left end.
  const ax = sx - inch(0.35);
  triangle(ax, sy - pt(18), ax - pt(5), sy, ax + pt(5), sy);
  textAlign(CENTER, BOTTOM);
  textStyle(BOLD);
  text("N", ax, sy - pt(19));
  textStyle(NORMAL);
}

// --- Footer -----------------------------------------------------------------------------------
function drawFooter(top) {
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
    "Colour shows the trail's elevation, sampled every 25 m from a 90 m surface model (which includes tree " +
      "canopy and glacier ice) and smoothed over about 100 m — the same line the Range poster draws. " +
      `In El Chaltén the two trailheads are ${startGapKm.toFixed(1)} km apart; ` +
      (sameStart ? "in Torres del Paine, French Valley and Grey Glacier both start at Paine Grande." : ""),
  ];
  const NOTE_W = 7.0;
  noStroke();
  fill(PALETTE.muted);
  textStyle(NORMAL);
  const bottom = Math.max(
    paragraph(notes[0], inch(MARGIN), top, NOTE_W, 8.5),
    paragraph(notes[1], inch(MARGIN + TEXT_W - NOTE_W), top, NOTE_W, 8.5),
  );

  const dates = new Set();
  for (const t of all) {
    dates.add(t.sources.osm_fetched_at.slice(0, 10));
    for (const seg of [t, ...(t.extensions || [])]) {
      for (const d of seg.elevation_fetched_at) dates.add(d.slice(0, 10));
    }
  }
  fill(PALETTE.ink);
  paragraph(creditLine(["osm", "elevation"], [...dates].sort().join(", ")), inch(MARGIN), bottom + inch(0.35), TEXT_W, 7.5);
}
