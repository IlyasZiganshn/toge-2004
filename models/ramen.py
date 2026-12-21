"""Gunma night diner. Run with bpy 5.3.1 in Python.
Metres, X across the storefront, Y up, +Z road. No texture files required.
Retain part groups in the blend. Flatten by surface family for runtime.
"""
from math import cos, sin, pi, sqrt
import json, struct
from pathlib import Path
from random import Random
import bpy
from mathutils import Vector

out = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rnd = Random(554)
tau = 2*pi


def linear(rgb):
    return tuple(((x/255+.055)/1.055)**2.4 if x > 10 else x/3294.6 for x in rgb)+(1.,)


def surface(name, color, roughness, metal=0., glow=0.):
    m=bpy.data.materials.new('Ramen '+name)
    m.use_nodes=True
    m.diffuse_color=linear(color)
    m.metallic=metal
    m.roughness=roughness
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=roughness
    if glow:
        shader.inputs['Emission Color'].default_value=m.diffuse_color
        shader.inputs['Emission Strength'].default_value=glow
    return m


wood=surface('cedar',(147,96,60),.72)
stone=surface('lime plaster',(225,215,183),.86)
steel=surface('galvanized',(198,201,204),.43,.42)
tile=surface('kawara',(69,73,83),.42,.08)
indigo=surface('cotton',(36,49,74),.9)
glass=surface('glass',(255,182,99),.23,0,.85)
lantern=surface('lantern',(255,59,21),.68,0,1.)
sign=surface('sign',(255,238,196),.43,0,.6)
groups={}


def part(name,mat,vertices,faces,tone=1.):
    vs,fs,colors=groups.setdefault((name,mat),([],[],[]))
    base=len(vs)
    vs.extend((x,-z,y) for x,y,z in vertices)
    fs.extend(tuple(base+n for n in f) for f in faces)
    colors.extend([(tone,tone,tone,1.)]*len(vertices))


def box(name,mat,x,y,z,w,h,d,tone=1.,angle=0.):
    verts=[]
    for i in range(8):
        dx,dy,dz=[(1 if i&(1<<k) else -1)*v*.5 for k,v in enumerate((w,h,d))]
        verts.append((x+dx,y+dy*cos(angle)-dz*sin(angle),z+dy*sin(angle)+dz*cos(angle)))
    part(name,mat,verts,[(0,2,3,1),(4,5,7,6),(0,4,6,2),(1,3,7,5),(0,1,5,4),(2,6,7,3)],tone)


def tube(name,mat,points,radius,tone=1.,n=8,caps=True):
    path=list(map(Vector,points))
    vertices=[];faces=[]
    u=None
    for j,p in enumerate(path):
        tangent=(path[min(j+1,len(path)-1)]-path[max(0,j-1)]).normalized()
        if u is None:
            u=Vector((1,0,0) if abs(tangent.x)<.85 else (0,0,1))
        u=(u-tangent*tangent.dot(u)).normalized()
        v=tangent.cross(u)
        r=radius[j] if isinstance(radius,list) else radius
        for i in range(n):
            a=i*tau/n
            vertices.append(p+r*(cos(a)*u+sin(a)*v))
            k=j*n+i
            l=j*n+(i+1)%n
            if j:
                faces.append((k-n,l-n,l,k))
    if caps:
        faces.extend([tuple(reversed(range(n))),tuple(range(len(vertices)-n,len(vertices)))])
    part(name,mat,vertices,faces,tone)


def timbers(x,y,z,w,h,d,t=.5):
    box('Mortised frame',wood,x,y,z,w,h,d,t)


# Foundation and box with stepped reveals. Front half-bays are set
# back behind the mullions. The footing is oversized to sit on a slope.
box('Plinth',stone,0,.11,-.19,7.33,.22,3.55,.38)
box('Threshold',stone,.68,.071,1.91,2.21,.142,.72,.55)
box('Shell',stone,0,1.462,-.306,7.18,2.505,3.155,.91)
box('Transom',wood,0,2.42,1.384,7.28,.6,.24,.34)
for x in [-3.57,-2.69,-1.38,-.19,1.59,2.67,3.57]:
    timbers(x,1.43,1.476,.134,2.55,.185,rnd.uniform(.33,.62))
    box('Iron foot',steel,x,.3,1.481,.146,.195,.201,.065)
for y in [.245,2.15,2.6]:
    timbers(0,y,1.522,7.42,.111,.152,.28)
