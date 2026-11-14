// Shared look for every poster: page size, fonts, colors, credit line.
// Plain global constants so any sketch can use them after this file loads.

// --- Page size ---------------------------------------------------------------
// We draw in CSS pixels. The browser (and SVG) treat 1 inch as 96 px, so an
// 18 x 24 inch poster is 1728 x 2304 px. The SVG and PDF stay vector at any
// size; only the PNG preview is turned into pixels (at 300 dpi) on export.
// Every poster in the series is 16 x 20 in (Perito Moreno, the small
// companion, sets its own size).
const PPI = 96;
const POSTER_W_IN = 16;
const POSTER_H_IN = 20;

// Inches to pixels, so layouts can be written in inches.
function inch(n) {
  return n * PPI;
}

// Type sizes are given in points (1 pt = 1/72 in), like in print software.
function pt(n) {
  return (n * PPI) / 72;
}

// --- Type ----------------------------------------------------------------------
// IBM Plex Sans (SIL Open Font License), hosted in shared/fonts/ and loaded
// by shared/fonts.css.
const FONT = "IBM Plex Sans";

// Wait until the font files are really loaded, or the first drawing would
// use a fallback font. Returns a Promise.
function loadPosterFonts() {
  const faces = ["400 16px", "italic 400 16px", "600 16px", "700 16px"];
  return Promise.all(faces.map((f) => document.fonts.load(`${f} "${FONT}"`)));
}

// Text wrapping by character count, not by measuring the font. Measuring
// only holds for the exact font the browser used; another viewer may swap
// in a wider one and the text runs over. AVG_CHAR_EM is a generous average
// letter width (in ems) for Plex and for common fallbacks like Helvetica.
const AVG_CHAR_EM = 0.56;

// Break text into lines of at most the number of characters that fit
// widthIn inches at sizePt points.
function wrapToWidth(s, widthIn, sizePt) {
  const maxChars = Math.floor((widthIn * 72) / (sizePt * AVG_CHAR_EM));
  const out = [];
  let current = "";
  for (const word of s.split(" ")) {
    const attempt = current ? current + " " + word : word;
    if (attempt.length > maxChars && current) {
      out.push(current);
      current = word;
    } else {
      current = attempt;
    }
  }
  out.push(current);
  return out;
}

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

// The header every poster in the series shares: series name, title,
// subtitle. Positions in inches from the top-left page margin. Returns the
// y (px) just below the subtitle.
const HEADER_SUBTITLE_TOP_IN = 1.95;
const HEADER_SUBTITLE_PT = 14;
function posterHeader(marginIn, title, subtitle, subtitleWidthIn) {
  noStroke();
  fill(PALETTE.muted);
  textStyle(NORMAL);
  textSize(pt(11));
  textAlign(LEFT, BASELINE);
  text("PATAGONIA IN DATA", inch(marginIn), inch(1.0));

  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(54));
  text(title, inch(marginIn), inch(1.75));

  fill(PALETTE.muted);
  textStyle(NORMAL);
  return paragraph(subtitle, inch(marginIn), inch(HEADER_SUBTITLE_TOP_IN), subtitleWidthIn, HEADER_SUBTITLE_PT);
}

// Where posterHeader's subtitle would end (px), without drawing anything:
// for a page that needs the poster's layout but doesn't draw its header,
// such as a test print.
function posterHeaderBottom(subtitle, subtitleWidthIn) {
  const lines = wrapToWidth(subtitle, subtitleWidthIn, HEADER_SUBTITLE_PT).length;
  return inch(HEADER_SUBTITLE_TOP_IN) + lines * pt(HEADER_SUBTITLE_PT) * 1.4;
}

// Region heading: a rule, the region name, then park and country, stacked
// upward from `bottom` (no measuring). `t` is any trail of that region.
const HEADING_NAME_PT = 16;
function regionHeadingHeight() {
  return pt(10) * 1.5 + pt(HEADING_NAME_PT) + pt(8);
}

function regionHeading(t, x, bottom, ruleWidthIn) {
  noStroke();
  textAlign(LEFT, BASELINE);
  fill(PALETTE.muted);
  textStyle(NORMAL);
  textSize(pt(10));
  text(`${t.park}, ${t.country}`, x, bottom);
  fill(PALETTE.ink);
  textStyle(BOLD);
  textSize(pt(HEADING_NAME_PT));
  text(t.region_name.toUpperCase(), x, bottom - pt(10) * 1.5);
  stroke(PALETTE.ink);
  strokeWeight(1);
  const ruleY = bottom - regionHeadingHeight();
  line(x, ruleY, x + inch(ruleWidthIn), ruleY);
  textStyle(NORMAL);
}

