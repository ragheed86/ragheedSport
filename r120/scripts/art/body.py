import numpy as np, sys, os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'human.py')).read())
I=idx; UPP,LOW=head[I['upperarm_l']],head[I['lowerarm_l']]
def along(p,a,b): d=b-a; return (p-a)@d/(d@d)
def normals(V,F):
    N=np.zeros_like(V)
    for f in F:
        n=np.cross(V[f[2]]-V[f[0]],V[f[3 if len(f)>3 else 1]]-V[f[1 if len(f)>3 else 0]])
        for i in f: N[i]+=n
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
groups=lambda *ns: sum(S[:,I[n]] for n in ns)
arm=sum(groups(f'upperarm_{s}',f'lowerarm_{s}',f'hand_{s}') for s in 'lr')
A=V.copy(); A[:,0]=np.abs(A[:,0])
arm_t=np.where(A[:,0]>.17,along(A,UPP,LOW),-1); H=head[I['thigh_l']];K=tail[I['thigh_l']]; leg_t=np.where(A[:,1]<.13,along(A,H,K),-1)
face=np.array
def part(F,keep,off,name):
    F=[f for f in F if keep(f)]; N=normals(V,F); used=sorted({i for f in F for i in f}); m={v:k for k,v in enumerate(used)}; u=np.array(used)
    o=off(u); return dict(name=name,V=V[u]+N[u]*o[:,None],F=[[m[i] for i in f] for f in F],S=S[u],src=u)
T=G['helper-tights']; B=G['body']
mean=lambda a,f: a[f].mean()
is_arm=lambda f: mean(A[:,0],f)>.19 and mean(V[:,1],f)>.15
parts=[]
collar=lambda f: mean(V[:,1],f)<.56 or np.hypot(mean(A[:,0],f)*.95,mean(V[:,2],f)-.012)>.088
SL=.62; HEM=.66
parts.append(part(T,lambda f: mean(V[:,1],f)>.03 and collar(f) and (mean(A[:,0],f)<.2 or mean(arm_t,f)<SL),lambda u: .010+.012*np.clip((.42-V[u,1])/.3,0,1)*(arm_t[u]<0)+.013*np.clip(arm_t[u]/SL,0,1),'shirt'))
parts.append(part(T,lambda f: not is_arm(f) and mean(V[:,1],f)<.17 and mean(leg_t,f)<HEM,lambda u: .010+.022*np.clip(leg_t[u]/HEM,0,1),'shorts'))
F0=head[I['foot_l']]
parts.append(part(T,lambda f: mean(V[:,1],f)<F0[1]-.012,lambda u: np.full(len(u),.011),'shoe'))
parts.append(part(T,lambda f: F0[1]-.03<mean(V[:,1],f)<F0[1]+.07,lambda u: np.full(len(u),.004),'sock'))
def skin(f):
    y=mean(V[:,1],f); at=mean(arm_t,f); lt=mean(leg_t,f)
    if y<F0[1]+.0: return False
    if mean(A[:,0],f)>.2 and y>.12: return at>SL-.22
    if y>.57 or (y>.5 and mean(A[:,0],f)<.085): return True
    if lt>HEM-.22 and y<.0: return True
    return False
parts.append(part(B,skin,lambda u: np.zeros(len(u)),'skin'))
HD=head[I['head']]
def scalp(p): # hairline: a plane tilted back, above the ears, down to the nape
    x,y,z=np.abs(p[...,0]),p[...,1],p[...,2]
    return np.minimum(y-(.868+.35*(z-.12)*(z>.05)+ -.0*x), 9)*(z>.075)+(y-np.maximum(.79,.858-.42*(.075-z)))*(z<=.075)
