// Perito Moreno companion: the walkways at the glacier, seen from above.
//
// The one piece in the series where you can see every path: all the
// walkways and stairs OpenStreetMap maps around the viewing balconies,
// drawn as one network, like the plan of a small building. Map only: no
// elevation or weather.
//
// Same flat map projection as the Line poster (east-west degrees squeezed
// by cos(latitude)), at a much larger scale: chooseScale() picks the
// largest round scale at which every walkway fits in the frame.
//
// The shoreline and the ice front come from a second, small OSM query:
// lake and glacier outlines cut to a box around the walkways. An outline
// way that belongs to both the lake and the glacier is where the ice meets
// the water, the ice front, and is drawn heavier. Outlines are cut again
// at the frame, so nothing runs past it.

// ✏️ TRY THIS: the walkway line weight in points. At 1:7,500, 2 pt covers
// about 5 m of ground. Thicker reads better from afar but can merge paths
// that run side by side; try 1.5 or 3.
const LINE_PT = 2;

// Round map scales to try, largest first. 1:7,500 means 1 cm on paper is
// 7,500 cm (75 m) on the ground.
const ROUND_SCALES = [5000, 7500, 10000, 12500, 15000, 20000];
let SCALE;
let IN_PER_KM;
function setScale(scale) {
  SCALE = scale;
  IN_PER_KM = 100000 / 2.54 / scale; // 1 km is 100,000 cm; 2.54 cm to the inch
}

// --- Page and layout, in inches ----------------------------------------------
// The companion is smaller than the rest of the series (16 x 20 in).
const PAGE_W_IN = 11;
const PAGE_H_IN = 14;
const MARGIN = 0.9;
const BOTTOM_MARGIN = 0.9;
const TEXT_W = PAGE_W_IN - 2 * MARGIN;
const SIDE_W = 2.0; // right-hand column: heading, key, scale
const SIDE_GAP = 0.35; // between the frame and that column
const FRAME_W = TEXT_W - SIDE_W - SIDE_GAP;
const FRAME_TOP = 2.6; // below the header
const FRAME_PAD_KM = 0.06; // ground kept clear around the outermost walkway
const FOOT_GAP = 0.4; // between the frame and the footnotes
const NOTE_GAP = 0.6; // between the two footnote columns
const NOTE_W = (TEXT_W - NOTE_GAP) / 2;
const NOTE_PT = 8;
const CREDIT_PT = 7.5;
const CREDIT_GAP = 0.25;

// --- Colors ---------------------------------------------------------------------------
// Walkways in the series' darkest blue; the lake and glacier outlines in a
// lighter blue from the same ramp, so the eye goes to the walkways first.
const WALK = ELEVATION_RAMP[ELEVATION_RAMP.length - 1][1];
const WATER = ELEVATION_RAMP[1][1];
const WATER_TEXT = ELEVATION_RAMP[2][1];
const ICE = "#d4dbdf"; // a pale, cool gray for the glacier's surface
// The glacier's name sits on the ice, so it's one step darker on the same
// blue ramp than the lake's name (4.96:1 on the ice, against 3.47:1 for the
// lake's name on paper).
const ICE_TEXT = ELEVATION_RAMP[3][1];