// --- Geography -----------------------------------------------------------------------
// Same Earth radius and formula as the Python pipeline (pipeline/geo.py).
const EARTH_RADIUS_M = 6371008.8;
function haversineM(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

// --- Colors -------------------------------------------------------------------
// Two color schemes, picked with ?colors=tint or ?colors=ink in the URL.
//   tint: each region's ridges filled with its own tint
//   ink:  one ink on paper; regions told apart by their names in type
const PALETTE = {
  paper: "#F3EEE3", // warm off-white, like uncoated poster stock
  ink: "#1F1E1C", // near-black for lines and titles
  muted: "#6E685E", // secondary text
  faint: "#D9D2C4", // grid lines
  regions: {
    el_chalten: { fill: "#BFCBCC" }, // cool gray-blue
    torres_del_paine: { fill: "#D3C6AE" }, // sandy
  },
  inkLight: "#E4DED2", // ink version: a faint wash for optional extensions
};

// Du Bois edition: the palette of W.E.B. Du Bois's data portraits for the
// 1900 Paris Exposition, copied from ~/Desktop/projects/dubois-charts
// (read only):
//   paper   #ded7c9  dubois_charts/charts/_common.py COLOR_CREAM, the cream
//                    every dubois-charts chart is drawn on
//   ink     #1d1d1d  dubois_charts/colors.py DUBOIS_VERIFIED_PLATE51 "black",
//                    measured from a scan of Plate 51
//   crimson #DC143C, gold #D4AF37, tan #D2B48C  dubois_charts/colors.py
//                    DUBOIS_PRIMARY, which that file calls "in the spirit
//                    of Du Bois", not measured from a plate
// `muted` and `faint` are not from dubois-charts: they mix the ink into the
// paper in OKLab (35% and 86% of the way to the paper), so secondary text
// stays readable (5.0:1) and grid lines stay faint on the darker cream.
const DUBOIS = {
  paper: "#ded7c9",
  ink: "#1d1d1d",
  crimson: "#DC143C",
  gold: "#D4AF37",
  tan: "#D2B48C",
  muted: "#595753",
  faint: "#c0baae",
};

// Atmospheric perspective: far-away hills look paler. Each step back raises
// the color's OKLab lightness and leaves its hue alone, so a tint stays blue
// or sandy instead of drifting gray as it would if mixed with the paper.
// 0.04 divides the distance from the region colors to the paper into three
// nearly equal stages (OKLab differences 4.0, 4.0, 4.4). `steps` can be a
// whole number of rows back, plus one more for an optional extension.
const DEPTH_STEP = 0.04;
function depthTint(hex, steps) {
  const [L, A, B] = hexToOklab(hex);
  return oklabToHex([L + steps * DEPTH_STEP, A, B]);
}

// --- Elevation color ramp (Line poster) ------------------------------------------
// One hue (blue), pale to dark, shared by every trail: 0 m pale, 1200 m dark.
// The stops are evenly spaced in lightness and end at the darkest blue of the
// dataviz skill's reference ramp. The pale end sits just darker than the paper
// (1.33:1) on purpose, so low trails read as low; lightness alone carries the
// order, so it survives color blindness and grayscale.
const ELEVATION_RAMP = [
  [0, "#b7d3f6"],
  [300, "#70aaf0"],
  [600, "#327fde"],
  [900, "#1859a7"],
  [1200, "#0d366b"],
];

// Color for an elevation in meters. Between stops we blend in OKLab, a
// color space where equal steps look equally different, so the ramp has
// no muddy middle (p5's lerpColor blends in plain RGB).
function elevationColor(m) {
  const r = ELEVATION_RAMP;
  if (m <= r[0][0]) return r[0][1];
  for (let i = 1; i < r.length; i++) {
    if (m <= r[i][0]) {
      const t = (m - r[i - 1][0]) / (r[i][0] - r[i - 1][0]);
      const a = hexToOklab(r[i - 1][1]);
      const b = hexToOklab(r[i][1]);
      return oklabToHex(a.map((v, k) => v + (b[k] - v) * t));
    }
  }
  return r[r.length - 1][1];
}

// sRGB hex <-> OKLab (Björn Ottosson's formulas).
function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function linearToSrgb(c) {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}
function hexToLinear(hex) {
  return [1, 3, 5].map((i) => srgbToLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
}
function linearToHex(rgb) {
  return (
    "#" +
    rgb
      .map((c) => Math.round(Math.min(1, Math.max(0, linearToSrgb(c))) * 255).toString(16).padStart(2, "0"))
      .join("")
  );
}
function hexToOklab(hex) {
  const [r, g, b] = hexToLinear(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function oklabToHex([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return linearToHex([
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]);
}

// --- Credit line -----------------------------------------------------------------
// Exact wording from docs/data-notes.md. Each poster passes only the parts it
// uses, plus the fetch date(s) of its data.
const CREDITS = {
  osm: "Trails: © OpenStreetMap contributors (ODbL), openstreetmap.org/copyright.",
  osmMap:
    "Walkways, viewpoints, lake and glacier outlines: © OpenStreetMap contributors (ODbL), openstreetmap.org/copyright.",
  places: "Places: © OpenStreetMap contributors (ODbL), openstreetmap.org/copyright.",
  sun: "Sun times: computed from each place's coordinates with astral 3.2 (Apache-2.0), no outside data.",
  // {year}: the year the ERA5 data was retrieved (see docs/data-notes.md).
  weather:
    "Weather: Open-Meteo.com (CC BY 4.0), open-meteo.com, daily values summarized here; ERA5 reanalysis, Hersbach et al. (2023), doi.org/10.24381/cds.adbb2d47. Contains modified Copernicus Climate Change Service information {year}. Neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains.",
  elevation:
    "Elevation: Open-Meteo.com Elevation API (CC BY 4.0), open-meteo.com; produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.",
};

function creditLine(parts, fetchedDate) {
  return parts.map((p) => CREDITS[p]).join(" ") + ` Data fetched ${fetchedDate}.`;
}
