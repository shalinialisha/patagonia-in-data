// Wind poster: ten Januaries of wind at the trailheads, from a weather model.
//
// Big idea: a CALENDAR GRID. One column per weather-model cell, side by side
// so they compare. In each grid, a column of squares is one January (2017 on
// the left) and each square is one day (1 January at the top). A square is
// colored only when that day's strongest gust went over the threshold,
// darker for stronger gusts, so counting colored squares is counting windy
// days.
//
// Under each grid, a WIND ROSE: 16 petals, one per compass direction, each
// as long as the share of days the wind came mostly from there. The three
// roses share one scale, so they compare too.
//
// The numbers are ERA5 model estimates for grid cells about 25 km across: a
// regional climate pattern, not a forecast or a measurement on the trail.

// ✏️ TRY THIS: the gust threshold in km/h. The big numbers, the colored
// squares, the counts and the key all follow it. Try 60 or 80.
const THRESHOLD_KMH = 50;

// One column per model cell: north to south, then Torres del Paine west to
// east. Both El Chaltén trailheads fall in one cell (the pipeline marks it in
// `shares_grid_with`), so they share a column and count once.
const COLUMNS = ["laguna_de_los_tres_start", "valle_frances_start", "base_de_las_torres_start"];
// Region headings over the columns, from each region's trail file.
const REGIONS = [
  { trail: "laguna_de_los_tres", columns: [0] },
  { trail: "valle_frances", columns: [1, 2] },
];
const WEATHER_FILES = ["laguna_de_los_tres_start", "laguna_torre_start", "valle_frances_start", "base_de_las_torres_start"];
const TRAIL_FILES = ["laguna_de_los_tres", "laguna_torre", "valle_frances", "glaciar_grey", "base_de_las_torres"];

// Gust colors: one warm hue, pale to dark in even steps of OKLab lightness
// (0.86 to 0.38), so the order survives grayscale and color blindness. Days
// at or under the threshold get one pale neutral.
const GUST_RAMP = ["#f0ca96", "#dd9b5f", "#be6f3c", "#954c28", "#692f1a"];
const GUST_TOP_KMH = 125; // the darkest stop; the strongest gust here is 122 km/h
const CALM = "#e7e2da";
const ROSE_COLOR = "#5b554b";
const COMPASS_16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

// --- Layout, in inches -----------------------------------------------------------
const MARGIN = 1.25;
const BOTTOM_MARGIN = 1.25;
const TEXT_W = POSTER_W_IN - 2 * MARGIN;
const COL_GAP = 0.6;
const COL_W = (TEXT_W - 2 * COL_GAP) / 3;
const HEADING_GAP = 0.45; // from the subtitle to the region headings
const TEXT_GAP = 0.3; // from a region heading to its columns' words
const YEAR_H = 0.22; // year labels above the squares
const DAY_W = 0.32; // day labels left of the squares
const COUNT_H = 0.34; // each January's count under its squares
const ROSE_BOX = 2.1; // the rose and its compass letters
const ROSE_GAP = 0.25;
const FACTS_GAP = 0.2; // between the rose and the words beside it
const SQUARE_GAP_PT = 1.2; // paper between squares
const KEY_H = 0.75;
const KEY_GAP = 0.5;
const NOTE_GAP = 1.5;
const NOTE_W = (TEXT_W - NOTE_GAP) / 2;
const NOTE_PT = 8.5;
const CREDIT_PT = 7.5;
const CREDIT_GAP = 0.35;

const weather = {};
const trails = {};
let headerBottom = 0;
let layout;

function preload() {
  for (const id of WEATHER_FILES) weather[id] = loadJSON(`../../data/processed/weather/${id}.json`);
  for (const id of TRAIL_FILES) trails[id] = loadJSON(`../../data/processed/trails/${id}.json`);
}

function setup() {
  createCanvas(inch(POSTER_W_IN), inch(POSTER_H_IN), SVG);
  noLoop();
  checkCounts();
  loadPosterFonts().then(() => {
    drawPoster();
    document.body.dataset.layout = JSON.stringify(layoutReport());
    document.body.dataset.done = "1";
  });
}

