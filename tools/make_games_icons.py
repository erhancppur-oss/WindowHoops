"""Draws the Play Games icons (512 px): the 10 achievements and the leaderboard -> store/games."""
import math, os
from PIL import Image, ImageDraw, ImageFilter
K, N = 2, 1024
OUT = os.path.join(os.path.dirname(__file__), '..', 'store', 'games')
def grad(size, a, b):
    g = Image.new('RGB', (1, size)); [g.putpixel((0, y), tuple(round(a[i] + (b[i] - a[i]) * y / size) for i in range(3))) for y in range(size)]
    return g.resize((size, size))
def disc(im, cx, cy, r, a, b, rim=None):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    sh = Image.new('L', im.size, 0); ImageDraw.Draw(sh).ellipse((cx - r, cy - r + r * .16, cx + r, cy + r * 1.16), fill=150)
    im.paste((0, 0, 0), (0, 0), sh.filter(ImageFilter.GaussianBlur(26)))
    g = Image.radial_gradient('L').resize((int(r * 3.2),) * 2)          # light from the upper left
    full = Image.new('L', im.size, 255); full.paste(g, (int(cx - r * .38 - r * 1.6), int(cy - r * .45 - r * 1.6)))
    im.paste(Image.composite(Image.new('RGB', im.size, b), Image.new('RGB', im.size, a), full), (0, 0), m)
