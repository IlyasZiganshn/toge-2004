"""Original metric Kuwadai shelter, authored in Blender 4.3.
Generate: blender -b --python author_kuwadai.py -- [path.glb].
Y-up design coordinates (frontage metres, height metres, front metres).
Retains pinned release's sign plates and lamp outside this shell.
No reference photos, third-party models or baked lighting are embedded.
"""
import bpy
import math
from pathlib import Path
from sys import argv
from mathutils import Vector

HERE = Path(__file__).resolve().parent
OUT = Path(argv[argv.index("--")+1]) if "--" in argv else HERE/"astra-kuwadai-shelter.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
def linear(v):
    v=v/255
    return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def material(name, rgb, rough, metal=0, alpha=1):
    m=bpy.data.materials.new(name); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*map(linear,rgb),1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    p.inputs['Alpha'].default_value=alpha
    m.diffuse_color=(*map(linear,rgb),alpha)
    if alpha<1: m.surface_render_method='DITHERED'
    return m
concrete=material('Astra Shelter cast and patched concrete',(155,150,135),.93)
timber=material('Astra Shelter sawn scanned timber',(144,126,100),.88)
green=material('Astra Shelter faded opal enamel',(84,113,96),.62,.18)
dark=material('Astra Shelter seal and bearing',(41,47,42),.89)
zinc=material('Astra Shelter rolled zinc',(129,136,130),.65,.85)
glass=material('Astra Shelter aged window glass',(183,197,188),.19,0,.23)
B={}
def geom(m,verts,faces):
    rec=B.setdefault(m.name,[[],[],[]]); base=len(rec[0])
    rec[0].extend((x,-z,y) for x,y,z in verts)
    for face in faces:
        rec[1].append([base+i for i in face])
        pts=[Vector(verts[i]) for i in face]
        normal=(pts[1]-pts[0]).cross(pts[2]-pts[0])
        axis=max(range(3),key=lambda i:abs(normal[i]))
        ij=(2,1) if axis==0 else (0,2) if axis==1 else (0,1)
        rec[2].append([(p[ij[0]]/1.5,p[ij[1]]/1.5) for p in pts])
def box(m,x,y,z,w,h,d):
    a,b,c=w/2,h/2,d/2
    pts=[(x+i*a,y+j*b,z+k*c) for i,j,k in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    geom(m,pts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(7,6,2,3),(1,2,6,5),(4,7,3,0)])
def sweep_x(m,x0,x1,profile,ends=True):
    """Closed polygon profile in YZ space, extruded along frontage X."""
    n=len(profile); vs=[(x,y,z) for x in [x0,x1] for y,z in profile]
    # Profile winding is +X if its YZ orientation is CCW.
    area=sum(y*z2-y2*z for (y,z),(y2,z2) in zip(profile,profile[1:]+profile[:1]))
    faces=[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]
    if ends: faces.extend([tuple(reversed(range(n))),tuple(range(n,2*n))])
    if area<0: faces=[tuple(reversed(f)) for f in faces]
    geom(m,vs,faces)
def prism_y(m,xz,y0,y1):
    n=len(xz); vs=[(x,y,z) for y in [y0,y1] for x,z in xz]
    # x-z ccw has normal -Y
    area=sum(x*z2-x2*z for (x,z),(x2,z2) in zip(xz,xz[1:]+xz[:1]))
    fs=[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(j,j+n,(j+1)%n+n,(j+1)%n) for j in range(n)]
    if area<0:fs=[tuple(reversed(f)) for f in fs]
    geom(m,vs,fs)
def beam(m,a,b,width,depth=None,sides=8):
    A=Vector(a);Bv=Vector(b); axis=(Bv-A).normalized()
    right=axis.cross(Vector((0,1,0)))
    if right.length<1e-5:right=axis.cross(Vector((1,0,0)))
    right.normalize();side=axis.cross(right).normalized(); depth=depth or width
    pts=[]
    for p in [A,Bv]:
      for j in range(sides):
        t=math.tau*j/sides+math.pi/sides
        c=math.cos(math.pi/sides) if sides==4 else 1
        pts.append(tuple(p+right*(width*.5/c*math.cos(t))+side*(depth*.5/c*math.sin(t))))
    faces=[tuple(reversed(range(sides))),tuple(range(sides,sides*2))]+[(j,(j+1)%sides,(j+1)%sides+sides,j+sides) for j in range(sides)]
    geom(m,pts,faces)

