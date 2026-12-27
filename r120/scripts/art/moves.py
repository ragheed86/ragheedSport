# every movement of the library as two or three key positions. y up, z forward, x = the athlete's left
v3=lambda *a: np.array(a,float)
SHO=(head[I['upperarm_l']]-head[I['pelvis']]); SPL=head[I['spine_03']]-head[I['pelvis']]
def st(h=.948,z=0,lean=0,chest=None,hd=None,yaw=0,roll=0,x=0,w=.14,toe=12,fl=(0,0),fr=(0,0),kout=None,**k):
    hip=euler(lean,yaw,0); ch=euler(lean if chest is None else chest,yaw,roll); hd=(chest if chest is not None else lean)*.5 if hd is None else hd
    d=dict(root=v3(x,h,z),hip=hip,chest=ch,head=euler(hd,yaw*.5,roll*.6),rack={},lean=lean)
    for s,g,f in (('l',1,fl),('r',-1,fr)):
        t=np.radians(toe); up=f[0]; o=v3(np.sin(t)*g,0,np.cos(t)); pit=np.radians(min(62,up*230)); td=o*np.cos(pit)+v3(0,-np.sin(pit),0); so=v3(0,-np.cos(pit),0)-o*np.sin(pit)
        d['leg_'+s]=dict(to=[g*(f[2] if len(f)>2 else w)+x*(1 if h>.3 else 0),ANKLE+up,f[1]],pole=(o if kout is None else v3(np.sin(np.radians(kout))*g,0,np.cos(np.radians(kout)))),toe=td,sole=so,ball=np.degrees(pit) if up>0 else 0)
        d['arm_'+s]=None
    for s in 'lr': arm_(d,s,4,.51,.27)
    d.update(k); return d
def sh(d,s):
    g=1 if s=='l' else -1; return d['root']+d['hip']@(SPL*.5)+d['chest']@(SPL*.5+v3(SHO[0]*g,SHO[1]-SPL[1],SHO[2]))
def arm_(d,s,a,r,x,pole=None,palm=None,dirv=None):
    """angle from hanging straight down (forward is positive), reach, and distance of the hand from the middle"""
    g=1 if s=='l' else -1; S0=sh(d,s); w=np.radians(a); d['arm_'+s]=dict(to=v3(d['root'][0]+x*g,S0[1]-np.cos(w)*r,S0[2]+np.sin(w)*r),pole=v3(.35*g,-.3,-1) if pole is None else v3(*pole)*v3(g,1,1),palm=v3(-g,0,0) if palm is None else v3(*palm)*v3(g,1,1))
    if dirv is not None: d['arm_'+s]['dir']=v3(*dirv)*v3(g,1,1)
def at(d,s,p,pole,palm,dirv=None,grip=1.):
    g=1 if s=='l' else -1; m=v3(g,1,1); d['arm_'+s]=dict(to=v3(*p)*m,pole=v3(*pole)*m,palm=v3(*palm)*m,grip=grip)
    if dirv is not None: d['arm_'+s]['dir']=v3(*dirv)*m
def both(d,*a,**k): arm_(d,'l',*a,**k); arm_(d,'r',*a,**k); return d
KB=lambda how,style='hang',size=1: ('kb',how,style,size)
def mv(d,*props): d['props']=list(props); return d
def two(d,a,r,x=.035): return both(d,a,r,x,pole=(.8,-.4,-.7),palm=(0,-np.sin(np.radians(a)),-np.cos(np.radians(a))) if a<120 else (0,0,1))
HOLD=dict(h=1)
def goblet(d,a=46,r=.27): both(d,a,r,.065,pole=(.25,-1,-.1),palm=(-1,0,.1),dirv=(-.12,1,.1)); d['props']=[('kb','both','horns',1)]; return d
def rackarm(d,s): g=1; arm_(d,s,38,.17,.17,pole=(.25,-1,.15),palm=(-.75,0,-.65),dirv=(-.28,.9,.2)); d['rack'][s]='rack'; return d
def over(d,s,x=.2): S0=sh(d,s); g=1 if s=='l' else -1; at(d,s,(S0[0]*g+(x-.2),S0[1]+.5,S0[2]-.0),(1,0,.1),(-.2,0,1),(0,1,-.0)); d['rack'][s]='over'; return d
hinge=lambda **k: st(**{**dict(h=.86,z=-.27,lean=60,chest=62,hd=34),**k})
squat=lambda **k: st(**{**dict(h=.47,z=-.2,lean=30,chest=16,hd=2,w=.19,toe=26),**k})
split=lambda f='l',**k: st(**{**dict(h=.56,z=-.42 if 1 else 0,lean=2,fl=(0,0,.1) if f=='l' else (.1,-.86,.1),fr=(.1,-.86,.1) if f=='l' else (0,0,.1),kout=2),**k})
def lying(y,arms,knees=True,pitch=-90,bench=0,**k):
    c=euler(pitch); d=dict(root=v3(0,y,0),hip=c,chest=c,head=euler(pitch+6),rack={},lean=pitch,props=[])
    for s,g in (('l',1),('r',-1)): d['leg_'+s]=dict(to=[g*.17,ANKLE,.46],pole=v3(g*.05,1,.2),toe=[g*.12,0,1]); d['arm_'+s]=None
    arms(d); d.update(k); return d
