// Palette check for the Line poster (a check sheet, not a poster).
//
// Shows the shared elevation ramp (ELEVATION_RAMP in shared/style.js):
//   - the continuous ramp, 0-1200 m, with its five stops
//   - the same ramp as people with the three common colour-vision
//     deficiencies would see it, and in greyscale (a black-and-white copy)
//   - two real trails seen from above, coloured by elevation, at the line
//     weight the poster will use: the highest and the lowest of the set.

const W_IN = 11;
const H_IN = 8.5;
const M = 0.6; // page margin
const LINE_PT = 3; // poster line weight to try
let tres, grey;

function preload() {
  tres = loadJSON("../../data/processed/trails/laguna_de_los_tres.json");
  grey = loadJSON("../../data/processed/trails/glaciar_grey.json");
}

function setup() {
  createCanvas(inch(W_IN), inch(H_IN), SVG);
  noLoop();
  loadPosterFonts().then(() => {
    drawSheet();
    document.body.dataset.done = "1";
  });
}

function draw() {}

function drawSheet() {
  background(PALETTE.paper);
  textFont(FONT);
  noStroke();
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(20));
  textAlign(LEFT, BASELINE);
  text("Line poster: elevation colour (check sheet)", inch(M), inch(0.85));
  textStyle(NORMAL);
  fill(PALETTE.muted);
  paragraph(
    "One hue, pale to dark, shared by every trail. Only lightness changes, so the order survives colour " +
      `blindness and greyscale printing. The pale end sits just darker than the paper (${contrastRatio(ELEVATION_RAMP[0][1], PALETTE.paper).toFixed(2)}:1).`,
    inch(M), inch(0.95), W_IN - 2 * M, 10,
  );

  // Ramp bars: normal vision, three simulations, greyscale.
  const x0 = inch(M + 1.6);
  const barW = inch(5.2);
  const barH = inch(0.32);
  const views = [
    ["Normal vision", (h) => h],
    ["Protanopia (no red cones)", (h) => simulate(h, PROTAN)],
    ["Deuteranopia (no green cones)", (h) => simulate(h, DEUTAN)],
    ["Tritanopia (no blue cones)", (h) => simulate(h, TRITAN)],
    ["Greyscale", (h) => greyscale(h)],
  ];
  let y = inch(1.75);
  for (const [label, view] of views) {
    fill(PALETTE.ink);
    textSize(pt(9));
    textAlign(RIGHT, CENTER);
    text(label, x0 - pt(8), y + barH / 2);
    // Many thin slices make a smooth gradient that stays vector.
    const n = 240;
    for (let i = 0; i < n; i++) {
      const m = (i / (n - 1)) * 1200;
      fill(view(elevationColour(m)));
      rect(x0 + (i * barW) / n, y, barW / n + 0.6, barH);
    }
    y += barH + inch(0.12);
  }
  // Metre ticks under the bars.
  fill(PALETTE.ink);
  textAlign(CENTER, TOP);
  textSize(pt(8.5));
  for (let m = 0; m <= 1200; m += 200) {
    const x = x0 + (m / 1200) * barW;
    stroke(PALETTE.ink);
    strokeWeight(0.75);
    line(x, y - inch(0.08), x, y);
    noStroke();
    text(`${m} m`, x, y + pt(2));
  }

  // The five stops with their numbers.
  y += inch(0.45);
  textAlign(LEFT, TOP);
  ELEVATION_RAMP.forEach(([m, hex], i) => {
    const x = x0 + i * inch(1.08);
    fill(hex);
    rect(x, y, inch(0.5), inch(0.5));
    fill(PALETTE.ink);
    textSize(pt(8.5));
    text(`${m} m`, x, y + inch(0.56));
    text(hex, x, y + inch(0.56) + pt(11));
    fill(PALETTE.muted);
    text(`${contrastRatio(hex, PALETTE.paper).toFixed(2)}:1 on paper`, x, y + inch(0.56) + pt(22));
  });

  // Two real trails from above, same map scale, at the poster's line weight.
  const mapX = inch(M + 7.1);
  fill(PALETTE.ink);
  textSize(pt(9));
  textAlign(LEFT, BASELINE);
  textStyle(BOLD);
  text("Two trails from above, same scale", mapX, inch(1.9));
  textStyle(NORMAL);
  fill(PALETTE.muted);
  text(`line weight ${LINE_PT} pt, north up`, mapX, inch(1.9) + pt(12));
  const kmIn = 0.32; // inches per km on this sheet
  drawTrailFromAbove(tres, mapX, inch(2.4), kmIn, rangeLabel(tres));
  drawTrailFromAbove(grey, mapX, inch(5.0), kmIn, rangeLabel(grey));
  // Scale bar: 1 km.
  stroke(PALETTE.ink);
  strokeWeight(1);
  line(mapX, inch(7.55), mapX + inch(kmIn), inch(7.55));
  noStroke();
  fill(PALETTE.ink);
  textSize(pt(8));
  text("1 km", mapX + inch(kmIn) + pt(4), inch(7.55) + pt(3));

  fill(PALETTE.muted);
  paragraph(
    creditLine(["osm", "elevation"], tres.sources.osm_fetched_at.slice(0, 10)),
    inch(M), inch(H_IN - 0.75), W_IN - 2 * M, 6.5,
  );
}

// Trail name and its lowest and highest drawn elevations, from the data.
function rangeLabel(t) {
  const h = t.samples.map((s) => s[4]);
  return `${t.name} (${Math.round(Math.min(...h))}–${Math.round(Math.max(...h))} m)`;
}

// A trail seen from above. For a small area, a flat map is fine if we
// squeeze east-west distances by cos(latitude): at 49°S a degree of
// longitude is only about 0.66 of a degree of latitude on the ground.
function drawTrailFromAbove(t, left, top, kmIn, label) {
  const pts = t.samples; // [lat, lon, m, raw, smoothed]
  const lat0 = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const kmPerDegLat = 111.32;
  const kmPerDegLon = 111.32 * Math.cos(radians(lat0));
  const xs = pts.map((p) => p[1] * kmPerDegLon);
  const ys = pts.map((p) => -p[0] * kmPerDegLat); // north up: bigger lat, smaller y
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const px = (i) => left + (xs[i] - minX) * inch(kmIn);
  const py = (i) => top + (ys[i] - minY) * inch(kmIn);
  strokeWeight(pt(LINE_PT));
  strokeCap(ROUND);
  for (let i = 1; i < pts.length; i++) {
    stroke(elevationColour((pts[i - 1][4] + pts[i][4]) / 2));
    line(px(i - 1), py(i - 1), px(i), py(i));
  }
  noStroke();
  fill(PALETTE.ink);
  textSize(pt(8.5));
  textAlign(LEFT, BASELINE);
  text(label, left, top - pt(6));
}

// --- Colour-vision simulation (Machado, Oliveira & Fernandes 2009, full
// severity), applied in linear RGB. -------------------------------------------------
const PROTAN = [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]];
const DEUTAN = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]];
const TRITAN = [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]];

function simulate(hex, M3) {
  const c = hexToLinear(hex);
  return linearToHex(M3.map((row) => row[0] * c[0] + row[1] * c[1] + row[2] * c[2]));
}

// Greyscale by luminance, as a black-and-white printer would.
function greyscale(hex) {
  const [r, g, b] = hexToLinear(hex);
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return linearToHex([y, y, y]);
}

// WCAG 2 contrast ratio between two colours.
function contrastRatio(a, b) {
  const lum = (h) => {
    const [r, g, bl] = hexToLinear(h);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
