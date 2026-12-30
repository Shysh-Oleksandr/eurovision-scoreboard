"""The name's letters as outlines, for `yarn gen:brand-mark`.

Only needed to change the font. The strokes of the pen are in `strokes.mjs`,
so a new font needs those too.

    pip install fonttools brotli uharfbuzz
    python3 letters.py ../../public/fonts/neulis-cursive-700.woff2
"""
import io
import json
import sys
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

TEXT = 'DouzePoints.app'

font = TTFont(sys.argv[1])
font.flavor = None
data = io.BytesIO()
font.save(data)
buf = hb.Buffer()
buf.add_str(TEXT)
buf.guess_segment_properties()
hb.shape(hb.Font(hb.Face(data.getvalue())), buf, {})

glyphs, names = font.getGlyphSet(), font.getGlyphOrder()
# 1000 units to the em, y down, the baseline at 0.
scale = 1000 / font['head'].unitsPerEm
letters, x = [], 0
for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
    glyph = glyphs[names[info.codepoint]]
    move = (scale, 0, 0, -scale, (x + pos.x_offset) * scale, -pos.y_offset * scale)
    path = SVGPathPen(glyphs, lambda v: str(round(v)))
    glyph.draw(TransformPen(path, move))
    box = BoundsPen(glyphs)
    glyph.draw(TransformPen(box, move))
    letters.append({
        'char': TEXT[info.cluster],
        'd': path.getCommands(),
        'box': [round(v) for v in box.bounds],
    })
    x += pos.x_advance

out = Path(__file__).parent / 'letters.json'
out.write_text(json.dumps(letters, indent=1) + '\n')
print(out.name, len(letters), 'letters')
