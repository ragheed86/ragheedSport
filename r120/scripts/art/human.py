"""A CC0 MakeHuman body, dressed, skinned in numpy. y up, z forward, x = the person's left. Metres."""
import json, gzip, os, numpy as np
# MPFB's data folder (CC0 assets): https://github.com/makehumancommunity/mpfb2, src/mpfb/data
D=os.environ.get('MPFB','mpfb2/src/mpfb/data/')
def load():
    V=[];G={};cur=None
    for l in open(D+'3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): cur=l.split()[1]
        elif l.startswith('f '): G.setdefault(cur,[]).append([int(x.split('/')[0])-1 for x in l.split()[1:]])
    V=np.array(V)
    def t(f,k):
        for l in gzip.open(D+'targets/'+f+'.target.gz','rt'):
            if l[0]=='#' or not l.strip(): continue
            a=l.split(); V[int(a[0])]+=k*np.array([float(x) for x in a[1:4]])
    for r,k in (('caucasian',.62),('african',.2),('asian',.18)): t(f'macrodetails/{r}-male-young',k)
    t('macrodetails/universal-male-young-maxmuscle-averageweight',.62); t('macrodetails/universal-male-young-averagemuscle-averageweight',.38)
    t('macrodetails/proportions/male-young-maxmuscle-averageweight-idealproportions',.5)
    V*=.1
    return V,G
V,G=load()
rig=json.load(open(D+'rigs/standard/rig.game_engine.json')); rig=rig.get('bones',rig)
W=json.load(open(D+'rigs/standard/weights.game_engine.json'))['weights']
names=[];
def order(n):
    if n in names: return
    p=rig[n]['parent']
    if p: order(p)
    names.append(n)
for n in rig: order(n)
idx={n:i for i,n in enumerate(names)}; parent=[idx.get(rig[n]['parent'],-1) for n in names]
def jp(e):
    if e['strategy']=='CUBE': f=G[e['cube_name']]; return V[sorted({i for q in f for i in q})].mean(0)
    if e['strategy']=='VERTEX': return V[e['vertex_index']]
    if e['strategy']=='MEAN': return V[e['vertex_indices']].mean(0)
    raise Exception(e)
head=np.array([jp(rig[n]['head']) for n in names]); tail=np.array([jp(rig[n]['tail']) for n in names])
S=np.zeros((len(V),len(names)))
for n,w in W.items():
    if n in idx:
        for i,x in w: S[i,idx[n]]=x
s=S.sum(1,keepdims=True); S=np.divide(S,s,out=np.zeros_like(S),where=s>0)
if False:
    print('height',V[[i for q in G['body'] for i in q]].ptp(0) if hasattr(V,'ptp') else np.ptp(V[[i for q in G['body'] for i in q]],axis=0), 'unweighted', (s[:,0]==0).sum())
    for n in ('pelvis','spine_01','spine_02','spine_03','neck_01','head','clavicle_l','upperarm_l','lowerarm_l','hand_l','thigh_l','calf_l','foot_l','ball_l'): print(n,head[idx[n]].round(3),tail[idx[n]].round(3))
    for g in ('helper-tights','helper-hair','helper-l-eye'): a=V[sorted({i for q in G[g] for i in q})]; print(g,len(a),a.min(0).round(3),a.max(0).round(3))