function draw() {}

// The pipeline counts days over 50 km/h and keeps the strongest gust; the
// sketch works both out again from the daily values, and they must agree,
// or something is wrong with one of them.
function checkCounts() {
  for (const id of COLUMNS) {
    const w = weather[id];
    const strongest = Math.max(...w.daily.map((d) => d.wind_gusts_10m_max));
    if (strongest !== w.wind_gusts_10m_max_kmh.max) throw new Error(`${id}: strongest gust disagrees`);
    if (THRESHOLD_KMH === 50 && windyDays(w.daily).length !== w.gust_days_over_50kmh) {
      throw new Error(`${id}: ${windyDays(w.daily).length} windy days here, ${w.gust_days_over_50kmh} in the pipeline`);
    }
  }
}

// --- Numbers from the data ----------------------------------------------------------
function windyDays(days) {
  return days.filter((d) => d.wind_gusts_10m_max > THRESHOLD_KMH);
}

function median(values) {
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

// Every hike whose trailhead uses this cell's data.
function cellHikes(w) {
  const files = [w, ...w.shares_grid_with.map((id) => weather[id])];
  return files.flatMap((f) => f.trails).map((id) => trails[id].name);
}

// Compass direction (8 points) from the trailhead to the cell's grid point.
function gridBearing(w) {
  const kmN = (w.grid_lat - w.lat) * 111.195;
  const kmE = (w.grid_lon - w.lon) * 111.195 * Math.cos(radians((w.lat + w.grid_lat) / 2));
  const deg = (degrees(Math.atan2(kmE, kmN)) + 360) % 360;
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(deg / 45) % 8];
}

function years(w) {
  return [...new Set(w.daily.map((d) => d.time.slice(0, 4)))].sort();
}

