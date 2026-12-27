import os; HERE=os.path.dirname(os.path.abspath(__file__))
import bpy, numpy as np, math
exec(open(HERE+'/body.py').read())
def reset(samples=48,res=(800,800)):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.device='CPU'; sc.cycles.max_bounces=5
    sc.render.resolution_x,sc.render.resolution_y=res; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - High Contrast'; sc.render.image_settings.file_format='PNG'
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.0,.0,.0,1); return sc
Z=lambda p: (p[0],-p[2],p[1]) # y-up to z-up
MATS={}
def mat(name,col,rough=.6,metal=0,bump=0,scale=60,detail=8,coat=0,sub=0,sheen=0):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(*[col]*3,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if sub: b.inputs['Subsurface Weight'].default_value=sub; b.inputs['Subsurface Radius'].default_value=(.02,.015,.01)
    if sheen: b.inputs['Sheen Weight'].default_value=sheen
    if bump:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=detail; u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.004; c=n.new('ShaderNodeTexCoord')
        m.node_tree.links.new(c.outputs['Object'],t.inputs['Vector']); m.node_tree.links.new(t.outputs['Fac'],u.inputs['Height']); m.node_tree.links.new(u.outputs['Normal'],b.inputs['Normal'])
    if name in('shirt','shorts'):
        N=lambda t: n.new('ShaderNode'+t); tc=N('TexCoord'); mp=N('Mapping'); mp.inputs['Scale'].default_value=(5,5,2.2) if name=='shorts' else (3.4,3.4,5); w=N('TexNoise'); w.inputs['Scale'].default_value=2.1; w.inputs['Detail'].default_value=2.5; w.inputs['Distortion'].default_value=1.6; k=N('Bump'); k.inputs['Strength'].default_value=.75; k.inputs['Distance'].default_value=.035; L=m.node_tree.links.new; L(tc.outputs['Object'],mp.inputs['Vector']); L(mp.outputs[0],w.inputs['Vector']); L(w.outputs['Fac'],k.inputs['Height']); L(u.outputs['Normal'],k.inputs['Normal']); L(k.outputs['Normal'],b.inputs['Normal'])
    return m
def obj(name,V,F,m,sub=1,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([Z(v) for v in V],[],F); me.update(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(m)
    if smooth: me.shade_smooth()
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    return o
SKIN=dict(shirt=(.03,.8),shorts=(.017,.75),shoe=(.045,.5),sock=(.02,.9),skin=(.3,.42),hair=(.008,.6),eye=(.25,.1))
def person(p,off=(0,0,0),yaw=0,sfx=''):
    R,X,J=pose(p); Y=euler(0,yaw); off=np.array(off,float); mv=lambda v: v@Y.T+off
    for k,q in enumerate(parts):
        n=q['name']; c,r=SKIN[n]; v=skinit(q,R,X)
        if n=='shoe': # flat rubber sole under each foot
            for g in (1,-1):
                a=J['an_'+('l' if g>0 else 'r')]; w=v[(np.linalg.norm(v-a,axis=1)<.24)&((v-J['an_'+('r' if g>0 else 'l')])**2).sum(1).__gt__(((v-a)**2).sum(1))]; Rf=R[I['foot_'+('l' if g>0 else 'r')]]; q0=(w-a)@Rf; lo=q0[:,1].min(); r0=q0[q0[:,1]<lo+.035][:,[0,2]]; c0=r0.mean(0); an=np.linspace(0,2*np.pi,28,endpoint=False); ds=np.stack([np.cos(an),np.sin(an)],1); rim=c0+ds*((r0-c0)@ds.T).max(0)[:,None]*.93; ring=[np.c_[rim[:,0],np.full(28,h),rim[:,1]]@Rf.T+a for h in (lo+.012,lo-.012)]; f=[[i,(i+1)%28,28+(i+1)%28,28+i] for i in range(28)]+[list(range(28))[::-1],list(range(28,56))]; so=obj('sole'+sfx+str(g),mv(np.concatenate(ring)),f,mat('sole',.55,.6),0,False)
        m=mat(n,c,r,bump={'skin':.12,'shirt':.25,'shorts':.25,'hair':1.}.get(n,0),scale={'skin':300,'hair':110}.get(n,38),sub=.08 if n=='skin' else 0,sheen=.25 if n in('shirt','shorts') else 0)
        o=obj(n+sfx+str(k),mv(v),q['F'],m,2 if n in('hair',) else 1)
        if n in ('shirt','shorts','shoe'):
            t=o.modifiers.new('t','SOLIDIFY'); t.thickness=.006; t.offset=1
        if n=='hair':
            tx=bpy.data.textures.new('hn','CLOUDS'); tx.noise_scale=.012; tx.noise_depth=2; d=o.modifiers.new('d','DISPLACE'); d.texture=tx; d.strength=.014; d.mid_level=.4; d.texture_coords='LOCAL'
        if n=='skin' and 'paint' in q:
            me=o.data; at=me.attributes.new('paint','FLOAT','POINT'); at.data.foreach_set('value',q['paint'].astype(np.float32)); nt=m.node_tree
            if not nt.nodes.get('pa'):
                a=nt.nodes.new('ShaderNodeAttribute'); a.name='pa'; a.attribute_name='paint'; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(c,c,c,1); mx.inputs[7].default_value=(.02,.02,.02,1); nt.links.new(a.outputs['Fac'],mx.inputs[0]); nt.links.new(mx.outputs[2],nt.nodes['Principled BSDF'].inputs['Base Color'])
    return {k:(v if isinstance(v,tuple) else mv(v)) for k,v in J.items()},Y
def light(kind,loc,size,power,at=(0,.9,0)):
    l=bpy.data.lights.new('l',kind); l.energy=power
    if kind=='AREA': l.size=size
    o=bpy.data.objects.new('l',l); o.location=Z(loc); bpy.context.scene.collection.objects.link(o); d=__import__('mathutils').Vector(Z(at))-o.location; o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); return o
def camera(loc,at,lens=70,ortho=None,shift=(0,0)):
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); o.location=Z(loc); d=__import__('mathutils').Vector(Z(at))-o.location; o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera=o
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    c.shift_x,c.shift_y=shift; return o
def render(path): bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True)
