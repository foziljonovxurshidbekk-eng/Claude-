"""Xaritadagi bo'sh joylarni SHARTLI hovlilar, bog'lar va daraxtlar bilan to'ldiradi (bular real binolar emas, real ma'lumot atrof.json da).
Ishlatish: python tools/toldirish.py src/maket/atrof.json src/maket/toldirish.json"""
import json, base64, math, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
X0, X1, Z0, Z1 = -580, 620, -400, 400; W, H = X1 - X0, Z1 - Z0; rnd = random.Random(21)
def mesh(v):
    q = np.frombuffer(base64.b64decode(v['p']), '<u2').reshape(-1, 3) / 65535 * np.array(v['s']) + np.array(v['lo'])
    return q[np.frombuffer(base64.b64decode(v['i']), '<u4' if v['w'] == 4 else '<u2').reshape(-1, 3)]
def main(src, out):
    d = json.load(open(src)); f = lambda x, z: (x - X0, z - Z0)
    im = Image.new('L', (W, H)); dr = ImageDraw.Draw(im)
    B = [[(q[i] / 10, q[i + 1] / 10) for i in range(0, len(q), 2)] for _, _, *q in d['bino']]
    for p in B: dr.polygon([f(*c) for c in p], fill=255, outline=255)
    for k in ('yol', 'temir'):
        for t in mesh(d[k]): dr.polygon([f(a[0], a[2]) for a in t], fill=255, outline=255)
    im = im.filter(ImageFilter.MaxFilter(7)); dr = ImageDraw.Draw(im)
    dr.rectangle((*f(-2000, -46), *f(2000, -14)), fill=255); dr.rectangle((*f(-2000, 46), *f(2000, 107)), fill=255)   # asosiy yo'l, soy va qirg'og'i
    dr.rectangle((*f(-186, -50), *f(240, 60)), fill=255)                                                             # loyiha o'zi
    busy = np.array(im) > 0
    C = np.array([np.mean(p, 0) for p in B]); ang = []
    for p in B: e = max(zip(p, p[1:] + p[:1]), key=lambda s: math.dist(*s)); ang.append(math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]))
    haze = lambda x, z: math.hypot(max(-160 - x, 0, x - 200), z)
    def rect(x, z, a, w, h, dx=0, dz=0):
        c, s = math.cos(a), math.sin(a); return [(x + (u + dx) * c - (v + dz) * s, z + (u + dx) * s + (v + dz) * c) for u, v in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]
    def free(p):
        if any(not (X0 + 2 < x < X1 - 2 and Z0 + 2 < z < Z1 - 2) or haze(x, z) > 388 for x, z in p): return None
        xs, zs = [int(c[0] - X0) for c in p], [int(c[1] - Z0) for c in p]; x, z = min(xs), min(zs); m = Image.new('L', (max(xs) - x + 1, max(zs) - z + 1)); ImageDraw.Draw(m).polygon([(a - x, b - z) for a, b in zip(xs, zs)], fill=1, outline=1); m = np.array(m) > 0
        v = busy[z:z + m.shape[0], x:x + m.shape[1]]; return None if (v & m).any() else (v, m)
    def near(x, z): q = np.hypot(C[:, 0] - x, C[:, 1] - z); i = int(q.argmin()); return q[i], ang[i]
    bino, plot, tree = [], [], []; flat = lambda h, hip, p: bino.append([round(h * 10), hip, *[round(v * 10) for c in p for v in c]])
    def leaf(x, z, k, s): tree.append([round(x, 1), round(z, 1), round(k, 2), s])
    def ccw(p): return p if sum((b[0] - a[0]) * (b[1] + a[1]) for a, b in zip(p, p[1:] + p[:1])) < 0 else p[::-1]
    def yard(x, z, a, w, h):  # devor bilan o'ralgan hovli: uy, omborxona, meva daraxtlari
        plot.append([round(v * 10) for c in ccw(rect(x, z, a, w, h)) for v in c]); hw, hd = rnd.uniform(9, w - 5), rnd.uniform(7.5, 9.5)
        for q in (rect(x, z, a, w, .3, 0, -h / 2), rect(x, z, a, w, .3, 0, h / 2), rect(x, z, a, .3, h, -w / 2), rect(x, z, a, .3, h, w / 2)): flat(1.9, 0, ccw(q))
        sx = rnd.choice((-1, 1)); flat(rnd.uniform(3.2, 3.9) if rnd.random() < .8 else 6.4, 1, ccw(rect(x, z, a, hw, hd, sx * (w - hw - 2) / 2, -(h - hd) / 2 + 1.2)))
        if rnd.random() < .7: flat(2.7, 0, ccw(rect(x, z, a, 5, 3.6, -sx * (w / 2 - 3.2), h / 2 - 2.6)))
        for _ in range(rnd.randint(3, 6)): c = rect(x, z, a, 0, 0, rnd.uniform(-w / 2 + 2, w / 2 - 2), rnd.uniform(1.5, h / 2 - 2))[0]; leaf(*c, rnd.uniform(.5, .85), rnd.randint(0, 3))
    gardens = 0
    for big in (1, .75):
        for _ in range(9000):
            x, z = rnd.uniform(X0, X1), rnd.uniform(Z0, Z1); _, a = near(x, z); w, h = rnd.uniform(38, 60) * big, rnd.uniform(34, 52) * big
            if gardens >= 14: break
            r = free(rect(x, z, a, w + 7, h + 7))
            if r is None: continue
            r[0][r[1]] = True; gardens += 1; s = rnd.randint(0, 3); k = rnd.uniform(.5, .72); step = rnd.uniform(5.4, 6.6)
            for i in range(int(w / step)):
                for j in range(int(h / step)):
                    if rnd.random() < .06: continue
                    c = rect(x, z, a, 0, 0, (i + .5) * step - w / 2 + rnd.gauss(0, .3), (j + .5) * step - h / 2 + rnd.gauss(0, .3))[0]; leaf(*c, k * rnd.uniform(.85, 1.15), s)
    n = 0
    for _ in range(60000):
        if n >= 420: break
        x, z = rnd.uniform(X0, X1), rnd.uniform(Z0, Z1); q, a = near(x, z)
        if q > 62 or busy[int(z - Z0), int(x - X0)]: continue
        w, h = rnd.uniform(15, 20), rnd.uniform(20, 27); a += rnd.choice((0, math.pi / 2)); r = free(rect(x, z, a, w + 1.5, h + 1.5))
        if r is None: continue
        r[0][r[1]] = True; yard(x, z, a, w, h); n += 1; C = np.vstack([C, [x, z]]); ang.append(a)
    cell = {}; m = 0
    for x, z, *_ in [*d['daraxt'], *tree]: cell[(int(x // 6), int(z // 6))] = 1
    for _ in range(40000):  # qolgan joyga tarqoq daraxtlar
        if m >= 2600: break
        x, z = rnd.uniform(X0, X1), rnd.uniform(Z0, Z1); k = (int(x // 6), int(z // 6))
        if busy[int(z - Z0), int(x - X0)] or haze(x, z) > 385 or k in cell or math.sin(x * .021 + 1) * math.sin(z * .027) < rnd.uniform(-1, .9) - .35: continue
        cell[k] = 1; m += 1; leaf(x, z, rnd.uniform(.65, 1.2), rnd.randint(0, 3))
    json.dump(dict(bino=bino, hovli=plot, daraxt=tree), open(out, 'w'), separators=(',', ':')); print('hovli', n, "bog'", gardens, 'daraxt', len(tree), 'tarqoq', m, 'bino', len(bino))
    if len(sys.argv) > 3:
        im = Image.new('RGB', (W, H), (150, 190, 120)); dr = ImageDraw.Draw(im)
        for p in plot: dr.polygon([f(p[i] / 10, p[i + 1] / 10) for i in range(0, 8, 2)], fill=(215, 200, 160))
        for t in mesh(d['yol']): dr.polygon([f(a[0], a[2]) for a in t], fill=(90, 90, 90))
        for p in B: dr.polygon([f(*c) for c in p], fill=(200, 60, 50))
        for _, _, *q in bino: dr.polygon([f(q[i] / 10, q[i + 1] / 10) for i in range(0, len(q), 2)], fill=(60, 80, 200))
        for x, z, *_ in [*d['daraxt'], *tree]: x, z = f(x, z); dr.ellipse((x - 2, z - 2, x + 2, z + 2), fill=(20, 100, 30))
        im.save(sys.argv[3])
main(*sys.argv[1:3])
