import os; HERE=os.path.dirname(os.path.abspath(__file__))
exec(open(HERE+'/scene.py').read()); exec(open(HERE+'/moves.py').read())
import json,os
def lathe(prof,n=40):
    V_=[];F=[]
    for r,y in prof:
        for k in range(n): a=2*np.pi*k/n; V_.append([r*np.cos(a),y,r*np.sin(a)])
    for i in range(len(prof)-1):
        for k in range(n): F.append([i*n+k,(i+1)*n+k,(i+1)*n+(k+1)%n,i*n+(k+1)%n])
    F.append(list(range(n))); F.append([(len(prof)-1)*n+k for k in range(n)][::-1]); return np.array(V_),F
def tube(P,r,n=14,closed=False):
    P=np.array(P,float); V_=[];F=[]; up=None; m=len(P); r=np.broadcast_to(r,(m,))
    for i in range(m):
        t=P[min(i+1,m-1)]-P[max(i-1,0)]; t/=np.linalg.norm(t)
        if up is None: up=np.cross(t,[0,0,1]) if abs(t[2])<.9 else np.cross(t,[1,0,0])
        up=up-t*(up@t); up/=np.linalg.norm(up); b=np.cross(t,up)
        for k in range(n): a=2*np.pi*k/n; V_.append(P[i]+r[i]*(np.cos(a)*up+np.sin(a)*b))
    for i in range(m-1):
        for k in range(n): F.append([i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k])
    F.append(list(range(n))[::-1]); F.append([(m-1)*n+k for k in range(n)]); return np.array(V_),F
def box(x0,x1,y0,y1,z0,z1): return np.array([[x,y,z] for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],float),[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]
IRON=lambda: mat('iron',.035,.42,.35,bump=.5,scale=90)
STEEL=lambda: mat('steel',.35,.3,.9); RUB=lambda: mat('rub',.03,.7); PAD=lambda: mat('pad',.05,.5)
def bellmesh(): # grip centre at the origin, body below
    r=.098; a=np.linspace(.42,np.pi-.0,18); prof=[(max(.004,r*np.sin(t))*(1 if t<2.45 else 1),-.158+r*np.cos(t)) for t in a if t<2.62]; prof=[(.004,prof[0][1]+.004)]+prof+[(.055,-.248),(.05,-.25)]
    b=lathe(prof[::-1]); P=[(-.052,-.105,0),(-.068,-.062,0),(-.068,-.03,0),(-.052,-.006,0),(-.026,.003,0),(0,.004,0),(.026,.003,0),(.052,-.006,0),(.068,-.03,0),(.068,-.062,0),(.052,-.105,0)]
    return b,tube(P,[.022,.018,.0165]+[.016]*5+[.0165,.018,.022])
def place(MV,V_,at_,Rm,s=1): return MV(V_*s@Rm.T+at_)
def bell(MV,at_,down,axis,size=1,flip=0):
    y=-down/np.linalg.norm(down); x=axis-y*(axis@y); x/=np.linalg.norm(x); Rm=np.stack([x,y,np.cross(x,y)],1)
    if flip: Rm=Rm@rot([1,0,0],180); at_=at_
    for V_,F in bellmesh(): obj('bell',place(MV,V_,at_,Rm,size),F,IRON(),1)
    return at_+Rm@v3(0,-.158,0)*size
