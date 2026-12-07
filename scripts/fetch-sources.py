#!/usr/bin/env python3
"""Kaynak varlıkları indirir (Poly Haven API + Khronos glTF Sample Assets) -> assets-src/
Kullanım: python3 scripts/fetch-sources.py
İndirilenler git'e girmez; yeniden üretilebilir. Lisans bilgisi scripts/build-assets.mjs tarafından manifeste yazılır."""
import json, os, subprocess, sys, time, concurrent.futures as cf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets-src')
cfg = json.load(open(os.path.join(ROOT, 'scripts', 'assets.sources.json')))
jobs = []  # (url, path)

def api(path):
    for attempt in range(4):
        out = subprocess.run(['curl', '-s', '-m', '60', '-A', 'forma-showroom-pipeline', f'https://api.polyhaven.com/{path}'], capture_output=True)
        try:
            data = json.loads(out.stdout)
            if data: return data
        except Exception:
            pass
        time.sleep(1 + attempt)
    raise RuntimeError(f'API yanıt vermedi: {path}')

def add(url, path):
    if not (os.path.exists(path) and os.path.getsize(path) > 0):
        jobs.append((url, path))

def model(mid, resolutions):
    files = api(f'files/{mid}')
    if 'gltf' not in files:
        print('ATLANDI (glTF yok):', mid, list(files)[:6], flush=True)
        return
    for res in resolutions:
        g = files['gltf'][res]['gltf']
        base = os.path.join(SRC, 'polyhaven', mid, res)
        add(g['url'], os.path.join(base, f'{mid}.gltf'))
        for rel, inc in g['include'].items():
            add(inc['url'], os.path.join(base, rel))

with cf.ThreadPoolExecutor(4) as ex:
    futs = []
    for tier, res in (('L', ['1k', '2k']), ('S', ['1k']), ('D', ['1k'])):
        for mid in cfg['polyhaven'][tier]:
            futs.append(ex.submit(model, mid, res))
    for f in futs: f.result()

for tid in cfg['textures']:
    files = api(f'files/{tid}')
    for key, short in (('Diffuse', 'diff'), ('nor_gl', 'nor'), ('arm', 'arm')):
        add(files[key]['1k']['jpg']['url'], os.path.join(SRC, 'textures', tid, f'{short}.jpg'))
for hid in cfg['hdris']:
    add(api(f'files/{hid}')['hdri']['1k']['hdr']['url'], os.path.join(SRC, 'hdri', f'{hid}.hdr'))
KH = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models'
for name in cfg['khronos']:
    add(f'{KH}/{name}/glTF-Binary/{name}.glb', os.path.join(SRC, 'khronos', name, f'{name}.glb'))
    add(f'{KH}/{name}/LICENSE.md', os.path.join(SRC, 'khronos', name, 'LICENSE.md'))

def dl(job):
    url, path = job
    os.makedirs(os.path.dirname(path), exist_ok=True)
    r = subprocess.run(['curl', '-s', '-f', '-L', '-m', '300', '--retry', '2', '-o', path, url])
    return r.returncode, url

json.dump(api('assets?t=models'), open(os.path.join(SRC, 'polyhaven', '_index.json'), 'w'))
print(f'{len(jobs)} dosya indirilecek', flush=True)
fail = 0
with cf.ThreadPoolExecutor(10) as ex:
    for code, url in ex.map(dl, jobs):
        if code: fail += 1; print('HATA', url, flush=True)
print('bitti, hata:', fail)
sys.exit(1 if fail else 0)
