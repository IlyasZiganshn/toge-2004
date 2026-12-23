"""Shared Blender construction for oncoming traffic. +Z is forward in glTF."""
import bpy,bmesh
from math import sin,cos,pi

def refine(kei,box,cyl,part,groups,paint,alloy,trim,head,mat):
    tyre=mat("Sidewall",(30,31,32),.91)
    rim=mat("Rim",(148,151,152),.31,.92)
    r=.275 if kei else .324
    width=.74 if kei else .885
    roof=1.58 if kei else 1.28
    sill=.9 if kei else .835
    nose=1.723 if kei else 2.181
    for sign in (-1,1):
        box("Seat",trim,sign*.335,sill+.05,-.19,.392,.54,.153,pitch=.17)
        box("Head rest",trim,sign*.335,sill+.322,-.24,.245,.17,.14)
        x=sign*(.48 if kei else .52)
        h=.66 if kei else .59
        for i in [-1,1]:
            u=x+i*(.06 if kei else .086)
            cyl("Optic collar",alloy,u,h,nose,.052,.012,14,"z")
            cyl("Optic cup",trim,u,h,nose+.007,.043,.008,14,"z")
            cyl("Bulb",head,u,h,nose+.014,.033,.013,14,"z")
        box("Mirror inset",trim,sign*(.82 if kei else .88),.98 if kei else .90,.696 if kei else .508,.119,.078,.016)
        box("Mirror lens",alloy,sign*(.82 if kei else .88),.98 if kei else .90,.686 if kei else .498,.106,.063,.009)
        for z in ([-.82,.005,.84] if kei else [-.78,.81]):
            box("Door seam",trim,sign*(width+.001 if kei else .86),.625,z,.008,.43,.009)
        box("Window sill",trim,sign*(.699 if kei else .721),sill+.013,-.34,.036,.031,2.52 if kei else 2.13)
        if kei:
            box("Door pull",trim,sign*.749,.77,.174,.021,.029,.129)
            box("Gutter",trim,sign*.632,1.607,-.39,.029,.026,1.97)
        for z in ([-1.18,1.16] if kei else [-1.375,1.37]):
            cyl("Wheel recess",trim,sign*(width-.054),r,z,r+.035,.153,28)
            # Rolled lip following the tyre profile.
            vs=[];fs=[]
            for n in range(21):
                a=pi*n/20
                for dx,dr in [(.032,.027),(.035,.041),(.033,.062),(-.026,.084)]:
                    vs.append((sign*(width+dx),r+(r+dr)*sin(a),z+(r+dr)*cos(a)))
                if n:
                    for i in range(3):
                        j=n*4+i
                        fs.append((j-4,j,j+1,j-3) if sign==1 else (j-3,j+1,j,j-4))
            part("Arch lip",paint,vs,fs)
    # Recessed cabin, contoured occupant silhouette and steering rim.
    face=mat("Driver skin",(119,84,63),.92)
    coat=mat("Driver textile",(45,54,68),.98)
    def oval(name,m,x,y,z,rx,ry,rz):
        vs=[];fs=[]
        for j in range(9):
            lat=-1.53+3.06*j/8
            for k in range(12):
                a=k*pi/6
                vs.append((x+rx*cos(lat)*cos(a),y+ry*sin(lat),z+rz*cos(lat)*sin(a)))
                if j:
                    u=j*12+k;v=j*12+(k+1)%12
                    fs.append((u-12,u,v,v-12))
        fs.extend([tuple(range(12)),tuple(reversed(range(96,108)))])
        part(name,m,vs,fs)
    y=1.29 if kei else 1.133
    oval("Driver shoulders",coat,-.332,y-.283,-.018,.218,.212,.118)
    oval("Driver head",face,-.332,y,.012,.087,.126,.102)
    oval("Hair",trim,-.332,y+.04,-.011,.095,.104,.108)
    box("Dashboard",trim,0,sill-.017,.638,1.31,.175,.381)
    for k in range(16):
        a=k*pi/8
        box("Steering",trim,-.332+.154*cos(a),sill+.14+.154*sin(a),.408,.068,.023,.035,roll=a+pi/2)
    for sign in (-1,1):
        oval("Driver arms",coat,-.332+sign*.149,sill+.106,.217,.054,.064,.201)
        oval("Driver gloves",trim,-.332+sign*.154,sill+.157,.404,.041,.059,.042)
    for i in range(3):
        box("Grille fins",alloy,0,(.599 if kei else .54)+i*.029,1.717 if kei else 2.177,.54 if kei else .598,.006,.016)
    for i in range(2):
        box("Wiper",trim,.262-i*.556,sill+.056,.99 if kei else .796,.51,.021,.042,roll=.038)
    # Wheels share a local mesh layout. Each assembly receives a pivot at export.
    wheels=[]
    for side in (-1,1):
        for z in ([-1.18,1.16] if kei else [-1.375,1.37]):
            name="Axle"+str(len(wheels))
            center=(side*(width-.027),-z,r)
            wheels.append((name,center))
            def disc(m,dx,dy,dz,radius,depth,n):
                cyl(name,m,side*dx,dy,dz,radius,depth,n)
            disc(tyre,.018,0,0,r,.136,32)
            disc(rim,.084,0,0,r*.692,.013,30)
            disc(tyre,.093,0,0,r*.62,.009,28)
            disc(rim,.099,0,0,r*.415,.006,22)
            disc(tyre,.105,0,0,r*.216,.01,16)
            for i in range(7 if kei else 5):
                a=i*2*pi/(7 if kei else 5)
                box(name,rim,side*.107,r*.4*sin(a),r*.4*cos(a),.018,.042,r*.52,pitch=-a)
            for i in range(5):
                a=i*2*pi/5
                disc(rim,.118,.033*sin(a),.033*cos(a),.008,.013,6)
    for name,center in wheels:
        obj=bpy.data.objects.new(name,None)
        bpy.context.collection.objects.link(obj)
        obj.location=center
    return [bpy.data.objects[n] for n,_ in wheels]

def finish(o,name,parents):
    for parent in parents:
        if name==parent.name:
            o.parent=parent
            return
    mesh=o.data
    bm=bmesh.new()
    bm.from_mesh(mesh)
    if name in {"Greenhouse","Shell","Roof"}:
        # Close underside before beveling to avoid hairline cracks.
        bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary])
    if name in {"Greenhouse","Shell","Roof","Mirror cap","Front bumper","Rear bumper","Pillar A","Seat","Head rest","Head lens","Tail lens","Door handle","Door pull","Mirror inset","Mirror lens","Pillar B","Pillar C","Pillar D"}:
        width=.012 if name in {"Greenhouse","Roof","Shell","Front bumper","Rear bumper"} else .007
        if name=="Mirror cap":width=.023
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=width,segments=3,affect='EDGES',clamp_overlap=True)
        for f in bm.faces:f.smooth=True
    if name in {"Driver shoulders","Driver head","Hair","Driver arms","Driver gloves"}:
        for f in bm.faces:f.smooth=True
    if name!="Arch lip":bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    if any(f.use_smooth for f in mesh.polygons):
        mod=o.modifiers.new("Panel shading","WEIGHTED_NORMAL")
        mod.weight=35
        bpy.context.view_layer.objects.active=o
        bpy.ops.object.modifier_apply(modifier=mod.name)