for x,w in [(-1.89,3.29),(2.58,1.84)]:
    box('Counter panel',wood,x,.54,1.375,w,.61,.211,.16)
    for j in range(int(w/.14)):
        timbers(x-w/2+.084+.14*j,.552,1.493,.125,.536,.033,rnd.uniform(.49,.91))
    timbers(x,.856,1.502,w+.042,.082,.255,.62)
    box('Inset shoji',glass,x,1.49,1.332,w,1.22,.047)
    for y in [1.23,1.88]:
        timbers(x,y,1.37,w,.033,.034,.37)
    for j in range(1,int(w/.315)):
        timbers(x-w/2+j*.315,1.488,1.393,.033,1.22,.045,.34)
    # A row of narrow menu cards behind the grille.
    for j in range(int(w/.26)):
        u=x-w/2+.13+j*.26
        box('Menu slips',stone,u,1.911,1.431,.156,.365,.009,rnd.uniform(.77,1.))
        box('Seal',wood,u,1.796,1.439,.053,.041,.008,.83)
for x in [-3.54,2.65]:
    for i in range(10):
        timbers(x+.092*i,1.47,1.552,.042,1.19,.071,.32)
# Sliding wood doors.
for x in [.26,1.15]:
    box('Door',wood,x,1.18,1.328,.88,1.86,.115,.12)
    box('Door paper',glass,x,1.367,1.396,.787,1.337,.022,.88)
    for i in range(10):
        timbers(x-.39+.086*i,1.367,1.433,.026,1.366,.049,.45)
    for y in [.478,.708,1.34,1.91]:
        timbers(x,y,1.447,.87,.046,.06,.51)
    tube('Door pulls',steel,[(x+.282,1.03,1.49),(x+.282,1.31,1.49)],.014,.58)
# Noren with alternating creases and a stylised rising steam motif.
tube('Bamboo pole',wood,[(-.34,2.338,1.764),(1.77,2.338,1.764)],.027)
for i in range(4):
    x=-.021+i*.48
    vs=[];fs=[]
    for side_idx, offset in enumerate((0., -.006)):
        base=len(vs)
        for j in range(9):
            t=j/8
            z=1.767+.028*sin(3*pi*t+i)+offset
            vs.extend([(x-.229+t*.458,1.629+.021*cos(i+t*4),z+.089),(x-.229+t*.458,2.354,z)])
            if j:
                k=base+j*2
                fs.append((k-2,k,k+1,k-1) if side_idx==0 else (k-1,k+1,k,k-2))
    part('Noren',indigo,vs,fs)
    for j in [-1,0,1]:
        tube('Steam embroidery',stone,[(x+.067*j+.018*sin(t*1.24),1.914+.033*t,1.872) for t in range(6)],.009,1,4,False)
    tube('Bowl embroidery',stone,[(x+.149*cos(pi*t/10),1.897-.086*sin(pi*t/10),1.874) for t in range(11)],.013,1,4,False)
    tube('Bowl rim',stone,[(x-.155,1.895,1.874),(x+.155,1.895,1.874)],.011,1,4,False)

# Side streets see timber siding and sash windows under exposed gables.
for side in [-1,1]:
    x=side*3.6
    for j in range(8):
        box('Siding',wood,x,.284+.088*j,-.181,.09,.082,3.48,rnd.uniform(.32,.65))
    for z in [-1.865,-.21,1.406]:
        timbers(x,1.471,z,.145,2.511,.147,.36)
    for z in [-1.046,.586]:
        box('Side panes',glass,x,1.628,z,.041,.952,1.185,.67)
        for y in [1.128,1.772,2.12]:
            timbers(x+side*.04,y,z,.123,.064,1.328,.38)
        for j in range(6):
            timbers(x+side*.052,1.628,z-.59+j*.236,.085,1.01,.045,.28)
    gable=[(x,2.682,-1.892),(x,2.682,1.491),(x,3.937,-.197)]
    part('Gable',stone,gable,[(0,2,1) if side==1 else (0,1,2)],.78)
    for j in range(-3,4):
        h=1.14-abs(j)*.245
        timbers(x,2.685+h/2,-.197+j*.331,.097,h,.07,.25)

# Double-pitched ceramic roof, raised lip, repeating overlap and ridge.
for side in [-1,1]:
    angle=side*.514
    run=2.01
    fall=run*.565
    cy=3.91-fall*.5
    cz=-.163+side*run/2
    box('Roof lining',wood,0,cy-.129,cz,7.81,.181,2.32,.23,angle)
    for j in range(8):
        z=(j+.5)*run/8
        box('Tile courses',tile,0,3.903-z*.565,-.163+side*z,7.89,.083,.308,rnd.uniform(.68,1),angle+.063*side)
    for j in range(37):
        x=(j-18)*.216
        tube('Round tile rolls',tile,[(x,3.942,-.163),(x,3.942-fall,-.163+side*run)],.07,rnd.uniform(.69,1),8)
    for j in range(22):
        box('Rafter ends',wood,-3.77+j*.359,cy-.245,cz,.091,.121,2.231,.43,angle)
    for x in [-3.897,3.897]:
        box('Bargeboard',wood,x,cy-.149,cz,.103,.215,2.372,.37,angle)
    tube('Rain channel',steel,[(-3.91,2.657,-.163+side*run),(3.91,2.657,-.163+side*run)],.059,.12)
