"""Launcher icons from store/raw/v3/icon-wide.png (tools/capture_jobs/jobIcon.js):  python tools/make_icon.py

The store icon itself is written by make_store_art.py from the same scene.
"""
import os
from PIL import Image, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'app', 'src', 'main', 'res')
HALF = 1.45                    # world half-width covered by the source render
CX, CY, VISIBLE = -0.126, 0.083, 0.845  # motif centre and the half-width a launcher mask shows

src = Image.open(os.path.join(ROOT, 'store', 'raw', 'v3', 'icon-wide.png')).convert('RGB')
src = ImageEnhance.Color(ImageEnhance.Contrast(src).enhance(1.05)).enhance(1.12)


def crop(half):
    n = src.size[0]
    px = lambda v: (v / HALF + 1) / 2 * n
    box = (px(CX - half), px(-CY - half), px(CX + half), px(-CY + half))
    assert min(box) >= 0 and max(box) <= n, box
    return src.crop(tuple(int(round(v)) for v in box))


nod = os.path.join(RES, 'drawable-nodpi')
crop(VISIBLE * 1.5).resize((432, 432), Image.LANCZOS).save(os.path.join(nod, 'ic_launcher_bg.png'))
Image.new('RGBA', (108, 108), (0, 0, 0, 0)).save(os.path.join(nod, 'ic_launcher_fg.png'), optimize=True)
for k, v in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
    crop(VISIBLE).resize((v, v), Image.LANCZOS).save(os.path.join(RES, 'mipmap-' + k, 'ic_launcher.png'))
print('icons written')
