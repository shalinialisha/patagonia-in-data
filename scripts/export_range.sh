#!/usr/bin/env bash
# Export the Range poster to export/.
#
#   ./scripts/export_range.sh            region tints (the default) -> range.*
#   ./scripts/export_range.sh ink        the single-ink alternate   -> range_ink.*
#   ./scripts/export_range.sh tint ink   both
#
# Files: .pdf (vector, fonts embedded: the file to print), .svg (vector,
# fonts embedded, for editing), .png (300 dpi preview rendered FROM THE PDF,
# not the browser).
#
# Uses headless Google Chrome and Swift (both already on this Mac, not
# project dependencies). Chrome needs the internet once per run for p5.js
# from its CDN; data and fonts are local.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/export"
PORT=8765
BASE_URL="http://127.0.0.1:$PORT/sketches/range/index.html"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
# Give the page up to 20 s (of Chrome's virtual time) to load and draw.
FLAGS=(--headless --disable-gpu --hide-scrollbars --virtual-time-budget=20000)

mkdir -p "$OUT"
# The sketch loads JSON with fetch(), which needs a web server, not file://.
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$ROOT" >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1

PDFS=()
for COLORS in "${@:-tint}"; do
  case "$COLORS" in
    tint) NAME="$OUT/range" ;;
    ink) NAME="$OUT/range_ink" ;;
    *) echo "unknown colour scheme: $COLORS (use tint or ink)" >&2; exit 1 ;;
  esac
  URL="$BASE_URL?colors=$COLORS"
  PDFS+=("$NAME.pdf")

  # 1. SVG: dump the finished page, cut out the <svg>, embed the fonts.
  "$CHROME" "${FLAGS[@]}" --dump-dom "$URL" 2>/dev/null > "$NAME.dom.html"
  python3 "$ROOT/scripts/extract_svg.py" "$NAME.dom.html" "$NAME.svg" 18 24 "$ROOT/sketches/shared/fonts"
  rm "$NAME.dom.html"

  # 2. PDF: Chrome's print uses the page's @page size (18 x 24 in).
  "$CHROME" "${FLAGS[@]}" --no-pdf-header-footer --print-to-pdf="$NAME.pdf" "$URL" 2>/dev/null

  # 3. PNG preview from the PDF, at 300 dpi (5400 x 7200 px).
  swift "$ROOT/scripts/pdf_to_png.swift" "$NAME.pdf" "$NAME.png" 300
done

# 4. Check the PDFs' fonts: every font must be embedded TrueType, no Type 3.
python3 "$ROOT/scripts/check_pdf_fonts.py" "${PDFS[@]}"
