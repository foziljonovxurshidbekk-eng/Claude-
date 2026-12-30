"""Uylar oralig'ini maketdagi 70 m dan haqiqiy 61.5 m ga keltiradi (sun'iy yo'ldosh suratida qurilayotgan uylar markazlari orasi).
Uylar va maydonchalar o'zgarmaydi: har ikki uy orasidan eni 8.5 m bo'lgan bo'lak (bitta parkovka ustuni va gulzor) olinadi.
Ishlatish: python tools/oraliq.py <maketdan chiqqan site.json> src/maket/site.json"""
import json, sys, base64
import numpy as np
from moslash import comps
from atrof_pack import pack
CUT = 8.5; J = [(-44.6 - 70 * k, -36.1 - 70 * k) for k in range(5)]
def g(x): x = np.asarray(x, float); return x + sum(np.clip(b - x, 0, CUT) for _, b in J)
def main(src, out):
    d = json.load(open(src)); assert 'oraliq' not in d, 'allaqachon moslangan'
    for k, q in d['site'].items():
        v = np.frombuffer(base64.b64decode(q['p']), '<u2').reshape(-1, 3) / 65535 * np.array(q['s']) + np.array(q['lo']); t = np.frombuffer(base64.b64decode(q['i']), '<u4' if q['w'] == 4 else '<u2').reshape(-1, 3).astype(int)
        keep = np.ones(len(t), bool); x = v[:, 0]
        for a, b in J: keep &= ~((x[t] >= a - 1e-3) & (x[t] <= b + 1e-3)).all(1)  # butunlay olinadigan bo'lak ichida
        if k.startswith('chiziq'):
            key = np.unique(v.round(3), axis=0, return_inverse=True)[1].ravel(); lab = comps(key.max() + 1, key[t])[key]
            for c in np.unique(lab[t[:, 0]]):
                q2 = lab == c; lo, hi = v[q2].min(0), v[q2].max(0); row = lo[2] > 39 and hi[2] < 45.5
                if row or hi[0] - lo[0] < 6 and lo[2] > -20 and any(lo[0] < b and hi[0] > a - .9 for a, b in J): keep &= lab[t[:, 0]] != c  # kanal qatori parking.js da qayta chiziladi
        if k.startswith('yolak'): keep &= ~(v[t][:, :, 2] < -29.9).all(1)      # tor yo'l va uning chizig'i: o'rniga src/road.js
        if k.startswith('chiziq'): keep &= ~(v[t][:, :, 2] < -20).all(1)
        if k.startswith(('maysa', 'bordyur')):
            key = np.unique(v.round(3), axis=0, return_inverse=True)[1].ravel(); lab = comps(key.max() + 1, key[t])[key]
            for c in np.unique(lab[t[:, 0]]):
                lo, hi = v[lab == c].min(0), v[lab == c].max(0)
                if hi[0] - lo[0] < 6 and lo[2] > 36 and any(lo[0] < b and hi[0] > a for a, b in J): keep &= lab[t[:, 0]] != c  # chala qolgan orolcha
        t = t[keep]; use, inv = np.unique(t, return_inverse=True); w = v[use].copy(); w[:, 0] = g(w[:, 0]); d['site'][k] = pack(w, inv.ravel())
    for k, l in d['inst'].items(): d['inst'][k] = [[round(float(g(q[0])), 3), *q[1:]] for q in l if not any(a < q[0] < b for a, b in J)]
    d['oraliq'] = 61.5; json.dump(d, open(out, 'w'), separators=(',', ':')); print({k: len(v) for k, v in d['inst'].items()})
if __name__ == '__main__': main(*sys.argv[1:3])