def presses(top,sides='lr',x=.2):
    def f(d):
        for s in 'lr':
            g=1 if s=='l' else -1; S0=sh(d,s); X0=S0[0]*g
            if s not in sides: at(d,s,(.52,ANKLE-.02 if d['root'][1]<.3 else S0[1]-.1,S0[2]+.25),(.3,.2,-1),(0,-1,0),grip=.2); continue
            if top: at(d,s,(X0-.02,S0[1]+.5,S0[2]+.03),(1,0,.4),(0,0,1),(0,1,0)); 
            else: at(d,s,(X0+.12,S0[1]+.12,S0[2]+.13),(.8,-.7,.4),(0,0,1),(0,1,0))
            d['rack'][s]='over'
        d['props']=[KB(s,'over',.92) for s in sides]
    return f
def plank(h1=.5,elbow=0,dz=0,w=.2,ang=None,hand=.03,feet=-1.28):
    # hands under the shoulders at the origin
    p=78 if ang is None else ang; c=euler(p); d=dict(hip=c,chest=c,head=euler(p-14),rack={},lean=p,props=[]); d['root']=v3(0,0,0); s0=sh(d,'l'); d['root']=v3(0,h1+hand-s0[1],-s0[2]+dz)
    for s in 'lr': at(d,s,(w,hand+.05,0),(1,.2,-1),(0,-1,0),(.05,0,1),grip=.12)
    for s,g in (('l',1),('r',-1)): d['leg_'+s]=dict(to=[g*.1,ANKLE+.05,feet],pole=v3(0,-1,.3),toe=v3(g*.03,-.86,.5),sole=v3(0,-.5,-.86),ball=58)
    return d
BAR=2.12
def hang(pull=0,w=.24,palm=1,legs=(0,0,0,0),lean=0,shrug=None,y=None,neutral=False,bar=BAR,z=None,yaw=0):
    """pull 0 hanging, 1 chin over the bar; legs = hip angle, knee angle left and right"""
    c=euler(lean); d=dict(hip=c,chest=c,head=euler(-12 if pull else 0),rack={},lean=lean,props=[]); d['root']=v3(0,0,0)
    lo=bar-.51-(SHO[1])-.04; hi=bar-.10-SHO[1]; d['root']=v3(0,lo+(hi-lo)*pull if y is None else y,(-.10*pull if z is None else z))
    for s in 'lr':
        pa=(-1,0,0) if neutral else (0,0,palm); at(d,s,(w,bar-.075,0),((.7,-1,.5) if palm<0 else (1.,-.7,.05)),pa,(0,1,.0)); 
        if shrug is not None: d['arm_'+s]['shrug']=shrug
    for s,g,hh,kk in (('l',1,legs[0],legs[1]),('r',-1,legs[2],legs[3])):
        H0=d['root']+v3(.105*g,-.006,0); a,b=np.radians(hh),np.radians(hh-kk); kn=H0+v3(0,-np.cos(a),np.sin(a))*.42; an=kn+v3(0,-np.cos(b),np.sin(b))*.43
        d['leg_'+s]=dict(to=an,pole=v3(0,np.sin(a)+.05,np.cos(a)+.3),toe=v3(0,np.sin(b)-.55*np.cos(b),np.cos(b)+.55*np.sin(b)),sole=v3(0,-np.cos(b),np.sin(b)))
    d['props'].append(('bar',bar)); return d
