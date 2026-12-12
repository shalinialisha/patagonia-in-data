#!/usr/bin/env bash
# Export a poster sketch to export/.
#
#   ./scripts/export.sh range            the default variant (first line of exports.txt)
#   ./scripts/export.sh range ink        a named variant
#   ./scripts/export.sh range all        every variant
#
# Each sketch folder has an exports.txt: variant, output name, page, URL query.
# Files: .pdf (vector, fonts embedded: the file to print), .svg (vector,
# fonts embedded, for editing), .png (300 dpi preview rendered FROM THE PDF,
# not the browser). The page size comes from the page's own @page rule.
#
# Uses headless Google Chrome and Swift (both already on this Mac, not
# project dependencies). Chrome needs the internet once per run for p5.js
# from its CDN; data and fonts are local.
set -euo pipefail

SKETCH="${1:?usage: export.sh <sketch> [variant|all]}"
WANT="${2:-default}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LIST="$ROOT/sketches/$SKETCH/exports.txt"
OUT="$ROOT/export"
PORT=8765
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
# Give the page up to 20 s (of Chrome's virtual time) to load and draw.
FLAGS=(--headless --disable-gpu --hide-scrollbars --virtual-time-budget=20000)

[ -f "$LIST" ] || { echo "no $LIST" >&2; exit 1; }
mkdir -p "$OUT"
# The sketches load JSON with fetch(), which needs a web server, not file://.
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$ROOT" >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1

# Run Chrome, but kill it if it hangs: a stuck run would otherwise block the
# export forever. Its exit code isn't reliable, so callers check what it wrote.
run_chrome() {
  "$CHROME" "${FLAGS[@]}" "$@" 2>/dev/null </dev/null &
  local pid=$!
  ( sleep 60; kill "$pid" 2>/dev/null ) >/dev/null 2>&1 &
  local watcher=$!
  wait "$pid" || true
  kill "$watcher" 2>/dev/null || true
  wait "$watcher" 2>/dev/null || true
}

PDFS=()
FIRST=1
while read -r VARIANT NAME PAGE QUERY; do
  case "$VARIANT" in ''|'#'*) continue ;; esac
  if [ "$WANT" = default ] && [ $FIRST -eq 0 ]; then continue; fi
  FIRST=0
  if [ "$WANT" != default ] && [ "$WANT" != all ] && [ "$WANT" != "$VARIANT" ]; then continue; fi
  URL="http://127.0.0.1:$PORT/sketches/$SKETCH/$PAGE${QUERY:+?$QUERY}"
  FILE="$OUT/$NAME"
  PDFS+=("$FILE.pdf")

  # 1. SVG: dump the finished page, cut out the <svg>, embed the fonts.
  # Up to three tries; a dump that finished drawing has data-done on <body>.
  for TRY in 1 2 3; do
    run_chrome --dump-dom "$URL" > "$FILE.dom.html"
    grep -q 'data-done="1"' "$FILE.dom.html" && break
  done
  python3 "$ROOT/scripts/extract_svg.py" "$FILE.dom.html" "$FILE.svg" "$ROOT/sketches/shared/fonts"
  rm "$FILE.dom.html"

  # 2. PDF: Chrome's print uses the page's @page size.
  rm -f "$FILE.pdf"
  for TRY in 1 2 3; do
    run_chrome --no-pdf-header-footer --print-to-pdf="$FILE.pdf" "$URL"
    [ -s "$FILE.pdf" ] && break
  done
  [ -s "$FILE.pdf" ] || { echo "Chrome wrote no PDF for $NAME" >&2; exit 1; }

  # 3. PNG preview from the PDF, at 300 dpi.
  swift "$ROOT/scripts/pdf_to_png.swift" "$FILE.pdf" "$FILE.png" 300
done < "$LIST"

[ ${#PDFS[@]} -gt 0 ] || { echo "no variant '$WANT' in $LIST" >&2; exit 1; }
# 4. Check the PDFs: one page each, every font embedded TrueType, no Type 3.
python3 "$ROOT/scripts/check_pdf_fonts.py" "${PDFS[@]}"
