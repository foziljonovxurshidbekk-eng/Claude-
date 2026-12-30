"""Loyiha atrofidagi REAL binolar, ko'chalar va daraxtlar. Manba: Overture Maps (OpenStreetMap ODbL + Microsoft ML Buildings ODbL).
Ishlatish: python tools/atrof.py <binolar.json> <yollar.json> src/maket/site.json src/maket/atrof.json
Kirish fayllari: [{class, num_floors, g: GeoJSON}] — loyiha nuqtasi atrofidagi kesim.
Moslash: 1-uy o'rtasi = POINT; qator yo'lga parallel (janubi-sharqqa), hovli tomoni soyga (shimoli-sharq) qaragan."""
import json, math, os, sys, base64, random
import numpy as np, mapbox_earcut as earcut
from shapely.geometry import shape, Polygon, LineString, box, Point
from shapely.ops import unary_union, transform
from shapely.strtree import STRtree
POINT = (40.29537, 71.97191); YOL = -29.4646  # asosiy yo'lning yo'nalishi, gradus (sharqdan)
KX, KY = 111320 * math.cos(math.radians(POINT[0])), 111132; C, S = math.cos(math.radians(YOL)), math.sin(math.radians(YOL))
def world(lon, lat, *_):
    e, n = (np.asarray(lon) - POINT[1]) * KX, (np.asarray(lat) - POINT[0]) * KY
    return 175 - (e * C + n * S), -e * S + n * C  # x: 1-uydan 6-uyga kamayadi, z: soyga
AREA = box(-1450, -1150, 1450, 1150); LOYIHA = box(-262, -34, 290, 112); SOY = box(-2000, 48, 2000, 98); YOL_Z, REAL_Z = -25, -34.6
WIDTH = dict(motorway=14, trunk=14, primary=12, secondary=10, tertiary=8, residential=6, living_street=5, unclassified=6, service=4, track=4, standard_gauge=3.2)
def pack(v, t):
    v = np.asarray(v, float); lo = v.min(0); s = np.maximum(v.max(0) - lo, 1e-6); w = 4 if len(v) > 65535 else 2
    b = lambda a: base64.b64encode(a.tobytes()).decode()
    return dict(lo=lo.round(4).tolist(), s=s.round(4).tolist(), p=b(np.round((v - lo) / s * 65535).astype('<u2')), i=b(np.asarray(t).astype('<u4' if w == 4 else '<u2')), w=w)
def mesh(g, y):
    V, T = [], []
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon' or p.area < .5: continue
        rings = [np.array(r.coords)[:-1] for r in (p.exterior, *p.interiors)]; pts = np.concatenate(rings); tri = earcut.triangulate_float64(pts, np.cumsum([len(r) for r in rings]).astype('u4')).reshape(-1, 3)
        a, b, c = (pts[tri[:, k]] for k in range(3)); up = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]) < 0
        tri[~up] = tri[~up][:, ::-1]; T.append(tri + len(V)); V += [(x, y, z) for x, z in pts]
    return V, np.concatenate(T).ravel()
