// Daylight poster: every day of January on a 24-hour clock, for three places.
//
// Big idea: a POLAR chart. Time goes round the circle, 24 hours = 360°, so
// one hour is 15°. Noon is at the top and midnight at the bottom, and the
// clock runs clockwise. The days go outward: 1 January is the innermost
// ring, 31 January the outermost. Each ring is colored by where the sun is:
// up (daylight), a little below the horizon (civil twilight), further down
// (nautical), further still (astronomical), or more than 18° down (night,
// fully dark).
//
// The pipeline works out every ring (data/processed/daylight.json, field
// `clock`): the pieces of one calendar day in minutes after midnight, each
// with the sun's state. This sketch only turns minutes into angles.
//
// Dates are placeholders (every day of January 2027) until the itinerary
// is fixed, and the poster says so.

// ✏️ TRY THIS: the size of the empty middle of each dial, as a share of its
// radius. 0.3 leaves a calm center; 0.1 makes every ring wider.
const HOLE = 0.3;

// North to south. Each dial's place is a trail's start point, as recorded
// in daylight.json (`point_from`); setup() checks the two agree.
const DIALS = [
  { region: "el_chalten", trail: "laguna_de_los_tres" },
  { region: "el_calafate", trail: "perito_moreno" },
  { region: "torres_del_paine", trail: "base_de_las_torres" },
];

// Where the sun is, lightest to darkest. The four blues are the series'
// blue ramp (the Line poster's) at even steps of lightness, so the order
// survives grayscale and color blindness; daylight is a pale gold.
const STATES = [
  { id: "day", color: "#f8e1aa", name: "Daylight", what: "sun above the horizon" },
  { id: "civil", color: "#b7d3f6", name: "Civil twilight", what: "sun up to 6° below the horizon" },
  { id: "nautical", color: "#5c9cea", name: "Nautical twilight", what: "6° to 12° below" },
  { id: "astronomical", color: "#2165b9", name: "Astronomical twilight", what: "12° to 18° below" },
  { id: "night", color: "#0d366b", name: "Night", what: "more than 18° below: fully dark" },
];
const COLOR = Object.fromEntries(STATES.map((s) => [s.id, s.color]));

// --- Layout, in inches ------------------------------------------------------------
const MARGIN = 1.25;
const BOTTOM_MARGIN = 1.25;
const TEXT_W = POSTER_W_IN - 2 * MARGIN;
const HEADER_GAP = 0.45; // from the subtitle to the first dial's heading
const LABEL_H = 1.3; // a dial's heading and three lines of facts, above its circle
const ROW_GAP = 0.3;
const COL_GAP = 0.9;
const HOUR_SPACE = 0.45; // around the outer ring, for hour ticks and labels
const RING_GAP_PT = 0.5; // paper between rings, so each day reads as its own ring
const SIDE_GAP = 0.45; // between the bottom dial and the text beside it
const NOTE_GAP = 1.5;
const NOTE_W = (TEXT_W - NOTE_GAP) / 2;
const NOTE_PT = 8.5;
const CREDIT_PT = 7.5;
const CREDIT_GAP = 0.35;

const SUBTITLE =
  "Every day of January on a 24-hour clock, from 1 January at the center to 31 January at the edge: " +
  "when the sun is up, the three stages of twilight, and the hours of full night. " +
  "Dates are placeholders (January 2027) until the itinerary is fixed.";

// index.html?sheet=testprint draws a US Letter check sheet instead: one dial
// at the poster's exact size and the colors' key, to print at 100% and see
// whether daylight and civil twilight stay apart on paper.
const SHEET = new URLSearchParams(location.search).get("sheet");
const TEST_W = 8.5;
const TEST_H = 11;
const TEST_MARGIN = 0.5;
if (SHEET === "testprint") {
  document.head.insertAdjacentHTML("beforeend", `<style>@page { size: ${TEST_W}in ${TEST_H}in; margin: 0; }</style>`);
}

let daylight;
const trails = {};

function preload() {
  daylight = loadJSON("../../data/processed/daylight.json");
  for (const d of DIALS) trails[d.trail] = loadJSON(`../../data/processed/trails/${d.trail}.json`);
}

