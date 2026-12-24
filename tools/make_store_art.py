"""Builds Play Store art from the game frames in store/raw/v3:  python tools/make_store_art.py"""
import math
import os
from PIL import Image, ImageDraw, ImageEnhance, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'store', 'raw', 'v3')
OUT = os.path.join(ROOT, 'store')
INK = (27, 15, 34)
IMPACT = 'C:/Windows/Fonts/impact.ttf'


def font(sz):
    return ImageFont.truetype(IMPACT, sz)


def grad(W, H, cols):
    im = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / (H - 1) * (len(cols) - 1)
        i = min(int(t), len(cols) - 2)
        f = t - i
        c = tuple(int(cols[i][k] + (cols[i + 1][k] - cols[i][k]) * f) for k in range(3))
        d.line([(0, y), (W, y)], fill=c)
    return im


def rays(im, cx, cy, n=18, alpha=30):
    W, H = im.size
    lay = Image.new('RGBA', im.size)
    d = ImageDraw.Draw(lay)
    R = max(W, H) * 1.5
    for i in range(n):
        a0, a1 = i / n * 2 * math.pi, (i + 0.5) / n * 2 * math.pi
        d.polygon([(cx, cy), (cx + math.cos(a0) * R, cy + math.sin(a0) * R), (cx + math.cos(a1) * R, cy + math.sin(a1) * R)], fill=(255, 255, 255, alpha))
    return Image.alpha_composite(im.convert('RGBA'), lay)


def comic_text(d, xy, text, f, fill, stroke=10, anchor='mm', shadow=8):
    x, y = xy
    d.text((x + shadow, y + shadow), text, font=f, fill=INK, anchor=anchor, stroke_width=stroke, stroke_fill=INK)
    d.text((x, y), text, font=f, fill=fill, anchor=anchor, stroke_width=stroke, stroke_fill=INK)


SHOTS = [
    ('l1-13', 'EVERY OPEN WINDOW\nIS A HOOP!', 'AÇIK HER PENCERE\nBİR POTA!'),
    ('l3-15', 'SMASH IT,\nSCORE IT!', 'KIR, DÖK,\nSAYIYI AL!'),
    ('l6-07', 'SNEAK PAST BARNABY\nTHE ALLEY CAT', 'SOKAK KEDİSİ\nBARNABY\'Yİ ATLAT'),
    ('l12-07', 'BUST MR. VANCE\'S\nPENTHOUSE VAULT', 'BAY VANCE\'İN\nKASASINI PATLAT'),
    ('l8-07', 'CURVE IT AROUND\nTHE WINDOW WASHER', 'CAMCININ YANINDAN\nFALSO VER'),
    ('l9-07', 'BEAT THE WIND\nAT NIGHTFALL', 'GECE RÜZGÂRINA\nMEYDAN OKU'),
    ('l5-13', 'OVER THE LAUNDRY,\nINTO THE ROOM', 'ÇAMAŞIRLARI AŞ,\nİÇERİ AT'),
    ('skins', '8 WILD BALLS\nTO COLLECT', 'KOLEKSİYONDA\n8 ÇILGIN TOP'),
]


def fit(lines, size, width):
    while max(font(size).getlength(t) for t in lines) > width:
        size -= 2
    return font(size)


def screenshots():
    """Full-screen game frames (tools/capture.js) with a caption over the empty lower wall."""
    W, H = 1080, 1920
    for lang, col in (('en', 1), ('tr', 2)):
        out = os.path.join(OUT, 'screenshots', lang)
        os.makedirs(out, exist_ok=True)
        for i, row in enumerate(SHOTS, 1):
            im = Image.open(os.path.join(RAW, row[0] + '.png')).convert('RGB').resize((W, H), Image.LANCZOS)
            shade = Image.new('L', (1, H))
            for y in range(H):
                t = min(1, max(0, (y - 1230) / 420))
                shade.putpixel((0, y), int(225 * t * t * (3 - 2 * t)))
            im.paste(Image.new('RGB', (W, H), INK), (0, 0), shade.resize((W, H)))
            d = ImageDraw.Draw(im)
            lines = row[col].split('\n')
            f = fit(lines, 132, 950)
            step = int(f.size * 1.2)
            for k, ln in enumerate(lines):
                comic_text(d, (W / 2, 1670 + (k - 0.5) * step), ln, f, (255, 211, 77) if k == 0 else (255, 255, 255), stroke=10, shadow=8)
            im.save(os.path.join(out, f'{i:02d}-{row[0].split("-")[0]}.jpg'), quality=93, subsampling=0)
    print('screenshots done')


def feature():
    W, H = 1024, 500
    S = 2
    bg = Image.open(os.path.join(RAW, 'hero.png')).convert('RGB').resize((W * S, H * S), Image.LANCZOS)
    shade = Image.new('L', (W * S, 1))
    for x in range(W * S):
        t = 1 - min(1, max(0, (x / S - 250) / 260))
        shade.putpixel((x, 0), int(195 * t * t * (3 - 2 * t)))
    bg.paste(Image.new('RGB', bg.size, (62, 20, 60)), (0, 0), shade.resize(bg.size))
    d = ImageDraw.Draw(bg)
    comic_text(d, (248 * S, 150 * S), 'WINDOW', font(118 * S), (255, 211, 77), stroke=9 * S, shadow=7 * S)
    comic_text(d, (248 * S, 268 * S), 'HOOPS', font(118 * S), (255, 255, 255), stroke=9 * S, shadow=7 * S)
    rib = Image.new('RGBA', (400 * S, 64 * S), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rib)
    rd.rectangle([5 * S, 5 * S, 399 * S, 63 * S], fill=INK)
    rd.rectangle([0, 0, 394 * S, 57 * S], fill=(255, 59, 92), outline=INK, width=4 * S)
    rd.text((197 * S, 29 * S), 'THE VANCE REBELLION', font=font(38 * S), fill='white', anchor='mm')
    rib = rib.rotate(3, expand=True, resample=Image.BICUBIC)
    bg.paste(rib, (48 * S, 342 * S), rib)
    bg.resize((W, H), Image.LANCZOS).save(os.path.join(OUT, 'feature-1024x500.png'))
    print('feature done')


def icon():
    im = Image.open(os.path.join(RAW, 'icon.png')).convert('RGB').crop((0, 0, 940, 940)).resize((512, 512), Image.LANCZOS)
    im = ImageEnhance.Color(ImageEnhance.Contrast(im).enhance(1.05)).enhance(1.12)
    im.save(os.path.join(OUT, 'icon-512.png'))
    print('icon done')


screenshots()
feature()
icon()
