"""Microsoft Rocketbox (MIT) odamlarini sayt uchun tayyorlaydi: python export_people.py <Rocketbox/Assets> <chiqish> <Avatar nomi>
Skelet harakati kadrlarga hisoblab qo'yiladi (22 suyak), saytda hammasini videokarta bajaradi."""
import bpy, sys, json, base64, glob, os, re
import numpy as np
from mathutils import Matrix, Vector
A, OUT, NAME = sys.argv[1:4]; KID = 'Child' in NAME; F = NAME.startswith('Female'); TRIS = 4600
KEEP = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
short = lambda n: re.sub(r'^Bip0\d ', '', n)
def load(p):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=p)
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')
clips = {'walk': ('xy/m_run_neutral' if KID else f'xy/{"f" if F else "m"}_walk_neutral', 24), 'idle': (f'static/{"f" if F else "m"}_idle_neutral_01', 40)}; poses = {}
for k, (f, n) in clips.items():
    arm = load(f'{A}/Animations/all_animations_max_motextr_{f}.max.fbx'); sc = bpy.context.scene; a = arm.animation_data.action; f0, f1 = a.frame_range; fps = 30
    if k == 'idle': f1 = min(f1, f0 + 240)
    fr = []
    for i in range(n):
        t = f0 + (f1 - f0) * i / (n if k == 'walk' else n - 1); sc.frame_set(int(t), subframe=t % 1); w = arm.matrix_world
        fr.append({short(b.name): (w @ b.matrix).copy() for b in arm.pose.bones if short(b.name) in KEEP})
    d = 0
    if k == 'walk':  # oldinga siljish olib tashlanadi: joyida qadam tashlaydi, yurishni sayt boshqaradi
        pl = next(b for b in arm.pose.bones if short(b.name) == 'Pelvis'); at = lambda t: (sc.frame_set(int(t)), (arm.matrix_world @ pl.matrix).translation.copy())[1]; go = at(f1) - at(f0); go.z = 0; d = go.length
        for i, x in enumerate(fr):
            for m in x.values(): m.translation -= go * (i / n)
    poses[k] = dict(fr=fr, dur=(f1 - f0) / fps, dist=d); print(k, f0, f1, 'masofa', round(d, 2), 'pelvis', [round(x, 2) for x in fr[0]['Pelvis'].translation], [round(x, 2) for x in fr[-1]['Pelvis'].translation])
arm = load(glob.glob(f'{A}/Avatars/*/{NAME}/Export/{NAME}.fbx')[0]); me = next(o for o in bpy.data.objects if o.type == 'MESH'); W = arm.matrix_world.copy()
rest = {short(b.name): W @ b.matrix_local for b in arm.data.bones}; par = {short(b.name): short(b.parent.name) if b.parent else None for b in arm.data.bones}
R = lambda m: m.to_3x3().normalized().to_4x4()
C = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); anim = {}
for k, c in poses.items():
    out = []; base = rest['Pelvis'].translation; mid = sum((f['Pelvis'].translation for f in c['fr']), Vector()) / len(c['fr']); scale = base.z / 0.95 if KID else None
    for f in c['fr']:
        P = {}
        for b in KEEP:
            if b == 'Pelvis':
                t = f[b].translation; q = base.z / mid.z if k == 'idle' else base.z / max(x['Pelvis'].translation.z for x in poses['idle']['fr']); pos = Vector(((t.x - mid.x) * q, (t.y - mid.y) * q, t.z * q))
            else:
                p = par[b]; pos = P[p] @ (R(rest[p]).inverted() @ (rest[b].translation - rest[p].translation)) if p in P else None
                pos = P[p].translation + (R(P[p]) @ (R(rest[p]).inverted() @ (rest[b].translation - rest[p].translation)))
            P[b] = Matrix.Translation(pos) @ R(f[b])
        for b in KEEP:
            m = C @ P[b] @ (Matrix.Translation(rest[b].translation) @ R(rest[b])).inverted() @ C.inverted(); out += [x for r in list(m)[:3] for x in r]
    anim[k] = dict(n=len(c['fr']), dur=round(c['dur'], 3), dist=round(c['dist'] * (rest['Pelvis'].translation.z / poses['idle']['fr'][0]['Pelvis'].translation.z), 3), m=base64.b64encode(np.array(out, '<f4').tobytes()).decode())
# shakl
bpy.context.view_layer.objects.active = me; [m for m in me.modifiers if m.type == 'ARMATURE'] and [me.modifiers.remove(m) for m in list(me.modifiers)]
n = sum(len(p.vertices) - 2 for p in me.data.polygons); d = me.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, TRIS / n); dg = bpy.context.evaluated_depsgraph_get(); ev = me.evaluated_get(dg); m = ev.to_mesh(); m.calc_loop_triangles()
MW = C @ me.matrix_world; NW = MW.to_3x3().inverted().transposed(); uv = m.uv_layers.active.data; cn = m.corner_normals; names = [g.name for g in me.vertex_groups]
def bone(n):
    n = short(n)
    while n and n not in KEEP: n = par.get(n)
    return KEEP.index(n) if n else 0
gb = [bone(x) for x in names]; vmap = {}; V = []; idx = {}
for t in m.loop_triangles:
    for l in t.loops:
        vi = m.loops[l].vertex_index; no = (NW @ cn[l].vector).normalized(); u = uv[l].uv; key = (vi, tuple(round(x, 2) for x in no), round(u.x, 4), round(u.y, 4))
        if key not in vmap:
            w = {}
            for g in m.vertices[vi].groups: w[gb[g.group]] = w.get(gb[g.group], 0) + g.weight
            w = sorted(w.items(), key=lambda x: -x[1])[:4]; s = sum(x[1] for x in w) or 1; w += [(0, 0)] * (4 - len(w)); vmap[key] = len(V); V.append((*(MW @ m.vertices[vi].co), *no, u.x, u.y, *[x[0] for x in w], *[x[1] / s for x in w]))
        idx.setdefault(t.material_index, []).append(vmap[key])
V = np.array(V); b = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode(); mats = [x.name.split('_')[-1].split('.')[0] for x in me.data.materials]
json.dump(dict(h=round(float(V[:, 1].max()), 3), p=b(V[:, :3], '<f4'), n=b(np.round(V[:, 3:6] * 127), 'i1'), uv=b(V[:, 6:8], '<f4'), b=b(V[:, 8:12], 'u1'), w=b(np.round(V[:, 12:] * 255), 'u1'), parts={mats[k]: b(np.array(v), '<u2') for k, v in idx.items()}, anim=anim), open(f'{OUT}/{NAME}.json', 'w'), separators=(',', ':'))
print(NAME, 'balandlik', V[:, 1].min().round(3), V[:, 1].max().round(3), 'z', V[:, 2].min().round(2), V[:, 2].max().round(2), len(V), {mats[k]: len(v) // 3 for k, v in idx.items()}, {k: (a['dur'], a['dist']) for k, a in anim.items()})