// Labels, placed by eye. Each says where its text sits, in inches from its
// mark (dx right, dy down), and which end of the text is at that point
// ("left": the text starts there; "right": it ends there). A path's mark is
// the point `at` (0 to 1) of the way along its longest OSM way. A label set
// further than LEADER_IN from its mark gets a thin leader line back to it;
// on a path, the leader starts with a small dot on the line itself.
const VIEWPOINT_LABELS = {
  "Balcón norte": { dx: -0.09, dy: 0, align: "right" },
  "Primer Balcón": { dx: 0.22, dy: -0.42, align: "left" },
  "Segundo Balcón": { dx: -0.09, dy: 0, align: "right" },
  "Mirador 1": { dx: -0.09, dy: -0.05, align: "right" },
  "Mirador 2": { dx: -0.09, dy: -0.13, align: "right" }, // up, clear of the shore
  "Mirador 3": { dx: -0.09, dy: 0.16, align: "right" }, // below the shore's inlet
  "Balcón Inferior": { dx: -0.09, dy: 0, align: "right" },
};
const PATH_LABELS = {
  "Paseo de la Costa": { at: 0.5, dx: 0.08, dy: 0, align: "left" },
  // Paseo Central runs from near Balcón norte, past Segundo Balcón, down to a
  // junction with stairs; the leader touches it 80% of the way along.
  "Paseo Central": { at: 0.8, dx: -0.19, dy: 0.44, align: "right", onPath: true },
  "Paseo del Bosque": { at: 0.5, dx: 0.08, dy: 0, align: "left" },
  "Paseo Inferior": { at: 0.62, dx: 0.1, dy: 0, align: "left" },
};
const LEADER_IN = 0.15;
// The lake and the glacier are named in open water and on the ice: inches
// from the frame's top-left corner (glacier: from its bottom-left corner).
const LAKE_LABEL = { x: 0.25, y: 0.45 };
const GLACIER_LABEL = { x: 0.25, y: -1.6 };

let t; // the trail file: walkways, viewpoints, surroundings
let frame; // the map frame on paper and the ground window it shows

function preload() {
  t = loadJSON("../../data/processed/trails/perito_moreno.json");
}

function setup() {
  createCanvas(inch(PAGE_W_IN), inch(PAGE_H_IN), SVG);
  noLoop();
  chooseScale();
  loadPosterFonts().then(() => {
    drawPoster();
    document.body.dataset.layout = JSON.stringify(layoutReport());
    document.body.dataset.done = "1";
  });
}

function draw() {}

// --- Projection ------------------------------------------------------------------------
// km east and km north, from the walkways' middle latitude. One projection
// for walkways, viewpoints and outlines, so they line up.
let KM_PER_DEG_LAT;
let KM_PER_DEG_LON;
function east(p) {
  return p[1] * KM_PER_DEG_LON;
}
function north(p) {
  return p[0] * KM_PER_DEG_LAT;
}

function walkwayBounds() {
  const all = t.ways.flatMap((w) => w.points);
  const lat0 = all.reduce((s, p) => s + p[0], 0) / all.length;
  KM_PER_DEG_LAT = ((Math.PI / 180) * EARTH_RADIUS_M) / 1000;
  KM_PER_DEG_LON = KM_PER_DEG_LAT * Math.cos(radians(lat0));
  return {
    e0: Math.min(...all.map(east)),
    e1: Math.max(...all.map(east)),
    n0: Math.min(...all.map(north)),
    n1: Math.max(...all.map(north)),
  };
}

// The largest round scale at which every walkway, plus FRAME_PAD_KM all
// round, fits in the frame. The frame fills the space between the header
// and the footnotes; its ground window keeps the walkways near its right
// edge, so the extra width shows the water and ice to the west.
function chooseScale() {
  const b = walkwayBounds();
  const topPx = inch(FRAME_TOP);
  const bottomPx = footerTop() - inch(FOOT_GAP);
  const heightIn = (bottomPx - topPx) / PPI;
  for (const scale of ROUND_SCALES) {
    setScale(scale);
    const fits =
      (b.e1 - b.e0 + 2 * FRAME_PAD_KM) * IN_PER_KM <= FRAME_W &&
      (b.n1 - b.n0 + 2 * FRAME_PAD_KM) * IN_PER_KM <= heightIn;
    if (fits) break;
  }
  const groundW = FRAME_W / IN_PER_KM;
  const groundH = heightIn / IN_PER_KM;
  const eastEdge = b.e1 + FRAME_PAD_KM;
  const northEdge = (b.n0 + b.n1) / 2 + groundH / 2;
  frame = {
    left: inch(MARGIN),
    right: inch(MARGIN + FRAME_W),
    top: topPx,
    bottom: bottomPx,
    westEdge: eastEdge - groundW,
    northEdge,
    groundW,
    groundH,
  };
}

