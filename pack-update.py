#!/usr/bin/env python3
"""Puts a built release into the update branch: pack-update.py <folder of olei-update> "notes"

The file people download is always called Au-Lait-<version>.apk.
"""
import hashlib, json, pathlib, re, shutil, sys

here = pathlib.Path(__file__).parent
to, notes = pathlib.Path(sys.argv[1]), sys.argv[2]
out = here / 'app/build/outputs/apk/prod/release'
meta = json.loads((out / 'output-metadata.json').read_text())
built = next(e for e in meta['elements'] if any(f['value'] == 'arm64-v8a' for f in e['filters']))
version = built['versionName']
assert version.endswith('.' + re.search(r'oleiBuild"\] = (\d+)', (here / 'build.gradle.kts').read_text())[1]), 'an old build'
name = f'Au-Lait-{version}.apk'
for old in to.glob('*.apk'):
    old.unlink()
shutil.copy(out / built['outputFile'], to / name)
data = (to / name).read_bytes()
(to / 'update.json').write_text(json.dumps({'version': version, 'notes': notes, 'apks': {'arm64-v8a': {'file': name, 'sha256': hashlib.sha256(data).hexdigest(), 'size': len(data)}}}, ensure_ascii=False, indent=2) + '\n')
print(name, len(data))
