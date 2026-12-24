"""Gunma 2004 / Tenohira. Original bare hand, sculpted in the right rim grip frame.
X radial out from the hub, Y upwards, Z toward wrist. All lengths in metres.
A welded skin surface joins knuckles, interdigital webbing, thenar and wrist;
a second, contact-preserving relaxed pose is authored in the exact same topology.
No external body scans or reference-game assets.
"""
import bpy,bmesh
from math import cos,sin,pi,exp,sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def sculpt(E,group):
    loft=E['loft_sections'];sweep=E['sweep_tapered'];mesh=E['add_mesh'];mk=E['make_mat']
    for o in list(group.children):bpy.data.objects.remove(o,do_unlink=True)
    skin=mk('Tenohira skin',(207,159,136),.63);skin.diffuse_color=(1,1,1,1);skin.node_tree.nodes.get("Principled BSDF").inputs['Base Color'].default_value=(1,1,1,1)
    nail=mk('Translucent nail bed',(195,151,140),.43)
    edges=mk('Nail free margin',(198,169,156),.55)
    def sm(q):q=max(0,min(1,q));return q*q*(3-2*q)
    def p(v):return (v.x,v.z,-v.y)
    def g(x,c,r):return exp(-((x-c)/r)**2)
    def piece(name,points,radii,asp=1,sides=18):
        return sweep(name,skin,points,radii,sides=sides,aspect_y=asp,parent=group)
    # Asymmetric wedge: widest at the MCP row, then tapers into the wrist. More
    # pad on the ulnar side, hollow midpalm and a flexed index-side wrist.
    main=loft('One continuous dorsal palm',skin,[
      (.002,.024,-.001,.005,.022),(.010,.026,-.001,.009,.033),(.020,.026,-.003,.014,.040),
      (.030,.024,-.004,.017,.043),(.044,.019,-.010,.019,.040),(.060,.018,-.016,.0187,.036),
      (.075,.018,-.023,.018,.032),(.086,.017,-.030,.0164,.028),(.095,.018,-.032,.015,.022),
      (.101,.018,-.035,.010,.016),(.107,.018,-.037,.004,.006)],sides=48,parent=group)
    # Fingers: staggered MCP/PIP/DIP hinges, displaced across the palm's oblique
    # distal crease. The little finger is shorter, less tightly curled and lower.
    # Each longitudinal section is flattened at its pad instead of ball fingertips.
    knuckles=[];digits=[]
    for i,(yy,rz,rf,length,tip) in enumerate([(.031,.027,.0106,1.00,.0072),(.010,.028,.0110,1.035,.0074),(-.011,.025,.0100,.954,.0066),(-.029,.019,.00865,.836,.0059)]):
        spread=.002*(1.5-i); xx=.001*i
        path=[(.022,yy-.002,rz+.009),(.030,yy,rz),(.032,yy+spread*.16,.012),(.029,yy+spread*.4,-.003),(.023,yy+spread*.61,-.014),(.014,yy+spread*.78,-.023),(.001,yy+spread,-.027),(-.009*length,yy+spread,-.025),(-.019*length+xx,yy+spread*.91,-.0195),(-.024*length+xx,yy+spread*.82,-.010),(-.025*length+xx,yy+spread*.55,-.0005),(-.023*length+xx,yy+spread*.46,.0055-.005*i),(-.021*length+xx,yy+spread*.44,.0083-.005*i)]
        if i==3:
            path=[(x,y,z+.004*max(0,(-z/.021)))for x,y,z in path]
        r=[rf*.74,rf*1.07,rf*.94,rf*.90,rf*.99,rf*.89,rf*.83,rf*.88,rf*.83,rf*.75,tip,tip*.69,tip*.20]
        piece('Digit with compressed pulp '+str(i),path,r,1.01,22);digits.append(path);knuckles.append((.030,yy,rz))
        # Integrated dorsal MCP valley and a tendon ridge running toward the wrist.
        piece('MCP hood and extensor '+str(i),[(.031,yy,rz),(.036,yy-.001,rz+.007),(.037,yy*.80-.004,.047),(.0355,yy*.58-.012,.062),(.032,yy*.33-.019,.076)],[rf*.76,rf*.63,.0048,.0029,.0015],.82)
        if i<3:
            y=yy-.009
            piece('Interdigital web '+str(i),[(.027,y,.019),(.026,y,.010),(.025,y,.004)],[.006,.004,.0018],.85)
    # Thenar volume and opposed thumb come across the front face of the rim.
    # The thumb starts at the wrist, NOT at a fifth identical finger hinge.
    th=[(.018,-.020,.078),(.013,-.013,.064),(.006,-.004,.053),(-.004,.004,.041),(-.014,.015,.033),(-.022,.025,.027),(-.026,.033,.020),(-.028,.039,.012),(-.027,.042,.006),(-.024,.043,.002),(-.021,.043,.001)]
    piece('Opposed thenar, web and thumb',th,[.008,.017,.020,.017,.014,.013,.0118,.0105,.009,.006,.002],.86,28)
    piece('Web between index and thumb',[(.021,.018,.033),(.012,.019,.031),(.003,.016,.029),(-.006,.014,.027)],[.013,.012,.010,.008],.61)
    # Pisiform, radial styloid & hypothenar pad belong to the wrist/palm silhouette.
    piece('Hypothenar heel',[(.019,-.041,.040),(.015,-.043,.052),(.015,-.048,.067),(.014,-.052,.080),(.015,-.052,.091)],[.005,.010,.010,.008,.005])
    piece('Radial styloid',[(.023,-.007,.082),(.023,-.006,.091),(.023,-.009,.100)],[.004,.006,.003])
    # Fuse, relax and simplify overlapping live sculpt volumes BEFORE the poses.
    # This turns the finger bases into one real surface without visible joint seams.
    objs=list(group.children);bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=main;bpy.ops.object.join();main.name='Continuous articulated skin'
    main.data.remesh_voxel_size=.00128;main.data.use_remesh_preserve_volume=True;bpy.ops.object.voxel_remesh()
    m=main.modifiers.new('Soft connective folds','SMOOTH');m.factor=.64;m.iterations=3;bpy.ops.object.modifier_apply(modifier=m.name)
    d=main.modifiers.new('Adaptive silhouette','DECIMATE');d.ratio=.265;bpy.ops.object.modifier_apply(modifier=d.name)
    # Manually model the distal creases at the MCP knuckles and dorsal wrist,
    # then paint spatially coherent blood/pressure rather than applying RGB noise.
    cols=main.data.color_attributes.new(name='SkinPigment',type='BYTE_COLOR',domain='POINT')
    def cr(x,y,z):
        value=0
        for i in range(4):
            xx,yy,zz=knuckles[i]; ang=yy-y
            value+=g(x,.035,.009)*g(y,yy,.009)*sum(.00049*g(z,zz+offset+ang*.17,.00105) for offset in [-.0055,-.0016,.0025])
        return value+.00038*g(z,.091+(y+.031)*.22,.00155)*g(y,-.031,.030)*g(x,.034,.010)
    bpy.context.view_layer.update();bvh=BVHTree.FromObject(main,bpy.context.evaluated_depsgraph_get())
    def localAO(v):
        nr=v.normal.normalized();ex=nr.orthogonal().normalized();ey=nr.cross(ex);origin=v.co+nr*.00034
        ao=0
        for k in range(8):
            ang=2*pi*k/8;ray=(nr*.49+ex*(.87*cos(ang))+ey*(.87*sin(ang))).normalized()
            loc,_,_,dist=bvh.ray_cast(origin,ray,.020)
            if loc is not None:ao+=(1-dist/.020)
        return ao/8
    for v,c in zip(main.data.vertices,cols.data):
        x,y,z=p(v.co);v.co.x-=cr(x,y,z)
        pink=sum(g(y,yy,.011)*g(z,zz,.012)*g(x,.034,.014)for xx,yy,zz in knuckles)
        palm=g(x,.006,.018)*g(y,-.006,.043)*g(z,.037,.042)
        tip=sum(g(x,pt[-2][0],.012)*g(y,pt[-2][1],.010)*g(z,pt[-2][2],.013) for pt in digits)
        tend=0
        for i,(xx,yy,zz) in enumerate(knuckles):
            t=max(0,min(1,(z-.038)/.049));yc=yy*(1-t)*.82+(-.022+i*.001)*t;tend+=g(y,yc,.0018)*g(z,.061,.022)*g(x,.035,.009)
        pulse=.5*sin(y*178+z*81+x*24)+.3*sin(y*264-z*133)
        # RGB specified in visual sRGB space; richer natural warm-olive tone + stronger interdigital AO!
        C=[166+12*pink+8*palm+14*tip+3*pulse-9*tend,121-10*pink+2*palm-2*tip+2*pulse-4*tend,100-7*pink+1*palm-2*tip+2*pulse-2*tend]
        oc=localAO(v);C=[q*(1-.48*oc) for q in C]
        c.color_srgb=(*[max(0,min(1,q/255)) for q in C],1)
    def pose(ob):
        ob.shape_key_add(name='Basis');sk=ob.shape_key_add(name='Release')
        for v in sk.data:
            x,y,z=p(v.co)
            flex=sm((.028-x)/.056)*sm((.026-z)/.042);opposition=sm((y-.018)/.017)*sm((.003-x)/.026)*sm((z+.006)/.025)
            v.co.x-=.009*flex+.011*opposition;v.co.y+=.019*flex-.004*opposition;v.co.z+=(y*.063)*flex+.011*opposition
    for poly in main.data.polygons:poly.use_smooth=True
    pose(main)
    # True curved nail plates, in a tapered lunate outline. Dorsal direction
    # follows the distal phalanx instead of projecting identical discs.
    bpy.context.view_layer.update();skinTree=BVHTree.FromObject(main,bpy.context.evaluated_depsgraph_get())
    def nailplate(key,origin,tang,width,ln,out,margin=False):
        o=Vector(origin);t=Vector(tang).normalized();n=Vector(out);n=(n-t*n.dot(t)).normalized();b=t.cross(n).normalized()
        vs=[];fs=[];ny=14;nx=10
        for j in range(ny+1):
            a=j/ny;u=(.84+.16*a if margin else a)
            ww=width*(.58+.42*sin(pi*(.06+.88*u))**.47)
            for i in range(nx+1):
                k=2*i/nx-1;v=o+t*((u-.51)*ln)+b*(k*ww)+n*(.00047+.0010*(1-k*k)+(.00017 if margin else 0))
                ray=E['xyz'](*n);pos,hNormal,_,_=skinTree.ray_cast(E['xyz'](*v)+ray*.027,-ray,.050)
                if pos is not None:
                    lift=.00016+(.00040 if margin else .00023)*(1-k*k)
                    v=Vector(p(pos+hNormal*lift))
                vs.append(tuple(v))
                if j and i:
                    ix=len(vs)-1;fs.append((ix-nx-2,ix-1,ix,ix-nx-1))
        ob=mesh(key,edges if margin else nail,vs,fs,parent=group)
        # Two-sided light skin sheet: ensure field normals face AWAY from fingertips.
        if ob.data.polygons[0].normal.dot(E['xyz'](*n))<0:
            for f in ob.data.polygons:f.flip()
        pose(ob)
    for i,pt in enumerate(digits):
        a=Vector(pt[-4]);b=Vector(pt[-2]);out=Vector((-.88,.10,.17)).normalized();center=a.lerp(b,.54)+out*(.00645-.00037*i)
        nailplate('Distal nail '+str(i),center,b-a,.0055-.00042*i,.0102-.00044*i,out)
        nailplate('Quiet nail margin '+str(i),center,b-a,.0055-.00042*i,.0102-.00044*i,out,True)
    a=Vector(th[6]);b=Vector(th[9]);out=Vector((-.92,.27,.17)).normalized();center=a.lerp(b,.53)+out*.0085
    for margin in [False,True]:nailplate('Thumbnail' if not margin else 'Thumb free margin',center,b-a,.00685,.013,out,margin)
    # Assign baked vertex colours in Blender AND runtime without a white multiplier.
    at=skin.node_tree.nodes.new('ShaderNodeVertexColor');at.layer_name='SkinPigment';skin.node_tree.links.new(at.outputs['Color'],skin.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
