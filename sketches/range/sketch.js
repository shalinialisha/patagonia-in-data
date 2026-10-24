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
// Data: data/processed/trails/<id>.json from the Python pipeline. Each
// sample is [lat, lon, metres from start, raw elevation m, smoothed m].
// We draw the smoothed column and print the raw start / high point / net.

// ✏️ TRY THIS: how much taller than "true scale" the heights are drawn.
// 1 = a metre up is as long as a metre across (the hikes look almost flat);
// 2 = heights doubled. Try 1, 3 or 4 and re-export. If you change it, the
// poster's scale note updates itself.
const VERTICAL_STRETCH = 2;

// Which trails, top to bottom, with a short route line for each label.
// Names, numbers and lines all come from the JSON; only these route
// wordings live here.
const ROWS = [
  { id: "laguna_de_los_tres", route: "El Chaltén → Laguna de los Tres" },
  { id: "laguna_torre", route: "El Chaltén → Laguna Torre" },
  { id: "base_de_las_torres", route: "Welcome Center → Mirador Base Torres" },
  { id: "valle_frances", route: "Paine Grande → Mirador Británico" },
  { id: "glaciar_grey", route: "Paine Grande → Mirador Grey" },
];

// --- Layout, in inches (see inch() in shared/style.js) -------------------
const MARGIN = 1.25; // left and right page margin
const LABEL_COL = 3.6; // width of the text column left of the profiles
const PLOT_X0 = MARGIN + LABEL_COL; // where 0 km sits
const PLOT_X1 = POSTER_W_IN - MARGIN; // right edge of the plot
const AXIS_KM = 14; // the axis runs 0..14 km (longest hike is 13.45 km)
const FIRST_BASELINE = 7.0; // sea level of the top row
const ROW_PITCH = 3.0; // distance between baselines
const REGION_GAP = 0.7; // extra space where the region changes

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
  drawKmGrid(inch(FIRST_BASELINE) - up(1300), lastBase);

  let previousRegion = null;
  ROWS.forEach((row, i) => {
    const t = trails[row.id];
    if (t.region !== previousRegion) {
      drawRegionHeader(t, baselines[i] - inch(2.6));
      previousRegion = t.region;
    }
    drawProfile(t, baselines[i]);
    drawRowLabel(t, row.route, baselines[i]);
  });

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

// --- Header -----------------------------------------------------------------
function drawHeader() {
  noStroke();
  fill(PALETTE.muted);
  textStyle(NORMAL);
  textSize(pt(11));
  textAlign(LEFT, BASELINE);
  text("PATAGONIA IN DATA", inch(MARGIN), inch(1.5));

  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(54));
  text("Five trails, one scale", inch(MARGIN), inch(2.35));

  fill(PALETTE.muted);
  textStyle(NORMAL);
  paragraph(
    "Elevation profiles of five day hikes for January 2027, each drawn one-way from trailhead (left) " +
      "to viewpoint, all at the same scale so their lengths and heights compare.",
    inch(MARGIN),
    inch(2.6),
    inch(POSTER_W_IN - 2 * MARGIN - 2),
    pt(14),
  );
}

function drawRegionHeader(t, y) {
  noStroke();
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(11));
  textAlign(LEFT, BASELINE);
  text(t.region_name.toUpperCase(), inch(MARGIN), y);
  fill(PALETTE.muted);
  textStyle(NORMAL);
  text(`${t.park}, ${t.country}`, inch(MARGIN) + textWidthBold(t.region_name.toUpperCase()) + pt(8), y);
}

// textWidth() measures with the current style, so switch to bold briefly.
function textWidthBold(s) {
  push();
  textStyle(BOLD);
  const w = textWidth(s);
  pop();
  return w;
}