def add(d,*p): d['props']+=list(p); return d
def rope_(d,phase,lift=.0,**k):
    for s in 'lr': arm_(d,s,30,.40,.34,pole=(.3,-.4,-1),palm=(0,0,1),dirv=(.75,-.45,.5))
    d['props']=[('rope',phase)]; 
    if lift: 
        d['root']=d['root']+v3(0,lift,0)
        for s in 'lr': d['leg_'+s]['to']=np.array(d['leg_'+s]['to'],float)+v3(0,lift,0); d['arm_'+s]['to']=d['arm_'+s]['to']+v3(0,lift,0); d['leg_'+s].update(toe=v3(0,-.7,.75),sole=v3(0,-.75,-.7))
    return d
def swing(a,h,z,lean,ch): d=st(h=h,z=z,lean=lean,chest=ch,hd=ch*.45,w=.2,toe=16); two(d,a,.505); d['props']=[KB('both','arm')]; return d
def one(d,s,a,r,x,style='hang',**k): arm_(d,s,a,r,x,**k); d.setdefault('props',[]).append(KB(s,style)); return d
def free(d,s): arm_(d,s,-14,.46,.36); return d
def ow(d,s,style): d.setdefault('props',[]).append(KB(s,style)); return d
def seat(y=.5,z=-.0,**k): # sitting with the shins vertical
    return st(**{**dict(h=y+.09,z=-.42,lean=0,chest=0,hd=0,w=.2,toe=14),**k})
def walk(f='l'): return st(h=.925,z=0,lean=2,chest=3,fl=(0,.26) if f=='l' else (.09,-.32),fr=(.09,-.32) if f=='l' else (0,.26),kout=4,toe=5)
M={}
S_,TQ,FR,DI=90,52,0,38 # looking angles: side, three quarters, front, diagonal
def reg(slug,view,*poses,**k): M[slug]=dict(view=view,poses=list(poses),**k)
# squats
reg('kettlebell-goblet-squat',TQ,goblet(st(w=.18,toe=24)),goblet(squat()))
reg('goblet-squat-prying-hold',30,goblet(squat(h=.44,toe=36,w=.24),40,.3))
reg('prying-goblet-squat',20,goblet(squat(h=.44,toe=36,w=.24),40,.3),goblet(squat(h=.44,toe=44,w=.27,kout=54),40,.3))
def rk2(d): rackarm(d,'l'); rackarm(d,'r'); d['props']=[KB('l','rack',.9),KB('r','rack',.9)]; return d
def ov2(d): over(d,'l'); over(d,'r'); d['props']=[KB('l','over',.9),KB('r','over',.9)]; return d
def rk1(d): rackarm(d,'r'); d['props']=[KB('r','rack')]; return d
def ov1(d,x=.2): over(d,'r',x); d['props']=[KB('r','over')]; return d
reg('kettlebell-thruster',TQ,rk2(squat(h=.5)),ov2(st(w=.18,toe=20)))
# hinges
reg('kettlebell-romanian-deadlift',S_,mv(two(st(),17,.5,.04),KB('both')),mv(two(hinge(),-2,.505,.04),KB('both')))
reg('kettlebell-sumo-deadlift',TQ,mv(two(st(h=.9,w=.33,toe=36),17,.5,.04),KB('both')),mv(two(st(h=.6,z=-.2,lean=46,chest=44,hd=16,w=.33,toe=38),-3,.505,.04),KB('both')))
reg('kettlebell-swing',S_,swing(-34,.8,-.26,64,62),swing(28,.9,-.08,20,18),swing(84,.948,0,0,-2),arc=True)
reg('kettlebell-spinal-jefferson-curl',S_,add(mv(two(st(h=1.3),17,.5,.04),KB('both')),('box',.34)),add(mv(two(st(h=1.29,z=-.1,lean=58,chest=118,hd=150),0,.505,.04),KB('both')),('box',.34)),lift=.35)
def sl(d): return d
reg('single-leg-kettlebell-romanian-deadlift-deficit',S_,add(one(st(h=1.09),'r',5,.5,.2),('box',.15)),add(one(st(h=1.05,z=-.16,lean=68,chest=70,hd=42,fr=(.62,-.86,.1),kout=2),'r',0,.505,.14),('box',.15)),lift=.15)
# presses
reg('single-arm-kettlebell-military-press-to-side',FR+18,rk1(st()),ov1(st()))
reg('kettlebell-push-press',TQ,rk1(st(h=.85,lean=2,z=-.03)),ov1(st()))
reg('two-arm-kettlebell-military-press',FR+18,rk2(st()),ov2(st()))
reg('kettlebell-seated-overhead-press',TQ,add(rk2(seat()),('bench',.5,-.42)),add(ov2(seat()),('bench',.5,-.42)))
hang2=lambda d,a,r,x: mv(both(d,a,r,x),KB('l','hang',.9),KB('r','hang',.9))
reg('double-kettlebell-clean-and-press',TQ,hang2(hinge(w=.24),-14,.5,.12),rk2(st(w=.2)),ov2(st(w=.2)))
reg('kettlebell-clean',TQ,one(free(hinge(w=.2),'l'),'r',-24,.5,.04,palm=(0,0,-1)),rk1(st(w=.18)))
reg('kettlebell-clean-and-press',TQ,one(free(hinge(w=.2),'l'),'r',-24,.5,.04,palm=(0,0,-1)),rk1(st(w=.18)),ov1(st(w=.18)))
reg('kettlebell-snatch',S_-10,one(free(hinge(w=.2),'l'),'r',-28,.5,.04,palm=(0,0,-1)),one(free(st(h=.93,lean=6,w=.2),'l'),'r',62,.44,.12,'arm'),ov1(st(w=.18)))
# curls and raises
def horn(d,a,r): both(d,a,r,.065,pole=(.2,-1,-.35),palm=(-1,0,.1)); d['props']=[('kb','both','horns',1)]; return d
reg('kettlebell-goblet-curl',TQ,mv(two(st(),17,.5,.05),KB('both')),goblet(st(),58,.22))
def curl2(d,up):
    for s in 'lr': arm_(d,s,*((52,.24,.2) if up else (4,.5,.24)),pole=(.1,-1,-.3),palm=(0,0,-1) if up else (0,0,1))
    d['props']=[KB('l','hang',.85),KB('r','hang',.85)]; return d
