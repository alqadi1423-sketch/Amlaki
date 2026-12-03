"""Adds the Saudi riyal sign (U+20C1) to the bundled Cairo fonts.

Geometry: the official SAMA symbol SVG (viewBox 0 0 1124.14 1256.39).
Placement follows SAMA's Font Designers' Guidelines: the top of the Lam
aligns with the top of the Latin numerals, the Lam sits on the baseline,
the Yaa' dots fall below it, and each side bearing is at least 1.5x the
gap between the Alef and the Lam.
"""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.svgLib.path import parse_path

PATHS = [
    "M699.62,1113.02h0c-20.06,44.48-33.32,92.75-38.4,143.37l424.51-90.24c20.06-44.47,33.31-92.75,38.4-143.37l-424.51,90.24Z",
    "M1085.73,895.8c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.33v-135.2l292.27-62.11c20.06-44.47,33.32-92.75,38.4-143.37l-330.68,70.27V66.13c-50.67,28.45-95.67,66.32-132.25,110.99v403.35l-132.25,28.11V0c-50.67,28.44-95.67,66.32-132.25,110.99v525.69l-295.91,62.88c-20.06,44.47-33.33,92.75-38.42,143.37l334.33-71.05v170.26l-358.3,76.14c-20.06,44.47-33.32,92.75-38.4,143.37l375.04-79.7c30.53-6.35,56.77-24.4,73.83-49.24l68.78-101.97v-.02c7.14-10.55,11.3-23.27,11.3-36.97v-149.98l132.25-28.11v270.4l424.53-90.28Z",
]
# In SVG units the Lam is the taller stem at x 396.7..528.9 (top y=0) and the
# Alef the stem at x 661.2..793.4 (top y=66.1), so the gap between them is 132.3.
LAM_TOP = 0.0
ALEF_LAM_GAP = 661.22 - 528.97


def svg_recording():
    rec = RecordingPen()
    for d in PATHS:
        parse_path(d, rec)
    return rec


def baseline_y():
    """The Lam sits on the baseline: the lowest point of its bowl (y 1161.65)."""
    rec = RecordingPen()
    parse_path(PATHS[1], rec)
    bp = BoundsPen(None)
    rec.replay(bp)
    return bp.bounds[3]


def add(path, figure_height):
    font = TTFont(path)
    base = baseline_y()
    scale = figure_height / (base - LAM_TOP)
    bp = BoundsPen(None)
    svg_recording().replay(bp)
    xmin, _, xmax, _ = bp.bounds
    bearing = round(1.5 * ALEF_LAM_GAP * scale)
    width = round((xmax - xmin) * scale) + 2 * bearing
    # SVG y grows downward; font y grows upward with 0 on the baseline.
    transform = (scale, 0, 0, -scale, bearing - xmin * scale, base * scale)
    tt = TTGlyphPen(None)
    svg_recording().replay(TransformPen(Cu2QuPen(tt, max_err=0.5, reverse_direction=True), transform))
    glyph = tt.glyph()
    name = "uni20C1"
    order = font.getGlyphOrder()
    if name not in order:
        font.setGlyphOrder(order + [name])
    font["glyf"][name] = glyph
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][name] = (width, glyph.xMin)
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap[0x20C1] = name
    font["maxp"].numGlyphs = len(font.getGlyphOrder())
    font.save(path)
    return width, glyph.xMin, glyph.yMin, glyph.yMax


if __name__ == "__main__":
    # Usage: python3 scripts/add-riyal-glyph.py assets/fonts/Cairo-*.ttf
    # Safe to run again: the glyph is replaced, not duplicated.
    for p in sys.argv[1:]:
        font = TTFont(p)
        gs = font.getGlyphSet()
        b = BoundsPen(gs)
        gs[font.getBestCmap()[ord("1")]].draw(b)
        print(p, add(p, b.bounds[3]))
