"""Render every decoration to /public/assets/decorations/**.webp + manifest.json.
Usage: python3 scripts/gen_assets.py   (needs `pip install playwright` + `npx vite` available)"""
import base64, json, os, subprocess, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'assets', 'decorations')
CATS = [
  {'id': 'text', 'name': 'TEXT', 'jp': '3Dもじ', 'icon': 't_love'},
  {'id': 'hearts', 'name': 'HEART', 'jp': 'ハート', 'icon': 'puffyHeart'},
  {'id': 'gyaru', 'name': 'GYARU', 'jp': 'ギャル', 'icon': 'leopardHeart'},
  {'id': 'angel', 'name': 'ANGEL', 'jp': 'エンジェル', 'icon': 'angelWings'},
  {'id': 'sparkles', 'name': 'SPARKLE', 'jp': 'キラキラ', 'icon': 'diamond'},
  {'id': 'frames', 'name': 'FRAME', 'jp': 'フレーム', 'icon': 'f_pinkLace'},
  {'id': 'handwriting', 'name': 'HANDWRITING', 'jp': '手書き', 'icon': 'h_daisuki'},
  {'id': 'seasonal', 'name': 'SEASONAL', 'jp': 'イベント', 'icon': 'giftBox'},
]
srv = subprocess.Popen(['npx', 'vite', '--port', '5188', '--strictPort'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(4)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page()
        pg.goto('http://localhost:5188/scripts/gen-assets.html'); pg.wait_for_function('window.done === true', timeout=300000)
        n = pg.evaluate('window.built.length'); assets = []
        for i in range(n):
            item = pg.evaluate(f'window.built[{i}]')
            path = os.path.join(OUT, item['meta']['file']); os.makedirs(os.path.dirname(path), exist_ok=True)
            open(path, 'wb').write(base64.b64decode(item['data'].split(',', 1)[1])); assets.append(item['meta'])
        b.close()
finally:
    srv.terminate()
json.dump({'version': 1, 'base': 'assets/decorations/', 'categories': CATS, 'assets': assets}, open(os.path.join(OUT, 'manifest.json'), 'w'), ensure_ascii=False, indent=1)
print(len(assets), 'assets written')