reg('kettlebell-curl',TQ,curl2(st(),0),curl2(st(),1))
reg('kettlebell-front-raise',S_-15,mv(two(st(),17,.5,.05),KB('both')),mv(two(st(),86,.505,.05),KB('both')))
reg('kettlebell-shrug',25,hang2(st(),4,.505,.27),dict(hang2(st(),4,.47,.27),sh=1))
for s in 'lr': M['kettlebell-shrug']['poses'][1]['arm_'+s]['shrug']=20
def heel(d,k=.075):
    d['root']=d['root']+v3(0,k,0)
    for s in 'lr': L=d['leg_'+s]; L['to']=np.array(L['to'],float)+v3(0,k,.03); p=np.radians(34); o=L['toe']; L['toe']=o*np.cos(p)+v3(0,-np.sin(p),0); L['sole']=v3(0,-np.cos(p),0)-o*np.sin(p); L['ball']=32
    return d
reg('kettlebell-calf-raise',S_-15,hang2(st(),4,.505,.27),hang2(heel(st()),4,.505,.27))
def halo(d,k):
    for s in 'lr': S0=sh(d,s); at(d,s,((.06,1.70,.16) if k==0 else (.07,1.72,-.13)),(1,.3,.35),(-1,0,0),(-.1,.9,0)if k==0 else (-.1,.5,-.8))
    d['props']=[('kb','both','horns' if k==0 else 'hang',.85)]; return d