// Paper position (px) of a [lat, lon].
function px(p) {
  return frame.left + inch((east(p) - frame.westEdge) * IN_PER_KM);
}
function py(p) {
  return frame.top + inch((frame.northEdge - north(p)) * IN_PER_KM);
}

function layoutReport() {
  const r2 = (v) => Math.round(v * 100) / 100;
  const b = walkwayBounds();
  return {
    scale: SCALE,
    in_per_km: r2(IN_PER_KM),
    frame_in: [r2(FRAME_W), r2((frame.bottom - frame.top) / PPI)],
    ground_km: [r2(frame.groundW), r2(frame.groundH)],
    walkways_in: [r2((b.e1 - b.e0) * IN_PER_KM), r2((b.n1 - b.n0) * IN_PER_KM)],
  };
}

// --- Poster -----------------------------------------------------------------------------
function drawPoster() {
  background(PALETTE.paper);
  textFont(FONT);
  drawHeader();
  drawIce();
  drawOutlines();
  drawWalkways();
  drawViewpoints();
  drawPlaceNames();
  drawFrame();
  drawSideColumn();
  drawFooter(footerTop());
}

// The series header, at the companion's smaller size.
function drawHeader() {
  noStroke();
  textAlign(LEFT, BASELINE);
  fill(PALETTE.muted);
  textStyle(NORMAL);
  textSize(pt(10));
  text("PATAGONIA IN DATA", inch(MARGIN), inch(MARGIN + 0.05));
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(40));
  text(t.name, inch(MARGIN), inch(MARGIN + 0.65));
  fill(PALETTE.muted);
  textStyle(NORMAL);
  paragraph(
    "Walkways, map only: every path and stair OpenStreetMap maps at the glacier's viewing " +
      `balconies in ${t.park}, ${t.country}. Seen from above, north up, at ` +
      `1:${SCALE.toLocaleString("en-US")}.`,
    inch(MARGIN),
    inch(MARGIN + 0.8),
    FRAME_W,
    12,
  );
}

// A thin rule around the map, so cut outlines end on a line, not in midair.
function drawFrame() {
  noFill();
  stroke(PALETTE.muted);
  strokeWeight(0.75);
  rect(frame.left, frame.top, frame.right - frame.left, frame.bottom - frame.top);
}

// --- Lake shore and ice front --------------------------------------------------------------
function drawOutlines() {
  noFill();
  strokeCap(ROUND);
  strokeJoin(ROUND);
  // Shoreline first, then the ice front on top of it.
  const outlines = t.surroundings.outlines;
  const front = (o) => o.natural.includes("glacier") && o.natural.includes("water");
  for (const pass of [false, true]) {
    stroke(WATER);
    strokeWeight(pass ? pt(2.25) : pt(0.75));
    for (const o of outlines.filter((o) => front(o) === pass)) {
      for (const line of o.lines) {
        for (const piece of clipPolyline(line.map((p) => [px(p), py(p)]))) drawPolyline(piece);
      }
    }
  }
}

// --- Glacier ice ------------------------------------------------------------------------------
// The ice is the part of the frame on the far side of the ice front from the
// walkways. That only holds if no other edge of the glacier comes into the
// frame, so that's checked first; if it ever did, the export would stop.
function drawIce() {
  const outlines = t.surroundings.outlines;
  const toPx = (line) => line.map((p) => [px(p), py(p)]);
  const isFront = (o) => o.natural.includes("glacier") && o.natural.includes("water");
  for (const o of outlines.filter((o) => o.natural.includes("glacier") && !isFront(o))) {
    if (o.lines.some((l) => clipPolyline(toPx(l)).length)) {
      throw new Error(`glacier edge ${o.way} enters the frame, so the ice can't be found from the front alone`);
    }
  }
  const front = joinPieces(outlines.filter(isFront).flatMap((o) => o.lines.flatMap((l) => clipPolyline(toPx(l)))));
  // Close the front along the frame's edge, both ways round; keep the side
  // without the walkways.
  const walkways = t.ways.flatMap((w) => w.points).map((p) => [px(p), py(p)]);
  const middle = [
    walkways.reduce((s, p) => s + p[0], 0) / walkways.length,
    walkways.reduce((s, p) => s + p[1], 0) / walkways.length,
  ];
  const sides = [true, false].map((clockwise) => front.concat(frameWalk(front[front.length - 1], front[0], clockwise)));
  const ice = sides.find((poly) => !insidePolygon(middle, poly));
  noStroke();
  fill(ICE);
  beginShape();
  for (const [x, y] of ice) vertex(x, y);
  endShape(CLOSE);
}

