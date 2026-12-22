"""Gunma village. Run from the project root in a bpy interpreter."""
from joinery import *
from math import atan, hypot

siding = mat("Aged indigo siding", (73,91,103), .63, .17)
lime = mat("Ochre earth wall", (187,145,95), .93)
copper = mat("Old copper", (62,86,77), .65,.36)
rust = mat("Red oxide", (142,57,40), .58,.25)
glazing = mat("Pane", (116,147,164), .14, .1)
paper = mat("Paper shade", (164,151,123), .89)
shade = mat("Soffit", (31,27,25), .88)
brick = mat("Brown tile", (91,56,44), .74)
window.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=linear((68,77,83))

def beam(m,*args):
    box(m.name,m,*args)

def elevation(face,x,y,z,w,h,d,m):
    if face:
        beam(m,face*z,y,x,d,h,w)
    else:
        beam(m,x,y,z,w,h,d)

def storey(cx,base,cz,w,h,d,finish,front,side,lit,clad=None):
    # Real openings between wall piers. Glazing sits 9 cm behind the exterior.
    beam(shade,cx,base+h/2,cz,w-.36,h,d-.36)
    for face in (0,-1,1):
        along,depth,span=(cz,w/2+cx*face,d) if face else (cx,d/2+cz,w)
        def panel(x,v,z,width,height,thick,m):
            elevation(face,along+x,base+v,depth+z,width,height,thick,m)
        def pier(a,b):
            if b-a<.001:return
            panel((a+b)/2,h/2,-.09,b-a,h,.18,finish)
            if clad:
                for j in range(int(h/.19)):
                    panel((a+b)/2,.1+j*.19,.008,b-a,.168,.026,clad)
        left=-span/2
        for j,(mid,width,door) in enumerate(side if face else front):
            a,b=mid-width/2,mid+width/2
            assert a>=left and b<=span/2
            pier(left,a)
            left=b
            low=.04 if door else .78
            high=h-.41
            height=high-low
            cy=low+height/2
            panel(mid,low/2,-.09,width,low,.18,finish)
            panel(mid,(h+high)/2,-.09,width,h-high,.18,finish)
            glass=window if (lit+j+face)%3==0 else paper if (lit+j)%4==0 else dark_glass
            panel(mid,cy,-.163,width,height,.015,glass)
            if glass!=paper and not door:
                # Gathered fabric sits inside the recess behind the sash.
                for edge in (-1,1):
                    for fold in range(3+(j+lit)%5):
                        px=mid+edge*(width*.49-fold*.048)
                        panel(px,cy,-.129+.011*cos(fold*2.5),.05,height-.04,.015,paper)
            panel(mid,cy,-.083,width,height,.004,glazing)
            for edge in (a,b):
                panel(edge,cy,-.012,.081,height+.1,.18,dark_wood)
            for y in (low,high):
                panel(mid,y,.012,width+.16,.085,.23,dark_wood)
            count=12 if door else 4 if width>1.8 else 2
            for n in range(1,count):
                panel(a+n*width/count,cy,-.037,.031 if n%2 else .05,height,.06,wood if door else dark_wood)
            panel(mid,low+height*.67,-.029,width,.037,.065,dark_wood)
            if door:
                panel(mid,.24,-.005,width,.46,.075,wood)
                panel(mid+.14,1.01,.065,.035,.24,.05,steel)
                panel(mid,0,.32,width+.48,.14,.72,stone)
            else:
                panel(mid,high+.14,.135,width+.3,.065,.47,tile)
                panel(mid,low-.09,.04,width+.12,.052,.19,stone)
        pier(left,span/2)
        for x in (-span/2+.055,span/2-.055):
            panel(x,h/2,.018,.115,h,.085,dark_wood)
        panel(0,h-.095,.035,span+.1,.185,.13,dark_wood)
    beam(finish,cx,base+h/2,cz-d/2+.08,w,h,.16)

