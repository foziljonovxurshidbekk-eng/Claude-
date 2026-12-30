"""Blender maketidan sayt uchun yengil hudud chiqaradi: python export_maket.py <maket.blend> <chiqish papkasi> [site yoki narsa nomlari]
Bino tools/export_bino.py bilan o'zgarishsiz olinadi. Koordinata: three.js (x, z, -y)."""
import bpy, sys, json, base64, random, bmesh, collections, re
import numpy as np
from mathutils import Matrix
SRC, OUT = sys.argv[1:3]; ONLY = sys.argv[3:]  # bo'sh: hammasi; masalan: site | Mashina0 Buta
bpy.ops.wm.open_mainfile(filepath=SRC, use_scripts=False, load_ui=False)
sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get(); random.seed(4); np.random.seed(4)

# Renderda o'chirilgan to'plamlar (hudud_persp) olinmaydi
HIDDEN = {c.name for c in bpy.data.collections if c.hide_render}
shown = lambda o: not o.hide_render and not any(c.name in HIDDEN for c in o.users_collection)

def tris(o, world=True):
    me = o.evaluated_get(dg).to_mesh() if o.name in sc.objects else o.data
    me.calc_loop_triangles(); n = len(me.vertices)
    v = np.empty(n * 3, 'f'); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
    m = np.array(o.matrix_world if world else Matrix.Identity(4)); v = v @ m[:3, :3].T + m[:3, 3]
    t = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get('vertices', t); t = t.reshape(-1, 3)
    mi = np.empty(len(t), 'i'); me.loop_triangles.foreach_get('material_index', mi)
    if np.linalg.det(m[:3, :3]) < 0: t = t[:, ::-1]
    if world and np.ptp(v[:, 2]) < 1e-3: # yassi chiziqlar: yuzi doim tepaga qaraydi, aks holda brauzerda ko'rinmaydi
        a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; down = np.cross(b - a, c - a)[:, 2] < 0; t = t.copy(); t[down] = t[down][:, ::-1]
    return v, t, mi, [x.name if x else '-' for x in o.data.materials] or ['-']

def color(name):
    m = bpy.data.materials.get(name)
    if not m or not m.node_tree: return [.5, .5, .5]
    p = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not p: return [.05, .05, .05]
    s = p.inputs['Base Color']
    if s.is_linked:
        im = next((n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and n.outputs[0].is_linked and any(l.to_node == p or l.to_node.type in ('MIX', 'MIX_RGB') for l in n.outputs[0].links)), None)
        if im and im.size[0]:
            a = np.empty(im.size[0] * im.size[1] * 4, 'f'); im.pixels.foreach_get(a); a = a.reshape(-1, 4)[:, :3].mean(0); return [float(x) for x in a]
        r = next((n for n in m.node_tree.nodes if n.type == 'VALTORGB'), None)
        if r: return [float(x) for x in np.mean([list(e.color)[:3] for e in r.color_ramp.elements], 0)]
    return [float(x) for x in s.default_value[:3]]

def pack(v, t):
    v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
    q = np.round(v * 1000) / 1000; u, inv = np.unique(q, axis=0, return_inverse=True); t = inv.reshape(-1)[t]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    lo, hi = u.min(0), u.max(0); s = np.maximum(hi - lo, 1e-6)
    p = np.round((u - lo) / s * 65535).astype('<u2'); i = t.astype('<u4' if len(u) > 65535 else '<u2')
    b = lambda a: base64.b64encode(a.tobytes()).decode()
    return {'lo': [round(float(x), 4) for x in lo], 's': [round(float(x), 5) for x in s], 'p': b(p), 'i': b(i), 'w': 4 if i.dtype.itemsize == 4 else 2, 'n': len(t)}

def group(parts):
    g = collections.defaultdict(lambda: [[], [], 0])
    for v, t, mi, names in parts:
        for k in np.unique(mi):
            tt = t[mi == k]; use, inv = np.unique(tt, return_inverse=True); e = g[names[min(k, len(names) - 1)]]
            e[1].append(inv.reshape(-1, 3) + e[2]); e[0].append(v[use]); e[2] += len(use)
    return {k: (np.concatenate(a), np.concatenate(b)) for k, (a, b, _) in g.items()}

# 1. Hudud: materiali bo'yicha birlashtiriladi; do'kon brendlari va fon olinmaydi
skip = re.compile(r'^(belgi|fon|tog_|yer_ufq|maysa_otlari)')
site = group([tris(o) for o in sc.objects if o.type == 'MESH' and shown(o) and not skip.match(o.name)])
hills = group([tris(o) for o in sc.objects if o.name.startswith('tog_')])
# 2. Takrorlanadigan narsalar joylari
inst = collections.defaultdict(list)
for o in sc.objects:
    if o.type == 'EMPTY' and shown(o) and o.instance_collection and o.instance_collection.name != 'Blok':
        l = o.matrix_basis.translation; inst[o.instance_collection.name].append([round(l.x, 2), round(l.z, 2), round(-l.y, 2), round(o.matrix_basis.to_euler().z, 3), round(o.matrix_basis.to_scale().x, 3)])

