"""Makes the two faces every Au Lait is set in, from the Noto CJK family and its kin.

  python3 fonts/build.py <folder of the variable fonts from google/fonts> <out>

Au Lait Serif (300, 600) sets lyrics and headlines, Au Lait Sans (400, 600)
everything small. Each is Traditional Chinese first; what that lacks is taken
from the same design's Japanese, Simplified and Korean, Source's own Latin and
Greek, and Noto's Thai, Hebrew, Devanagari and Arabic. `<face>.ttf` has it all,
for the phone; `<face>-<part>.woff2` are the same letters in parts a page
fetches as it meets them, listed in faces.css.
"""
import pathlib, sys
from fontTools import subset, merge
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem
from fontTools.varLib import instancer

src, out = map(pathlib.Path, sys.argv[1:3])
out.mkdir(parents=True, exist_ok=True)


def charset(codec, lead, trail):
    s = set()
    for a in lead:
        for b in trail:
            try: s.add(ord(bytes([a, b]).decode(codec)))
            except (UnicodeDecodeError, TypeError): pass
    return s


HAN = lambda s: {c for c in s if 0x3400 <= c <= 0x9fff or 0xf900 <= c <= 0xfaff or c in (0x3005, 0x3006, 0x3007)}
BIG5 = charset('big5hkscs', range(0x87, 0xff), [*range(0x40, 0x7f), *range(0xa1, 0xff)])
BIG5 = HAN(charset('big5', range(0xa1, 0xfa), [*range(0x40, 0x7f), *range(0xa1, 0xff)])) | set(map(ord, '嘅咗嚟哋啲嗰唔冇喺咁乜睇嘢佢噉諗攰瞓畀俾嚿嘥揸搵餸啱嗮晒啫噃喎咩咪嗌𠝹㗎吖嚕囉喐躝踎孭'))
JIS = charset('euc_jp', range(0xa1, 0xff), range(0xa1, 0xff))
GB = HAN(charset('gb2312', range(0xb0, 0xf8), range(0xa1, 0xff)))
HANGUL = set(range(0xac00, 0xd7a4)) | set(range(0x3131, 0x318f))
R = lambda *r: {c for a, b in r for c in range(a, b + 1)}
COMMON = R((0x20, 0x7e), (0xa0, 0xff), (0x2010, 0x2027), (0x2030, 0x203b), (0x2190, 0x2199), (0x2460, 0x2473), (0x3000, 0x303f), (0x3040, 0x30ff), (0x3100, 0x312f), (0xff00, 0xffef), (0x2500, 0x257f), (0x25a0, 0x25ff), (0x2600, 0x266f), (0x31f0, 0x31ff)) | {0x20ac, 0x2122, 0x2212}
WEST = R((0x100, 0x24f), (0x2b0, 0x36f), (0x370, 0x52f), (0x1e00, 0x1fff), (0x2000, 0x20bf))

FACES = [
    ('serif', 300, dict(tc='serif-tc', jp='serif-jp', sc='serif-sc', kr='serif-kr', west='sourceserif', thai='serif-thai', hebrew='serif-heb', deva='serif-deva', arabic='naskh')),
    ('serif', 600, dict(tc='serif-tc', jp='serif-jp', sc='serif-sc', kr='serif-kr', west='sourceserif', thai='serif-thai', hebrew='serif-heb', deva='serif-deva', arabic='naskh')),
    ('sans', 400, dict(tc='sans-tc', jp='sans-jp', sc='sans-sc', kr='sans-kr', west='sourcesans', thai='sans-thai', hebrew='sans-heb', deva='sans-deva', arabic='sans-arab')),
    ('sans', 600, dict(tc='sans-tc', jp='sans-jp', sc='sans-sc', kr='sans-kr', west='sourcesans', thai='sans-thai', hebrew='sans-heb', deva='sans-deva', arabic='sans-arab')),
]
WANTED = [('tc', COMMON | BIG5), ('west', WEST | COMMON), ('jp', JIS | COMMON), ('sc', GB), ('kr', HANGUL),
          ('thai', R((0xe00, 0xe7f))), ('hebrew', R((0x590, 0x5ff), (0xfb1d, 0xfb4f))), ('deva', R((0x900, 0x97f))),
          ('arabic', R((0x600, 0x6ff), (0x750, 0x77f), (0xfb50, 0xfdff), (0xfe70, 0xfefc)))]
SHAPED = {'thai', 'hebrew', 'deva', 'arabic'}


