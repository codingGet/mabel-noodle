"""Print the paper ground for the Godot world (x -60..70, z -40..30, 20 px per unit) -> godot/ground.png."""
from PIL import Image, ImageDraw, ImageFilter
import random, math, sys
random.seed(7)
X0, X1, Z0, Z1, PPU = -60, 70, -40, 30, 20
W, H = (X1 - X0) * PPU, (Z1 - Z0) * PPU
X = lambda x: (x - X0) * PPU
Z = lambda z: (z - Z0) * PPU
laneZ = lambda x: 2 + math.sin(x * 0.08) * 3 + math.sin(x * 0.19 + 1) * 1.2
img = Image.new('RGB', (W, H), (223, 224, 200))
wash = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(wash)
for i in range(260):
    c = random.choice([(201, 209, 164), (185, 196, 147), (228, 220, 189), (201, 209, 164)])
    r = random.randint(40, 260); x = random.randint(0, W); y = random.randint(0, H)
    d.ellipse([x - r, y - r, x + r, y + r], fill=c + (random.randint(30, 70),))
wash = wash.filter(ImageFilter.GaussianBlur(30)); img.paste(wash, (0, 0), wash)
d = ImageDraw.Draw(img)
d.rounded_rectangle([X(-16), Z(-16), X(6), Z(-1)], radius=60, fill=(196, 206, 155))   # the home lawn
# grass ticks and little flowers (kept off the lane and the pond)
pc = (38, -5)
for k in range(26000):
    x = random.randint(0, W); y = random.randint(0, H); wx = x / PPU + X0; wz = y / PPU + Z0
    if abs(wz - laneZ(wx)) < 1.9 or ((wx - pc[0]) / 7) ** 2 + ((wz - pc[1]) / 4.2) ** 2 < 1: continue
    if random.random() < 0.8: d.line([x, y, x + random.randint(-3, 3), y - random.randint(5, 10)], fill=random.choice([(125, 148, 96), (154, 171, 108)]), width=2)
    else:
        c = random.choice([(251, 243, 227), (242, 169, 180), (241, 196, 92)])
        for q in range(5):
            t = q / 5 * 6.283; d.ellipse([x + math.cos(t) * 3 - 2, y + math.sin(t) * 3 - 2, x + math.cos(t) * 3 + 2, y + math.sin(t) * 3 + 2], fill=c)
def ell(cx, cz, rx, rz, col, n=60, j=0.1):
    d.polygon([(X(cx + math.cos(a) * rx * (1 + j * math.sin(a * 3 + 1))), Z(cz + math.sin(a) * rz * (1 + j * math.sin(a * 3 + 1)))) for a in [i / n * 6.283 for i in range(n)]], fill=col)
ell(*pc, 6.8, 4.0, (242, 230, 198)); ell(*pc, 6.0, 3.4, (147, 194, 192)); ell(*pc, 3.5, 1.9, (118, 170, 172))
for k in range(30):
    a = random.random() * 6.283; r = random.random() ** 0.5 * 0.8; x = pc[0] + math.cos(a) * 6 * r; z = pc[1] + math.sin(a) * 3.4 * r
    d.arc([X(x) - 12, Z(z) - 4, X(x) + 12, Z(z) + 4], 200, 340, fill=(251, 243, 227), width=3)
for k in range(6):
    a = random.random() * 6.283; x = pc[0] + math.cos(a) * 4.3; z = pc[1] + math.sin(a) * 2.5
    d.pieslice([X(x) - 9, Z(z) - 9, X(x) + 9, Z(z) + 9], 30, 340, fill=(111, 154, 106))
# the lane: torn cream paper with a pale fibrous edge, then grit
top, bot = [], []
for i in range(int(130 / 0.25) + 1):
    x = -60 + i * 0.25; z = laneZ(x)
    top.append((X(x), Z(z - 1.6 + random.uniform(-0.12, 0.12)))); bot.append((X(x), Z(z + 1.6 + random.uniform(-0.12, 0.12))))
d.polygon(top + bot[::-1], fill=(244, 233, 208)); d.line(top, fill=(255, 248, 230), width=3); d.line(bot, fill=(255, 248, 230), width=3)
for k in range(9000):
    x = random.uniform(-60, 70); z = laneZ(x) + random.uniform(-1.4, 1.4); r = random.randint(1, 3)
    d.ellipse([X(x) - r, Z(z) - r, X(x) + r, Z(z) + r], fill=random.choice([(205, 185, 148), (255, 248, 230)]))
for k in range(4):   # stepping stones to the cottage door
    x = -6.5 + k * 0.2; z = laneZ(-6.5) - 2.4 - k * 1.3
    d.ellipse([X(x) - 12, Z(z) - 8, X(x) + 12, Z(z) + 8], fill=(216, 205, 182), outline=(150, 130, 110))
img.save(sys.argv[1] if len(sys.argv) > 1 else 'godot/ground.png'); print(img.size)