function setup() {
  const test = SHEET === "testprint";
  createCanvas(inch(test ? TEST_W : POSTER_W_IN), inch(test ? TEST_H : POSTER_H_IN), SVG);
  noLoop();
  for (const d of DIALS) {
    const from = daylight.regions[d.region].point_from;
    if (from !== `${d.trail} start`) throw new Error(`${d.region} is computed at ${from}, not ${d.trail}`);
  }
  loadPosterFonts().then(() => {
    if (test) drawTestPrint();
    else drawPoster();
    document.body.dataset.layout = JSON.stringify(layoutReport());
    document.body.dataset.done = "1";
  });
}

function draw() {}

// --- Time on the clock --------------------------------------------------------------
// p5 measures angles in radians, clockwise from 3 o'clock. Noon (720 minutes
// after midnight) points straight up, which is -90°; each minute adds 1/1440
// of a full turn.
function angleAt(min) {
  return -HALF_PI + ((min - 720) / 1440) * TWO_PI;
}

// Minutes after midnight of an ISO time like "2027-01-01T05:50-03:00".
function minutesOf(iso) {
  return Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));
}

function hhmm(iso) {
  return iso.slice(11, 16);
}

// --- Layout -----------------------------------------------------------------------------
// Two dials side by side, the third centered below them, each as large as the
// page allows between the header and the footnotes.
let headerBottom = 0;

function dialSize() {
  const top = headerBottom + inch(HEADER_GAP);
  const bottom = footerTop() - inch(0.35);
  const byHeight = (bottom - top - 2 * inch(LABEL_H) - inch(ROW_GAP)) / 2;
  const byWidth = (inch(TEXT_W) - inch(COL_GAP)) / 2;
  return Math.min(byHeight, byWidth);
}

function dialBoxes() {
  const size = dialSize();
  const top = headerBottom + inch(HEADER_GAP);
  const row2 = top + inch(LABEL_H) + size + inch(ROW_GAP);
  const left = inch(MARGIN);
  return [
    { x: left, y: top, size },
    { x: left + inch(TEXT_W) - size, y: top, size },
    { x: left + (inch(TEXT_W) - size) / 2, y: row2, size },
  ];
}

function layoutReport() {
  const r2 = (v) => Math.round((v / PPI) * 100) / 100;
  const size = dialSize();
  const outer = size / 2 - inch(HOUR_SPACE);
  return {
    dial_in: r2(size),
    outer_radius_in: r2(outer),
    ring_width_pt: Math.round(((outer * (1 - HOLE)) / 31 / PPI) * 72 * 10) / 10,
  };
}

// --- Poster -------------------------------------------------------------------------------
function drawPoster() {
  background(PALETTE.paper);
  textFont(FONT);
  headerBottom = posterHeader(MARGIN, "Daylight in January", SUBTITLE, 12.5);
  const boxes = dialBoxes();
  DIALS.forEach((d, i) => drawDial(d, boxes[i]));
  const third = boxes[2];
  drawKey(inch(MARGIN), third.y + inch(LABEL_H), third.x - inch(SIDE_GAP) - inch(MARGIN));
  const noteX = third.x + third.size + inch(SIDE_GAP);
  drawNoonNote(noteX, third.y + inch(LABEL_H), inch(MARGIN + TEXT_W) - noteX);
  drawFooter(footerTop());
}