Sc=scalp(V)
parts.append(part(B,lambda f: mean(V[:,1],f)>.70 and Sc[f].min()>-.002,lambda u: .002+.013*np.clip(Sc[u]/.05,0,1),'hair'))
for g in ('helper-l-eye','helper-r-eye'): parts.append(part(G[g],lambda f:True,lambda u:np.zeros(len(u)),'eye'))
# beard and brows as a paint mask on the skin
P=parts[4]; p=P['V']; x,y,z=np.abs(p[:,0]),p[:,1],p[:,2]
ss=lambda a,b,t: (lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1))
beard=.8*np.maximum(ss(0,.014,.752+1.1*np.clip(x-.024,0,.05)-y),ss(0,.004,.0085-np.abs(y-.7735-.0*x))*(x<.03)*(z>.13))*ss(.035,.075,z+.02)*ss(.705,.725,y)
lips=(x<.024)*(np.abs(y-.7605)<.009)*(z>.14)
brow=(x>.012)*(x<.052)*(np.abs(y-(.838-.0+.05*(x-.03)))<.0055)*(z>.1)
P['paint']=np.clip(beard*(1-.75*lips)+.45*brow,0,1)
# ---- posing
def fr(d,n):
    d=d/np.linalg.norm(d); n=n-d*(n@d); n=n/np.linalg.norm(n); return np.stack([d,n,np.cross(d,n)],1)
def rot(ax,deg):
    a=np.radians(deg); ax=np.asarray(ax,float); ax=ax/np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def euler(pitch=0,yaw=0,roll=0): return rot([0,1,0],yaw)@rot([1,0,0],pitch)@rot([0,0,1],roll)
def ik(a,b,l1,l2,pole):
    d=b-a; L=np.linalg.norm(d); k=min(L,l1+l2-.003); u=d/L; t=(l1*l1-l2*l2+k*k)/(2*k); h=max(0,l1*l1-t*t)**.5; s=pole-u*(pole@u); s=s/max(1e-6,np.linalg.norm(s)); return a+u*t+s*h, a+u*k
