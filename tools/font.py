# Draws the game's blocky pixel font and saves src/art/pixel.woff2.  pip install fonttools brotli; python3 tools/font.py
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
PX = 136  # one pixel, in thousandths of the font size
G = {
'A': '###/#.#/###/#.#/#.#', 'B': '##./#.#/##./#.#/##.', 'C': '###/#../#../#../###', 'D': '##./#.#/#.#/#.#/##.', 'E': '###/#../###/#../###', 'F': '###/#../###/#../#..',
'G': '###/#../#.#/#.#/###', 'H': '#.#/#.#/###/#.#/#.#', 'I': '#/#/#/#/#', 'J': '..#/..#/..#/..#/##.', 'K': '#.#/#.#/##./#.#/#.#', 'L': '#../#../#../#../###', 'M': '#...#/##.##/#.#.#/#...#/#...#',
'N': '#..#/##.#/#.##/#..#/#..#', 'O': '###/#.#/#.#/#.#/###', 'P': '###/#.#/###/#../#..', 'Q': '###./#.#./#.#./#.#./###./...#', 'R': '###/#.#/##./#.#/#.#', 'S': '###/#../###/..#/###', 'T': '###/.#./.#./.#./.#.',
'U': '#.#/#.#/#.#/#.#/###', 'V': '#.#/#.#/#.#/#.#/.#.', 'W': '#...#/#...#/#.#.#/#.#.#/.#.#.', 'X': '#.#/#.#/.#./#.#/#.#', 'Y': '#.#/#.#/###/.#./.#.', 'Z': '###/..#/.#./#../###',
'0': '###/#.#/#.#/#.#/###', '1': '##/.#/.#/.#/.#', '2': '###/..#/###/#../###', '3': '###/..#/###/..#/###', '4': '#.#/#.#/###/..#/..#', '5': '###/#../###/..#/###', '6': '###/#../###/#.#/###', '7': '###/..#/..#/..#/..#', '8': '###/#.#/###/#.#/###', '9': '###/#.#/###/..#/..#',
',': '../../../.#/#.', '?': '###/..#/.##/.../.#.', '!': '#/#/#/./#', ':': './#/./#/.', ';': '../.#/../.#/#.', "'": '#/#/././.', '"': '#.#/#.#/.../.../...', '-': '.../.../###/.../...', '_': '.../.../.../.../###', '+': '.../.#./###/.#./...',
'(': '.#/#./#./#./.#', ')': '#./.#/.#/.#/#.', '/': '..#/..#/.#./#../#..', '|': '#/#/#/#/#', '#': '.#.#./#####/.#.#./#####/.#.#.', '@': '####/...#/##.#/##.#/####', '=': '.../###/.../###/...', '%': '#.#/..#/.#./#../#.#', '*': '#.#/.#./#.#/.../...', '&': '.#../#.#./.#../#.##/.##.', '<': '..#/.#./#../.#./..#', '>': '#../.#./..#/.#./#..', '°': '.#./#.#/.#./.../...', '…': '...../...../...../...../#.#.#', '×': '.../#.#/.#./#.#/...',
}
G['.'] = '././././#'
def outline(rows):  # walk the edge of the filled squares so no seams show when it is stroked
    on = {(x, y) for y, r in enumerate(rows) for x, c in enumerate(r) if c == '#'}; edges = {}
    for x, y in on:  # clockwise, y down
        for n, a, b in [((x, y - 1), (x, y), (x + 1, y)), ((x + 1, y), (x + 1, y), (x + 1, y + 1)), ((x, y + 1), (x + 1, y + 1), (x, y + 1)), ((x - 1, y), (x, y + 1), (x, y))]:
            if n not in on: edges.setdefault(a, []).append(b)
    loops = []
    while edges:
        start = p = next(iter(edges)); d = None; loop = []
        while True:
            outs = edges[p]; right = d and (-d[1], d[0]); q = next((o for o in outs if right and (o[0] - p[0], o[1] - p[1]) == right), outs[0]); outs.remove(q)
            if not outs: del edges[p]
            nd = (q[0] - p[0], q[1] - p[1])
            if nd != d: loop.append(p)
            p, d = q, nd
            if p == start: break
        loops.append(loop)
    return loops
def glyph(rows):
    pen = TTGlyphPen(None)
    for loop in outline(rows):
        pts = [(int(x * PX + PX / 2), int((5 - y) * PX)) for x, y in loop]; pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
    return pen.glyph()
names, glyphs, cmap, wide = ['.notdef', 'space'], {'.notdef': glyph(['###', '#.#', '#.#', '#.#', '###']), 'space': TTGlyphPen(None).glyph()}, {32: 'space', 160: 'space'}, {'.notdef': 4 * PX, 'space': 3 * PX}
for ch, art in G.items():
    rows = art.split('/'); n = f'uni{ord(ch):04X}'; names.append(n); glyphs[n] = glyph(rows); wide[n] = (max(map(len, rows)) + 1) * PX; cmap[ord(ch)] = n
    if ch.isalpha(): cmap[ord(ch.lower())] = n
for a, b in {'’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-'}.items(): cmap[ord(a)] = cmap[ord(b)]
fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(names); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics({n: (wide[n], getattr(glyphs[n], 'xMin', 0) or 0) for n in names})
fb.setupHorizontalHeader(ascent=840, descent=-160); fb.setupNameTable({'familyName': 'Gorilla Pixel', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=840, sTypoDescender=-160, usWinAscent=840, usWinDescent=200, sCapHeight=5 * PX, sxHeight=5 * PX); fb.setupPost()
fb.font.flavor = 'woff2'; fb.save('src/art/pixel.woff2')
