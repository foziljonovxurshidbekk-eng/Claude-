"""Uchlarni 16 bitga siqib base64 ga yozish (src/tex.js dagi geo() o'qiydi)."""
import base64
import numpy as np
def pack(v, t):
    v = np.asarray(v, float); lo = v.min(0); s = np.maximum(v.max(0) - lo, 1e-6); w = 4 if len(v) > 65535 else 2
    b = lambda a: base64.b64encode(a.tobytes()).decode()
    return dict(lo=lo.round(4).tolist(), s=s.round(4).tolist(), p=b(np.round((v - lo) / s * 65535).astype('<u2')), i=b(np.asarray(t).astype('<u4' if w == 4 else '<u2')), w=w)