fing=[f for f in names if f[:-5] in('index','middle','ring','pinky') or f[:5]=='thumb']
def pose(p):
    """p: root, hip(3x3), chest(3x3), headR(3x3); arms/legs per side {to, pole, palm, dir} -> (R,T) per bone"""
    n=len(names); R=np.zeros((n,3,3)); X=np.zeros((n,3)); R[:]=np.eye(3)
    hipR,chR=p['hip'],p['chest']; hdR=p.get('head',chR)
    def slerp(A,B,t):
        M=A.T@B; a=np.degrees(np.arccos(np.clip((np.trace(M)-1)/2,-1,1)))
        if a<1e-3: return A
        ax=np.array([M[2,1]-M[1,2],M[0,2]-M[2,0],M[1,0]-M[0,1]]); return A@rot(ax,a*t)
    sp={'Root':hipR,'pelvis':hipR,'spine_01':slerp(hipR,chR,.3),'spine_02':slerp(hipR,chR,.65),'spine_03':chR,'neck_01':slerp(chR,hdR,.5),'head':hdR}
    def put(nm,Rm):
        i=I[nm]; q=parent[i]; R[i]=Rm; X[i]=p['root']+Rm@(head[i]-ROOT) if q<0 else X[q]+R[q]@(head[i]-head[q])
    ROOT=head[I['pelvis']]
    for nm in ('Root','pelvis','spine_01','spine_02','spine_03','neck_01','head'): put(nm,sp[nm])
    # root offset: pelvis head sits at root
    J={}
    for s,g in (('l',1),('r',-1)):
        a=p['arm_'+s]; cl='clavicle_'+s
        sh=X[I['spine_03']]+chR@(head[I['upperarm_'+s]]-head[I['spine_03']]); to=np.array(a['to'],float)
        lift=a.get('shrug',None)
        if lift is None:
            dd=chR.T@(to-sh); up=np.clip(dd[1]/.5,0,1); lift=up*24; fwd=np.clip(dd[2]/.5,-.6,1)*12
        else: fwd=0
        put(cl,chR@rot([0,1,0],-g*fwd)@rot([0,0,1],g*lift))
        iu,il,ih=I['upperarm_'+s],I['lowerarm_'+s],I['hand_'+s]; put('upperarm_'+s,np.eye(3)); A0=X[iu]
        l1=np.linalg.norm(head[il]-head[iu]);l2=np.linalg.norm(head[ih]-head[il])
        el,wr=ik(A0,to,l1,l2,np.array(a['pole'],float))
        u0=head[il]-head[iu]; f0=head[ih]-head[il]; nr=np.cross(u0,f0); nt=np.cross(el-A0,wr-el)
        if np.linalg.norm(nt)<2e-3: nt=np.cross(el-A0,-np.array(a['pole'],float))
        put('upperarm_'+s,fr(el-A0,nt)@fr(u0,nr).T); put('lowerarm_'+s,fr(wr-el,nt)@fr(f0,nr).T)
        h0=tail[I['middle_01_'+s]]-head[ih]; ac=head[I['index_01_'+s]]-head[I['pinky_01_'+s]]; pn=np.cross(h0,ac)*g # out of the palm
        if pn@(chR.T@np.zeros(3)+np.array([-g,0,0]))<0: pn=-pn
        hd=np.array(a['dir'],float) if 'dir' in a else wr-el; pm=np.array(a['palm'],float) if 'palm' in a else R[I['lowerarm_'+s]]@pn
        Rh=fr(hd,pm)@fr(h0,pn).T; put('hand_'+s,Rh); grip=a.get('grip',1.)
        ax0=np.cross(h0,pn); ax0/=np.linalg.norm(ax0)
        for f in fing:
            if f[-1]!=s: continue
            k=int(f[-3]); q=R[parent[I[f]]]
            if f[:5]=='thumb': put(f,q@rot(ax0,(18,22,22)[k-1]*grip)@rot(h0,(g*-22 if k==1 else 0)*grip))
            else: put(f,q@rot(ax0,(68,82,58)[k-1]*grip+6))
        J['wr_'+s]=wr; J['grip_'+s]=wr+Rh@((h0/np.linalg.norm(h0))*.082+pn/np.linalg.norm(pn)*.03); J['el_'+s]=el; J['sh_'+s]=A0; J['handR_'+s]=(hd/np.linalg.norm(hd),pm)
        L=p['leg_'+s]; ih,ik_,ia=I['thigh_'+s],I['calf_'+s],I['foot_'+s]; put('thigh_'+s,np.eye(3)); H0=X[ih]
        l1=np.linalg.norm(head[ik_]-head[ih]); l2=np.linalg.norm(head[ia]-head[ik_]); kn,an=ik(H0,np.array(L['to'],float),l1,l2,np.array(L['pole'],float))
        a0=head[ik_]-head[ih]; b0=head[ia]-head[ik_]; fwd0=np.array([0,0,1.]); n1=np.cross(a0,fwd0); pl=np.array(L['pole'],float)
        put('thigh_'+s,fr(kn-H0,np.cross(kn-H0,pl))@fr(a0,n1).T); put('calf_'+s,fr(an-kn,np.cross(kn-H0,pl) if abs((an-kn)@pl)>.98*np.linalg.norm(an-kn)*np.linalg.norm(pl) else np.cross(an-kn,pl))@fr(b0,np.cross(b0,fwd0)).T)
        toe=np.array(L.get('toe',[0,0,1]),float); sole=np.array(L.get('sole',[0,-1,0]),float); t0=np.array([.03*g,0,1.])
        put('foot_'+s,fr(toe,sole)@fr(t0,np.array([0,-1.,0])).T); bl=L.get('ball',0); put('ball_'+s,R[I['foot_'+s]]@rot([1,0,0],-bl)); J['kn_'+s]=kn; J['an_'+s]=an; J['hip_'+s]=H0
    J['chest']=X[I['spine_03']]; J['head']=X[I['head']]; J['pelvis']=X[I['pelvis']]
    return R,X,J
def skinit(part,R,X):
    v,s=part['V'],part['S']; out=np.zeros_like(v)
    for i in range(len(names)):
        w=s[:,i]; m=w>1e-5
        if m.any(): out[m]+=w[m,None]*((v[m]-head[i])@R[i].T+X[i])
    return out
ANK=-(head[I['foot_l']][1]-V[:,1].min()) # ankle above the floor, bare
ANKLE=head[I['foot_l']][1]-V[[i for f in B for i in f]][:,1].min()+.022
def stand(**k):
    d=dict(root=np.array([0,.948,0]),hip=np.eye(3),chest=np.eye(3)); 
    for s,g in (('l',1),('r',-1)): d['arm_'+s]=dict(to=[g*.27,.86,.05],pole=[g*.3,0,-1],palm=[-g,0,0]); d['leg_'+s]=dict(to=[g*.14,ANKLE,0],pole=[g*.15,0,1],toe=[g*.18,0,1])
    d.update(k); return d
if __name__!='__main__' or True:
    pass
