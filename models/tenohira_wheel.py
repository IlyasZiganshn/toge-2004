"""Late-1990s 356 mm OEM three-spoke rim, a cover over an actual steel core.
Explicit panel intersections, compression at stitch holes, and broad horn-pad domes.
Centres stay compatible with authored fingertips, roll axis and both grip poses.
"""
import bpy,bmesh
from math import sin,cos,pi,exp,atan2
def build(E,wh):
    mat=E['make_mat'];mesh=E['add_mesh'];loft=E['loft_rings'];tube=E['sweep_tube']
    for o in list(wh.children_recursive):
        if o.type=='MESH':bpy.data.objects.remove(o,do_unlink=True)
    leather=mat('Wheel worn hide',(57,55,55),.53);grip=mat('Wheel side hide',(47,46,45),.65)
    urethane=mat('Wheel horn urethane',(55,55,54),.68);reveal=mat('Wheel graphite reveal',(25,26,25),.87);thread=mat('Wheel grey flax',(88,82,75),.91);satin=mat('Wheel spoke satin',(78,78,76),.46,.09)
    # Rim surface from centreline and a nonround 35×39 mm grip section; bulged
    # leather thumb tables on inside faces, gentle dish toward the driver.
    N=192;M=24
    def wrap(a):return atan2(sin(a),cos(a))
    def sample(a,b):
        c=cos(a);s=sin(a);cb=cos(b);sb=sin(b)
        shoulder=sum(exp(-(wrap(a-k)/.205)**2) for k in [.34,pi-.34]);dip=sum(exp(-(wrap(a-k)/.025)**2) for k in [.72,pi-.72,pi+.49,2*pi-.49])
        thick=.0168+.0015*abs(c)**3-.00075*dip+.0014*shoulder
        thumb=-.0054*shoulder*max(0,-cb)**2
        r=.178+thick*cb+thumb; return (r*c,(r-.0018)*s-.001,-.0038+.002*s+(.0185+.0013*abs(c)**4-.0008*dip)*sb+.0020*shoulder)
    vs=[sample(2*pi*i/N,2*pi*j/M) for i in range(N) for j in range(M)]
    fs=[(i*M+j,((i+1)%N)*M+j,((i+1)%N)*M+(j+1)%M,i*M+(j+1)%M)for i in range(N) for j in range(M)]
    rim=mesh('Wheel continuous wrapped grip',leather,vs,fs,parent=wh);rim.data.materials.append(grip)
    for po in rim.data.polygons:
        a=2*pi*(po.index//M+.5)/N
        if abs(wrap(a))<(.72 if sin(a)>.0 else .49) or abs(wrap(a-pi))<(.72 if sin(a)>.0 else .49):po.material_index=1
    # Four diagonal leather panel joins are real, following the toroidal surface.
    for a in [.72,pi-.72,pi+.49,2*pi-.49]:
        tube('Bound diagonal wheel hide joint',reveal,[sample(a+.025*sin(b),b) for b in [2*pi*j/32 for j in range(33)]],.00067,sides=6,parent=wh)
    # Inner-side figure-eight stitch, quiet grey, not a bright red untensioned ring.
    for k in range(112):
        a=2*pi*k/112;d=.036
        tube('Inner grip blanket stitch',thread,[sample(a,2.64),sample(a+d/2,2.56),sample(a+d,2.74)],.00068,sides=5,parent=wh)
    def smooth(out):
        n=len(out);return [tuple(.5*(2*p1+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t)for p0,p1,p2,p3 in zip(*[out[(i+j)%n]for j in (-1,0,1,2)])) for i in range(n) for t in (0,.25,.5,.75)]
    def solid(name,m,out,stack):
        out=smooth(out);cx=sum(p[0]for p in out)/len(out);cy=sum(p[1]for p in out)/len(out)
        ob=loft(name,m,[[(cx+(x-cx)*sx,cy+(y-cy)*sy,z)for x,y in out]for sx,sy,z in stack],wh)
        bm=bmesh.new();bm.from_mesh(ob.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(ob.data);bm.free();return ob
    # Tapered, dished and padded spokes. The surrounding flange remains part of
    # the wheel's black base, distinct from the actual centre pressure switch.
    for sign in [-1,1]:
        out=[(sign*x,y) for x,y in [(.050,.035),(.085,.038),(.121,.045),(.151,.056),(.168,.058),(.177,.034),(.170,.012),(.145,.006),(.120,.008),(.094,-.005),(.066,-.031),(.046,-.023)]]
        solid('Cupped horn wing',leather,out,[(.89,.80,-.022),(1,1,-.009),(1,.97,.003),(.91,.84,.013),(.68,.59,.016)])
        lower=[(sign*x,y) for x,y in [(.013,-.041),(.032,-.050),(.035,-.083),(.039,-.109),(.053,-.134),(.074,-.145),(.066,-.159),(.047,-.165),(.030,-.146),(.017,-.126),(.008,-.091),(.004,-.056)]]
        solid('Deep separate lower spoke leg',leather,lower,[(.86,.98,-.020),(1,1,-.009),(.97,.98,.006),(.76,.94,.011)])
        ins=[(sign*x,y) for x,y in [(.018,-.064),(.026,-.067),(.030,-.094),(.039,-.126),(.054,-.145),(.049,-.149),(.030,-.125),(.021,-.097)]]
        solid('Satin lower spoke inset',satin,ins,[(.96,.95,.007),(1,1,.011),(.72,.96,.013)])
    pad=[(-.093,.026),(-.082,.046),(-.056,.054),(-.006,.057),(.052,.054),(.082,.046),(.094,.026),(.090,.003),(.066,-.020),(.042,-.045),(.026,-.058),(.006,-.064),(-.021,-.060),(-.041,-.047),(-.068,-.020),(-.088,.001)]
    solid('Isolated airbag module reveal',reveal,pad,[(.96,.97,-.019),(1,1,.006),(1.005,.991,.012),(.965,.95,.018)])
    solid('Embossed horn cushion',urethane,pad,[(.96,.94,.012),(.969,.953,.017),(.94,.914,.024),(.87,.847,.032),(.72,.68,.038),(.48,.42,.042),(.19,.17,.043)])
    # An original small flush cast grille motif, rather than somebody's badge.
    for s in [-1,1]:
        tube('Gunma emblem',satin,[(s*.013,.009,.0424),(s*.008,.014,.0429),(s*.002,.012,.0434),(s*.005,.008,.0434)],.0014,sides=8,parent=wh)
    # Discreet transverse mould division, terminating short of each thumb.
    for s in [-1,1]:
        tube('Horn switch shoulder cut',reveal,[(s*.090,.009,.0118),(s*.106,.017,.0147),(s*.120,.021,.0152),(s*.133,.024,.0140)],.00085,sides=5,parent=wh)