// --- Test-print sheet ----------------------------------------------------------------------
// El Chaltén's dial at exactly its size on the poster, with the colors' key
// and a one-inch bar to confirm the page printed at 100%.
function drawTestPrint() {
  background(PALETTE.paper);
  textFont(FONT);
  // The poster's dial size, worked out from the poster's own layout.
  headerBottom = posterHeaderBottom(SUBTITLE, 12.5);
  const size = dialSize();
  const x0 = inch(TEST_MARGIN);
  noStroke();
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(14));
  textAlign(LEFT, BASELINE);
  text("Daylight poster test print: print at 100% (Actual size)", x0, inch(0.8));
  textStyle(NORMAL);
  fill(PALETTE.muted);
  const introBottom = paragraph(
    "One dial at exactly its size on the 16 × 20 in poster. Check that daylight (gold) and civil " +
      "twilight (pale blue) stay apart on paper. Not a poster.",
    x0,
    inch(0.9),
    TEST_W - 2 * TEST_MARGIN,
    9,
  );
  const barY = introBottom + inch(0.2);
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

  const box = { x: (inch(TEST_W) - size) / 2, y: barY + inch(0.3), size };
  drawDial(DIALS[0], box);

  // The five colors in a row under the dial.
  const keyY = box.y + inch(LABEL_H) + size + inch(0.25);
  const cellW = (inch(TEST_W) - 2 * x0) / STATES.length;
  STATES.forEach((s, i) => {
    const x = x0 + i * cellW;
    noStroke();
    fill(s.color);
    rect(x, keyY, inch(0.42), inch(0.2));
    fill(PALETTE.ink);
    textStyle(BOLD);
    textSize(pt(8.5));
    textAlign(LEFT, TOP);
    text(s.name, x, keyY + inch(0.26));
    textStyle(NORMAL);
    fill(PALETTE.muted);
    paragraph(s.what, x, keyY + inch(0.26) + pt(11), (cellW - pt(6)) / PPI, 7.5);
  });
  fill(PALETTE.ink);
  const { credit } = footerText();
  paragraph(credit, x0, inch(TEST_H - TEST_MARGIN) - inch(0.45), TEST_W - 2 * TEST_MARGIN, CREDIT_PT);
}

// --- One dial ---------------------------------------------------------------------------
function drawDial(d, box) {
  const region = daylight.regions[d.region];
  const days = region.days;
  const t = trails[d.trail];

  // Heading: the series' region heading, then three lines of facts from the data.
  const headBottom = box.y + regionHeadingHeight();
  regionHeading(t, box.x, headBottom, box.size / PPI);
  const first = days[0];
  const last = days[days.length - 1];
  const fmtH = (h) => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
  noStroke();
  textStyle(NORMAL);
  textSize(pt(9.5));
  textAlign(LEFT, BASELINE);
  const lead = pt(9.5) * 1.45;
  fill(PALETTE.muted);
  text(`${placeWords(t)}, ${fmtCoord(region.point)}`, box.x, headBottom + lead);
  fill(PALETTE.ink);
  text(
    `Sunrise ${hhmm(first.sunrise)} → ${hhmm(last.sunrise)} · sunset ${hhmm(first.sunset)} → ${hhmm(last.sunset)} · ` +
      `daylight ${fmtH(first.daylight_hours)} → ${fmtH(last.daylight_hours)}`,
    box.x,
    headBottom + 2 * lead,
  );
  textStyle(BOLD);
  text(neverDarkWords(days), box.x, headBottom + 3 * lead);
  textStyle(NORMAL);

  // The circle.
  const cx = box.x + box.size / 2;
  const cy = box.y + inch(LABEL_H) + box.size / 2;
  const outer = box.size / 2 - inch(HOUR_SPACE);
  const inner = outer * HOLE;
  const w = (outer - inner) / days.length;
  const ringR = (i) => inner + (i + 0.5) * w;

  // Rings: one per day, each piece in its state's color. Every piece runs a
  // sliver (0.002 radians, under half a minute) into the next, and the last
  // into the first at midnight, so no hairline gap shows in the PDF.
  noFill();
  strokeCap(SQUARE);
  days.forEach((day, i) => {
    const r = ringR(i);
    strokeWeight(w - pt(RING_GAP_PT));
    for (const p of day.clock) {
      stroke(COLOR[p.state]);
      arc(cx, cy, 2 * r, 2 * r, angleAt(p.from_min), angleAt(p.to_min) + 0.002, OPEN);
    }
  });

  // Sunrise and sunset: ink lines through each ring's times. Solar noon
  // (the sun at its highest) gets a finer dashed line.
  const curve = (field) => days.map((day, i) => polar(cx, cy, ringR(i), angleAt(minutesOf(day[field]))));
  stroke(PALETTE.ink);
  strokeCap(ROUND);
  strokeJoin(ROUND);
  strokeWeight(pt(1.25));
  polyline(curve("sunrise"));
  polyline(curve("sunset"));
  strokeWeight(pt(0.75));
  drawingContext.setLineDash([pt(2.5), pt(2)]);
  polyline(curve("solar_noon"));
  drawingContext.setLineDash([]);

  drawHours(cx, cy, outer);
  // Which way the days run, in the empty middle.
  noStroke();
  fill(PALETTE.muted);
  textSize(pt(8.5));
  textAlign(CENTER, CENTER);
  text("1 Jan at the center", cx, cy - pt(6));
  text("31 Jan at the edge", cx, cy + pt(6));
}

