"""Gunma coupe coachwork, manually described in metres. A continuous cut arch
rather than a tyre poking through a solid slab; separate, correctly oriented glass.
The 2.55 m axle separation agrees with the player handling model."""
def finish_body(E):
 from math import sin,cos,pi,exp,sqrt
 from mathutils import Vector
 G=E['groups'];part=E['part'];box=E['box'];mat=E['mat'];loft=E['loft'];paint=E['paint'];trim=E['trim'];glass=E['glass'];alloy=E['alloy'];glow=E['head'];amber=E['amber']
 for k in list(G):
  if k[0] in ['Shell','Greenhouse','Roof','Pillar A','Pillar B','Pillar C','Stamped arch return','Underbody','Side skirt','Mirror cap','Mirror arm','Head bezel','Head lens','Corner blink','Upper grille','Front splitter']:del G[k]
 def lerp(a,b,t):return a+(b-a)*t
 def clamp(x,a,b):return max(a,min(b,x))
 def profile(z,rows):
  i=next((i for i in range(len(rows)-1) if rows[i][0]<=z<rows[i+1][0]),len(rows)-2)
  a,b=rows[i],rows[i+1];t=clamp((z-a[0])/(b[0]-a[0]),0,1);return [lerp(v,q,t) for v,q in zip(a[1:],b[1:])]
 rows=[(-2.16,.758,.237,.657,.849),(-2.03,.823,.216,.719,.875),(-1.73,.834,.191,.755,.893),(-1.30,.844,.177,.769,.895),(-.71,.832,.170,.740,.851),(.12,.824,.166,.722,.833),(.72,.829,.174,.716,.823),(1.255,.847,.183,.707,.800),(1.64,.845,.200,.683,.755),(1.96,.809,.233,.639,.688),(2.14,.724,.274,.601,.641)]
 zs=sorted(set([round(-2.16+4.30*i/185,6) for i in range(186)]+[a[0] for a in rows]+[ax+q for ax in (-1.295,1.255) for q in (-.369,-.361,-.350,.350,.361,.369)]));shell=[]
 for z in zs:
  hw,base,should,crown=profile(z,rows);ax=min((-1.295,1.255),key=lambda c:abs(c-z));dz=z-ax;R=.359
  # Along the sill the cut reaches the wheel centre before the circular lip begins.
  # No face spans the hole: both flanges end on its boundary.
  if abs(dz)<=R:
   low=.324+sqrt(max(0,R*R-dz*dz));inwell=1
  else:
   h=clamp((.391-abs(dz))/.032,0,1);h=h*h*(3-2*h);low=lerp(base,.324,h);inwell=h
  top=max(should,low+.040);blister=.035*exp(-(dz/.45)**4);w=hw+blister
  yl=low;mid=lerp(yl,top,.55);belt=top+.027
  half=[(.607,yl+.008),(.648,yl+.003),(w-.032,yl+.001),(w-.008,yl+.006),(w+.001,yl+.017),(w+.003,mid),(w+.001,top-.014),(w-.006,top),(w-.025,belt),(w-.068,lerp(belt,crown,.47)),(w*.71,lerp(belt,crown,.82)),(w*.31,crown-.004)]
  shell.append([(-xx,yy,z)for xx,yy in half]+[(0,crown,z)]+[(xx,yy,z) for xx,yy in half[::-1]])
 loft('Folded outer skin',paint,shell,False)
 box('Stiff sill cross floor',trim,0,.197,-.01,1.25,.063,3.86)
 # Inner cylindrical wheel buckets and folded lip. Reversed inner normals face the tyre.
 fib=mat('Coupe wheel house felt',(28,29,31),.98)
 for side in [-1,1]:
  for ax in (-1.295,1.255):
   path=[];liner=[]
   for j in range(77):
    a=(-.105+1.210*j/76)*pi;z=ax+.359*cos(a);hw=profile(z,rows)[0];w=hw+.035*exp(-((z-ax)/.45)**4)
    path.append([(side*(w+off),.324+r*sin(a),ax+r*cos(a)) for off,r in [(-.038,.359),(-.006,.359),(.001,.363),(.003,.370),(-.002,.377)]])
    liner.append([(side*x,.324+r*sin(a),ax+r*cos(a)) for x,r in [(.596,.360),(.657,.376),(.747,.379),(w-.030,.363)]])
   for n,m,curve in [('Wing shut lip',paint,path),('Tyre housing',fib,liner)]:
    nv=len(curve[0]);vs=sum(curve,[]);fs=[]
    for j in range(len(curve)-1):
     for i in range(nv-1):
      q=(j*nv+i,(j+1)*nv+i,(j+1)*nv+i+1,j*nv+i+1);fs.append(q if side<0 else q[::-1])
    part(n,m,vs,fs)
  box('Rocker beneath door',paint,side*.822,.186,-.02,.067,.055,1.75)
 def orth_strip(n,m,pts,width,thick):
  vs=[];fs=[]
  for i,pp in enumerate(pts):
   p=Vector(pp);t=(Vector(pts[min(len(pts)-1,i+1)])-Vector(pts[max(0,i-1)])).normalized()
   u=Vector((1,0,0));u=(u-t*t.dot(u)).normalized();v=t.cross(u).normalized()
   for k in range(10):vs.append(tuple(p+u*(width*cos(2*pi*k/10))+v*(thick*sin(2*pi*k/10))))
   if i:
    for k in range(10):
     j=(i-1)*10+k;h=(i-1)*10+(k+1)%10;fs.append((j,h,h+10,j+10))
  part(n,m,vs,fs)
 def patch(n,m,fn,nx,ny,out):
  vs=[fn(i/nx,j/ny) for j in range(ny+1) for i in range(nx+1)];fs=[]
  for j in range(ny):
   for i in range(nx):
    k=j*(nx+1)+i;q=(k,k+1,k+nx+2,k+nx+1)
    normal=(Vector(vs[q[1]])-Vector(vs[k])).cross(Vector(vs[q[2]])-Vector(vs[k]));fs.append(q if normal.dot(Vector(out))>=0 else q[::-1])
  part(n,m,vs,fs)
 # Ruled, bowed front and rear laminated panes. No polygon shares a vertex normal
 # with a side window or the roof; highlights remain continuous inside each pane.
 glass.diffuse_color=(.032,.046,.05,1);bs=glass.node_tree.nodes['Principled BSDF'];bs.inputs['Base Color'].default_value=glass.diffuse_color;bs.inputs['Roughness'].default_value=.21;bs.inputs['Metallic'].default_value=.05;bs.inputs['Alpha'].default_value=.78;glass.surface_render_method='DITHERED'
 def pane(front,u,t):
  x=2*u-1;w=lerp(.723 if front else .711,.583 if front else .594,t)
  y=lerp(.813 if front else .895,1.315 if front else 1.318,t)+.026*(1-x*x)*t
  z=lerp(.962 if front else -1.593,.234 if front else -.785,t)+(.062 if front else -.055)*(1-x*x)*sin(pi*(.17+.67*t))
  return (x*w,y,z)
 for f in [True,False]:
  patch('Raked front glass' if f else 'Rear window glass',glass,lambda u,t:pane(f,u,t),32,12,(0,1,1 if f else -1))
  for side in [0,1]:
   pts=[pane(f,side,j/22) for j in range(23)];orth_strip('Window rubber gasket',trim,pts,.021,.014)
   pts=[(px+(-.018 if side==0 else .018),py+.011,pz)for px,py,pz in pts];orth_strip('Painted window flange',paint,pts,.029,.022)
  for t in [0,1]:orth_strip('Window rubber gasket',trim,[pane(f,i/40,t) for i in range(41)],.012,.011)
 def rooftop(u,t):
  x=2*u-1;z=lerp(-.787,.236,t);w=.594-.011*t+.014*sin(pi*t)
  return (x*w,1.317+.015*sin(pi*t)+.036*(1-x*x),z)
 patch('Stamped coupe roof',paint,rooftop,28,24,(0,1,0))
 for side in [0,1]:
  sign=-1 if side==0 else 1
  orth_strip('Roof drip channel',paint,[rooftop(side,i/30)for i in range(31)],.023,.019)
  def sidepane(u,t):
   lo=lerp(-1.36,.88,u);hi=lerp(-.79,.223,u);z=lerp(lo,hi,t)
   x=sign*(lerp(.727,.593,t)+.014*sin(pi*u)*sin(pi*t));y=lerp(.862-.021*u,1.305+.014*sin(pi*u),t)
   return (x,y,z)
  patch('Door curved glazing',glass,sidepane,25,12,(sign,0,0))
  for j in [0,1]:orth_strip('Door glass run',trim,[sidepane(i/26,j)for i in range(27)],.010,.013)
  orth_strip('Slim B pillar',trim,[sidepane(.413,j/20)for j in range(21)],.028,.020)
  # C-pillar fills the taper between backlight and rear quarter glass.
  patch('Sail panel',paint,lambda u,t:tuple(lerp(x,y,u)for x,y in zip(pane(False,side,t),sidepane(0,t))),8,14,(sign,.4,-.2))
  orth_strip('Mirror black stalk',trim,[(sign*.703,.874,.554),(sign*.784,.875,.54),(sign*.858,.914,.517)],.024,.019)
  patch('Aero mirror cap',paint,lambda u,t:(sign*(.843+.094*cos((u-.5)*pi*1.65)*sin(pi*t)),.912+.050*cos(pi*t),.511+.087*sin((u-.5)*pi*1.65)*sin(pi*t)),24,14,(sign,0,0))
 # Deep cabin, parcel shelf and two dark fabric silhouettes remain behind the tinted panes.
 cloth=mat('Coupe static interior cloth',(37,39,40),.93)
 box('Parcel shelf',cloth,0,.818,-1.21,1.34,.047,.51)
 box('Interior cowl',cloth,0,.796,.674,1.36,.12,.43)
 for side in [-1,1]:
  box('Seatback',cloth,side*.336,.785,-.235,.391,.412,.142,pitch=-.13)
  box('Narrow headrest',cloth,side*.336,1.025,-.273,.216,.151,.126,pitch=-.10)
 # Bumper skins wrap back at the corners. The central mouth, air slots and lamp
 # cavities have inset returns, not a solid cuboid with flat rectangles in front.
 for k in list(G):
  if k[0] in ['Lower intake','Front plate','Plate green','Front splitter','Rear plate','Pressed licence recess','Pressing lip below trunk','Tail bezel','Lower textured apron','Rear wing lip']:del G[k]
 def fz(x,y):
  a=abs(x);return 2.184-.162*(a/.81)**3+.016*exp(-((y-.430)/.13)**2)-.030*max(0,(.33-y)/.13)
 def rz(x,y):return -2.178+.118*(abs(x)/.82)**3-.018*exp(-((y-.49)/.12)**2)
 def recess(n,fn,x0,x1,y0,y1,sgn):
  # Parametric bevelled jamb and dark bottom, surrounding painted skin omitted.
  wr=(x1-x0)/2;hr=(y1-y0)/2;cx=(x0+x1)/2;cy=(y0+y1)/2
  edge=[]
  for i in range(48):
   a=2*pi*i/48;c=cos(a);ss=sin(a);edge.append((cx+wr*(1 if c>=0 else -1)*abs(c)**.36,cy+hr*(1 if ss>=0 else -1)*abs(ss)**.44))
  outer=[];inner=[]
  for scale,dz in [(1.035,.001),(1.004,.006),(.961,.004),(.925,-.014),(.865,-.046)]:
   pts=[(cx+(x-cx)*scale,cy+(y-cy)*scale,fn(cx+(x-cx)*scale,cy+(y-cy)*scale)+dz*sgn) for x,y in edge]
   outer.append(pts)
  for j in range(len(outer)-1):
   vs=outer[j]+outer[j+1];fs=[]
   for i in range(48):q=(i,(i+1)%48,48+(i+1)%48,48+i);fs.append(q if sgn>0 else q[::-1])
   part(n+' rolled aperture',paint if j<2 else trim,vs,fs)
  q=tuple(range(48));part(n+' recessed liner',trim,outer[-1],[q if sgn>0 else q[::-1]])
 def panel(n,m,fn,x0,x1,y0,y1,nx,ny,holes,sgn):
  vs=[];fs=[]
  for j in range(ny+1):
   y=lerp(y0,y1,j/ny)
   for i in range(nx+1):
    x=lerp(x0,x1,i/nx);vs.append((x,y,fn(x,y)))
  for j in range(ny):
   for i in range(nx):
    x=lerp(x0,x1,(i+.5)/nx);y=lerp(y0,y1,(j+.5)/ny)
    if any((abs((x-(l+r)/2)/((r-l)*.5))**5+abs((y-(b+t)/2)/((t-b)*.5))**5)<1.01 for l,r,b,t in holes):continue
    k=j*(nx+1)+i;q=(k,k+1,k+nx+2,k+nx+1);fs.append(q if sgn>0 else q[::-1])
  part(n,m,vs,fs)
 holes=[(-.390,.390,.285,.421),(-.665,-.476,.309,.394),(.476,.665,.309,.394),(-.247,.247,.519,.586)]
 panel('Moulded front valance',paint,fz,-.751,.751,.236,.645,104,25,holes,1)
 for j,(l,r,b,t) in enumerate(holes):
  recess('Face aperture '+str(j),fz,l,r,b,t,1)
  for k in range(2 if j else 3):
   yy=lerp(b,t,(k+1)/(3 if j else 4));pts=[(x,yy,fz(x,yy)-.024) for x in [lerp(l+.014,r-.014,i/12) for i in range(13)]];orth_strip('Grille slats',trim,pts,.0016,.0039)
 # Original thin wrap-around headlight silhouette; twin optical bowls in a smoked body.
 for side in [-1,1]:
  outline=[(.281,.558),(.325,.548),(.505,.551),(.675,.578),(.745,.607),(.747,.646),(.684,.657),(.504,.640),(.345,.627),(.290,.609)]
  def lampshape(scale,dz):
   return [(side*(.51+(x-.51)*scale),.604+(y-.604)*scale,fz(x,y)+dz) for x,y in outline]
  areas=[lampshape(1.035,.003),lampshape(1,.012),lampshape(.930,.013),lampshape(.922,.016)]
  for j in range(3):
   vv=areas[j]+areas[j+1];fs=[]
   for i in range(len(outline)):
    q=(i,(i+1)%len(outline),len(outline)+(i+1)%len(outline),len(outline)+i);fs.append(q if side>0 else q[::-1])
   part('Moulded headlight outer shell',trim if j!=1 else alloy,vv,fs)
  q=tuple(range(len(outline)));part('Headlight dark optic carrier',trim,areas[-1],[q if side>0 else q[::-1]])
  for x,y,r in [(.383,.590,.032),(.487,.598,.036),(.595,.608,.028)]:
   z=fz(x,y)+.022
   E['cyl']('Concentric reflector bowl',alloy,side*x,y,z,r,.008,32,axis='z')
   E['cyl']('Reflector luminous filament',glow,side*x,y,z+.006,r*.38,.006,20,axis='z')
  E['cyl']('Amber reflector pocket',amber,side*.690,.623,fz(.69,.623)+.018,.012,.009,16,axis='z')
  # A thin contoured glass edge catches grazing light without flooding the whole lamp.
  orth_strip('Headlight clear upper edging',alloy,[(side*x,y,fz(x,y)+.018) for x,y in outline[5:10]],.0016,.0018)
 # Belly pan and paint return at the outer moulding, shaped around the corner rather than square wings.
 for side in [-1,1]:
  vs=[];fs=[]
  for j in range(23):
   y=lerp(.238,.635,j/22)
   for i in range(12):
    t=i/11;x=side*(.749+.045*sin(t*pi/2));z=fz(.749,y)-.108*t;vs.append((x,y,z))
   if j:
    for i in range(11):
     k=(j-1)*12+i;q=(k,k+1,k+13,k+12);fs.append(q if side>0 else q[::-1])
  part('Front wrap round corner',paint,vs,fs)
  orth_strip('Lower bumper beading',trim,[(side*x,.245+abs(x)*.009,fz(x,.245)+.007) for x in [i*.735/24 for i in range(25)]],.004,.006)
 rearholes=[(-.228,.228,.454,.631)]
 panel('Rear valance moulding',paint,rz,-.766,.766,.243,.844,90,24,rearholes,-1)
 recess('Rear registration plinth',rz,*rearholes[0],-1)
 box('Rear licence registration',E['plate'],0,.541,-2.155,.324,.161,.011)
 box('Front licence registration',E['plate'],0,.475,2.203,.324,.161,.013)
 for side in [-1,1]:
  for k in range(2):E['cyl']('Registration fixings',alloy,side*.133,.531,2.211,.0032,.002,10,axis='z')
