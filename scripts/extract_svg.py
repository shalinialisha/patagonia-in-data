"""Cut the poster's <svg> out of a dumped HTML page and give it print size.

python scripts/extract_svg.py page.html out.svg WIDTH_IN HEIGHT_IN

The sketch draws in CSS pixels (96 per inch). Setting width/height in
inches plus a viewBox in pixels makes the SVG open at real print size.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path


def extract(html: str, width_in: float, height_in: float) -> str:
    if 'data-done="1"' not in html:
        sys.exit("the page hadn't finished drawing; nothing exported")
    match = re.search(r"<svg\b.*?</svg>", html, re.S)
    if not match:
        sys.exit("no <svg> found in the page")
    svg = match.group(0)
    opening = re.match(r"<svg\b[^>]*>", svg).group(0)
    attrs = re.sub(r'\s(width|height|viewBox|style)="[^"]*"', "", opening[4:-1])
    if "xmlns=" not in attrs:
        attrs += ' xmlns="http://www.w3.org/2000/svg"'
    new_opening = (
        f'<svg{attrs} width="{width_in}in" height="{height_in}in" '
        f'viewBox="0 0 {width_in * 96:g} {height_in * 96:g}">'
    )
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + new_opening + svg[len(opening):] + "\n"


def main() -> None:
    src, dst, w, h = sys.argv[1:5]
    Path(dst).write_text(extract(Path(src).read_text(), float(w), float(h)))


if __name__ == "__main__":
    main()