reg('kettlebell-halo',TQ,halo(st(),0),halo(st(),1))
# rows
reg('kettlebell-row',S_-8,hang2(hinge(),2,.5,.2),mv(both(hinge(),-34,.27,.23,pole=(.3,.6,-1)),KB('l','down',.9),KB('r','down',.9)))
def grow(d,up): arm_(d,'l',2,.505,.14); arm_(d,'r',*((-34,.27,.2) if up else (2,.505,.14)),pole=(.3,.6,-1)); d['props']=[KB('l','down',.9),KB('r','down',.9)]; return d
reg('kettlebell-gorilla-row',TQ,grow(hinge(h=.74,w=.3,toe=24,lean=70,chest=74),0),grow(hinge(h=.74,w=.3,toe=24,lean=70,chest=74),1))
def brow(up):
    d=hinge(h=.84,z=-.2,lean=72,chest=76,fl=(0,.0,.1),fr=(0,-.3,.16)); S0=sh(d,'l'); at(d,'l',(.2,.5,S0[2]+.02),(.6,.2,-1),(0,-1,0),(0,0,1),grip=.15); arm_(d,'r',*((-32,.27,.2) if up else (2,.505,.17)),pole=(.3,.6,-1)); d['props']=[KB('r','down'),('bench',.44,.55)]; return d
reg('kettlebell-row-single',-70,brow(0),brow(1))
def trow(up):
    d=st(h=.8,z=-.3,lean=54,chest=58,hd=30,fl=(0,.12,.12),fr=(.1,-.72,.14),kout=4); at(d,'l',(.13,.66,.16),(1,.2,-.4),(0,-1,0),(-.8,0,.5),grip=.4); arm_(d,'r',*((-32,.27,.2) if up else (4,.505,.17)),pole=(.3,.6,-1)); d['props']=[KB('r','down')]; return d
reg('kettlebell-single-arm-row',-65,trow(0),trow(1))
def ren(up):
    d=plank(.5,hand=.24,w=.19,feet=-1.22,ang=72)
    for s in 'lr': at(d,s,(.19,.29,0),(1,.2,-1),(-1,0,0),(0,-1,0))
    if up: at(d,'r',(.2,.52,-.16),(.3,1,-.8),(-1,0,0),(0,-1,0))
    d['props']=[KB('l','floor'),KB('r','down' if up else 'floor')]; return d
reg('kettlebell-renegade-rows',-60,ren(0),ren(1))
# lunges
reg('kettlebell-reverse-lunge',S_-15,goblet(st(w=.1,toe=4)),goblet(split('l')))
reg('kettlebell-walking-lunges',S_-15,hang2(split('l'),3,.505,.26),hang2(walk('r'),3,.505,.26))
reg('kettlebell-alternating-curtsy-lunge',18,goblet(st()),goblet(st(h=.62,z=-.16,lean=12,chest=8,fl=(0,0,.12),fr=(.1,-.52,-.26),toe=14,kout=14)))
def bul(h):
    d=st(h=h,z=-.36,lean=8,chest=8,fl=(0,0,.11),fr=(.4,-.98,.1),kout=2); arm_(d,'r',2,.505,.26); at(d,'l',(.42,h+.52,.0),(.6,-1,-.4),(-1,0,0),(0,.3,1)); d['leg_r'].update(toe=v3(0,-.35,-.95),sole=v3(0,.95,-.35),ball=0); d['props']=[KB('r'),('bench',.42,-1.05,.3),('post',.46,.1)]; return d
reg('kettlebell-assisted-bulgarian-split-squat',-62,bul(.86),bul(.55))
# floor
reg('kettlebell-floor-press',62,lying(.12,presses(0)),lying(.12,presses(1)))
reg('kettlebell-bench-press',62,add(lying(.56,presses(0)),('bench',.44,-.38,1.2)),add(lying(.56,presses(1)),('bench',.44,-.38,1.2)))
reg('kettlebell-incline-bench-press',66,add(lying(.56,presses(0),pitch=-45),('incline',.44)),add(lying(.56,presses(1),pitch=-45),('incline',.44)))
def thrust(up):
    c=euler(-88 if up else -52); d=dict(root=v3(0,.47 if up else .23,0 if up else -.02),hip=c,chest=euler(-78 if up else -48),head=euler(-50 if up else -20),rack={},props=[])
    for s,g in (('l',1),('r',-1)): d['leg_'+s]=dict(to=[g*.18,ANKLE,.44],pole=v3(g*.1,1,.3),toe=[g*.2,0,1]); r0=d['root']; f=(.1,r0[1]+.19,r0[2]+.02) if up else (.1,r0[1]+.2,r0[2]+.12); at(d,s,f,(1,.1,-.6),(-1,-.3,0),(-.3,-.2,1),grip=.8)
    d['props']=[('kb','both','lap',1),('bench',.40,-.62,.35)]; return d
