from botany import *
reset_scene()
bark=make_mat("Fibrous bark",(102,82,64))
leaf=make_mat("Sprays",(250,250,245))
def tree(species,far):
    r=Random(675+species*327)
    bv,bf,bc,uv=[],[],[],[]
    fv,ff,fc,fu=[],[],[],[]
    def limb(path,radii,sides):
        # Split the bark seam so a full circumference unwraps without interpolation across it.
        v,f,c=[],[],[]
        tube(v,f,c,path,radii,sides)
        start=len(bv)
        distance=0
        for j in range(len(path)):
            if j:distance+=(path[j]-path[j-1]).length
            for k in range(sides+1):
                n=j*sides+k%sides
                bv.append(v[n]);bc.append(c[n]);uv.append((k/sides,distance*8))
                if j and k:
                    b=len(bv)-1
                    bf.append((b-sides-2,b-sides-1,b,b-1))
    # Sugi, hinoki, akamatsu, maple, mountain broadleaf
    broad=species>=3
    warp=[.008,.016,.052,.058,.041][species]
    height=[.99,.96,.89,.59,.68][species]
    def trunk(t):
        return Vector((warp*sin(5*t)*t,t*height,warp*t*sin(7*t)))
    levels=[-.055,.15,.5,.82,1] if far else [-.055,.01,.06,.2,.34,.5,.67,.82,.93,1]
    limb([trunk(t) for t in levels],[.004+.021*(1-t)**.82+.011*max(0,1-t/.06) for t in levels],5 if far else 10)
    if not far:
        for j in range(6):
            d=Vector((cos(j*2.4),0,sin(j*2.4)))
            limb([trunk(.09),d*.035,d*.083-Vector((0,.025,0))],[.011,.009,.002],5)
    count=[41,35,18,15,18][species]
    for i in range(count):
        t=(i+r.random()*.65)/count
        h=[.24,.16,.43,.39,.38][species]+t*[.76,.84,.56,.6,.61][species]
        a=i*2.39996+r.uniform(-.35,.35)
        radial=Vector((cos(a),0,sin(a)))
        side=Vector((-sin(a),0,cos(a)))
        reach=[.34*(1-t)**.68,.28*(1-t)**.43,.32*(1-t*.56),.36-.14*t,.31-.11*t][species]*r.uniform(.68,1.12)
        lift=[-.033+.09*t,.01+.06*t,.15,.16+.17*t,.24][species]+r.uniform(-.045,.055)
        start=trunk(h)
        mid=start+radial*reach*.43+Vector((0,lift*.48,0))+side*r.uniform(-.034,.034)
        tip=start+radial*reach+Vector((0,lift,0))
        if not far or broad or species==2:
            size=.013 if broad else .006 if species==2 else .0038
            limb([start,mid,tip],[size,size*.55,.0014],3 if far else 5)
        if not broad and species<2:
            add_card(fv,ff,fc,fu,start,side,tip-start,reach*.97,reach+.04,.39,.94,.02)
        for j in (-1,1):
            branch=tip+side*j*reach*.29+Vector((0,r.uniform(-.018,.056),0))
            if not far:
                if broad or species==2:
                    limb([mid,branch],[.004,.001],4)
                direction=(branch-mid).normalized()+Vector((0,.32 if broad else -.16,0))
                add_card(fv,ff,fc,fu,mid,side+Vector((0,j*.75,0)),direction,
                         .26 if broad else .165,.27 if broad else .21,.47,.93,.015)
            if (broad or species==2) and (not far or j==1):
                add_card(fv,ff,fc,fu,tip-side*.06*j,side+radial*j*.57,
                         radial*.63+Vector((0,.72,0)),.33,.21,.57,1,.019)
    # Split close sprays along the rachis and cup their halves in 3D.
    if not far:
        ff.clear()
        for base in range(0,len(fv),6):
            mid=len(fv)
            for j in range(3):
                q=base+2*j
                a,b=Vector(fv[q]),Vector(fv[q+1])
                spine=(a+b)*.5
                spine.y+=(b-a).length*(.09+.11*sin(base+j*.85))
                fv.append(tuple(spine));fu.append((.5,j*.5));fc.append(fc[q])
                if j:
                    k=mid+j
                    ff.extend([(q-2,k-1,k,q),(k-1,q-1,q+1,k)])
    tag=str(species)+('Far' if far else 'Near')
    wood=add_mesh('Wood'+tag,bark,bv,bf,bc,uv)
    for poly in wood.data.polygons:poly.use_smooth=True
    add_mesh('Crown'+tag,leaf,fv,ff,fc,fu)
for species in range(5):
    for far in [False,True]:tree(species,far)
# Low vegetation in metres, pinnate ferns, bent grass and jointed bamboo.
r=Random(8402)
def lance(start,end,across,width,arch):
    i=len(verts)
    middle=start.lerp(end,.51)+Vector((0,arch,0))
    verts.extend([tuple(start),tuple(middle+across*width),tuple(end),tuple(middle-across*width)])
    faces.extend([(i,i+1,i+2),(i,i+2,i+3)])
    colors.extend([.29,.61,.89,.51])

for name in ['Fern','Tuft','Bamboo']:
    verts,faces,colors=[],[],[]
    if name=='Bamboo':
        for stem in range(3):
            p=Vector((r.uniform(-.32,.32),-.15,r.uniform(-.32,.32)))
            size=r.uniform(.32,.53)
            offset=Vector((r.uniform(-.06,.06),size,r.uniform(-.06,.06)))
            nodes=[p]
            radii=[.041]
            for j in range(14):
                p=p+offset
                thick=.038-.0018*j
                nodes.extend([p-offset*.05,p])
                radii.extend([thick*1.15,thick])
                if j>4:
                    side=Vector((cos(j*2.4),0,sin(j*2.4)))
                    cross=Vector((-side.z,0,side.x))
                    tip=p+side*r.uniform(.5,1.1)+Vector((0,.22,0))
                    tube(verts,faces,colors,[p,tip],[.008,.002],3)
                    for k in range(13):
                        start=p.lerp(tip,.22+.78*r.random())
                        end=start+side*.18+cross*r.uniform(-.32,.32)+Vector((0,r.uniform(-.25,.12),0))
                        lance(start,end,cross,.033,.055)
            tube(verts,faces,colors,nodes,radii,6)
    else:
        for j in range(7 if name=='Fern' else 60):
            a=j*2.3999
            along=Vector((cos(a),0,sin(a)))
            across=Vector((-sin(a),0,cos(a)))
            if name=='Tuft':
                start=along*r.uniform(0,.17)-Vector((0,.022,0))
                end=start+along*r.uniform(.02,.32)+Vector((0,r.uniform(.18,.68),0))
                lance(start,end,across,r.uniform(.006,.018),.085)
            else:
                def point(f):
                    return along*.56*f+Vector((0,.86*f-.55*f*f-.02,0))
                for k in range(10):
                    f=.12+k*.083
                    start=point(f)
                    lance(point(.1*k),point(.1*(k+1)),across,.005,.002)
                    for side in [-1,1]:
                        tip=start+across*side*(.15-.116*f)+along*.12
                        lance(start,tip,along,.022,.028)
    add_mesh(name,leaf,verts,faces,colors)
export_model('Woodland')