def draw(d,off,yaw,sfx):
    J_,Y=person(d,off,yaw,sfx); off=np.array(off,float); MV=lambda v: v@Y.T+off; inv=lambda p:(p-off)@Y; Q={k:(inv(v) if not isinstance(v,tuple) else v) for k,v in J_.items()}; out={}
    for p in d.get('props',[]):
        k=p[0]
        if k=='kb':
            how,style,size=p[1:4]; X1=v3(1,0,0)
            if how=='both':
                g=(Q['grip_l']+Q['grip_r'])/2; c=(Q['sh_l']+Q['sh_r'])/2
                if style=='horns': c0=bell(MV,g+v3(0,.05,0),v3(0,-1,0),X1,size)
                elif style=='lap': c0=bell(MV,g+v3(0,.0,.04),v3(0,-.15,-1) if d['hip'][1,1]<.3 else v3(0,-.4,-1),X1,size); 
                else: dn=g-c if style=='arm' or c[1]<g[1] else v3(0,-1,0); c0=bell(MV,g,dn,X1,size)
                out['bell']=c0
            else:
                g=Q['grip_'+how]; w=Q['wr_'+how]; e=Q['el_'+how]; s1=1 if how=='l' else -1; hd,pm=Q['handR_'+how]; ax=np.cross(hd,pm)
                if style in('hang','down'): out['bell']=bell(MV,g,v3(0,-1,0),v3(0,0,1) if style!='palm' else X1,size)
                elif style=='floor': bell(MV,g,v3(0,-1,0),v3(0,0,1),size)
                elif style=='arm': out['bell']=bell(MV,g,g-Q['sh_'+how],X1,size)
                else: # resting on the back of the forearm
                    fa=(e-w)/np.linalg.norm(e-w); bk=-np.asarray(pm,float); bk=bk-fa*(bk@fa); bk/=np.linalg.norm(bk); out['bell']=bell(MV,g,fa*.93+bk*(.62 if style=='rack' else .5),ax,size)
        elif k=='kbf': V_=bellmesh(); [obj('b',MV(q[0]+v3(p[1][0],.25,p[1][2])),q[1],IRON(),1) for q in V_]
        elif k=='bar':
            r=np.linspace(-.75,.75,3); V_,F=tube([(x,p[1],0) for x in r],.016,18); obj('bar',MV(V_),F,STEEL(),0)
            for x in (-.75,.75):
                V_,F=tube([(x,p[1]+(.03 if len(p)>2 else .0),0),(x,p[1]/2,0),(x,0,0)],.028,16); obj('up',MV(V_),F,RUB(),0)
        elif k=='ngrip':
            for x in (-p[1],p[1]): V_,F=tube([(x,BAR,-.12),(x,BAR,0),(x,BAR,.12)],.015); obj('n',MV(V_),F,STEEL(),0)
        elif k=='towel':
            for x in (-.1,.1): V_,F=box(x-.028,x+.028,BAR-.62,BAR+.018,-.022,.022); o=obj('t',MV(V_),F,mat('tw',.5,.9,bump=.6),0)
        elif k=='box': z=p[2] if len(p)>2 else 0; V_,F=box(-.3,.3,0,p[1],z-.26,z+.3); bev(obj('box',MV(V_),F,PAD(),0,False))
        elif k=='bench':
            y,z=p[1:3]; ln=p[3] if len(p)>3 else .4; V_,F=box(-.15,.15,y-.07,y,z-ln/2,z+ln/2) if ln<.5 else box(-.15,.15,y-.07,y,z-ln*.55,z+ln*.45); bev(obj('bn',MV(V_),F,PAD(),0,False),.02)
            for zz in (V_[:,2].min()+.07,V_[:,2].max()-.07): V_2,F2=box(-.13,.13,0,y-.07,zz-.02,zz+.02); obj('lg',MV(V_2),F2,RUB(),0,False)
        elif k=='incline':
            Rm=euler(-45); V_,F=box(-.15,.15,-.02,.78,-.17,-.10); V_=V_@Rm.T+d['root']; bev(obj('bn',MV(V_),F,PAD(),0,False),.02); V_,F=box(-.15,.15,.37,.44,-.1,.24); bev(obj('bn',MV(V_),F,PAD(),0,False),.02); V_,F=box(-.12,.12,0,.4,.0,.05); obj('lg',MV(V_),F,RUB(),0,False); V_,F=box(-.12,.12,0,.62,-.5,-.45); obj('lg',MV(V_),F,RUB(),0,False)
        elif k in('post','post2'):
            pts=[(p[1],0,p[2]),(p[1],1,p[2]),(p[1],1.9,p[2])] if k=='post' else [(0,0,.5),(0,1,.5),(0,2.3,.5)]; V_,F=tube(pts,.024); obj('po',MV(V_),F,STEEL(),0)
        elif k=='pad': V_,F=box(-.2,.2,p[1]-.07,p[1],-.42,.1); bev(obj('pd',MV(V_),F,PAD(),0,False),.02); V_,F=box(-.03,.03,p[1]-.12,p[1]-.07,-.1,.5); obj('ar',MV(V_),F,STEEL(),0,False)
        elif k=='kbw': r0=d['root']; V_,F=tube([r0+v3(-.12,.02,.12),r0+v3(-.05,-.16,.17),r0+v3(0,-.24,.18),r0+v3(.05,-.16,.17),r0+v3(.12,.02,.12)],.006,8); obj('ch',MV(V_),F,STEEL(),0); bell(MV,r0+v3(0,-.27,.18),v3(0,-1,0),v3(1,0,0),.95)
        elif k=='band':
            a=Q['an_l']+v3(0,-.075,.05)
            for x in (-.02,.02): V_,F=tube([(x+.02,BAR,0),((a[0]+x)/2+.01,(BAR+a[1])/2,a[2]*.5),(a[0]+x*2.6,a[1],a[2])],.008,8); obj('bd',MV(V_),F,mat('band',.6,.6),0)
        elif k=='straps':
            for s in 'lr': g=Q['grip_'+s]; V_,F=tube([(0,2.35,.05),(g+v3(0,2.35,.05))/2,g+v3(0,.06,0)],.008,8); obj('sp',MV(V_),F,mat('band',.6,.6),0); V_,F=tube([g+v3(0,0,-.07),g,g+v3(0,0,.07)],.014); obj('hd',MV(V_),F,RUB(),0)
        elif k=='lat':
            y,z,w,nn=p[1:5]; y=(Q['grip_l'][1]+Q['grip_r'][1])/2; z=Q['grip_l'][2]
            if nn: [obj('g',MV(t[0]),t[1],STEEL(),0) for t in (tube([(x,y,z-.09),(x,y,z),(x,y,z+.09)],.014) for x in(-w,w))]; V_,F=tube([(-w,y,z),(0,y+.1,z),(w,y,z)],.01)
            else: V_,F=tube([(-w-.14,y-.07,z),(-w-.03,y,z),(0,y+.01,z),(w+.03,y,z),(w+.14,y-.07,z)],.014)
            obj('lb',MV(V_),F,STEEL(),0); V_,F=tube([(0,y,z),(0,(y+2.4)/2,z),(0,2.4,z)],.004,8); obj('cb',MV(V_),F,STEEL(),0)
        elif k=='roll': V_,F=tube([(-.26,p[1],p[2]),(0,p[1],p[2]),(.26,p[1],p[2])],.05,20); obj('ro',MV(V_),F,PAD(),0)
        elif k=='plates':
            g=Q['grip_'+p[1]]
            for x in (-.016,.016): V_,F=lathe([(.02,-.013),(.125,-.013),(.13,-.008),(.13,.008),(.125,.013),(.02,.013)],48); V_=V_@rot([0,0,1],90).T+g+v3(x,-.13,0); obj('pl',MV(V_),F,IRON(),0)
        elif k=='wroll':
            y=(Q['grip_l'][1]+Q['grip_r'][1])/2;z=Q['grip_l'][2]; V_,F=tube([(-.26,y,z),(0,y,z),(.26,y,z)],.018); obj('w',MV(V_),F,STEEL(),0); V_,F=tube([(0,y,z+.018),(0,y-p[1]/2,z+.018),(0,y-p[1],z+.018)],.004,8); obj('c',MV(V_),F,STEEL(),0); V_,F=lathe([(.02,-.015),(.1,-.015),(.105,0),(.1,.015),(.02,.015)],40); V_=V_@rot([1,0,0],90).T+v3(0,y-p[1]-.1,z+.018); obj('pl',MV(V_),F,IRON(),0)
        elif k=='rope':
            a,b=Q['grip_r'],Q['grip_l']; hr,hl=Q['handR_r'][0],Q['handR_l'][0]; a2,b2=a+hr*.13,b+hl*.13
            for q,h in ((a,hr),(b,hl)): V_,F=tube([q-h*.05,q+h*.05,q+h*.13],.013); obj('hn',MV(V_),F,mat('hnd',.75,.5),0)
            t=np.linspace(0,1,50); mid=(a2+b2)/2; W=(b2-a2)
            if p[1]=='side': C=[a2+(b2-a2)*u+v3(.62*np.sin(np.pi*u)+.0,-.98*np.sin(np.pi*u),.1*np.sin(np.pi*u)) for u in t]
            elif p[1]=='cross': C=[a2+W*u+v3(np.sin(2*np.pi*u)*-.42*0+ (-.62*np.sin(np.pi*u)**.8*np.cos(np.pi*u)*(1)),-(mid[1]-.012)*np.sin(np.pi*u)**.75,.06*np.sin(np.pi*u)) for u in t]
            else: C=[a2+W*u+v3(-.16*np.sin(2*np.pi*u),-(mid[1]-.012)*np.sin(np.pi*u)**.62,-.08*np.sin(np.pi*u)) for u in t]
            V_,F=tube(C,.0065,10); obj('rp',MV(V_),F,mat('rope',.8,.5),0)
    return out,Q,MV
