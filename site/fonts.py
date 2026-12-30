"""The two faces cut down to what the page says: run again whenever its words change."""
import re, subprocess, pathlib
here = pathlib.Path(__file__).parent
text = ''.join(sorted(set(''.join(p.read_text() for p in here.glob('*.ts')) + (here / 'index.html').read_text() + ''.join(map(chr, range(32, 127))) + '，。、：「」・年月日星期一二三四五六')))
for name, out in (('serif-300', 'light'), ('serif-600', 'semi'), ('sans-400', 'small')):
    subprocess.run(['pyftsubset', here / f'../app/src/assets/fonts/{name}-tc.woff2', f'--text={text}', '--flavor=woff2', '--layout-features=*', f'--output-file={here}/fonts/{out}.woff2'], check=True)
