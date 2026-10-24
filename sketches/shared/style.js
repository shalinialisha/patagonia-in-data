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

// --- Colours -------------------------------------------------------------------
// Two colour schemes, picked with ?colors=tint or ?colors=ink in the URL.
//   tint: each region's ridges filled with its own tint
//   ink:  one ink on paper; regions told apart by their names in type
const PALETTE = {
  paper: "#F3EEE3", // warm off-white, like uncoated poster stock
  ink: "#1F1E1C", // near-black for lines and titles
  muted: "#6E685E", // secondary text
  faint: "#D9D2C4", // grid lines
  regions: {
    // fill: the ridge; light: the same hue, lighter, for optional extensions
    el_chalten: { fill: "#BFCBCC", light: "#DCE6E7" }, // cool grey-blue
    torres_del_paine: { fill: "#D3C6AE", light: "#E9E0CE" }, // sandy
  },
  inkLight: "#E4DED2", // ink version: a faint wash for optional extensions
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
