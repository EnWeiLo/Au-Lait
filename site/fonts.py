"""The serif cut down to what the page says: run again whenever its words change."""
import re, subprocess, pathlib
here = pathlib.Path(__file__).parent
text = ''.join(sorted(set(''.join(p.read_text() for p in here.glob('*.ts')) + (here / 'index.html').read_text() + ''.join(map(chr, range(32, 127))) + '，。、：「」・')))
for name, out in (('light', 'light'), ('semi', 'semi')):
    subprocess.run(['pyftsubset', here / f'../app/src/assets/fonts/noto-serif-tc-{name}.woff2', f'--text={text}', '--flavor=woff2', '--layout-features=*', f'--output-file={here}/fonts/{out}.woff2'], check=True)
