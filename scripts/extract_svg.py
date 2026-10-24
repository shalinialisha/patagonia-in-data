"""Cut the poster's <svg> out of a dumped HTML page and give it print size.

python scripts/extract_svg.py page.html out.svg WIDTH_IN HEIGHT_IN [FONTS_DIR]

The sketch draws in CSS pixels (96 per inch). Setting width/height in
inches plus a viewBox in pixels makes the SVG open at real print size.

With FONTS_DIR, the IBM Plex files are embedded in the SVG (allowed by
their SIL Open Font License), so browsers show the real font instead of a
fallback. Design apps such as Illustrator or Inkscape ignore embedded web
fonts and need IBM Plex Sans installed; the PDF is the file to print.
"""

from __future__ import annotations

import base64
import re
import sys
from pathlib import Path


# File name -> (CSS font-weight, font-style), matching sketches/shared/fonts.css.
FACES = {
    "IBMPlexSans-Regular.woff2": (400, "normal"),
    "IBMPlexSans-Italic.woff2": (400, "italic"),
    "IBMPlexSans-SemiBold.woff2": (600, "normal"),
    "IBMPlexSans-Bold.woff2": (700, "normal"),
}


def font_style(fonts_dir: Path) -> str:
    rules = []
    for name, (weight, style) in FACES.items():
        data = base64.b64encode((fonts_dir / name).read_bytes()).decode()
        rules.append(
            f'@font-face{{font-family:"IBM Plex Sans";font-weight:{weight};font-style:{style};'
            f'src:url(data:font/woff2;base64,{data}) format("woff2");}}'
        )
    return "<style>" + "".join(rules) + "</style>"


def extract(html: str, width_in: float, height_in: float, fonts_dir: Path | None = None) -> str:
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
    body = svg[len(opening):]
    if fonts_dir:
        body = font_style(fonts_dir) + body
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + new_opening + body + "\n"


def main() -> None:
    src, dst, w, h = sys.argv[1:5]
    fonts = Path(sys.argv[5]) if len(sys.argv) > 5 else None
    Path(dst).write_text(extract(Path(src).read_text(), float(w), float(h), fonts))


if __name__ == "__main__":
    main()
