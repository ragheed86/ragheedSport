import os; HERE=os.path.dirname(os.path.abspath(__file__))
exec(open(HERE+'/draw.py').read())
sc=reset(160,(1100,1300)); MV=lambda v:v
def big(V_,F,sub=3):
    o=obj('h',V_,F,mat('cast',.06,.36,.3,bump=.0),sub)
    for nm,sz,st in (('a',.02,.0016),('b',.0022,.0007)):
        t=bpy.data.textures.new(nm,'CLOUDS'); t.noise_scale=sz; t.noise_depth=3; d=o.modifiers.new(nm,'DISPLACE'); d.texture=t; d.strength=st; d.texture_coords='LOCAL'
    return o
(b,f),(h,g)=bellmesh(); bn=lathe([(max(.003,.098*np.sin(t)),-.158+.098*np.cos(t)) for t in np.linspace(.02,2.62,30)][::-1],64)
big(*bn,3); big(h,g,3)
# raised badge

light('AREA',(-.7,.75,.5),1.1,34,(0,-.12,0)); light('AREA',(.75,.6,-.35),.8,40,(0,-.08,0)); light('AREA',(-.9,-.1,-.3),.7,16,(0,-.12,0)); light('AREA',(.15,.25,1.3),1.1,5,(0,-.15,0))
camera((-.34,.13,1.05),(0,-.118,0),118); sc.render.film_transparent=True; render(HERE+'/hero.png')
