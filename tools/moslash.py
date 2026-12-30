"""Maket binosini AutoCAD chizmasidagi o'lchamga va 5 qavatga moslaydi. Shakl, bezak va tartib o'zgarmaydi: deraza, erker va balkonlar chizmadagi
o'z o'rniga suriladi (uzunlik 52.3 -> 49.8 m, chuqurlik 12.8 -> 14 m), eng yuqoridagi turar joy qavati olinadi, xonadon shifti 3 m bo'ladi."""
import re
import numpy as np
A, B = 15.93, 18.93                     # olinadigan qavat (maket balandligi)
BASE, EXTRA, SLAB = 4.0, 0.3, (2.75, 3.0)  # har qavatda deraza ustidagi qism 30 sm uzayadi
_x = [(0.04, .04), (1.19, 1.1), (2.58, 2.4), (2.87, 3.13), (3.7, 4.4), (4.9, 5.8), (5.9, 6.08), (5.94, 6.1), (7.2, 7.35), (8.75, 8.65), (10.2, 9.9), (11.75, 11.45), (13.65, 13.55), (15.15, 15.1), (16.35, 16.34), (17.9, 17.65), (19.13, 18.9), (19.18, 18.92), (20.03, 19.19), (21.23, 20.6), (22.25, 21.87), (23.4, 22.6), (24.85, 23.89), (26.14, 24.9), (27.14, 25.9)]
_n = [(0.04, .04), (1.29, 1.1), (2.74, 2.4), (3.89, 3.13), (4.91, 4.4), (6.11, 5.8), (6.96, 6.08), (7.01, 6.1), (8.24, 7.35), (9.79, 8.65), (10.99, 9.9), (12.49, 11.45), (14.39, 13.55), (15.94, 15.1), (17.39, 16.34), (18.94, 17.65), (20.2, 18.9), (20.24, 18.92), (21.24, 19.19), (22.44, 20.6), (23.29, 21.87), (23.56, 22.6), (24.95, 23.89), (26.14, 24.9), (27.14, 25.9)]
KX = np.array([(-a, -b) for a, b in reversed(_n)] + _x)
KZ = np.array([(-6.4, -7), (-.74, .4), (.74, 1.7), (6.4, 7)])  # three.js z: + hovli
def fx(x): return np.interp(x, KX[:, 0], KX[:, 1])
def y1(y): y = np.asarray(y, float); return np.where(y <= A, y, np.where(y >= B, y - (B - A), A))
def fy(y):
    y = y1(y); out = y.copy(); top = BASE + 3 * 4
    for f in range(4): out = out + EXTRA * np.clip((y - BASE - 3 * f - SLAB[0]) / (SLAB[1] - SLAB[0]) if f < 3 else (y - 15.75) / (A - 15.75), 0, 1)
    return out
def fz(z): return np.interp(z, KZ[:, 0], KZ[:, 1])
ERKER = [(-20.3, -15.9), (-11.05, -6.9), (5.85, 10.25), (15.1, 19.25)]
# Balkonlar yaxlit suriladi (panjara va taroqlar oralig'i maketdagidek qoladi): [maketdagi chap, o'ng, yangi markaz]
BALKON = [(-23.35, -20.2, -20.4), (-7.0, -3.85, -4.62), (2.8, 5.93, 4.62), (19.1, 22.3, 20.4)]
# Panorama oynalar: turar joy qavatlarida poldan shiftgacha. Rom qalinligi va bo'linishi o'zgarmaydi, faqat oraliqdagi shisha uzayadi
OYNA = re.compile(r'^(yon_)?(oyna|rom_pvx|impost_yotiq|impost_tik|tabaqa|rezina)(\.|$)'); PANEL = re.compile(r'^(bay_panel|yon_panel)(\.|$)')
def pan(rel, s, h, lo): return np.interp(rel, [s - .1, s + .16, 1.0, 1.32, h - .2, h + .1], [s - .1 + lo - s, s + .16 + lo - s, 1.0, 1.32, h - .2 + 2.96 - h, h + .1 + 2.96 - h])
YAXLIT = ('belgi_', 'balkon', 'tutqich', 'panjara', 'yon_tutqich', 'yon_panjara', 'fin', 'soyabon', 'dokon_mahsulot', 'dokon_javon', 'dokon_tutqich')
def comps(n, t):
    p = np.arange(n)
    while True:
        m = p[t].min(1); o = p.copy()
        for c in range(3): np.minimum.at(p, t[:, c], m)
        p = p[p]
        if (o == p).all(): return p