# Ground-supported cast platform, actual chamfer/drip edge and boarding step.
# Original floor upper surface y=.13, placement is s=746,x=7.85,dy=.2.
sweep_x(concrete,-2.53,2.53,[(-.31,-1.2),(.105,-1.2),(.13,-1.175),(.13,1.15),(.105,1.20),(-.31,1.20)])
sweep_x(concrete,-1.92,1.92,[(-.31,1.19),(.05,1.19),(.05,1.365),(.02,1.39),(-.31,1.39)])
box(concrete,2.84,.024,.58,.59,.348,.57)
# Four steel columns: beveled 98 mm hollow-section exteriors, bolted shoes.
for x in (-2.14,2.14):
 for z in (-.89,.84):
    k=.049;b=.010
    profile=[(x-k+b,z-k),(x+k-b,z-k),(x+k,z-k+b),(x+k,z+k-b),(x+k-b,z+k),(x-k+b,z+k),(x-k,z+k-b),(x-k,z-k+b)]
    prism_y(green,profile,.15,2.279)
    box(zinc,x,.138,z,.185,.016,.185)
    for i in (-1,1):
      for j in (-1,1):
        xx=x+i*.065;zz=z+j*.065
        beam(zinc,(xx,.145,zz),(xx,.159,zz),.022,sides=6)
# Structural perimeter, purlins and triangulated gable supports.
for z in (-.89,.84):
 box(green,0,2.216,z,4.58,.088,.076)
for x in (-2.14,0,2.14):
 beam(green,(x,2.24,-1.15),(x,2.565,-.02),.048,.066,sides=4)
 beam(green,(x,2.565,-.02),(x,2.24,1.13),.048,.066,sides=4)
for z in (-.56,.53):
 box(zinc,0,2.37,z,4.66,.034,.056)
for x in (-2.14,2.14):
 for z,sg in ((-.89,1),(.84,-1)):
    beam(green,(x,1.92,z),(x,2.22,z+sg*.30),.037,.047,sides=4)

# Boarding and window bands. Existing two material batches used timber
# from y=.065 to 1.535 and glass from 1.115 to 2.185, overlapping 0.42 m.
# New boards terminate at 1.015, real sash apertures begin at 1.085.
for k in range(23):
 x=-2.095+k*.19
 box(timber,x,.594,-.875,.187,.842,.066)
box(green,0,1.035,-.848,4.285,.075,.112)
box(green,0,2.092,-.848,4.295,.066,.083)
for x in (-2.14,-.7133,.7133,2.14):
 box(green,x,1.564,-.854,.064,1.026,.083)
for a,b in zip((-2.14,-.7133,.7133),(-.7133,.7133,2.14)):
    mid=(a+b)/2; w=b-a-.068
    box(dark,mid,1.56,-.862,w+.008,.985,.008)
    # gasket perimeter is a thin four-sided rebate, not an opaque sheet.
    # Replace last solid with the actual four gasket strips.
    rec=B[dark.name]; rec[0]=rec[0][:-8]; rec[1]=rec[1][:-6]; rec[2]=rec[2][:-6]
    for yy in (1.087,2.045):box(dark,mid,yy,-.862,w,.018,.022)
    for xx in (a+.041,b-.041):box(dark,xx,1.566,-.862,.014,.975,.022)
    box(glass,mid,1.565,-.859,w-.027,.949,.006)
# Side weather screens keep the entrance open. Knees below the window
# are real slatted timber with drain gaps above the slab.
for x in (-2.14,2.14):
 for k in range(7):
    z=-.768+k*.203
    box(timber,x,.59,z,.062,.847,.198)
 for y in (1.035,2.093):box(green,x,y,-.159,.086,.07,1.48)
 for z in (-.89,-.175,.57):box(green,x,1.564,z,.078,1.024,.061)
 for a,b in ((-.89,-.175),(-.175,.57)):
    z=(a+b)/2; length=b-a-.069
    for y in (1.088,2.043):box(dark,x,y,z,.022,.015,length)
    for zz in (a+.039,b-.039):box(dark,x,1.56,zz,.018,.97,.014)
    box(glass,x,1.565,z,.006,.948,length-.019)
# Open front, full seat and timber backrest, three physical supports.
for z in (-.628,-.492,-.356,-.220):
    box(timber,-.56,.56,z,2.92,.055,.127)
for x in (-1.83,-.56,.71):
    box(zinc,x,.53,-.427,.10,.029,.50)
    beam(green,(x,.151,-.555),(x,.51,-.413),.046,sides=4)
    beam(green,(x,.151,-.290),(x,.515,-.413),.046,sides=4)
    for z in (-.555,-.29):box(zinc,x,.139,z,.12,.017,.12)