def cut(name, weight, chars, shaped):
    f = TTFont(src / f'{name}.ttf')
    axes = {a.axisTag: (a.minValue, a.defaultValue, a.maxValue) for a in f['fvar'].axes}
    at = {t: d for t, (_, d, _) in axes.items()}
    at['wght'] = min(axes['wght'][2], max(axes['wght'][0], weight))
    if 'opsz' in at: at['opsz'] = min(axes['opsz'][2], 24)
    # Only the letters wanted are worked out: the whole of a CJK font takes minutes.
    o = subset.Options(layout_features='*' if shaped else ['kern', 'mark', 'mkmk', 'ccmp', 'liga'], name_IDs='*', notdef_outline=True, hinting=False, glyph_names=False, drop_tables=['vhea', 'vmtx', 'BASE', 'VORG', 'STAT', 'MATH', 'DSIG', 'gasp', 'meta'])
    s = subset.Subsetter(o); s.populate(unicodes=chars); s.subset(f)
    return instancer.instantiateVariableFont(f, at)


def named(f, face, weight, metrics):
    label = {300: 'Light', 400: 'Regular', 600: 'SemiBold'}[weight]
    family = f'Au Lait {face.title()}'
    keep = {i: f['name'].getDebugName(i) for i in (0, 13, 14)}
    f['name'].names = []
    for i, v in {**keep, 1: family if weight == 400 else f'{family} {label}', 2: 'Regular', 3: f'{family} {label} 1', 4: f'{family} {label}', 5: 'Version 1.000', 6: f'AuLait{face.title()}-{label}', 16: family, 17: label}.items():
        if v: f['name'].setName(v, i, 3, 1, 0x409)
    a, d = metrics
    f['hhea'].ascent, f['hhea'].descent, f['hhea'].lineGap = a, d, 0
    o = f['OS/2']; o.sTypoAscender, o.sTypoDescender, o.sTypoLineGap, o.usWinAscent, o.usWinDescent, o.usWeightClass = a, d, 0, a, -d, weight
    o.fsSelection = 0x40 | (o.fsSelection & 0x80); f['head'].macStyle = 0


def ranges(chars):
    r, s = [], sorted(chars)
    i = 0
    while i < len(s):
        j = i
        while j + 1 < len(s) and s[j + 1] == s[j] + 1: j += 1
        r.append(f'U+{s[i]:x}' + (f'-{s[j]:x}' if j > i else '')); i = j + 1
    return ','.join(r)


css = []
for face, weight, files in [f for f in FACES if len(sys.argv) < 4 or f[0] == sys.argv[3]]:
    have, parts, metrics, measure = set(), [], None, None
    for part, wanted in WANTED:
        name = files[part]
        cm = set(TTFont(src / f'{name}.ttf', lazy=True).getBestCmap())
        chars = (wanted & cm) - have
        # Marks that Chinese gives a square of its own and that names in Latin letters are full of.
        if part == 'tc': chars -= {0x2018, 0x2019} | ({0xb7, 0x2026, 0x201c, 0x201d} if face == 'sans' else set())
        if part in SHAPED: chars |= {0x20, 0x25cc} & cm
        # The Latin beside Chinese is drawn larger than Source's own by a hair; the rest follows it.
        f = cut(name, weight, chars | ({ord('n')} if part == 'west' else set()), part in SHAPED)
        em = f['head'].unitsPerEm
        adv = lambda g, c: g['hmtx'][g.getBestCmap()[ord(c)]][0]
        if part == 'tc':
            # A CJK font asks for half as much room again round a line; small type here is set in the room a Latin one takes.
            metrics, measure = (f['hhea'].ascent, f['hhea'].descent) if face == 'serif' else (980, -240), adv(f, 'n')
        if part == 'west':
            k = measure / (adv(f, 'n') / em * 1000); print('  latin', round(k, 4))
            f['head'].unitsPerEm = round(em / k)
        if f['head'].unitsPerEm != 1000: scale_upem(f, 1000)
        named(f, face, weight, metrics)
        p = out / f'{face}-{weight}-{part}.ttf'; f.save(p)
        parts.append(p)
        own = chars - have
        w = TTFont(p); w.flavor = 'woff2'; w.save(p.with_suffix('.woff2'))
        css.append(f"@font-face {{ font-family: 'Au Lait {face.title()}'; src: url('./{p.stem}.woff2') format('woff2'); font-weight: {weight}; font-display: {'block' if part == 'tc' and face == 'serif' else 'swap'}; unicode-range: {ranges(own)}; }}")
        print(face, weight, part, len(own), p.stat().st_size // 1000, p.with_suffix('.woff2').stat().st_size // 1000, flush=True)
        have |= own
    m = merge.Merger(merge.Options(drop_tables=['vhea', 'vmtx'])).merge([str(p) for p in parts])
    named(m, face, weight, metrics)
    m.save(out / f'{face}-{weight}.ttf')
    print('==', face, weight, m['maxp'].numGlyphs, (out / f'{face}-{weight}.ttf').stat().st_size // 1000, flush=True)
(out / 'faces.css').write_text('\n'.join(css) + '\n')