def adapt(name, v, t):
    """v: Blender koordinatasi. Qaytaradi: yangi v va qoladigan uchburchaklar maskasi."""
    x, y, z = v[:, 0].astype(float), v[:, 2].astype(float), -v[:, 1].astype(float); X, Y, Z = fx(x), fy(y), fz(z); keep = np.ones(len(v), bool)
    lab = np.zeros(len(v), int) if name.startswith('belgi_') else comps(len(v), t)
    order = np.argsort(lab, kind='stable'); cuts = np.flatnonzero(np.diff(lab[order])) + 1
    for q in np.split(order, cuts):
        lo, hi = y[q].min(), y[q].max(); ins = min(hi, B) - max(lo, A)
        if hi - lo < 3.6 and ins > 0 and ins >= .6 * (hi - lo) or (A <= lo and hi <= B): keep[q] = False; continue
        if name.startswith(YAXLIT):
            c = (x[q].min() + x[q].max()) / 2; w = x[q].max() - x[q].min()
            home = next((m - (l + r) / 2 for l, r, m in BALKON if l < c < r and not name.startswith(('dokon', 'belgi'))), None)
            if home is not None: X[q] = x[q] + home
            elif w < 2: X[q] = x[q] + fx(c) - c
        cxx = (x[q].min() + x[q].max()) / 2; yon = name.startswith('yon_')
        if lo > 3.9 and (OYNA.match(name) and (yon or not 10 < abs(cxx) < 15.9) or PANEL.match(name)):
            k = np.floor((lo + 1e-3 - BASE) / 3); r = y[q] - BASE - 3 * k; base = BASE + (3 + EXTRA) * k
            if name.startswith('bay_panel'): Y[q] = base + np.where(r < 3, 2.965, 3 + EXTRA + .035)
            elif name.startswith('yon_panel'): Y[q] = base + np.where(r < 1.5, .04, 2.96)
            else: s, h, l = (.45, 2.75, .04) if yon else (.28, 2.7, .22) if any(p < cxx < o for p, o, _ in BALKON) else (.5, 2.7, .04); Y[q] = base + pan(r, s, h, l)
        a, b, cx = z[q].min(), z[q].max(), (x[q].min() + x[q].max()) / 2; side = 1 if a + b > 0 else -1; far = max(abs(a), abs(b))
        if far > 6.4 + 1e-3 and not (a < -6.4 and b > 6.4 and hi - lo > 3.6):
            bay = not name.startswith(('balkon', 'tutqich', 'panjara', 'yon_', 'fin', 'soyabon', 'kirish', 'zina', 'minora')) and far > 6.99 and any(l < cx < r for l, r in ERKER)
            m = np.abs(z[q]) > 6.38; big = np.abs(z[q]) > 6.75
            Z[q] = np.where(m, z[q] + side * .6, Z[q])
            if bay: Z[q] = np.where(big, z[q] + side * 1.1, Z[q])
            elif min(abs(a), abs(b)) > 6: Z[q] = z[q] + side * .6
    return np.stack([X, -Z, Y], 1).astype('f'), keep, fy(y)
ROW = [BASE + (3 + EXTRA) * k for k in range(4)]; YUQORI = 17.3
def street(name, v, t):
    """Ko'cha fasadi (Blender y +): balkon, erker va oynalar chizmadagi tartibga keltiriladi. Qaytaradi: [(uchlar, uchburchaklar indeksi, yangi v)]."""
    lab = comps(len(v), t); tl = lab[t[:, 0]]; out = []; win = OYNA.match(name) and not name.startswith('yon_')
    bal = name.startswith(('balkon', 'tutqich', 'panjara', 'yon_tutqich', 'yon_panjara', 'soyabon'))
    for c in np.unique(tl):
        ti = np.flatnonzero(tl == c); q = np.unique(t[ti]); w = v[q]; lo, hi = w.min(0), w.max(0); cx = (lo[0] + hi[0]) / 2; s = 1 if cx > 0 else -1; a = abs(cx)
        def put(dx=0, dz=0, f=None):
            n = v.copy(); n[q, 0] = f(v[q, 0]) if f else v[q, 0] + s * dx; n[q, 1] += dz; out.append((ti, n))
        if re.match(r'^fin(\.|$)', name): continue  # taroqlar pastda qoida bo'yicha quriladi
        if lo[1] < 6.3 or hi[2] < 3.96 and not name.startswith('peshlavha'): put(); continue
        far = lambda x: np.where(np.abs(x) > 17, x + s * 3.05, np.where(np.abs(x) < 8, x - s * 3.05, x))
        if name.startswith('peshlavha'): v[q, 2] = np.minimum(v[q, 2], 3.99); put(f=lambda x: far(x)); continue
        if re.match(r'^bay(_qalpoq)?(\.|$)', name): put(f=far); continue
        if name.startswith('bay_panel'): put(-.15 if a > 12 else .15); put(3.21 if a > 12 else -3.2); continue
        if name.startswith('spandrel'): continue
        if bal: put(3.0 if a > 12 else -3.1); continue
        if win:
            if a > 21.5: put(-3.05, 1.2); put(f=lambda x: s * 10.9 + (x - s * 23.245) * .62, dz=.26)
            elif a > 18.5: put(3.0); put(-6.1, .26)
            elif a > 15: put(-.15)
            elif a > 10: pass
            elif a > 7: put(.15)
            elif a > 3.5: put(-2.75)
            else: put(3.05, 1.2)
            continue
        put()
    return out