def roof(cx,y,cz,w,d,slope,m,hip=0):
    # Hipped or gabled roof with separate ridge, battens, rafters, drip edge.
    W,D=w/2,d/2
    top=y+D*slope
    for sign in (-1,1):
        def strip(z0,z1,rise,matl):
            points=[]
            for z in (z0,z1):
                x=W-hip*(1-z/D)
                points.extend([(cx+k*x,top-z*slope+rise,cz+sign*z) for k in (-1,1)])
            part(matl.name,matl,points,[(0,2,3,1) if sign==1 else (0,1,3,2)])
        strip(0,D,0,m)
        for i in range(1,int(D/.28)+1):
            strip(i*.28-.028,i*.28,.025,m)
        if hip:
            pts=[(cx+sign*W,y,cz+k*D) for k in (-1,1)]+[(cx+sign*(W-hip),top,cz)]
            part(m.name,m,pts,[(0,2,1) if sign==1 else (0,1,2)])
        else:
            x=cx+sign*(W-.55)
            pts=[(x,y,cz+k*D) for k in (-1,1)]+[(x,top,cz)]
            part(plaster.name,plaster,pts,[(0,2,1) if sign==1 else (0,1,2)])
            for k in (-1,1):
                beam(dark_wood,cx+sign*(W-.035),(y+top)/2,cz+k*D/2,.095,.16,hypot(D,D*slope),k*atan(slope))
        for i in range(int((w-2*hip)/.24)+1):
            x=cx-W+hip+i*.24
            beam(m,x,(top+y)/2+.018,cz+sign*D/2,.054,.054,D*hypot(1,slope),sign*atan(slope))
        beam(dark_wood,cx,y-.081,cz+sign*D,w,.16,.15)
        beam(copper,cx,y-.065,cz+sign*(D+.085),w,.105,.094)
    beam(shade,cx,y-.065,cz,w-.07,.105,d)
    beam(m,cx,top+.053,cz,w-hip*2+.22,.17,.23)

def balcony(x,y,z,w):
    beam(dark_wood,x,y,z,w,.16,.87)
    for i in range(int(w/.14)+1):
        beam(wood,x-w/2+.14*i,y+.49,z+.41,.044,.98,.054)
    for dy in (.16,.99):
        beam(dark_wood,x,y+dy,z+.41,w+.1,.077,.1)
        for k in (-1,1):
            beam(dark_wood,x+k*w/2,y+dy,z,.078,.08,.87)

def utilities(x,y,z):
    beam(steel,x,y+.36,z,.85,.61,.36)
    beam(shade,x-.1,y+.36,z+.185,.49,.48,.03)
    for j in range(12):
        beam(steel,x-.1,y+.14+j*.04,z+.203,.5,.017,.019)
    for k in (-1,1):
        beam(stone,x+k*.31,y+.05,z,.09,.1,.43)
    beam(copper,x+.46,y+.85,z-.08,.046,1.55,.06)


from mathutils import Vector
from mathutils.bvhtree import BVHTree

def bake(root):
    # Hemisphere samples against all objects of this residence. Inset the
    # origin from shared corners so trim doesn't shadow its own face.
    points,faces=[],[]
    for obj in root.children:
        if obj.active_material==glazing:continue
        data=obj.data
        off=len(points)
        points.extend(v.co.copy() for v in data.vertices)
        faces.extend(tuple(off+i for i in f.vertices) for f in data.polygons)
    tree=BVHTree.FromPolygons(points,faces)
    samples=[]
    for j in range(16):
        z=((j+.5)/16)**.5
        r=(1-z*z)**.5
        samples.append(Vector((r*cos(j*2.39996),r*sin(j*2.39996),z)))
    for obj in root.children:
        data=obj.data
        color=data.color_attributes.new(name='Shelter',type='BYTE_COLOR',domain='CORNER')
        uv=data.uv_layers.new()
        for face in data.polygons:
            normal=face.normal
            rot=normal.to_track_quat('Z','Y')
            rays=[rot@ray for ray in samples]
            axes=(0,1) if abs(normal.z)>.7 else (1,2) if abs(normal.x)>.7 else (0,2)
            for loop in face.loop_indices:
                p=data.vertices[data.loops[loop].vertex_index].co
                origin=p.lerp(face.center,.075)+normal*.003
                light=0
                for ray in rays:
                    distance=tree.ray_cast(origin,ray,1.45)[3]
                    light+=1 if distance is None else distance/1.45
                bright=.32+.68*light/len(rays)
                if p.z<.38:bright*=.72
                color.data[loop].color=(bright,bright,bright,1)
                uv.data[loop].uv=(p[axes[0]]/2,p[axes[1]]/2)