// Join clipped pieces that meet end to end into one line.
function joinPieces(pieces) {
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5;
  const rest = pieces.map((p) => [...p]);
  let line = rest.shift();
  for (let joined = true; rest.length && joined; ) {
    joined = false;
    for (let i = 0; i < rest.length && !joined; i++) {
      const p = rest[i];
      const back = [...p].reverse();
      if (near(line[line.length - 1], p[0])) line = line.concat(p.slice(1));
      else if (near(line[line.length - 1], back[0])) line = line.concat(back.slice(1));
      else if (near(line[0], p[p.length - 1])) line = p.concat(line.slice(1));
      else if (near(line[0], back[back.length - 1])) line = back.concat(line.slice(1));
      else continue;
      rest.splice(i, 1);
      joined = true;
    }
  }
  if (rest.length) throw new Error("the ice front doesn't join into one line inside the frame");
  return line;
}

// The frame corners passed going from point a to point b along the frame's
// edge, clockwise or not. Both points lie on the edge.
function frameWalk(a, b, clockwise) {
  const W = frame.right - frame.left;
  const H = frame.bottom - frame.top;
  // Position along the edge, clockwise from the top-left corner: 0-1 top,
  // 1-2 right side, 2-3 bottom, 3-4 left side.
  const along = ([x, y]) => {
    if (Math.abs(y - frame.top) < 0.5) return (x - frame.left) / W;
    if (Math.abs(x - frame.right) < 0.5) return 1 + (y - frame.top) / H;
    if (Math.abs(y - frame.bottom) < 0.5) return 2 + (frame.right - x) / W;
    if (Math.abs(x - frame.left) < 0.5) return 3 + (frame.bottom - y) / H;
    throw new Error("the ice front ends inside the frame, not on its edge");
  };
  const corners = [
    [frame.right, frame.top], // at 1
    [frame.right, frame.bottom], // at 2
    [frame.left, frame.bottom], // at 3
    [frame.left, frame.top], // at 4 (and 0)
  ];
  let ta = along(a);
  let tb = along(b);
  const out = [];
  if (clockwise) {
    if (tb <= ta) tb += 4;
    for (let c = Math.ceil(ta); c < tb; c++) if (c > ta) out.push(corners[(c - 1 + 4) % 4]);
  } else {
    if (tb >= ta) tb -= 4;
    for (let c = Math.floor(ta); c > tb; c--) if (c < ta) out.push(corners[(c - 1 + 8) % 4]);
  }
  return out;
}