function polar(cx, cy, r, a) {
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function polyline(pts) {
  noFill();
  beginShape();
  for (const [x, y] of pts) vertex(x, y);
  endShape();
}

// Hour ticks round the outside: every hour, longer every 3 hours, labeled.
function drawHours(cx, cy, outer) {
  stroke(PALETTE.ink);
  strokeCap(SQUARE);
  for (let h = 0; h < 24; h++) {
    const a = angleAt(h * 60);
    const major = h % 3 === 0;
    strokeWeight(major ? 1 : 0.6);
    const [x0, y0] = polar(cx, cy, outer + inch(0.05), a);
    const [x1, y1] = polar(cx, cy, outer + inch(major ? 0.15 : 0.1), a);
    line(x0, y0, x1, y1);
  }
  noStroke();
  fill(PALETTE.ink);
  textStyle(NORMAL);
  textSize(pt(9));
  textAlign(CENTER, CENTER);
  // A label is wider than it is tall, so those at the sides (06:00, 18:00)
  // sit further out than those at the top and bottom to clear their ticks.
  const halfW = inch(0.18);
  const halfH = inch(0.07);
  for (let h = 0; h < 24; h += 3) {
    const a = angleAt(h * 60);
    const r = outer + inch(0.2) + Math.abs(Math.cos(a)) * halfW + Math.abs(Math.sin(a)) * halfH;
    const [x, y] = polar(cx, cy, r, a);
    text(`${String(h).padStart(2, "0")}:00`, x, y);
  }
}

// Where each dial's times are computed, in words and degrees.
function placeWords(t) {
  return t.profile ? `At the ${t.name} trailhead` : `At the ${t.name}`;
}

function fmtCoord([lat, lon]) {
  const ns = lat < 0 ? "S" : "N";
  const ew = lon < 0 ? "W" : "E";
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
}

// The days with no fully dark minute, from the rings themselves.
function neverDarkDays(days) {
  return days.filter((d) => !d.clock.some((p) => p.state === "night")).map((d) => Number(d.date.slice(8, 10)));
}

function neverDarkWords(days) {
  const list = neverDarkDays(days);
  if (!list.length) return "fully dark every day";
  const consecutive = list.every((n, i) => i === 0 || n === list[i - 1] + 1);
  const span = consecutive ? `${list[0]}–${list[list.length - 1]}` : list.join(", ");
  return `no fully dark minute on ${span} January`;
}

// --- Key, beside the bottom dial ---------------------------------------------------------
function drawKey(x, top, widthPx) {
  const widthIn = widthPx / PPI;
  noStroke();
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(11));
  textAlign(LEFT, BASELINE);
  text("Reading a dial", x, top + pt(11));
  textStyle(NORMAL);
  fill(PALETTE.muted);
  let y = paragraph(
    "Each ring is one day, read clockwise from midnight at the bottom. 1 January is the innermost ring, " +
      "31 January the outermost.",
    x,
    top + pt(11) + pt(6),
    widthIn,
    9.5,
  );
  y += inch(0.15);
  const sw = inch(0.42);
  const row = inch(0.36);
  for (const s of STATES) {
    noStroke();
    fill(s.color);
    rect(x, y, sw, inch(0.2));
    fill(PALETTE.ink);
    textStyle(BOLD);
    textSize(pt(9.5));
    textAlign(LEFT, BASELINE);
    text(s.name, x + sw + pt(8), y + pt(8));
    textStyle(NORMAL);
    fill(PALETTE.muted);
    textSize(pt(8.5));
    text(s.what, x + sw + pt(8), y + pt(8) + pt(11));
    y += row;
  }
  y += inch(0.08);
  // Line samples.
  stroke(PALETTE.ink);
  strokeCap(ROUND);
  strokeWeight(pt(1.25));
  line(x, y + inch(0.1), x + sw, y + inch(0.1));
  noStroke();
  fill(PALETTE.ink);
  textSize(pt(9.5));
  textAlign(LEFT, CENTER);
  text("sunrise and sunset", x + sw + pt(8), y + inch(0.1));
  y += inch(0.28);
  stroke(PALETTE.ink);
  strokeWeight(pt(0.75));
  drawingContext.setLineDash([pt(2.5), pt(2)]);
  line(x, y + inch(0.1), x + sw, y + inch(0.1));
  drawingContext.setLineDash([]);
  noStroke();
  text("solar noon: the sun at its highest", x + sw + pt(8), y + inch(0.1));
}