def main(fb, fr, fsite, out):
    roads, rails = [], []
    for a in json.load(open(fr)):
        w = WIDTH.get(a['class']); 
        if not w: continue
        l = transform(world, shape(a['g']))
        if l.geom_type != 'LineString' or not l.intersects(AREA): continue
        c = [(x, YOL_Z if abs(z - REAL_Z) < 9 and -1325 < x < 670 else z) for x, z in l.coords]; l = LineString(c)
        if all(z == YOL_Z for _, z in c): continue  # asosiy yo'l maketning o'zida bor
        (rails if a['class'] == 'standard_gauge' else roads).append(l.buffer(w / 2, quad_segs=3))
    road = unary_union(roads).intersection(AREA); core = road.difference(LOYIHA.union(box(-1325, -31, 670, -19))); rail = unary_union(rails).intersection(AREA).difference(road) if rails else None
    B = []; rnd = random.Random(7)
    for a in json.load(open(fb)):
        g = transform(world, shape(a['g']))
        for p in getattr(g, 'geoms', [g]):
            p = p.simplify(.35); 
            if p.area < 14 or not AREA.contains(p) or p.intersects(LOYIHA) or p.intersects(SOY) or p.intersects(box(-1325, -33, 670, -17)): continue
            if p.intersection(core).area > .25 * p.area: continue
            B.append((p, a.get('num_floors'), None))
    # Bazada yo'q yangi binolar: sun'iy yo'ldosh suratidan qo'lda o'lchangan (tools/atrof_qoshimcha.json)
    for a in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'atrof_qoshimcha.json'))):
        p = Polygon(a['p']).buffer(0); big = [b for b in B if b[0].intersects(p) and b[2] is None and b[0].intersection(p).area > .3 * min(p.area, b[0].area)]
        if a['almash']: B = [b for b in B if not any(b is q for q in big)]
        elif big: continue
        B.append((p, None, a))
    data = []
    for p, nf, own in B:
        r = p.minimum_rotated_rectangle; c = list(r.exterior.coords); s = sorted((math.dist(c[0], c[1]), math.dist(c[1], c[2]))); A = p.area
        if own: h = own['h']
        elif nf: h = 3 * float(nf) + .6
        elif 9.5 < s[0] < 17 and s[1] > 40 and A > .8 * s[0] * s[1]: h = 12.6          # uzun turar joy uylari
        elif A > 1200: h = 7.5                                                       # sex, bozor, zal
        elif A > 420: h = 6.8
        else: h = 3.1 + rnd.random() * .7 if A > 55 else 2.5
        hip = A > .82 * r.area and s[0] < 15 and h < 8 and A > 40                     # to'rt nishabli tom
        if own: hip = bool(own['nishab'])
        q = c[:-1] if hip else [tuple(x) for x in list(p.exterior.coords)[:-1]]; q = q if Polygon(q).exterior.is_ccw else q[::-1]
        data.append([round(h * 10), int(hip) + (2 * own['tom'] if own else 0), *[round(v * 10) for xy in q for v in xy]])
    tree = STRtree([p.buffer(2.2) for p, *_ in B]); hit = lambda x, z: len(tree.query(Point(x, z), 'intersects')) > 0 or road_b.contains(Point(x, z)); road_b = road.buffer(2)
    site = json.load(open(fsite)); terak = [t for t in site['inst']['Terak'] if not hit(t[0] + 175, t[2])]; dense = STRtree([p.buffer(55) for p, *_ in B])
    terak = [t for t in terak if len(dense.query(Point(t[0] + 175, t[2]), 'intersects')) < 4]; trees = []
    near = [b for b in B if b[0].distance(LOYIHA) < 260]  # suratda loyiha yonidagi bog'lar quyuq
    while len(trees) < 2600:  # hovli daraxtlari
        p = rnd.choice(near if len(trees) % 2 else B)[0]; x, z = p.centroid.x + rnd.gauss(0, 17), p.centroid.y + rnd.gauss(0, 17)
        if AREA.contains(Point(x, z)) and not hit(x, z) and not LOYIHA.buffer(8).contains(Point(x, z)) and not SOY.contains(Point(x, z)) and not -34 < z < -14: trees.append([round(x, 1), round(z, 1), round(.7 + rnd.random() * .5, 2)])
    zone = unary_union([p.buffer(8, quad_segs=2) for p, *_ in B]).buffer(-3.5, quad_segs=2).simplify(1).difference(LOYIHA).difference(SOY).difference(box(-1500, -33, 1500, -17)); bridge = road.intersection(SOY)
    pr = [[[round(x, 1), round(z, 1)] for x, z in g.exterior.coords] for g in getattr(bridge, 'geoms', [bridge]) if g.area > 40]
    res = dict(bino=data, daraxt=trees, terak=terak, kuprik=pr, yol=pack(*mesh(core, .14)), hovli=pack(*mesh(zone, .115)))
    if rail and not rail.is_empty: res['temir'] = pack(*mesh(rail, .13))
    json.dump(res, open(out, 'w'), separators=(',', ':')); print('bino', len(data), 'daraxt', len(trees), 'terak', len(terak), 'kuprik', len(pr), 'baland', sum(d[0] > 100 for d in data))
if __name__ == '__main__': main(*sys.argv[1:5])