// Is point p inside the polygon? (Count edge crossings of a ray to the right.)
function insidePolygon([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function drawPolyline(pts) {
  beginShape();
  for (const [x, y] of pts) vertex(x, y);
  endShape();
}

// Cut a polyline (in px) to the frame. Each segment is clipped on its own
// (Liang-Barsky); where the line leaves the frame, a new piece starts.
function clipPolyline(pts) {
  const pieces = [];
  let piece = null;
  for (let i = 1; i < pts.length; i++) {
    const seg = clipSegment(pts[i - 1], pts[i]);
    if (!seg) {
      piece = null;
      continue;
    }
    const [a, b] = seg;
    const last = piece && piece[piece.length - 1];
    if (!last || last[0] !== a[0] || last[1] !== a[1]) {
      piece = [a];
      pieces.push(piece);
    }
    piece.push(b);
  }
  return pieces;
}

function clipSegment([x0, y0], [x1, y1]) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;
  const checks = [
    [-dx, x0 - frame.left],
    [dx, frame.right - x0],
    [-dy, y0 - frame.top],
    [dy, frame.bottom - y0],
  ];
  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return null; // parallel to this edge and outside it
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  // Keep unclipped ends exactly as given, so consecutive pieces join.
  const a = t0 === 0 ? [x0, y0] : [x0 + t0 * dx, y0 + t0 * dy];
  const b = t1 === 1 ? [x1, y1] : [x0 + t1 * dx, y0 + t1 * dy];
  return [a, b];
}

// --- Walkways --------------------------------------------------------------------------------
// Every way exactly as mapped. Stairs get fine cross-ticks along the line.
function drawWalkways() {
  noFill();
  strokeCap(ROUND);
  strokeJoin(ROUND);
  stroke(WALK);
  strokeWeight(pt(LINE_PT));
  for (const w of t.ways) drawPolyline(w.points.map((p) => [px(p), py(p)]));
  strokeWeight(pt(0.6));
  strokeCap(SQUARE);
  for (const w of t.ways.filter((w) => w.highway === "steps")) {
    stairTicks(w.points.map((p) => [px(p), py(p)]));
  }
}

// Cross-ticks every TICK_EVERY pt along a stair, each TICK_LEN pt long,
// square to the line where it is drawn.
const TICK_EVERY = LINE_PT * 1.6;
const TICK_LEN = LINE_PT * 2.6;
function stairTicks(pts) {
  const step = pt(TICK_EVERY);
  const half = pt(TICK_LEN) / 2;
  let carry = step / 2; // first tick half a step in, so short stairs still get one
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len === 0) continue;
    const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
    let d = carry;
    for (; d <= len; d += step) {
      const [cx, cy] = [x0 + ux * d, y0 + uy * d];
      line(cx - uy * half, cy + ux * half, cx + uy * half, cy - ux * half);
    }
    carry = d - len;
  }
}

// --- Viewpoints --------------------------------------------------------------------------------
// The same filled dot the Line poster uses for a hike's end (its viewpoint).
function drawViewpoints() {
  for (const v of t.viewpoints) {
    const p = [v.lat, v.lon];
    viewpointDot(px(p), py(p));
  }
  noStroke();
  textStyle(NORMAL);
  textSize(pt(8)); // a little smaller than on Line, to fit between the walkways and the shore
  for (const v of t.viewpoints) {
    const p = [v.lat, v.lon];
    placeLabel(v.name, px(p), py(p), VIEWPOINT_LABELS[v.name] || { dx: 0.1, dy: 0, align: "left" }, PALETTE.ink);
  }
}

function viewpointDot(x, y) {
  stroke(PALETTE.paper);
  strokeWeight(2);
  fill(PALETTE.ink);
  circle(x, y, pt(7));
}

// A name set by eye near its mark at (x, y): see VIEWPOINT_LABELS. Labels
// sit in open space rather than on a halo: Chrome prints outlined text as
// Type 3 fonts, which the export's font check rejects.
function placeLabel(s, x, y, at, color) {
  const lx = x + inch(at.dx);
  const ly = y + inch(at.dy);
  if (Math.hypot(at.dx, at.dy) > LEADER_IN) {
    // Leader: from the mark (a viewpoint's dot, or a dot on the path) to just
    // short of the text.
    const gap = at.align === "left" ? -pt(2) : pt(2);
    const len = Math.hypot(lx + gap - x, ly - y);
    const k = (at.onPath ? 0 : pt(5)) / len;
    stroke(PALETTE.muted);
    strokeWeight(0.75);
    line(x + (lx + gap - x) * k, y + (ly - y) * k, lx + gap, ly);
    if (at.onPath) {
      noStroke();
      fill(PALETTE.ink);
      circle(x, y, pt(3));
    }
  }
  noStroke();
  fill(color);
  textAlign(at.align === "left" ? LEFT : RIGHT, CENTER);
  text(s, lx, ly);
}