reg('kettlebell-hip-thrust',S_-12,thrust(0),thrust(1))
def plyo(k):
    d=plank(.5 if k!=0 else .27,w=.2,hand=.0 if k==0 else .06,ang=80 if k==0 else 74); at(d,'r',(.2,.29 if k!=1 else .32,0),(1,.2,-1),(0,-1,0),(.05,0,1),grip=.3); d['props']=[('kbf',(-.2,0,0))]
    if k==0: at(d,'l',(.22,.05,0),(1,.4,-1),(0,-1,0),(.05,0,1),grip=.1)
    else: at(d,'l',(.24,.2,.02),(1,.2,-1),(0,-1,0),(.05,0,1),grip=.1)
    return d
reg('plyometric-kettlebell-push-up',50,plyo(0),plyo(2))
def tgu(k):
    if k==0:
        d=lying(.12,presses(1,'r')); d['leg_l']=dict(to=[.3,.09,.84],pole=v3(0,1,0),toe=[.2,1,.2],sole=v3(0,0,1)); return d
    if k==1:
        c=euler(-52,12); d=dict(root=v3(0,.13,0),hip=euler(-46),chest=euler(-34,14,-14),head=euler(-20,0,-10),rack={},props=[]); d['leg_l']=dict(to=[.28,.09,.84],pole=v3(0,1,0),toe=[.2,1,.2],sole=v3(0,0,1)); d['leg_r']=dict(to=[-.2,ANKLE,.42],pole=v3(-.1,1,.2),toe=[-.15,0,1]); over(d,'r'); at(d,'l',(.42,.07,-.38),(.4,.2,-1),(0,-1,0),(.8,0,-.4),grip=.15); d['props']=[KB('r','over')]; return d
    if k==2:
        d=split('r',h=.52,z=-.36); over(d,'r'); free(d,'l'); d['props']=[KB('r','over')]; return d
    d=ov1(st()); return d
def tguf():
    d=tgu(1); at(d,'l',(.36,.05,-.12),(.1,-.2,-1),(0,-1,0),(.3,0,1),grip=.15); d['chest']=euler(-46,16,-16); over(d,'r'); return d
reg('kettlebell-turkish-get-up',58,tgu(1),tgu(2),tgu(3)); reg('turkish-get-up',58,tgu(0),tguf(),tgu(2))
def wind(k):
    d=st(h=.92,w=.26,toe=20) if not k else st(h=.84,z=-.12,x=-.1,lean=14,chest=16,hd=0,w=.28,toe=26,roll=66)
    if k: d['hip']=euler(12,0,34); d['head']=euler(0,-60,40); S0=sh(d,'r'); at(d,'r',(-S0[0],S0[1]+.51,S0[2]),(1,0,.2),(-.2,0,1),(0,1,0)); d['rack']['r']='over'; at(d,'l',(.27,.24,.06),(1,.2,-.3),(-1,0,-.2),(0,-1,0),grip=.2); d['props']=[KB('r','over')]
    else: ov1(d); 
    return d
