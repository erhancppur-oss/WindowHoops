"""Draws the app icon: a basketball flying through an open, glowing apartment window.

  python tools/make_icon.py
Writes store/icon-512.png, the adaptive-icon layers and legacy mipmaps.
"""
import math
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'app', 'src', 'main', 'res')
INK = (27, 15, 34)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def background(S):
    im = Image.new('RGBA', (S, S))
    d = ImageDraw.Draw(im)
    top, mid, bot = (79, 127, 214), (255, 179, 107), (255, 94, 126)
    for y in range(S):
        t = y / S
        c = lerp(top, mid, t / 0.55) if t < 0.55 else lerp(mid, bot, (t - 0.55) / 0.45)
        d.line([(0, y), (S, y)], fill=c + (255,))
    # sunburst
    rays = Image.new('RGBA', (S, S))
    rd = ImageDraw.Draw(rays)
    cx, cy = S * 0.5, S * 0.55
    for i in range(16):
        a0, a1 = i / 16 * 2 * math.pi, (i + 0.5) / 16 * 2 * math.pi
        rd.polygon([(cx, cy), (cx + math.cos(a0) * S, cy + math.sin(a0) * S), (cx + math.cos(a1) * S, cy + math.sin(a1) * S)], fill=(255, 255, 255, 38))
    return Image.alpha_composite(im, rays)


def bricks(d, box, S):
    x0, y0, x1, y1 = box
    bh = S * 0.05
    bw = S * 0.12
    cols = [(180, 83, 58), (169, 74, 52), (191, 95, 67), (158, 67, 48)]
    r = 0
    y = y0
    while y < y1:
        off = (r % 2) * bw / 2
        x = x0 - off
        k = 0
        while x < x1:
            d.rectangle([max(x0, x + 3), y + 3, min(x1, x + bw - 3), min(y1, y + bh - 3)], fill=cols[(r * 3 + k) % 4] + (255,))
            x += bw
            k += 1
        y += bh
        r += 1