function fmtDate(iso) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${Number(iso.slice(8, 10))} ${months[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
}

// Gust (km/h) to color: blended in OKLab between the ramp's even stops.
function gustColor(kmh) {
  if (kmh <= THRESHOLD_KMH) return CALM;
  const t = Math.min(1, (kmh - THRESHOLD_KMH) / (GUST_TOP_KMH - THRESHOLD_KMH)) * (GUST_RAMP.length - 1);
  const i = Math.min(Math.floor(t), GUST_RAMP.length - 2);
  const a = hexToOklab(GUST_RAMP[i]);
  const b = hexToOklab(GUST_RAMP[i + 1]);
  return oklabToHex(a.map((v, k) => v + (b[k] - v) * (t - i)));
}

// --- Words, measured before drawing -----------------------------------------------------
// Each block is a list of [text, size in pt, style, color]; the same list is
// used to measure (so the grids line up across columns) and to draw.
function headBlock(w) {
  const shared = w.shares_grid_with.length > 0;
  const first = trails[w.trails[0]];
  const hikes = cellHikes(w);
  return [
    [shared ? `${first.region_name} trailheads` : w.label, 15, BOLD, PALETTE.ink],
    [
      `${hikes.length > 1 ? "Hikes" : "Hike"}: ${hikes.join(", ")}. Model grid point ` +
        `${w.grid_distance_km.toFixed(1)} km ${gridBearing(w)} of the ${shared ? `${first.name} trailhead` : "trailhead"}.`,
      9,
      NORMAL,
      PALETTE.muted,
    ],
    [String(windyDays(w.daily).length), 34, BOLD, PALETTE.ink],
    [`of ${w.daily.length} January days with gusts over ${THRESHOLD_KMH} km/h`, 10.5, NORMAL, PALETTE.ink],
  ];
}

function factsBlock(w) {
  const strongest = w.daily.reduce((a, b) => (b.wind_gusts_10m_max > a.wind_gusts_10m_max ? b : a));
  // Rain is the whole cell's, so say which cell (decisions.md, 2026-10-24).
  const cell = w.cell_label.startsWith("ERA5 cell at") ? "model cell" : w.cell_label.replace(/^ERA5 /, "");
  return [
    [`Median day: ${Math.round(median(w.daily.map((d) => d.wind_gusts_10m_max)))} km/h`, 9, NORMAL, PALETTE.ink],
    [`Strongest: ${Math.round(strongest.wind_gusts_10m_max)} km/h, ${fmtDate(strongest.time)}`, 9, NORMAL, PALETTE.ink],
    [`Wet days (1 mm or more): ${w.wet_days_ge_1mm} of ${w.daily.length}, for the whole ${cell}`, 9, NORMAL, PALETTE.muted],
  ];
}

// Lays out (and, if `draw`, draws) a block top-down; returns its bottom (px).
function block(lines, x, top, widthIn, draw) {
  let y = top;
  lines.forEach(([s, size, style, color], i) => {
    if (i > 0) y += pt(size) * 0.45; // a little air between items
    if (draw) {
      noStroke();
      fill(color);
      textStyle(style);
      y = paragraph(s, x, y, widthIn, size, size > 20 ? 1.05 : 1.4);
    } else {
      y += wrapToWidth(s, widthIn, size).length * pt(size) * (size > 20 ? 1.05 : 1.4);
    }
  });
  textStyle(NORMAL);
  return y;
}

// --- Layout ---------------------------------------------------------------------------
// The squares are as big as the height between the words and the key allows.
function computeLayout() {
  const headingTop = headerBottom + inch(HEADING_GAP);
  const textTop = headingTop + regionHeadingHeight() + inch(TEXT_GAP);
  const textBottom = Math.max(...COLUMNS.map((id) => block(headBlock(weather[id]), 0, textTop, COL_W, false)));
  const gridTop = textBottom + inch(0.25) + inch(YEAR_H);
  const keyTop = footerTop() - inch(KEY_GAP) - inch(KEY_H);
  const byHeight = (keyTop - inch(0.35) - gridTop - inch(COUNT_H) - inch(ROSE_GAP) - inch(ROSE_BOX)) / 31;
  const byWidth = (inch(COL_W) - inch(DAY_W)) / 10;
  const s = Math.min(byHeight, byWidth);
  return { headingTop, textTop, gridTop, s, roseTop: gridTop + 31 * s + inch(COUNT_H) + inch(ROSE_GAP), keyTop };
}

function colX(i) {
  return inch(MARGIN + i * (COL_W + COL_GAP));
}

function layoutReport() {
  const r2 = (v) => Math.round((v / PPI) * 100) / 100;
  return { square_in: r2(layout.s), grid_top_in: r2(layout.gridTop), rose_top_in: r2(layout.roseTop), key_top_in: r2(layout.keyTop) };
}

// --- Poster -----------------------------------------------------------------------------
function drawPoster() {
  background(PALETTE.paper);
  textFont(FONT);
  headerBottom = posterHeader(
    MARGIN,
    "Wind in January",
    "Every January day from 2017 to 2026 at the trailheads: the day's strongest gust, and where the wind " +
      "mostly came from. Model estimate (ERA5): a regional climate pattern, not a forecast, and not a " +
      "measurement on the trail.",
    12.5,
  );
  layout = computeLayout();
  for (const r of REGIONS) {
    const x = colX(r.columns[0]);
    const width = r.columns.length * COL_W + (r.columns.length - 1) * COL_GAP;
    regionHeading(trails[r.trail], x, layout.headingTop + regionHeadingHeight(), width);
  }
  // One shared rose scale: the longest petal on the whole poster.
  const roseMax = Math.max(...COLUMNS.map((id) => Math.max(...Object.values(weather[id].dominant_direction_rose))));
  COLUMNS.forEach((id, i) => drawColumn(weather[id], colX(i), roseMax));
  drawKey(layout.keyTop);
  drawFooter(footerTop());
}

function drawColumn(w, x, roseMax) {
  block(headBlock(w), x, layout.textTop, COL_W, true);
  drawGrid(w, x);
  const gridMid = x + inch(DAY_W) + 5 * layout.s;
  const roseLeft = gridMid - inch(ROSE_BOX) / 2;
  drawRose(w, gridMid, layout.roseTop + inch(ROSE_BOX) / 2, roseMax);
  const factsX = roseLeft + inch(ROSE_BOX) + inch(FACTS_GAP);
  block(factsBlock(w), factsX, layout.roseTop + inch(0.15), (x + inch(COL_W) - factsX) / PPI, true);
}

// Ten columns (Januaries) of 31 squares (days), each January's count below.
function drawGrid(w, x0) {
  const s = layout.s;
  const gap = pt(SQUARE_GAP_PT);
  const gx = x0 + inch(DAY_W);
  const gy = layout.gridTop;
  noStroke();
  textStyle(NORMAL);
  // Day numbers down the left.
  fill(PALETTE.muted);
  textSize(pt(8));
  textAlign(RIGHT, CENTER);
  for (const day of [1, 10, 20, 31]) text(day, gx - pt(5), gy + (day - 0.5) * s);
  years(w).forEach((year, c) => {
    const x = gx + c * s;
    // A four-digit year is wider than a square, so the label is ’17 … ’26.
    fill(PALETTE.ink);
    textSize(pt(7.5));
    textAlign(CENTER, BASELINE);
    text(`’${year.slice(2)}`, x + s / 2, gy - pt(4));
    const days = w.daily.filter((d) => d.time.startsWith(year));
    for (const d of days) {
      const r = Number(d.time.slice(8, 10)) - 1;
      fill(gustColor(d.wind_gusts_10m_max));
      rect(x + gap / 2, gy + r * s + gap / 2, s - gap, s - gap);
    }
    fill(PALETTE.ink);
    textSize(pt(8.5));
    textAlign(CENTER, TOP);
    text(windyDays(days).length, x + s / 2, gy + 31 * s + pt(4));
  });
  fill(PALETTE.muted);
  textSize(pt(8));
  textAlign(LEFT, TOP);
  text(`days over ${THRESHOLD_KMH} km/h`, gx + 10 * s + pt(6), gy + 31 * s + pt(4.5));
}

// --- Wind rose -----------------------------------------------------------------------------
// Petals point to where the wind came from, north up. Length = share of
// days, on one scale for all three roses; rings mark 25% and 50%.
function drawRose(w, cx, cy, roseMax) {
  const rose = w.dominant_direction_rose;
  const n = w.daily.length;
  const rMax = inch(ROSE_BOX) / 2 - pt(14); // room for the N/E/S/W letters
  const r = (count) => (count / roseMax) * rMax;
  noFill();
  stroke(PALETTE.faint);
  strokeWeight(0.75);
  for (const share of [0.25, 0.5]) {
    if (share * n <= roseMax) circle(cx, cy, 2 * r(share * n));
  }
  line(cx - rMax, cy, cx + rMax, cy);
  line(cx, cy - rMax, cx, cy + rMax);
  // Petals: wedges 22.5° wide, a little narrower so they don't touch.
  noStroke();
  fill(ROSE_COLOR);
  COMPASS_16.forEach((name, i) => {
    const count = rose[name];
    if (!count) return;
    const mid = radians(i * 22.5) - HALF_PI; // compass 0° is north, up the page
    const half = radians(22.5 / 2) * 0.8;
    beginShape();
    vertex(cx, cy);
    for (let k = 0; k <= 8; k++) {
      const a = mid - half + (2 * half * k) / 8;
      vertex(cx + r(count) * Math.cos(a), cy + r(count) * Math.sin(a));
    }
    endShape(CLOSE);
  });
  fill(PALETTE.ink);
  textSize(pt(8.5));
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  text("N", cx, cy - rMax - pt(7));
  text("S", cx, cy + rMax + pt(7));
  text("E", cx + rMax + pt(7), cy);
  text("W", cx - rMax - pt(7), cy);
  textStyle(NORMAL);
  fill(PALETTE.muted);
  textSize(pt(7));
  textAlign(LEFT, BOTTOM);
  for (const share of [0.25, 0.5]) {
    if (share * n <= roseMax) {
      const rr = r(share * n);
      text(`${share * 100}%`, cx + rr * Math.cos(radians(-60)) + pt(1), cy + rr * Math.sin(radians(-60)));
    }
  }
}

// --- Key ----------------------------------------------------------------------------------------
function drawKey(top) {
  const x0 = inch(MARGIN);
  noStroke();
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(10));
  textAlign(LEFT, BASELINE);
  text("Strongest gust of the day", x0, top);
  textStyle(NORMAL);
  // The calm swatch, then the ramp as a bar of thin slices.
  const barY = top + pt(8);
  const barH = inch(0.18);
  fill(CALM);
  rect(x0, barY, inch(0.5), barH);
  fill(PALETTE.ink);
  textSize(pt(8.5));
  textAlign(LEFT, TOP);
  text(`${THRESHOLD_KMH} km/h or less`, x0, barY + barH + pt(4));
  const bx = x0 + inch(1.5);
  const bw = inch(3.6);
  const slices = 200;
  noStroke();
  for (let i = 0; i < slices; i++) {
    fill(gustColor(THRESHOLD_KMH + 0.001 + ((GUST_TOP_KMH - THRESHOLD_KMH) * i) / (slices - 1)));
    rect(bx + (i * bw) / slices, barY, bw / slices + 0.6, barH);
  }
  fill(PALETTE.ink);
  textAlign(CENTER, TOP);
  for (let k = THRESHOLD_KMH; k <= GUST_TOP_KMH; k += 25) {
    const x = bx + ((k - THRESHOLD_KMH) / (GUST_TOP_KMH - THRESHOLD_KMH)) * bw;
    stroke(PALETTE.ink);
    strokeWeight(0.75);
    line(x, barY + barH, x, barY + barH + pt(3));
    noStroke();
    text(k === GUST_TOP_KMH ? `${k} km/h` : k, x, barY + barH + pt(4));
  }
  // How to read the grid and the rose, on the right.
  const rx = inch(MARGIN + TEXT_W - 6.4);
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(10));
  textAlign(LEFT, BASELINE);
  text("Reading the grids and roses", rx, top);
  textStyle(NORMAL);
  fill(PALETTE.muted);
  paragraph(
    "In each grid, a column of squares is one January, 2017 at the left, and each square one day, 1 January at " +
      "the top. Each rose petal points to where the wind mostly came from on a day; its length is the share of " +
      `the ${weather[COLUMNS[0]].daily.length} days, on one scale for all three. Rings mark 25% and 50% of days.`,
    rx,
    top + pt(4),
    6.4,
    9,
  );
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
  const chalten = weather.laguna_de_los_tres_start;
  const notes = [
    "ERA5 is a weather model run over past observations (a reanalysis). Each column is one of its grid cells, " +
      "about 25 km across, so it smooths out the gusts you would meet on a ridge or in a valley. The gust is " +
      "the day's strongest in the model; the direction is the day's dominant one, given as where the wind " +
      "came from. Both El Chaltén trailheads fall in the same cell, so they share one column and count once.",
    `Rain is the whole cell's: El Chaltén's grid point lies ${chalten.grid_distance_km.toFixed(0)} km ` +
      `${gridBearing(chalten)} of the trailhead, toward the mountains, not in the town. Why ${THRESHOLD_KMH} km/h: ` +
      "it is the top of Beaufort force 6, \"strong\" (41–51 km/h: umbrellas used with difficulty), just below " +
      "force 7 (52–62 km/h: inconvenience felt when walking against the wind), in the Hong Kong Observatory's " +
      "table. The Beaufort scale describes the average wind; these are peak gusts.",
  ];
  const fetched = WEATHER_FILES.map((id) => weather[id].fetched_at.slice(0, 10));
  const placed = TRAIL_FILES.map((id) => trails[id].sources.osm_fetched_at.slice(0, 10));
  const dates = [...new Set([...fetched, ...placed])].sort();
  const year = [...new Set(fetched.map((d) => d.slice(0, 4)))].sort().join(", ");
  return { notes, credit: creditLine(["weather", "places"], dates.join(", ")).replace("{year}", year) };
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