reg('kettlebell-windmill',4,wind(0),wind(1))
reg('kettlebell-farmers-carry',58,hang2(walk('l'),3,.505,.26),hang2(walk('r'),3,.505,.26))
reg('kettlebell-suitcase-carry',58,one(walk('l'),'r',3,.505,.26),one(walk('r'),'r',3,.505,.26))
# bar
B0=(4,6,4,6); BK=(8,70,8,70)
reg('dead-hang',22,hang(0,legs=B0)); reg('active-hang',22,hang(0,legs=B0,shrug=30),hang(.06,legs=B0,shrug=8)); reg('scapular-pull-up',150,hang(0,legs=B0,shrug=30),hang(.09,legs=B0,shrug=2))
reg('pull-ups',160,hang(0,w=.3,legs=BK),hang(1,w=.3,legs=BK)); reg('chin-ups',28,hang(0,w=.17,palm=-1,legs=BK),hang(1,w=.17,palm=-1,legs=BK)); reg('wide-grip-pull-up',165,hang(0,w=.46,legs=BK),hang(.86,w=.46,legs=BK))
reg('neutral-grip-pull-up',40,add(hang(0,w=.24,neutral=True,legs=BK),('ngrip',.24)),add(hang(1,w=.24,neutral=True,legs=BK),('ngrip',.24)))
reg('pull-up-top-hold',28,hang(1,w=.28,legs=BK)); reg('pull-up-negative',28,hang(1,w=.28,legs=BK),hang(.5,w=.28,legs=BK),hang(0,w=.28,legs=BK),down=True)
reg('hanging-knee-raises',62,hang(0,legs=B0),hang(0,legs=(96,105,96,105))); reg('hanging-leg-raise',70,hang(0,legs=B0),hang(0,legs=(88,6,88,6)))
reg('l-sit-pull-up',70,hang(0,legs=(86,4,86,4)),hang(1,legs=(86,4,86,4)))
def ttb():
    d=hang(0,legs=(150,8,150,8),lean=-42,y=1.13,z=.36); return d
reg('toes-to-bar',75,hang(0,legs=B0),ttb())
def mu(k):
    if k==0: return hang(0,w=.28,legs=B0)
    if k==1: return hang(1,w=.28,legs=BK)
    d=hang(0,w=.28,legs=(10,14,10,14)); d['root']=v3(0,BAR+.47-SHO[1],-.09); d['chest']=euler(6); d['head']=euler(4)
    for s in 'lr': at(d,s,(.28,BAR+.08,-.04),(.5,0,-1),(0,-.8,.6),(0,-.5,.8))
    return d
reg('muscle-up',62,mu(0),mu(1),mu(2),tall=2.95)
def tow(d): d['props']+= [('towel',.13)]; return d
def towh():
    d=hang(0,legs=B0,y=.62)
    for s in 'lr': at(d,s,(.1,BAR-.32,0),(1,-.7,.05),(-1,0,0),(0,1,0))
    return tow(d)
reg('towel-hang',24,towh())
def wgt(p): d=hang(p,w=.3,legs=BK); d['props']+=[('kbw',)]; return d
reg('weighted-pull-ups',32,wgt(0),wgt(1))
def foot(p): d=hang(p,w=.28,legs=(20,40,20,40)); b=.42; 
def foota(p):
    d=hang(p,w=.28,legs=B0); 
    for s,g in (('l',1),('r',-1)): d['leg_'+s]=dict(to=[g*.1,.44+ANKLE,.30],pole=v3(g*.1,.5,1),toe=[0,0,1])
    d['props']+=[('box',.44,.34)]; return d
reg('foot-assisted-pull-up',60,foota(.12),foota(1))
def banda(p):
    d=hang(p,w=.28,legs=(26,34,6,40)); d['props']+=[('band',)]; return d
reg('band-assisted-pull-up',32,banda(0),banda(1))
def macha(p):
    d=hang(p,w=.28,legs=(6,96,6,96)); y=d['root'][1]-.42-.06; d['props']+=[('pad',y,.0),('post2',)]; return d
reg('machine-assisted-pull-up',58,macha(0),macha(1))
def inv(p,susp=False,bar=1.0):
    a=-74 if not susp else -66; c=euler(a); d=dict(hip=c,chest=c,head=euler(a+10),rack={},props=[],root=v3(0,0,0)); s0=sh(d,'l'); dist=.5 if p==0 else .2; H=bar
    d['root']=v3(0,H-.05-dist-s0[1],-s0[2]+(0 if not p else -.04))
    for s,g in (('l',1),('r',-1)): at(d,s,(.24,H-.075,0),(1,-.6,.3) if not susp else (.4,-1,.2),(0,0,1) if not susp else (-1,0,0),(0,1,0)); L=.86; an=d['root']+c@v3(.09*g,-L,.0); d['leg_'+s]=dict(to=[an[0],max(.07,an[1]-.02),an[2]],pole=v3(0,1,.2),toe=v3(0,.9,.35),sole=v3(0,-.35,.9))
    d['props']=[('bar',H,'rack')] if not susp else [('straps',H)]; return d
