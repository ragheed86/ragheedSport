"""The same CC0 body as in the pictures, made small for the live 3D figure: python3 export_athlete.py <out.bin>
Layout: uint32 vertices, uint32 indices, uint32 bones; float32 heads and tails (bones x 6); then per vertex int16 x3 position (1/8192 m),
uint8 x4 bone, uint8 x4 weight, uint8 material, uint8 paint; padded to 4; uint16 indices."""
import sys, os, struct, numpy as np
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'body.py')).read())
BONES = ['pelvis', 'spine', 'head'] + [f'{b}_{s}' for s in 'lr' for b in ('clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot')]
def to(n):
    s = n[-1]
    if n in ('Root', 'pelvis', 'spine_01'): return {'Root': 'pelvis', 'pelvis': 'pelvis', 'spine_01': 'pelvis'}[n]
    if n in ('spine_02', 'spine_03'): return 'spine'
    if n in ('neck_01', 'head'): return 'head'
    if n[:-5] in ('index', 'middle', 'ring', 'pinky') or n.startswith('thumb'): return 'hand_' + s
    if n.startswith('ball'): return 'foot_' + s
    return n
# close the hands round a handle first, with everything else in the resting pose
n = len(names); R = np.tile(np.eye(3), (n, 1, 1)); X = head.copy()
for s, g in (('l', 1), ('r', -1)):
    ih = I['hand_' + s]; h0 = tail[I['middle_01_' + s]] - head[ih]; ac = head[I['index_01_' + s]] - head[I['pinky_01_' + s]]; pn = np.cross(h0, ac) * g
    if pn @ np.array([-g, 0, 0]) < 0: pn = -pn
    ax0 = np.cross(h0, pn); ax0 /= np.linalg.norm(ax0)
    for f in names:
        if f[-1] != s or f not in fing: continue
        k = int(f[-3]); q = parent[I[f]]; i = I[f]
        R[i] = R[q] @ (rot(ax0, (18, 22, 22)[k-1]) @ rot(h0, g * -22 if k == 1 else 0) if f[:5] == 'thumb' else rot(ax0, (68, 82, 58)[k-1]))
        X[i] = X[q] + R[q] @ (head[i] - head[q])
    PALM = pn / np.linalg.norm(pn); globals()['palm_' + s] = PALM
MAT = {'skin': 0, 'shirt': 1, 'shorts': 2, 'shoe': 3, 'sock': 4, 'hair': 5, 'eye': 6}
P, B4, W4, M, C, IX = [], [], [], [], [], []; base = 0
low = V[[i for f in B for i in f]][:, 1].min()
for p in parts:
    if p['name'] == 'shirt': p['F'] = [f for f in p['F'] if p['V'][f][:, 1].mean() > .1] # a shorter shirt bends better at the hips
    v = skinit(p, R, X) if True else p['V']; w = np.zeros((len(v), len(BONES)))
    for i, nm in enumerate(names):
        t = to(nm)
        if t in BONES: w[:, BONES.index(t)] += p['S'][:, i]
    o = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, o, 1); ww /= np.maximum(ww.sum(1, keepdims=True), 1e-9)
    q = np.round(ww * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    P.append(v); B4.append(o); W4.append(q); M.append(np.full(len(v), MAT[p['name']])); C.append(np.round(p.get('paint', np.zeros(len(v))) * 255).astype(int))
    for f in p['F']:
        for a in range(1, len(f) - 1): IX += [base + f[0], base + f[a], base + f[a+1]]
    base += len(v)
P = np.concatenate(P); hd = []
for b in BONES:
    s = b[-1]
    a, z = {'pelvis': (head[I['pelvis']], head[I['spine_02']]), 'spine': (head[I['pelvis']], head[I['neck_01']]), 'head': (head[I['neck_01']], tail[I['head']])}.get(b) or (head[I[b]], {'clavicle': lambda: head[I['upperarm_'+s]], 'upperarm': lambda: head[I['lowerarm_'+s]], 'lowerarm': lambda: head[I['hand_'+s]], 'hand': lambda: tail[I['middle_01_'+s]], 'thigh': lambda: head[I['calf_'+s]], 'calf': lambda: head[I['foot_'+s]], 'foot': lambda: head[I['ball_'+s]]}[b[:-2]]())
    hd.append(np.concatenate([a, z]))
assert base < 65536
out = struct.pack('<3I', base, len(IX), len(BONES)) + np.array(hd, '<f4').tobytes() + np.array([palm_l, palm_r], '<f4').tobytes() + np.round(P * 8192).astype('<i2').tobytes() + np.concatenate(B4).astype('u1').tobytes() + np.concatenate(W4).astype('u1').tobytes() + np.concatenate(M).astype('u1').tobytes() + np.concatenate(C).astype('u1').tobytes()
out += b'\0' * (-len(out) % 4) + np.array(IX, '<u2').tobytes()
open(sys.argv[1], 'wb').write(out); print(base, len(IX)//3, len(out))
print('floor', low); [print(b, h.round(3)) for b, h in zip(BONES, hd)]; print(palm_l, palm_r)