for y in (.72,.87):box(timber,-.56,y,-.786,2.92,.096,.039)

# Weathering roof with actual folded steel sections and seams rather than a
# painted sheet. Thin closed panel profile, 25 mm standing seams/panel.
for sg in (-1,1):
  e=-.02+sg*1.31
  ridge=-.02+sg*.014
  def h(z):return 2.59-(abs(z+.02)/1.31)*.34
  # lip folds under sheet at eave; all stations kept on same designed slope.
  profile=[(h(ridge),ridge),(h(e),e),(h(e)-.032,e),(h(e)-.032,e-sg*.014),(h(e)-.008,e-sg*.014),(h(ridge)-.008,ridge)]
  sweep_x(zinc,-2.55,2.55,profile)
  for k in range(13):
    xx=-2.55+k*.425
    profile=[(h(ridge)+.004,ridge),(h(e)+.004,e),(h(e)+.031,e),(h(ridge)+.031,ridge)]
    sweep_x(zinc,max(-2.55,xx-.009),min(2.55,xx+.009),profile)
# Boxed folded ridge and eave cap, no one-sided roof at close distance.
sweep_x(zinc,-2.585,2.585,[(2.566,-.18),(2.62,-.02),(2.566,.14),(2.559,.14),(2.611,-.02),(2.559,-.18)])
# Real hollow rear rain gutter (103 mm half-round), slope and deck brackets.
def gutter():
    x0,x1=-2.53,2.53; N=12; cz=-1.33; R=.057
    sections=[]
    for x in (x0,x1):
       yy=2.232+.007*(x+2.53)/5.06
       arc=lambda r:[(x, yy-r*math.sin(math.pi*j/N),cz-r*math.cos(math.pi*j/N)) for j in range(N+1)]
       sections.append(arc(R)+list(reversed(arc(R-.004))))
    n=len(sections[0]);verts=sections[0]+sections[1]
    fs=[(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]
    # hollow profile end caps are triangulatable simple loops
    fs+=[tuple(reversed(range(n))),tuple(range(n,n*2))]
    geom(zinc,verts,fs)
gutter()
for x in (-2.10,-1.05,0,1.05,2.10):
 beam(zinc,(x,2.205,-1.25),(x,2.17,-1.344),.022,sides=4)
# outlet, elbow, downpipe, clips and spill shoe above drain dish attached to slab.
pipe=[(-2.38,2.222,-1.33),(-2.38,2.13,-1.33),(-2.30,2.025,-1.14),(-2.195,1.94,-1.00),(-2.195,.25,-1.00),(-2.195,.16,-1.12)]
for a,b in zip(pipe,pipe[1:]):beam(zinc,a,b,.071,sides=12)
for y in (.40,1.21,1.78):
 beam(zinc,(-2.195,y,-1.00),(-2.195,y+.024,-1.00),.083,sides=12)
 box(zinc,-2.165,y+.012,-.948,.070,.026,.078)
sweep_x(concrete,-2.37,-2.02,[(.13,-1.175),(.17,-1.175),(.17,-1.143),(.139,-1.143),(.139,-.982),(.17,-.982),(.17,-.956),(.13,-.956)])
# Original sign's plates/backing and diffused light are held by this casing.
beam(green,(2.84,.15,.58),(2.84,2.89,.58),.076,sides=12)
box(green,1.45,2.14,-.56,.58,.13,.24)

ROOT=bpy.data.objects.new('Astra Kuwadai shelter structure',None)
bpy.context.collection.objects.link(ROOT)
for name,(verts,faces,uvs) in B.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces);mesh.validate();mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.parent=ROOT
    mesh.materials.append(bpy.data.materials[name])
    uv=mesh.uv_layers.new(name='Metric surface UV')
    for poly,coords in zip(mesh.polygons,uvs):
        for loop,coord in zip(poly.loop_indices,coords):uv.data[loop].uv=coord
    ob.select_set(True)
ROOT.select_set(True);bpy.context.view_layer.objects.active=ROOT
bpy.context.scene.unit_settings.system='METRIC'
bpy.ops.export_scene.gltf(filepath=str(OUT),export_format='GLB',export_yup=True,export_cameras=False,
    export_lights=False,export_animations=False,export_apply=True)
print('Astra Kuwadai authored faces',sum(len(f) for _,f,_ in B.values()))