def ball(im, cx, cy, r, a=(255, 170, 84), b=(150, 58, 12), line=(48, 20, 8)):
    disc(im, cx, cy, r, a, b); L = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(L); w = max(6, int(r * .055))
    d.line((cx - r, cy, cx + r, cy), fill=line, width=w); d.line((cx, cy - r, cx, cy + r), fill=line, width=w)
    for s in (-1, 1): d.ellipse((cx + s * r * 1.25 - r * .85, cy - r * .85, cx + s * r * 1.25 + r * .85, cy + r * .85), outline=line, width=w)
    L = L.rotate(-24, center=(cx, cy), resample=Image.BICUBIC)
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    im.paste(L.convert('RGB'), (0, 0), Image.composite(L.getchannel('A'), Image.new('L', im.size, 0), m))
def shape(im, pts, a, b, soft=20):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon(pts, fill=255)
    im.paste((0, 0, 0), (0, 14), m.filter(ImageFilter.GaussianBlur(soft)).point(lambda v: v * 6 // 10)); im.paste(grad(N, a, b), (0, 0), m)
def star(cx, cy, r, k=.45, n=5): return [(cx + math.sin(i * math.pi / n) * (r if i % 2 == 0 else r * k), cy - math.cos(i * math.pi / n) * (r if i % 2 == 0 else r * k)) for i in range(2 * n)]
def flame(cx, cy, s):
    p = []
    for i in range(61):
        t = i / 60 * 2 * math.pi; r = .62 + .38 * max(0, math.cos(t)) ** 3
        p.append((cx + math.sin(t) * s * r * .8 + math.sin(t * 3) * s * .06, cy - math.cos(t) * s * (r + (.45 if math.cos(t) > .9 else 0) * (math.cos(t) - .9) * 10)))
    return p
def rect(im, box, c, r=18): ImageDraw.Draw(im).rounded_rectangle(box, r, fill=c)
def window(im, x, y, w, h, glow=((255, 214, 130), (240, 130, 60))):
    rect(im, (x - 34, y - 34, x + w + 34, y + h + 34), (242, 232, 214), 26); im.paste(grad(N, *glow).crop((0, 0, w, h)), (x, y))
    rect(im, (x - 60, y + h + 24, x + w + 60, y + h + 74), (214, 198, 172), 14)
def bg(a, b): return grad(N, a, b)
def first():
    im = bg((66, 120, 190), (24, 44, 92)); window(im, 262, 190, 500, 560); ball(im, 512, 470, 205); return im
def fire():
    im = bg((70, 18, 26), (20, 6, 18)); shape(im, flame(512, 560, 400), (255, 190, 60), (232, 60, 20), 60); shape(im, flame(512, 640, 270), (255, 244, 170), (255, 160, 40)); ball(im, 512, 690, 190); return im
def unstop():
    im = bg((255, 150, 50), (160, 30, 30))
    for i in range(16): 
        t = i * math.pi / 8; ImageDraw.Draw(im).polygon([(512, 512), (512 + 900 * math.cos(t), 512 + 900 * math.sin(t)), (512 + 900 * math.cos(t + .19), 512 + 900 * math.sin(t + .19))], fill=(255, 186, 80))
    shape(im, [(590, 90), (250, 560), (470, 560), (400, 930), (780, 420), (545, 420), (690, 90)], (255, 250, 200), (255, 200, 30)); return im
def bank():
    im = bg((150, 72, 52), (92, 38, 30)); d = ImageDraw.Draw(im)
    for r in range(12):
        for c in range(-1, 6): d.rounded_rectangle((c * 200 + (r % 2) * 100 + 6, r * 88 + 6, c * 200 + (r % 2) * 100 + 194, r * 88 + 82), 8, fill=(168 + (r * c * 7) % 22, 84 + (r * 5 + c * 11) % 18, 60))
    for p in ((150, 860), (238, 730), (326, 600), (640, 610), (560, 800)): d.ellipse((p[0] - 24, p[1] - 24, p[0] + 24, p[1] + 24), fill=(255, 240, 210))
    ball(im, 480, 400, 215); shape(im, star(770, 300, 130, .4, 8), (255, 250, 210), (255, 190, 60)); return im
def curve():
    im = bg((32, 150, 150), (10, 48, 74)); d = ImageDraw.Draw(im)
    for i in range(60):
        t = i / 59; x = 150 + 560 * t; y = 880 - 1050 * t + 520 * t * t; r = 10 + 46 * t; c = tuple(round(a + (b - a) * t) for a, b in zip((24, 90, 104), (190, 244, 226))); d.ellipse((x - r, y - r, x + r, y + r), fill=c)
    ball(im, 730, 350, 200); return im
def nomiss():
    im = bg((92, 60, 170), (34, 18, 84))
    for r, c in ((390, (244, 240, 250)), (290, (214, 50, 60)), (190, (244, 240, 250))): disc(im, 512, 512, r, tuple(min(255, v + 12) for v in c), tuple(int(v * .72) for v in c))
    ball(im, 512, 512, 125); return im
def building():
    im = bg((255, 176, 96), (190, 74, 88)); shape(im, [(210, 1024), (210, 210), (814, 210), (814, 1024)], (176, 92, 66), (110, 48, 42)); d = ImageDraw.Draw(im); d.rectangle((180, 180, 844, 236), fill=(236, 220, 194))
    for r in range(3):
        for c in range(2): window(im, 310 + c * 240, 320 + r * 230, 160, 130)
    shape(im, star(800, 250, 170), (255, 240, 140), (255, 170, 20)); return im
def vault():
    im = bg((52, 66, 84), (16, 22, 34)); disc(im, 512, 512, 400, (206, 216, 226), (74, 86, 102)); disc(im, 512, 512, 310, (150, 162, 176), (58, 68, 84)); L = ImageDraw.Draw(im)
    for i in range(10): t = i * math.pi / 5; L.ellipse((512 + 355 * math.cos(t) - 20, 512 + 355 * math.sin(t) - 20, 512 + 355 * math.cos(t) + 20, 512 + 355 * math.sin(t) + 20), fill=(52, 60, 72))
    for i in range(3): t = i * math.pi / 3; L.line((512 - 250 * math.cos(t), 512 - 250 * math.sin(t), 512 + 250 * math.cos(t), 512 + 250 * math.sin(t)), fill=(232, 188, 80), width=44)
    ball(im, 512, 512, 135); return im
def owl():
    im = bg((26, 34, 92), (8, 8, 30)); d = ImageDraw.Draw(im)
    for i in range(40): x, y, r = (i * 397) % 1000 + 12, (i * 211) % 700 + 12, 3 + i % 5; d.ellipse((x - r, y - r, x + r, y + r), fill=(220, 228, 255))
    disc(im, 640, 330, 240, (255, 250, 220), (226, 204, 140)); disc_m = Image.new('L', im.size, 0); ImageDraw.Draw(disc_m).ellipse((300, 40, 740, 480), fill=255); im.paste(bg((26, 34, 92), (8, 8, 30)), (0, 0), disc_m)
    for x, h in ((0, 300), (200, 420), (420, 260), (640, 380), (850, 300)):
        d.rectangle((x, 1024 - h, x + 190, 1024), fill=(16, 16, 40))
        for k in range(h // 90):
            for c in range(2):
                if (k * 3 + c + x) % 4: d.rectangle((x + 34 + c * 76, 1050 - h + k * 90, x + 80 + c * 76, 1098 - h + k * 90), fill=(255, 206, 110))
    ball(im, 400, 520, 165); return im
def legend():
    im = bg((190, 130, 30), (84, 44, 8)); shape(im, [(170, 720), (120, 260), (330, 440), (512, 170), (694, 440), (904, 260), (854, 720)], (255, 244, 160), (240, 160, 20)); rect(im, (170, 720, 854, 810), (222, 140, 20), 20)
    ball(im, 512, 640, 150); return im
def board():
    im = bg((40, 60, 130), (12, 16, 48)); 
    for x, h, a, b in ((120, 300, (214, 224, 236), (124, 136, 154)), (390, 440, (255, 226, 110), (214, 136, 20)), (660, 220, (232, 160, 104), (146, 76, 36))): shape(im, [(x, 960), (x, 960 - h), (x + 244, 960 - h), (x + 244, 960)], a, b)
    ball(im, 512, 330, 185); return im
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    names = dict(first_basket=first, on_fire=fire, unstoppable=unstop, bank_shot=bank, curveball=curve, no_misses=nomiss, act_one=building, vault=vault, night_owl=owl, legend=legend, leaderboard=board)
    sheet = Image.new('RGB', (6 * 260, 2 * 260), 'white')
    for i, (n, f) in enumerate(names.items()):
        im = f().resize((512, 512), Image.LANCZOS); im.convert('RGBA').save(os.path.join(OUT, n + '.png')); sheet.paste(im.resize((250, 250), Image.LANCZOS), (i % 6 * 260 + 5, i // 6 * 260 + 5))
    import sys
    if len(sys.argv) > 1: sheet.save(sys.argv[1])