def residence(n):
    groups.clear()
    w=[8.2,6.6,9.4,7.6][n]
    d=4.65
    beam(stone,0,-.95,0,w+.45,2.42,d+.45)
    beam(stone,0,-.5,2.79,w+.4,1.35,.98)
    for i in range(int(w/.48)):
        beam(stone,-w/2+.24+i*.48,.19,2.8,.467,.05,.91)
    if n==0:
        storey(0,.26,0,w,2.65,d,lime,[(-2.35,2.36,0),(0,1.52,1),(2.49,2.1,0)],[(0,2.26,0)],0,wood)
        roof(0,2.91,0,9.3,5.85,.46,tile,2.53)
        for x in (-3.82,-1.38,1.28,3.82):
            beam(dark_wood,x,1.42,3,.12,2.55,.12)
        beam(copper,0,2.72,2.79,8.36,.11,1.14,.21)
    if n==1:
        storey(0,.26,0,w,2.78,d,plaster,[(-1.9,1.45,1),(1.03,2.94,0)],[(-.84,1.45,0),(.92,1.14,0)],1,siding)
        storey(0,3.04,-.32,w,2.46,4.01,plaster,[(-1.92,1.9,0),(1.35,2.62,0)],[(.19,1.56,0)],2)
        roof(0,5.5,-.32,7.7,5.14,.31,copper)
        balcony(1.15,3.04,2.15,3.8)
        beam(copper,-2,2.88,2.39,2,.11,1.31,.15)
    if n==2:
        storey(0,.26,0,w,2.62,d,plaster,[(-3.02,2.31,0),(-.76,1.42,1),(2.18,3.11,0)],[(.34,1.72,0)],2,dark_wood)
        roof(0,2.88,0,10.5,5.64,.21,brick,1.5)
        storey(-1.47,3.06,-.25,5.91,2.45,3.8,lime,[(-1.43,2.09,0),(1.29,2.27,0)],[(.27,1.62,0)],0)
        roof(-1.47,5.51,-.25,7.01,4.99,.52,brick)
        balcony(-1.47,3.56,2.08,5.51)
    if n==3:
        storey(0,.26,0,w,2.74,d,plaster,[(-2,2.37,0),(.53,1.46,1),(2.58,1.66,0)],[(.42,1.72,0)],3)
        storey(0,3,-.42,w,2.6,3.81,plaster,[(-2.11,2.4,0),(1.61,2.57,0)],[(-.4,1.62,0)],4,siding)
        roof(0,5.6,-.42,8.7,5,.41,tile,2.3)
        beam(rust,0,2.94,2.32,8.48,.11,1.76,.16)
        for i in range(24):
            beam(rust,i*.35-4.02,2.994,2.32,.032,.042,1.76,.16)
    for k in (-1,1):
        beam(copper,k*(w/2+.1),1.56,2.43,.078,2.95,.078)
    utilities(w/2-.68,.23,2.58)
    # Letter box on weathered post.
    beam(dark_wood,-w/2+.38,.71,3.07,.078,1.18,.082)
    beam(rust,-w/2+.38,1.21,3.07,.41,.28,.24)
    beam(shade,-w/2+.38,1.26,3.195,.31,.043,.02)
    root=bpy.data.objects.new('Residence'+str(n),None)
    bpy.context.collection.objects.link(root)
    for (name,m),(vs,fs) in groups.items():
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(vs,[],fs)
        mesh.update()
        assert not mesh.validate(),name
        mesh.materials.append(m)
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent=root
    bake(root)
    root.location.x=n*14

for n in range(4):
    residence(n)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Village.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'Village.glb'),export_format='GLB',export_animations=False,export_vertex_color='ACTIVE')