// --- Place names --------------------------------------------------------------------------------
// Path names from OSM, each set once near its longest way. The lake and the
// glacier are named in open water and on the ice; both names come from the
// OSM relations the outlines belong to.
function drawPlaceNames() {
  const longest = {};
  for (const w of t.ways) {
    if (!w.name) continue;
    const len = polylineKm(w.points);
    if (!longest[w.name] || len > longest[w.name].len) longest[w.name] = { w, len };
  }
  textStyle(ITALIC);
  textSize(pt(8.5));
  for (const [name, { w }] of Object.entries(longest)) {
    const at = PATH_LABELS[name] || { at: 0.5, dx: 0.08, dy: 0, align: "left" };
    const mark = pointAlong(w.points, at.at);
    placeLabel(name, px(mark), py(mark), at, PALETTE.muted);
  }

  noStroke();
  fill(WATER_TEXT);
  textSize(pt(11));
  textAlign(LEFT, BASELINE);
  text(lakeName(), frame.left + inch(LAKE_LABEL.x), frame.top + inch(LAKE_LABEL.y));
  // "Glaciar Perito Moreno" on two lines, so it fits on the ice.
  fill(ICE_TEXT);
  const words = glacierName().split(" ");
  const gx = frame.left + inch(GLACIER_LABEL.x);
  const gy = frame.bottom + inch(GLACIER_LABEL.y);
  text(words[0], gx, gy);
  text(words.slice(1).join(" "), gx, gy + pt(11) * 1.3);
  textStyle(NORMAL);
}

function polylineKm(pts) {
  let m = 0;
  for (let i = 1; i < pts.length; i++) m += haversineM(...pts[i - 1], ...pts[i]);
  return m / 1000;
}

// The point a fraction f of the way along a polyline.
function pointAlong(pts, f) {
  const total = polylineKm(pts) * f;
  let m = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = haversineM(...pts[i - 1], ...pts[i]) / 1000;
    if (m + d >= total) {
      const k = (total - m) / (d || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
    }
    m += d;
  }
  return pts[pts.length - 1];
}

// --- Side column: key and scale ----------------------------------------------------------------------
function drawSideColumn() {
  const x = frame.right + inch(SIDE_GAP);

  // Key: one sample of each mark, top to bottom.
  let y = frame.top + inch(0.1);
  const row = inch(0.32);
  const sample = inch(0.45);
  const label = (s, yy) => {
    noStroke();
    fill(PALETTE.ink);
    textStyle(NORMAL);
    textSize(pt(9));
    textAlign(LEFT, CENTER);
    text(s, x + sample + pt(8), yy);
  };
  strokeCap(ROUND);
  stroke(WALK);
  strokeWeight(pt(LINE_PT));
  line(x, y, x + sample, y);
  label("walkway", y);
  y += row;
  stroke(WALK);
  strokeWeight(pt(LINE_PT));
  line(x, y, x + sample, y);
  strokeWeight(pt(0.6));
  strokeCap(SQUARE);
  stairTicks([[x, y], [x + sample, y]]);
  label("steps", y);
  y += row;
  viewpointDot(x + sample / 2, y);
  label("viewpoint", y);
  y += row;
  strokeCap(ROUND);
  stroke(WATER);
  strokeWeight(pt(0.75));
  line(x, y, x + sample, y);
  label("lake shore", y);
  y += row;
  stroke(WATER);
  strokeWeight(pt(2.25));
  line(x, y, x + sample, y);
  label("ice front (glacier meets lake)", y);
  y += row;
  noStroke();
  fill(ICE);
  rect(x, y - inch(0.09), sample, inch(0.18));
  label("glacier ice", y);

  // Scale and north sit at the foot of the column, level with the frame's
  // bottom edge; the block is 1.1 in tall.
  drawScaleKey(x, frame.bottom - inch(1.1));
}

