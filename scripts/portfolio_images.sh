#!/usr/bin/env bash
# Web-size copies of the poster previews, for the portfolio page.
#
#   ./scripts/portfolio_images.sh
#
# Reads the 300 dpi PNG previews in export/ (make them with
# ./scripts/export.sh) and writes 1600 px wide sRGB JPEGs to
# portfolio/images/, using sips (built into macOS, not a project dependency).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/portfolio/images"
SRGB="/System/Library/ColorSync/Profiles/sRGB Profile.icc"
mkdir -p "$OUT"

for NAME in range line daylight wind perito_moreno range_dubois; do
  SRC="$ROOT/export/$NAME.png"
  [ -f "$SRC" ] || { echo "no $SRC: run ./scripts/export.sh first" >&2; exit 1; }
  sips --matchTo "$SRGB" -s format jpeg -s formatOptions 82 --resampleWidth 1600 \
    "$SRC" --out "$OUT/$NAME.jpg" >/dev/null
done
ls -l "$OUT"