// --- Grid and axis ------------------------------------------------------------
function drawKmGrid(top, bottom) {
  // Light vertical lines every km. The filled profiles are drawn on top,
  // so the lines only show in the sky above each ridge.
  stroke(PALETTE.faint);
  strokeWeight(0.75);
  for (let km = 0; km <= AXIS_KM; km++) {
    line(xKm(km), top, xKm(km), bottom);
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
  textAlign(LEFT, TOP);
  text("km from trailhead, one-way", xKm(0), y + pt(22));
  textAlign(RIGHT, TOP);
  fill(PALETTE.muted);
  text(
    `Same scale across and up in every row. Heights drawn ${VERTICAL_STRETCH}× the horizontal scale. Each baseline is sea level.`,
    xKm(AXIS_KM),
    y + pt(22),
  );
}

// --- One profile ----------------------------------------------------------------
function drawProfile(t, base) {
  const fillColour = PALETTE.regions[t.region];

  // Faint reference lines at 500 m and 1000 m, labelled at the right.
  for (const m of [500, 1000]) {
    stroke(PALETTE.faint);
    strokeWeight(0.75);
    drawingContext.setLineDash([2, 3]);
    line(xKm(0), base - up(m), xKm(AXIS_KM), base - up(m));
    drawingContext.setLineDash([]);
    noStroke();
    fill(PALETTE.muted);
    textSize(pt(7.5));
    textAlign(LEFT, CENTER);
    text(`${m} m`, xKm(AXIS_KM) + pt(4), base - up(m));
  }

  // 1. The filled silhouette: down to the baseline, along the profile, back down.
  ridge(t.samples, base, fillColour, null, 0);

  // 2. The optional extension (Laguna Torre -> Mirador Maestri): dashed line,
  //    lighter fill, starting where the main trail ends.
  for (const ext of t.extensions || []) {
    const offset = t.length_km;
    ridge(ext.samples, base, lighter(fillColour), null, offset);
    drawingContext.setLineDash([6, 4]);
    ridge(ext.samples, base, null, PALETTE.ink, offset);
    drawingContext.setLineDash([]);
    markHighPoint(ext, base, offset);
    // Label the dashed piece just past its end.
    const last = ext.samples[ext.samples.length - 1];
    noStroke();
    fill(PALETTE.muted);
    textSize(pt(8.5));
    textAlign(LEFT, CENTER);
    text("Mirador Maestri (optional)", xKm(offset + last[2] / 1000) + pt(6), base - up(last[4]));
  }

  // 3. The ridgeline itself, on top of the fill.
  ridge(t.samples, base, null, PALETTE.ink, 0);
  markHighPoint(t, base, 0);

  // 4. The baseline (sea level).
  stroke(PALETTE.muted);
  strokeWeight(0.75);
  line(xKm(0), base, xKm(AXIS_KM), base);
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

// A dot at the highest sample, with the raw model height printed above.
// The dot sits on the drawn (smoothed) line, which can be a few metres
// lower than the raw high point it's labelled with.
function markHighPoint(seg, base, offsetKm) {
  const s = seg.samples[seg.stats.max_index];
  const x = xKm(offsetKm + s[2] / 1000);
  const y = base - up(s[4]);
  noStroke();
  fill(PALETTE.ink);
  circle(x, y, 6);
  textSize(pt(8.5));
  textAlign(CENTER, BOTTOM);
  text(`${Math.round(seg.stats.max_m)} m`, x, y - pt(5));
}

// Mix a colour toward the paper colour.
function lighter(c) {
  return lerpColor(color(c), color(PALETTE.paper), 0.55);
}

// --- Row label (left column) --------------------------------------------------------
function drawRowLabel(t, route, base) {
  const st = t.stats;
  const lines = [
    { s: route, size: 10, colour: PALETTE.muted },
    { s: `${fmtKm(t.length_km)} km one-way · ${fmtKm(t.round_trip_km)} km round trip`, size: 10.5 },
    {
      s: `Start ${Math.round(st.start_m)} m · High point ${Math.round(st.max_m)} m · Net ${signed(st.net_m)} m`,
      size: 10.5,
    },
  ];
  for (const ext of t.extensions || []) {
    const total = t.length_km + ext.length_km;
    lines.push({
      s: `Dashed: on to ${ext.name.replace(" (optional)", "")}, ${fmtKm(total)} km one-way, high point ${Math.round(ext.stats.max_m)} m`,
      size: 9,
      colour: PALETTE.muted,
    });
  }

  // Stack the lines upward from the baseline, then the name on top.
  const x = inch(MARGIN);
  const width = inch(LABEL_COL - 0.25);
  let y = base;
  noStroke();
  textAlign(LEFT, BASELINE);
  textStyle(NORMAL);
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i];
    fill(l.colour || PALETTE.ink);
    textSize(pt(l.size));
    const wrapped = wrapLines(l.s, width);
    const lead = pt(l.size) * 1.4;
    wrapped.forEach((w, k) => text(w, x, y - (wrapped.length - 1 - k) * lead));
    y -= wrapped.length * lead;
  }
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(20));
  text(t.name, x, y - pt(3));
  textStyle(NORMAL);
}

// Break a string into lines that fit `width` at the current text size.
// (p5 can wrap text in a box too; doing it ourselves means we know exactly
// how many lines there are and where each one lands.)
function wrapLines(s, width) {
  const out = [];
  let current = "";
  for (const word of s.split(" ")) {
    const attempt = current ? current + " " + word : word;
    if (textWidth(attempt) > width && current) {
      out.push(current);
      current = word;
    } else {
      current = attempt;
    }
  }
  out.push(current);
  return out;
}

// A paragraph whose first line's top is at y. Returns the y below it.
function paragraph(s, x, y, width, size, leading = 1.4) {
  textSize(size);
  textAlign(LEFT, BASELINE);
  const lead = size * leading;
  const lines = wrapLines(s, width);
  lines.forEach((l, i) => text(l, x, y + size + i * lead));
  return y + lines.length * lead;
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
  const top = inch(21.1);
  const colW = (inch(POSTER_W_IN - 2 * MARGIN) - inch(0.5)) / 2;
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

  const notes = [
    "Distances are measured along OpenStreetMap trail lines, one-way; a round trip is twice that. " +
      `Published one-way figures, for comparison. ${official}`,
    "Elevation is sampled every 25 m from a 90 m surface model, which includes tree canopy and glacier ice, " +
      "then smoothed over about 100 m; small bumps at this scale are not real. Start, high point and net change " +
      "are the model's values. Total climbing is not shown: at this resolution it depends more on how it is " +
      "counted than on the trail.",
  ];

  noStroke();
  fill(PALETTE.muted);
  textStyle(NORMAL);
  paragraph(notes[0], inch(MARGIN), top, colW, pt(8.5));
  paragraph(notes[1], inch(MARGIN) + colW + inch(0.5), top, colW, pt(8.5));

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
    inch(22.6),
    inch(POSTER_W_IN - 2 * MARGIN),
    pt(7.5),
  );
}