// Scale bar (0-100-200-300 m) and north arrow, left-aligned at x. `top` is
// the baseline of the "Scale" line; the arrow's base sits 1.1 in below it.
function drawScaleKey(x, top) {
  noStroke();
  fill(PALETTE.ink);
  textStyle(NORMAL);
  textSize(pt(9));
  textAlign(LEFT, BASELINE);
  text(`Scale 1:${SCALE.toLocaleString("en-US")} · north up`, x, top);
  const sy = top + inch(0.35);
  const mIn = IN_PER_KM / 1000; // inches per meter
  stroke(PALETTE.ink);
  strokeWeight(1);
  line(x, sy, x + inch(300 * mIn), sy);
  for (let m = 0; m <= 300; m += 100) line(x + inch(m * mIn), sy - pt(4), x + inch(m * mIn), sy);
  noStroke();
  textSize(pt(8.5));
  textAlign(CENTER, TOP);
  for (let m = 0; m < 300; m += 100) text(m, x + inch(m * mIn), sy + pt(3));
  text("300 m", x + inch(300 * mIn), sy + pt(3));
  // North arrow: a small triangle under the bar.
  const ax = x + pt(5);
  const ay = sy + inch(0.75);
  triangle(ax, ay - pt(18), ax - pt(5), ay, ax + pt(5), ay);
  textAlign(LEFT, CENTER);
  textStyle(BOLD);
  text("N", ax + pt(9), ay - pt(9));
  textStyle(NORMAL);
}

// --- Footer ------------------------------------------------------------------------------------------
// Pinned to the bottom margin, so its height is worked out before drawing.
function footerTop() {
  const { notes, credit } = footerText();
  const noteLines = Math.max(...notes.map((n) => wrapToWidth(n, NOTE_W, NOTE_PT).length));
  const creditLines = wrapToWidth(credit, TEXT_W, CREDIT_PT).length;
  const height = noteLines * pt(NOTE_PT) * 1.4 + inch(CREDIT_GAP) + creditLines * pt(CREDIT_PT) * 1.4;
  return inch(PAGE_H_IN - BOTTOM_MARGIN) - height;
}

// Every number and name here is worked out from the data, not typed in.
function footerText() {
  const steps = t.ways.filter((w) => w.highway === "steps");
  const stepsM = steps.reduce((s, w) => s + polylineKm(w.points), 0) * 1000;
  const unnamedKm = t.ways.filter((w) => !w.name).reduce((s, w) => s + polylineKm(w.points), 0);
  const arms = t.surroundings.named_waters.map((w) => w.name);
  // The [south, west, north, east] box the outlines and names were searched in.
  const box = t.surroundings.search_area;
  const boxKm = [(box[3] - box[1]) * KM_PER_DEG_LON, (box[2] - box[0]) * KM_PER_DEG_LAT].map(Math.round);
  const notes = [
    `The walkways are ${t.ways.length} OpenStreetMap ways, drawn exactly as mapped: ` +
      `${t.total_way_km.toFixed(1)} km in all. ${steps.length} of them (${Math.round(stepsM)} m) are mapped as ` +
      `steps and drawn with cross-ticks. ${unnamedKm.toFixed(1)} km has no name in OpenStreetMap and is left ` +
      "unlabeled. A flat map: east-west distances are scaled by the cosine of the latitude, which keeps " +
      "them true to well under 1% across the frame.",
    `The lake shore and the ice front are OpenStreetMap's outlines of ${lakeName()} and ${glacierName()}, ` +
      "cut to the frame; where both meet is the ice front, and the ice beyond it is shaded. " +
      (arms.length
        ? `Arms of the lake named in OpenStreetMap within the ${boxKm[0]} × ${boxKm[1]} km area searched: ` +
          `${arms.join(" and ")}. `
        : "") +
      "A glacier's front moves as the ice advances and breaks off; this is where mappers last drew it. " +
      "Map only: no elevation or weather data.",
  ];
  const dates = [t.sources.osm_fetched_at, t.sources.surroundings_fetched_at].map((d) => d.slice(0, 10));
  return { notes, credit: creditLine(["osmMap"], [...new Set(dates)].sort().join(", ")) };
}

// The lake and glacier names, from the OSM relations the outlines belong to.
function lakeName() {
  return t.surroundings.outlines.find((o) => o.natural.join() === "water" && o.names.length).names[0];
}
function glacierName() {
  const names = t.surroundings.outlines.find((o) => o.natural.includes("glacier")).names;
  return names.find((n) => n.startsWith("Glaciar")) || names[0];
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
