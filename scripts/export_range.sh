#!/usr/bin/env bash
# Export the Range poster to export/: SVG (vector), PDF (vector, fonts
# embedded; the file to print) and a 300 dpi PNG preview.
#
# Uses headless Google Chrome (already on this Mac, not a project
# dependency). Chrome needs the internet once per run for p5.js and the
# font from their CDNs; the poster's data is read from data/processed/.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/export"
PORT=8765
URL="http://127.0.0.1:$PORT/sketches/range/index.html"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
# Give the page up to 20 s (of Chrome's virtual time) to load and draw.
FLAGS=(--headless --disable-gpu --hide-scrollbars --virtual-time-budget=20000)

mkdir -p "$OUT"
# The sketch loads JSON with fetch(), which needs a web server, not file://.
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$ROOT" >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1

# 1. SVG: dump the finished page and cut out the <svg> element.
"$CHROME" "${FLAGS[@]}" --dump-dom "$URL" 2>/dev/null > "$OUT/range.dom.html"
python3 "$ROOT/scripts/extract_svg.py" "$OUT/range.dom.html" "$OUT/range.svg" 18 24
rm "$OUT/range.dom.html"

# 2. PDF: Chrome's print uses the page's @page size (18 x 24 in).
"$CHROME" "${FLAGS[@]}" --no-pdf-header-footer --print-to-pdf="$OUT/range.pdf" "$URL" 2>/dev/null

# 3. PNG preview at 300 dpi: the page is 1728 x 2304 CSS px (96 per inch),
#    so scale 300/96 = 3.125 gives 5400 x 7200 px.
"$CHROME" "${FLAGS[@]}" --window-size=1728,2304 --force-device-scale-factor=3.125 \
  --screenshot="$OUT/range_preview_300dpi.png" "$URL" 2>/dev/null

ls -l "$OUT"/range*