def bev(o,w=.012): m=o.modifiers.new('b','BEVEL'); m.width=w; m.segments=3; return o
def lights(x0,x1,k=1):
    w=(x1-x0); cx_=(x0+x1)/2
    light('AREA',(cx_-w*.5-1.2,3.1,2.6),2.2,300*k,(cx_,.95,0)); light('AREA',(cx_+w*.5+1.5,2.4,-1.9),1.5,330*k,(cx_,1.05,0)); light('AREA',(cx_-w*.5-1.6,1.7,-1.9),1.3,250*k,(cx_,.95,0)); light('AREA',(cx_,.7,4.5),3.,70*k,(cx_,.8,0))
def floor():
    m=bpy.data.materials.new('fl'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.004,.004,.004,1); b.inputs['Roughness'].default_value=.36; V_,F=box(-20,20,-.02,0,-20,20); obj('floor',V_,F,m,0,False)
def movement(slug,path,res=(960,720),samples=40):
    m=M[slug]; sc=reset(samples,res); MATS.clear(); n=len(m['poses']); vw=m['view']; tall=m.get('tall',2.3 if any(p[0]=='bar' and p[1]>1.5 or p[0] in('lat','straps','post2') for d in m['poses'] for p in d.get('props',[])) else None); info=[]; x=0
    # width of each phase in the picture
    Y=euler(0,vw); spans=[]
    for d in m['poses']:
        R,X_,Jq=pose(d); pts=[v@Y.T for v in (skinit(q,R,X_) for q in parts if q['name'] in('skin','shirt','shoe'))]
        if 'rope' in str(d.get('props')): pts.append(v3(.75,1,0)[None]*[[1],[-1]]@Y.T)
        for p in d.get('props',[]):
            if p[0]=='kb': pts+= [np.array([Jq['grip_'+s]+v3(0,-.12,0) for s in('lr' if p[1]=='both' else p[1])])@Y.T+q for q in(v3(.24,0,0),v3(-.24,0,0),v3(0,-.1,0),v3(0,.24,0))]
            if p[0]=='bar': pts.append(np.array([[.76,p[1],0],[-.76,p[1],0]])@Y.T)
            if p[0]=='bench': pts.append(np.array([[0,.3,p[2]-.2],[0,.3,p[2]+.2]])@Y.T)
        a=np.concatenate(pts); spans.append((a[:,0].min(),a[:,0].max(),a[:,1].max()))
    gap=.1; X0=0; outs=[]
    for i,d in enumerate(m['poses']):
        a,b,_=spans[i]; off=(X0-a,0,0); o,Q,MV=draw(d,off,vw,f'p{i}'); outs.append((o,Q,MV)); X0+=b-a+gap
    W=X0-gap; Htop=max(s[2] for s in spans); H=max(tall or 0,Htop+.06,1.1); lights(0,W); floor()
    asp=res[0]/res[1]; sc_w=max(W+.16,(H+.12)*asp); cy=sc_w/asp/2-.1
    camera((W/2,cy+1.1,14),(W/2,cy,0),50,ortho=sc_w); render(path)
    prj=lambda P: [round(float((P[0]-W/2)/sc_w+.5),4),round(float(.5-((P[1]-cy)*np.cos(np.arctan2(1.1,14))-P[2]*np.sin(np.arctan2(1.1,14)))/sc_w*asp),4)]
    return [dict(bell=prj(o['bell']) if 'bell' in o else None,an=prj(MV((Q['an_l']+Q['an_r'])/2)),hip=prj(MV(Q['pelvis'])),kn=prj(MV((Q['kn_l']+Q['kn_r'])/2))) for o,Q,MV in outs]