// --- Why noon is near 14:00, beside the bottom dial ----------------------------------------
function drawNoonNote(x, top, widthPx) {
  const widthIn = widthPx / PPI;
  // Worked out from the data: the places' longitude gives the clock time
  // when the sun is highest on average; astral's solar noon gives the real
  // range in January.
  const lons = DIALS.map((d) => daylight.regions[d.region].point[1]);
  const lonW = -lons.reduce((s, v) => s + v, 0) / lons.length;
  const behindMin = (lonW / 15) * 60; // the sun crosses 15° of longitude an hour
  const meanNoon = 9 * 60 + behindMin; // 12:00 UTC is 09:00 on a UTC−3 clock
  const noons = DIALS.flatMap((d) => daylight.regions[d.region].days.map((day) => minutesOf(day.solar_noon)));
  const clock = (m) => {
    const r = Math.round(m);
    return `${String(Math.floor(r / 60)).padStart(2, "0")}:${String(r % 60).padStart(2, "0")}`;
  };
  const behind = Math.round(behindMin);
  noStroke();
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(11));
  textAlign(LEFT, BASELINE);
  text("Why the sun is highest near 14:00", x, top + pt(11));
  textStyle(NORMAL);
  fill(PALETTE.muted);
  paragraph(
    "Clocks here keep UTC−3 all year, but the sun keeps its own time. It crosses 15° of longitude an hour, " +
      `and these places lie about ${lonW.toFixed(1)}° west of Greenwich, so on average the sun is highest here ` +
      `${Math.floor(behind / 60)} h ${behind % 60} min after it is highest over Greenwich at 12:00 UTC: ` +
      `around ${clock(meanNoon)} on the clock. Because the Earth's orbit is tilted and not quite round, the sun ` +
      `also runs a few minutes late in January. So solar noon falls between ${clock(Math.min(...noons))} and ` +
      `${clock(Math.max(...noons))}, almost two hours after noon on the clock.`,
    x,
    top + pt(11) + pt(6),
    widthIn,
    9.5,
  );
}

// --- Footer --------------------------------------------------------------------------------
// Pinned to the bottom margin, so its height is worked out before drawing.
function footerTop() {
  const { notes, credit } = footerText();
  const noteLines = Math.max(...notes.map((n) => wrapToWidth(n, NOTE_W, NOTE_PT).length));
  const creditLines = wrapToWidth(credit, TEXT_W, CREDIT_PT).length;
  const height = noteLines * pt(NOTE_PT) * 1.4 + inch(CREDIT_GAP) + creditLines * pt(CREDIT_PT) * 1.4;
  return inch(POSTER_H_IN - BOTTOM_MARGIN) - height;
}

function footerText() {
  const notes = [
    "Times are local clock time, UTC−3, which both countries keep all year. Sun times are computed for each " +
      "place's coordinates with the astral Python library. Sunrise and sunset use the standard horizon, which " +
      "allows for the bending of light by the air; the three twilights end when the center of the sun is 6°, " +
      "12° and 18° below the horizon.",
    "Fully dark means the sun more than 18° below the horizon. Early in January it never sinks that far here, " +
      "so twilight lasts all night; each dial's heading gives the days. A night spans two rings: its first hours " +
      "end one day's ring and the rest begin the next. Dates are placeholders until the itinerary is fixed.",
  ];
  const dates = [...new Set(DIALS.map((d) => trails[d.trail].sources.osm_fetched_at.slice(0, 10)))].sort();
  return { notes, credit: creditLine(["places", "sun"], dates.join(", ")) };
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