def box(x0, x1, y0, y1, z0, z1):
    v = np.array([(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], 'f')
    return v, np.array([(0, 1, 3), (0, 3, 2), (4, 6, 7), (4, 7, 5), (0, 4, 5), (0, 5, 1), (2, 3, 7), (2, 7, 6), (0, 2, 6), (0, 6, 4), (1, 5, 7), (1, 7, 3)])
def extra():
    """Taroqlar (har balkonda 4 ta, 1 xonalilarda 6 ta; juft qavatda chapda, toqda o'ngda, tashqaridan qaraganda) va ko'cha tomondagi 1 xonali lojiyalar."""
    out = []; add = lambda m, *b: out.append((m, *box(*b)))
    for s in (1, -1):
        for hovli, a, b, n in ((1, 18.88, 21.95, 4), (1, 3.1, 6.15, 4), (0, 21.88, 24.95, 4), (0, .0, 3.05, 4), (0, 9.92, 15.08, 6)):
            x0, x1 = sorted((s * a, s * b)); side = -1 if hovli else 1  # Blender y: hovli manfiy
            for k, y in enumerate(ROW):
                left = k % 2 == 0; at0 = left == bool(hovli)  # chap tomon: hovlidan -x, ko'chadan +x
                for i in range(n):
                    c = x0 + .08 + .24 * i if at0 else x1 - .08 - .24 * i; d = sorted((side * 8.14, side * 8.28)); add('fin', c - .0375, c + .0375, *d, y, (ROW[k + 1] - .06) if k < 3 else YUQORI)
            if n == 6:
                for k, y in enumerate(ROW):
                    add('balkon_yogoch', x0, x1, 7.2, 8.15, y, y + .2); add('fin', x0, x1, 7.2, 8.1, y - .06, y)
                    add('panjara', x0, x1, 8.08, 8.13, y + 1.17, y + 1.22); add('panjara', x0, x1, 8.09, 8.12, y + .27, y + .3); m = 37
                    for i in range(m + 1): c = x0 + .02 + (x1 - x0 - .04) * i / m; add('panjara', c - .01, c + .01, 8.09, 8.11, y + .2, y + 1.18)
                add('balkon_yogoch', x0, x1, 7.2, 8.15, YUQORI, YUQORI + .25)
    return out
def warp_images(folder, out):
    from PIL import Image
    top0, H1 = 21.5, float(fy(21.5)); hw0, hw1 = 26.3, float(fx(26.3))
    inv = lambda f, lo, hi, u: np.interp(u, f(np.linspace(lo, hi, 20001)), np.linspace(lo, hi, 20001))
    def go(im, ax, ay):  # ax: gorizontal o'q funksiyasi, ay: vertikal
        a = np.asarray(im); h, w = a.shape[:2]; return Image.fromarray(a[np.clip((ay * h).astype(int), 0, h - 1)][:, np.clip((ax * w).astype(int), 0, w - 1)])
    row = lambda n: 1 - inv(fy, 0, top0, H1 * (1 - (np.arange(n) + .5) / n)) / top0
    col = lambda n, s: (s * inv(fx, -hw0, hw0, s * (-hw1 + 2 * hw1 * (np.arange(n) + .5) / n)) + hw0) / (2 * hw0)
    for k, s in (('old', 1), ('orqa', -1)): im = Image.open(f'{folder}/oyna-{k}.webp').convert('RGB'); go(im, col(im.width, s), row(im.height)).save(f'{out}/oyna-{k}.webp', quality=88)
    im = Image.open(f'{folder}/oyna-yon.webp').convert('RGB'); n = im.width; z = inv(fz, -6.4, 6.4, 7 - 14 * (np.arange(n) + .5) / n); go(im, .5 - z / 12.8, row(im.height)).save(f'{out}/oyna-yon.webp', quality=88)
    im = Image.open(f'{folder}/ao.webp').convert('RGB'); r = Image.new('RGB', im.size, 'white')
    for k, s in ((0, 1), (1, -1)): p = im.crop((0, 645 * k, 1578, 645 * k + 645)); p = go(p, col(1578, s), row(645)); p = p if k == 0 else Image.fromarray(np.where(np.arange(645)[:, None, None] < 645 * (1 - 4 / H1), 235, np.asarray(p)).astype('uint8')); r.paste(p, (0, 645 * k))  # ko'cha tomonda yuqori qavatlar tartibi o'zgargan
    r.save(f'{out}/ao.webp', quality=88); print('balandlik', H1, 'yarim en', hw1)
if __name__ == '__main__':
    import sys; warp_images(*sys.argv[1:3])