def islands(v, t):
    n = len(v); p = np.arange(n)
    for _ in range(400):
        m = np.minimum(np.minimum(p[t[:, 0]], p[t[:, 1]]), p[t[:, 2]]); old = p.copy()
        for k in range(3): np.minimum.at(p, t[:, k], m)
        p = p[p]
        if np.array_equal(old, p): break
    return p

def trunk(v, t, count):
    """Tana: faqat eng katta shoxlar qoladi."""
    p = islands(v, t); ids = np.unique(p[t[:, 0]]); size = {i: float(np.ptp(v[p == i], 0).max()) for i in ids} if len(ids) < 9000 else {}
    top = sorted(ids, key=lambda i: -size[i])[:count]; tt = t[np.isin(p[t[:, 0]], top)]; use, inv = np.unique(tt, return_inverse=True); return v[use], inv.reshape(-1, 3)

def thin(v, t, keep, grow):
    """Barglarni siyraklashtiradi: har bargdan bir qismi qoladi va shunga yarasha kattalashadi."""
    n = len(v); p = np.arange(n)
    def find(a):
        while True:
            b = p[p]; 
            if np.array_equal(b, p): return p
            p[:] = b
    for _ in range(30):
        m = np.minimum(np.minimum(p[t[:, 0]], p[t[:, 1]]), p[t[:, 2]]); old = p.copy()
        for k in range(3): np.minimum.at(p, t[:, k], m)
        p[:] = p[p]
        if np.array_equal(old, p): break
    ids = np.unique(p[t[:, 0]]); pick = np.random.choice(ids, max(1, int(keep / max(1, len(t) / len(ids)))), replace=False) if len(t) > keep else ids
    mask = np.isin(p, pick); tt = t[mask[t[:, 0]]]; c = np.zeros((n, 3)); w = np.bincount(p, minlength=n)
    for k in range(3): c[:, k] = (np.bincount(p, v[:, k], n) / np.maximum(w, 1))[p]
    use, inv = np.unique(tt, return_inverse=True); g = max(1, grow * (len(t) / max(1, len(tt))) ** .5)
    return (c + (v - c) * g)[use], inv.reshape(-1, 3), len(ids)

def decimate(v, t, target):
    me = bpy.data.meshes.new('d'); me.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new('d', me); sc.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002); bm.to_mesh(me); bm.free()
    k = sum(p.loop_total - 2 for p in me.polygons)
    if k > target: m = o.modifiers.new('x', 'DECIMATE'); m.ratio = target / k
    d = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(d).to_mesh(); e.calc_loop_triangles()
    r = np.array([x.co[:] for x in e.vertices], 'f'), np.array([x.vertices[:] for x in e.loop_triangles], 'i'); bpy.data.objects.remove(o); return r

def dump(fn, d): s = json.dumps(d, separators=(',', ':')); open(f'{OUT}/{fn}', 'w').write(s); print(fn, len(s) // 1024, 'KB')
enc = lambda g: {k: {'c': [round(x, 4) for x in color(k)], **pack(v, t)} for k, (v, t) in g.items()}
ALL = ['Daraxt0', 'Daraxt1', 'Daraxt2', 'Daraxt3', 'Terak', 'Buta', 'Chiroq', 'Oriq', 'Mashina0', 'Mashina1', 'Mashina2', 'Mashina3', 'Mashina4']
for name in [n for n in ALL if not ONLY or n in ONLY]:
    C = bpy.data.collections[name]; g = group([tris(o) for o in C.objects if o.type == 'MESH']); out = {}; tot = sum(len(t) for _, t in g.values())
    for k, (v, t) in g.items():
        if name.startswith(('Daraxt', 'Terak', 'Buta')):
            leaf = k != 'tana'
            if leaf: # uch xil zichlik: yaqin, o'rta, uzoq
                for q, keep in enumerate({'T': (6000, 3000, 1300), 'B': (1500, 260, 90)}.get(name[0], (30000, 8000, 2000))):
                    a, b, isl = thin(v, t, keep, 1.0 if q == 0 else .92); out[f'{k}|{q}'] = (a, b); print(name, k, q, 'barg', isl, len(b))
                continue
            elif name[0] == 'B': continue
            else: v, t = decimate(*trunk(v, t, 40 if name[0] == 'D' else 4), 1500 if name[0] == 'D' else 120)
        elif name.startswith('Mashina'):
            v, t = decimate(v, t, max(24, int(len(t) / tot * 11000)))
        if len(t): out[k] = (v, t)
    dump(f'{name}.json', enc(out)); print(name, tot, '->', {k: len(t) for k, (v, t) in out.items()})

if not ONLY or 'site' in ONLY:
    dump('site.json', {'site': enc(site), 'hills': enc(hills), 'inst': inst})
    print('SITE', {k: len(t) for k, (v, t) in site.items()})
    for o in sc.objects:
        if o.type == 'MESH' and re.match(r'^(yol|orolcha$|dokon_yolak$|bino_yolak$|kocha_yolak$|asfalt|kirish_may|bordyur$|yolak$|suv|qirgoq_yolak|yer|sharq|shimol|narigi|gulzor$|maydon|qiyalik|joy_chizigi$|bog$|argimchoq$|sirpanchiq$|prujina$|yon|gulzor_yon$)', o.name) and '.00' not in o.name:
            v, *_ = tris(o); print('EXT', o.name, v.min(0).round(1).tolist(), v.max(0).round(1).tolist())