reg('inverted-row',66,inv(0),inv(1)); reg('suspension-inverted-row',62,inv(0,True),inv(1,True))
def latp(p,w,neutral=False):
    d=seat(.46); d['root']=d['root']+v3(0,0,.0); c=euler(-8); d['chest']=c; S0=sh(d,'l'); y=S0[1]+(.48 if not p else .04); z=S0[2]+(.06 if not p else .16)
    for s in 'lr': at(d,s,(w,y-.07,z),(1,-.8,-.1),(-1,0,0) if neutral else (0,0,1),(0,1,0))
    d['props']=[('bench',.46,-.42),('lat',y,z,w,neutral),('roll',.72,-.2)]; return d
reg('wide-grip-lat-pulldown',28,latp(0,.42),latp(1,.42)); reg('neutral-grip-lat-pulldown',42,latp(0,.13,True),latp(1,.13,True))
def rgp(k):
    d=plank(.5 if k else .2,hand=0,w=.24,ang=52 if k else 56,feet=-1.05); up=.62
    for s in 'lr': at(d,s,(.24,up+.04,0),(.3,-.4,-1),(0,-.4,-.9) ,(0,.3,1)); 
    d['root']=d['root']+v3(0,up-.02,0); d['props']=[('bar',up+.02,'rack')]; return d
reg('reverse-grip-incline-push-up',72,rgp(0),rgp(1))
def pinch(): d=st(); free(d,'l'); arm_(d,'r',4,.505,.28); d['props']=[('plates','r')]; return d
reg('plate-pinch',30,pinch())
def wr(k):
    d=st(); both(d,80,.5,.17,palm=(0,-1,0),pole=(.8,-1,0)); d['props']=[('wroll',.95 if not k else .35)]; return d
reg('wrist-roller',48,wr(0),wr(1))
# rope
J=lambda l=.09,**k: rope_(st(**{**dict(h=.95,w=.07,toe=4),**k}),'under',l)
reg('rope-basic-bounce',30,J()); reg('jump-rope',62,J()); reg('rope-double-under',62,J(.2)); reg('rope-backward',-62,J(.1))
lf=lambda hh,k: dict(h=.95,w=.09,toe=4,kout=3,fl=(hh,k,.09))
reg('rope-alternate-foot',62,rope_(st(**lf(.2,-.18)),'under',.05)); reg('rope-running-step',72,rope_(st(**{**lf(.34,-.3),'lean':6}),'under',.05)); reg('rope-single-leg',34,rope_(st(**lf(.3,-.3)),'under',.07))
hk=st(h=.95,w=.09,toe=4,kout=3); hk['leg_l']=dict(to=[.1,.62,.3],pole=v3(0,.5,1),toe=v3(0,-.25,1),sole=v3(0,-1,-.25)); reg('rope-high-knees',62,rope_(hk,'under',.05))
bx=st(h=.94,w=.15,toe=8,x=-.05,roll=-3); bx['leg_l'].update(to=[.24,ANKLE+.04,.12]); reg('rope-boxer-step',14,rope_(bx,'under',.05))
cc=rope_(st(h=.95,w=.07,toe=4),'cross',.09)
for s in 'lr': at(cc,s,(-.2,1.12 if s=='l' else 1.08,.3 if s=='l' else .24),(.7,-.6,-.5),(0,0,-1),(-.9,-.3,.2))
reg('rope-criss-cross',12,cc)
ss=rope_(st(h=.94,w=.1,toe=6),'side',.0)
at(ss,'l',(.38,1.06,.26),(.5,-.6,-1),(-1,0,0),(.6,-.4,.6)); at(ss,'r',(-.24,1.10,.3),(.6,-.8,-.2),(1,0,0),(-.8,-.4,.3)); reg('rope-side-swing',10,ss)
fs=st(h=.95,w=.09,toe=4,kout=3); fs['leg_l']=dict(to=[.16,.5,.42],pole=v3(0,.4,1),toe=v3(0,.2,1),sole=v3(0,-1,.2)); fs=rope_(fs,'cross',.14)
for s in 'lr': at(fs,s,(-.2,1.18 if s=='l' else 1.14,.3 if s=='l' else .24),(.7,-.6,-.5),(0,0,-1),(-.9,-.3,.2))
reg('rope-freestyle',24,fs)