box('Ridge bed',tile,0,3.997,-.163,7.926,.157,.313)
tube('Coping',tile,[(-3.967,4.104,-.163),(3.967,4.104,-.163)],.128,.87,12)
for x in [-3.687,3.687]:
    tube('Drain',steel,[(x,2.661,1.842),(x,2.46,1.842),(x,2.267,1.51),(x,.198,1.51),(x,.073,1.67)],.049,.23)
    for y in [.42,1.947]:
        tube('Drain clamp',steel,[(x,y,1.51),(x,y+.04,1.51)],.059,.66)
# Cast sign box. Runtime lettering plane at (0,3.22,2.252), 4.80 x .74.
for x in [-1.86,1.86]:
    box('Steel strap',steel,x,3.18,1.552,.078,.078,1.15,.18)
    box('Bracket',steel,x,2.911,1.831,.077,.077,.891,.15,-.707)
box('Sign frame',wood,0,3.22,2.123,4.997,.909,.208,.21)
box('Light box',sign,0,3.22,2.235,4.8,.74,.028)
for x in [-2.441,2.441]:
    for y in [2.874,3.57]:
        tube('Fasteners',steel,[(x,y,2.221),(x,y,2.241)],.021,.71)
for x in [-2.76,1.94]:
    tube('Chain',steel,[(x,2.289,1.953),(x,2.675,1.827)],.014,.14)
    profile=[(-.346,.105),(-.3,.161),(-.241,.195),(-.15,.216),(0,.223),(.15,.216),(.241,.195),(.3,.161),(.346,.105)]
    tube('Chochin',lantern,[(x,1.929+y,1.953) for y,r in profile],[r for y,r in profile],n=16)
    for y in [-.353,.353]:
        tube('Caps',wood,[(x,1.902+y,1.953),(x,1.956+y,1.953)],.124,.13,16)
    for y,r in profile[1:-1]:
        tube('Hoops',wood,[(x,1.923+y,1.953),(x,1.935+y,1.953)],r+.003,.21,16,False)

# Condenser cabinet, rotor, intake and conduit.
for x in [2.624,3.271]:
    box('Feet',stone,x,.1,1.784,.132,.2,.422,.51)
box('Cabinet',steel,2.962,.499,1.791,.944,.601,.396,.79)
box('Lip',steel,2.962,.816,1.791,.973,.038,.418)
tube('Rotor',steel,[(2.801,.506,1.986),(2.801,.506,2.008)],.252,.045,24)
tube('Hub',steel,[(2.801,.506,2.005),(2.801,.506,2.016)],.067,.46,12)
for j in range(-8,9):
    w=2*sqrt(.254**2-(.03*j)**2)
    box('Fan guard',steel,2.801,.506+j*.03,2.023,w,.009,.011,.82)
for j in range(8):
    box('Intake',steel,3.25,.288+.022*j,1.99,.217,.011,.013,.093)
box('Label',indigo,3.251,.647,1.991,.149,.058,.012)
tube('Insulated conduit',stone,[(3.418,.372,1.734),(3.527,.372,1.734),(3.527,.419,1.647),(3.527,1.29,1.647),(3.527,1.405,1.361)],.026,.62)

for (name,m),(vs,fs,colors) in groups.items():
    data=bpy.data.meshes.new(name)
    data.from_pydata(vs,[],fs)
    data.update()
    assert not data.validate(),name
    data.materials.append(m)
    attr=data.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
    for v,c in zip(attr.data,colors):
        v.color=c
    o=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(o)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Ramen.blend'))
for m in bpy.data.materials:
    objs=[o for o in bpy.context.scene.objects if o.active_material==m]
    if len(objs)<2:continue
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=str(out/'Ramen.glb'),export_format='GLB',export_yup=True,
                          export_texcoords=False,export_vertex_color='ACTIVE',export_animations=False)
raw=(out/'Ramen.glb').read_bytes()
doc=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
for m in doc['materials']:
    assert all(abs(x-y)<.001 for x,y in zip(m['pbrMetallicRoughness']['baseColorFactor'],bpy.data.materials[m['name']].diffuse_color))
triangles=0
for mesh in doc['meshes']:
    for prim in mesh['primitives']:
        assert 'COLOR_0' in prim['attributes']
        triangles+=doc['accessors'][prim['indices']]['count']//3
        pos=doc['accessors'][prim['attributes']['POSITION']]
        print(mesh['name'],pos['min'],pos['max'])
        assert all(abs(x)<=lim for k in ('min','max') for x,lim in zip(pos[k],[4,4.4,2.3]))
print(len(doc['meshes']),'meshes,',triangles,'triangles,',len(raw),'bytes')