def foreground(S, full=False):
    """The motif, drawn inside the adaptive-icon safe zone (66%) unless full."""
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    s = 1.0 if full else 0.7
    o = S * (1 - s) / 2
    P = lambda x, y: (o + x * S * s, o + y * S * s)
    L = lambda v: v * S * s
    # brick wall panel with the window
    wall = [P(0.04, 0.2), P(0.96, 0.96)]
    d.rounded_rectangle([wall[0], wall[1]], radius=L(0.06), fill=(216, 194, 166, 255), outline=INK + (255,), width=int(L(0.025)))
    bricks(d, (wall[0][0] + L(0.03), wall[0][1] + L(0.03), wall[1][0] - L(0.03), wall[1][1] - L(0.03)), S * s)
    # window frame + glowing room
    wx0, wy0, wx1, wy1 = 0.24, 0.36, 0.76, 0.84
    d.rectangle([P(wx0 - 0.05, wy0 - 0.05), P(wx1 + 0.05, wy1 + 0.04)], fill=(244, 236, 220, 255), outline=INK + (255,), width=int(L(0.02)))
    glow = Image.new('RGBA', (S, S))
    gd = ImageDraw.Draw(glow)
    for i in range(30):
        t = i / 30
        c = lerp((255, 240, 170), (255, 150, 60), t)
        gd.rectangle([P(wx0 + 0.01 * t, wy0 + 0.01 * t), P(wx1 - 0.01 * t, wy1 - 0.01 * t)], fill=c + (255,))
    im = Image.alpha_composite(im, glow)
    d = ImageDraw.Draw(im)
    d.rectangle([P(wx0, wy0), P(wx1, wy1)], outline=INK + (255,), width=int(L(0.015)))
    # curtains
    d.polygon([P(wx0, wy0), P(wx0 + 0.13, wy0), P(wx0 + 0.08, wy0 + 0.25), P(wx0 + 0.12, wy1), P(wx0, wy1)], fill=(224, 32, 74, 255), outline=INK + (255,))
    d.polygon([P(wx1, wy0), P(wx1 - 0.13, wy0), P(wx1 - 0.08, wy0 + 0.25), P(wx1 - 0.12, wy1), P(wx1, wy1)], fill=(224, 32, 74, 255), outline=INK + (255,))
    # sill
    d.rectangle([P(wx0 - 0.09, wy1 + 0.03), P(wx1 + 0.09, wy1 + 0.09)], fill=(233, 220, 196, 255), outline=INK + (255,), width=int(L(0.015)))
    # surprised silhouette inside
    d.ellipse([P(0.6, 0.55), P(0.68, 0.63)], fill=(42, 24, 48, 255))
    d.rounded_rectangle([P(0.585, 0.63), P(0.695, 0.84)], radius=L(0.03), fill=(42, 24, 48, 255))
    d.line([P(0.59, 0.67), P(0.54, 0.56)], fill=(42, 24, 48, 255), width=int(L(0.025)))
    d.line([P(0.69, 0.67), P(0.74, 0.56)], fill=(42, 24, 48, 255), width=int(L(0.025)))
    # speed trail
    trail = Image.new('RGBA', (S, S))
    td = ImageDraw.Draw(trail)
    for i in range(9):
        t = i / 9
        cx, cy = 0.1 + t * 0.2, 0.92 - t * 0.42 + math.sin(t * 3) * 0.02
        r = 0.03 + t * 0.07
        td.ellipse([P(cx - r, cy - r), P(cx + r, cy + r)], fill=(255, 240, 180, int(60 + 120 * t)))
    trail = trail.filter(ImageFilter.GaussianBlur(S * 0.008))
    im = Image.alpha_composite(im, trail)
    d = ImageDraw.Draw(im)
    # the ball
    bx, by, br = 0.38, 0.45, 0.165
    d.ellipse([P(bx - br - 0.012, by - br - 0.012), P(bx + br + 0.012, by + br + 0.012)], fill=INK + (255,))
    ball = Image.new('RGBA', (S, S))
    bd = ImageDraw.Draw(ball)
    bd.ellipse([P(bx - br, by - br), P(bx + br, by + br)], fill=(236, 108, 32, 255))
    bd.ellipse([P(bx - br * 0.6, by - br * 0.35), P(bx + br * 1.5, by + br * 1.6)], fill=(178, 62, 14, 255))
    ball = ball.filter(ImageFilter.GaussianBlur(S * 0.012))
    hl = Image.new('RGBA', (S, S))
    ImageDraw.Draw(hl).ellipse([P(bx - br * 0.75, by - br * 0.8), P(bx - br * 0.05, by - br * 0.2)], fill=(255, 220, 170, 150))
    ball = Image.alpha_composite(ball, hl.filter(ImageFilter.GaussianBlur(S * 0.015)))
    mask = Image.new('L', (S, S))
    ImageDraw.Draw(mask).ellipse([P(bx - br, by - br), P(bx + br, by + br)], fill=255)
    im.paste(ball, (0, 0), mask)
    d = ImageDraw.Draw(im)
    w = int(L(0.016))
    # seams
    d.line([P(bx - br, by), P(bx + br, by)], fill=INK + (255,), width=w)
    d.line([P(bx, by - br), P(bx, by + br)], fill=INK + (255,), width=w)
    d.arc([P(bx - br * 1.75, by - br), P(bx - br * 0.25, by + br)], -60, 60, fill=INK + (255,), width=w)
    d.arc([P(bx + br * 0.25, by - br), P(bx + br * 1.75, by + br)], 120, 240, fill=INK + (255,), width=w)
    d.ellipse([P(bx - br, by - br), P(bx + br, by + br)], outline=INK + (255,), width=int(L(0.022)))
    # comic "SWISH" burst
    sx, sy = 0.8, 0.16
    pts = []
    for i in range(16):
        a = i / 16 * 2 * math.pi
        r = 0.13 if i % 2 == 0 else 0.08
        pts.append(P(sx + math.cos(a) * r, sy + math.sin(a) * r * 0.8))
    d.polygon(pts, fill=(255, 211, 77, 255), outline=INK + (255,))
    d.line(pts + [pts[0]], fill=INK + (255,), width=int(L(0.012)))
    # three motion lines
    for k in range(3):
        d.line([P(0.04 + k * 0.03, 0.7 + k * 0.06), P(0.12 + k * 0.03, 0.62 + k * 0.06)], fill=(255, 255, 255, 230), width=int(L(0.02)))
    return im


def main():
    os.makedirs(os.path.join(ROOT, 'store'), exist_ok=True)
    big = 1024
    icon = Image.alpha_composite(background(big), foreground(big, full=False))
    # store icon: square, full bleed
    store = Image.alpha_composite(background(big), foreground(big, full=True).resize((big, big)))
    store = Image.alpha_composite(background(big), scale_center(foreground(big, full=True), 0.9))
    store.convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(ROOT, 'store', 'icon-512.png'))
    # adaptive layers (432px = 108dp @ xxxhdpi)
    nod = os.path.join(RES, 'drawable-nodpi')
    os.makedirs(nod, exist_ok=True)
    foreground(432, full=False).save(os.path.join(nod, 'ic_launcher_fg.png'))
    background(432).convert('RGB').save(os.path.join(nod, 'ic_launcher_bg.png'))
    # legacy square icons for old launchers (API 26+ uses the adaptive one, kept for completeness)
    sizes = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    for k, v in sizes.items():
        dd = os.path.join(RES, 'mipmap-' + k)
        os.makedirs(dd, exist_ok=True)
        icon.convert('RGB').resize((v, v), Image.LANCZOS).save(os.path.join(dd, 'ic_launcher.png'))
    print('icons written')


def scale_center(im, f):
    S = im.size[0]
    n = int(S * f)
    out = Image.new('RGBA', (S, S))
    out.paste(im.resize((n, n), Image.LANCZOS), ((S - n) // 2, (S - n) // 2))
    return out


main()
