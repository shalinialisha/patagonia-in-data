// Shared look for every poster: page size, fonts, colours, credit line.
// Plain global constants so any sketch can use them after this file loads.

// --- Page size ---------------------------------------------------------------
// We draw in CSS pixels. The browser (and SVG) treat 1 inch as 96 px, so an
// 18 x 24 inch poster is 1728 x 2304 px. The SVG and PDF stay vector at any
// size; only the PNG preview is turned into pixels (at 300 dpi) on export.
const PPI = 96;
const POSTER_W_IN = 18;
const POSTER_H_IN = 24;

// Inches to pixels, so layouts can be written in inches.
function inch(n) {
  return n * PPI;
}

// Type sizes are given in points (1 pt = 1/72 in), like in print software.
function pt(n) {
  return (n * PPI) / 72;
}

// --- Type ----------------------------------------------------------------------
// IBM Plex Sans (SIL Open Font License), loaded from Google Fonts in index.html.
const FONT = "IBM Plex Sans";

// Wait until the font files are really loaded, or the first drawing would
// use a fallback font. Returns a Promise.
function loadPosterFonts() {
  const faces = ["400 16px", "italic 400 16px", "600 16px", "700 16px"];
  return Promise.all(faces.map((f) => document.fonts.load(`${f} "${FONT}"`)));
}

// --- Colours -------------------------------------------------------------------
const PALETTE = {
  paper: "#F3EEE3", // warm off-white, like uncoated poster stock
  ink: "#1F1E1C", // near-black for lines and titles
  muted: "#6E685E", // secondary text
  faint: "#D9D2C4", // grid lines and baselines
  regions: {
    el_chalten: "#BFCBCC", // cool grey-blue
    torres_del_paine: "#D3C6AE", // sandy
  },
};

// --- Credit line -----------------------------------------------------------------
// Exact wording from docs/data-notes.md. Each poster passes only the parts it
// uses, plus the fetch date(s) of its data.
const CREDITS = {
  osm: "Trails: © OpenStreetMap contributors (ODbL), openstreetmap.org/copyright.",
  elevation:
    "Elevation: Open-Meteo.com Elevation API (CC BY 4.0), open-meteo.com; produced using Copernicus WorldDEM™-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.",
};

function creditLine(parts, fetchedDate) {
  return parts.map((p) => CREDITS[p]).join(" ") + ` Data fetched ${fetchedDate}.`;
}
