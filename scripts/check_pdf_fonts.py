"""Check that a PDF is one page, its fonts all embedded and none Type 3.

python scripts/check_pdf_fonts.py file.pdf [more.pdf ...]

Print shops' preflight checks often reject Type 3 fonts (glyphs stored as
little drawings) and fonts that aren't embedded. Chrome writes font
dictionaries as plain text, so a regex over the file is enough here.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path


def check(pdf: bytes) -> list[str]:
    problems = []
    pages = len(re.findall(rb"/Type\s*/Page\b(?!s)", pdf))
    if pages != 1:
        problems.append(f"{pages} pages, expected 1")
    if re.search(rb"/Subtype\s*/Type3", pdf):
        problems.append("has Type 3 fonts")
    descriptors = re.findall(rb"<</Type /FontDescriptor(.*?)>>\s*endobj", pdf, re.S)
    if not descriptors:
        problems.append("no font descriptors found")
    for d in descriptors:
        name = re.search(rb"/FontName /(\S+)", d)
        if not re.search(rb"/FontFile[23]?\s", d):
            problems.append(f"font not embedded: {name.group(1).decode() if name else '?'}")
    return problems


def summary(pdf: bytes) -> str:
    names = sorted({m.decode() for m in re.findall(rb"/FontName /(\S+)", pdf)})
    kinds = sorted({m.decode() for m in re.findall(rb"/Subtype\s*/(TrueType|Type0|Type1|Type3|CIDFontType[02])", pdf)})
    return f"fonts {', '.join(names)}; kinds {', '.join(kinds)}"


def main() -> None:
    failed = False
    for path in sys.argv[1:]:
        pdf = Path(path).read_bytes()
        problems = check(pdf)
        print(f"{path}: {'OK' if not problems else 'PROBLEM: ' + '; '.join(problems)} ({summary(pdf)})")
        failed |= bool(problems)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
