"""Original 1999 Gunma coupe interior. Distances in metres about a seated driver.
Loaded by cockpit.py before saving the editable scene; photometry/radio/needles are runtime.
The stamped dash skin, optical tunnel and door-card profiles have actual returns and thickness.
"""
def build_coupe99(E):
 import math,bpy
 from math import sin,cos,pi,exp
 mesh=E['add_mesh']; obj=E['add_obj']; loft=E['loft_rings'];tube=E['sweep_tube'];box=E['bevel_box'];mat=E['make_mat']; ring=E['add_ring_torus']
 get=lambda n:bpy.data.materials[n]
 vinyl=get('DashVinyl');upper=get('DashUpper');soft=get('SoftRubber');hide=get('SportLeather');trim=get('SatinTrim');alloy=get('BrushedAlloy')
 satin=mat('Moulded graphite',(63,66,68),.51,.025); insert=mat('Door woven moquette',(55,61,62),.94); thread=mat('Waxed grey thread',(86,78,68),.92); lower=mat('Warm French grey moulding',(66,64,62),.72);void=mat('Vent antireflection flock',(15,16,16),.98)
 # Replace, don't overlay the old shell, tubular visor, toy spokes and block door cards.
 prefixes=('DashBody','DashUpperPad','AirbagLid','DefrostSlot','CowlTrim','Glovebox','DashAccent','ClusterBackplate','BinnacleHood','BinnacleInnerLiner','ClusterLip','DoorRail','DoorCard','DoorBolster','DoorSillTrim','SpokeCore','SpokeAlloy','SpokeHole','SpokeFlare','WheelStitch','WheelRim','WheelGrip','TopMarker','AirbagBase','AirbagCap','Emblem','StackShell','StackTrimFrame','StackSideFlare','VentOuter','VentInner','VentBack','VentBlade','VentTab','RadioAccentBar','CenterVentBezel','CenterVentWell','CenterLouver_','CenterVentTab_')
 for o in list(bpy.data.objects):
  if o.type=='MESH' and o.name.startswith(prefixes):bpy.data.objects.remove(o,do_unlink=True)
 def shape(a,k):return math.copysign(abs(a)**k,a)
 def plate(name,m,outline,levels,parent=None):
  cx=sum(x for x,y in outline)/len(outline);cy=sum(y for x,y in outline)/len(outline)
  return loft(name,m,[[(cx+(x-cx)*sx,cy+(y-cy)*sy,z) for x,y in outline] for z,sx,sy in levels],parent)
 def ellipse(cx,cy,rx,ry,p=.54,n=48):return [(cx+rx*shape(cos(2*pi*i/n),p),cy+ry*shape(sin(2*pi*i/n),p)) for i in range(n)]
 def interpolate(out,n=3):
  # Closed Catmull-Rom, knots spaced by authored feature lines.
  h=len(out);ret=[]
  for i in range(h):
   for k in range(n):
    t=k/n;P=[out[(i+j)%h] for j in (-1,0,1,2)]
    ret.append(tuple(.5*(2*p1+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t) for p0,p1,p2,p3 in zip(*P)))
  return ret
 # One injection-moulded upper shell: curved screen/cowl, passenger knee return,
 # stepped instrument recess. The face recedes around both working instruments.
 outer=[]; browline=[]; waistband=[];pax=[]
 for i in range(81):
  x=-1.15+1.56*i/80;drivers=exp(-((x+.004)/.258)**4);centre=exp(-((x+.423)/.16)**4)
  edge=abs((x+.37)/.80)**2.5; z=-.668+.063*edge-.117*drivers-.061*centre
  cowl=-1.105+.059*edge
  y=-.323-.019*edge+.015*exp(-((x+.74)/.44)**2)
  # Consecutive non-coplanar returns create broad grazing reflections over soft tooling.
  pr=[(-.602,z-.220),(-.607,z-.108),(-.594,z-.047),(-.565,z+.011),(-.487,z+.018),(-.439,z+.028),(-.411,z+.040),(-.391,z+.043),(-.371,z+.036),(y-.017,z+.014),(y+.004,z-.026),(y+.014,z-.086),(y+.018,(z+cowl)/2),(y+.003,cowl+.058),(y-.018,cowl+.014),(y-.030,cowl-.012),(-.56,cowl+.025)]
  outer.append([(x,h,d) for h,d in pr]);waistband.append((x,-.414-.008*edge+.012*centre,z+.041))
  if x<-.58: pax.append((x,-.414-.008*edge,z+.043))
 loft('IP_Monocoque_Dash_Upper',upper,outer)
 if pax:tube('Passenger parting line',soft,pax,.0024,sides=6)
 def shelf(name,lo,hi,base,matl):
  rings=[]
  for i in range(30):
   x=lo+(hi-lo)*i/29;edge=abs((x+.37)/.8)**2.5;z=-.646+.058*edge
   rings.append([(x,y,z+d) for y,d in [(-.600,-.108),(-.604,-.034),(-.586,.004),(-.505,.010),(-.456,.015),(-.442,.006),(-.447,-.013),(-.493,-.048)]])
  loft(name,matl,rings)
 shelf('Glovebox soft knee return',-1.12,-.576,-.52,lower)
 box('Glovebox lock recess',void,-.852,-.466,-.609,.075,.020,.012,.004)
 box('Glovebox flush pawl',satin,-.852,-.464,-.602,.059,.009,.009,.002)
 # Cowl demister slots follow the windscreen plan curvature, louvres housed in recessed trays.
 for j,x0 in enumerate([-.86,-.60,-.34,-.08,.18]):
  yy=-.305-.014*abs((x0+.37)/.79); zz=-1.045+.045*abs((x0+.37)/.79)**2
  box('Demister surround',soft,x0,yy,zz,.197,.008,.043,.006)
  for k in range(3): box('Demister rib',satin,x0,yy+.004,zz-.013+k*.013,.182,.004,.003,.0008)
 # Deep moulded curved instrument hood. A continuous U-shaped transverse shell,
 # starts behind the deck, rises, then rolls over to its dark undersurface.
 panel=bpy.data.objects['BinnacleMount']
 arch=[]
 for j in range(65):
  a=pi*(1.032-1.064*j/64);c=cos(a);s=sin(a);x=.233*c
  height=-.040+.160*max(0,s)**.78
  front=.094+.040*max(0,s)-.012*abs(c)
  arch.append([(x*scale,height+dy,front+dz) for scale,dy,dz in [(1.01,-.010,-.191),(1.026,.007,-.162),(1.040,.019,-.099),(1.026,.019,-.025),(1.004,.010,.002),(.990,.000,.005),(.969,-.004,-.008),(.970,-.010,-.069),(.976,-.013,-.143)]])
 loft('A99 visor canopy',vinyl,arch,panel)
 liner=[[(xx*.972,yy-.008,zz-.008) for xx,yy,zz in sl[4:8]] for sl in arch]
 loft('Needle tunnel flock lining',void,liner,panel)
 outline=interpolate([(-.226,-.076),(-.232,-.030),(-.200,.045),(-.119,.093),(-.018,.104),(.095,.095),(.18,.064),(.226,.009),(.229,-.049),(.199,-.079),(.04,-.089),(-.13,-.086)])
 plate('Glasshouse cluster tub',soft,outline,[(.008,.90,.86),(.036,1.,1.),(.062,1.,1.),(.069,.974,.966)],panel)
 # Stepped deep instrument barrels with brushed-silver S15 bezel rings & subtle inner trim.
 bezel_silver=mat('Cluster brushed silver',(178,184,190),.26,.82)
 for cx,cy,r in [(0,.008,.0735),(-.131,-.003,.053),(.138,.022,.036),(.142,-.050,.023)]:
  rings=[]
  for k,(rr,z) in enumerate([(r+.010,.068),(r+.0095,.077),(r+.0055,.0875),(r+.0015,.089),(r-.0002,.084),(r-.0008,.077),(r+.0002,.073)]):
   rings.append([(cx+rr*cos(2*pi*i/60),cy+rr*sin(2*pi*i/60),z) for i in range(60)])
  loft('Cut instrument bezel',bezel_silver,rings,panel,False)
 # Brushed metallic instrument cluster face plate bridging the 3 dials (authentic S15 signature look!)
 plate('ClusterSilverTrim',bezel_silver,outline,[(.069,.92,.89),(.072,.90,.87)],panel)
 # Subtle dark warning-light indicator recesses between speed/tach and tach/fuel dials
 for wx,wy in [(-.077,.052),(-.077,.034),(.085,.052),(.085,.034)]:
  box('ClusterTellRecess',void,wx,wy,.076,.014,.012,.008,.002,parent=panel)
 # Reprofiled S15-inspired metallic-silver waterfall center stack framing radio, HVAC & twin vents.
 st=bpy.data.objects['CenterStack']
 stack_silver=mat('Stack metallic silver',(116,122,130),.36,.58)
 stack_dark=mat('Stack deep surround',(30,33,38),.72,.04)
 contour=interpolate([(-.148,.094),(-.119,.116),(.114,.121),(.147,.098),(.148,.035),(.135,-.077),(.126,-.186),(.101,-.302),(.073,-.324),(-.093,-.325),(-.118,-.300),(-.151,-.102),(-.157,.024)])
 plate('Center waterfall soft bolster',vinyl,contour,[(-.132,1.18,1.02),(-.065,1.13,1.035),(-.008,1.06,1.02),(.030,1.0,1.0),(.044,.96,.977)],st)
 # Iconic metallic silver lower stack surround (matching 02_silvia_s15_dashboard.jpg) - proud of StackFaceplate!
 lower_face=interpolate([(-.130,.008),(.130,.008),(.124,-.186),(.098,-.296),(.070,-.316),(-.088,-.316),(-.112,-.294),(-.130,-.102)])
 plate('Waterfall silver faceplate',stack_silver,lower_face,[(.042,.99,.99),(.0495,.965,.98)],st)
 plate('Waterfall centre panel recess',stack_dark,contour,[(.040,.932,.957),(.0425,.920,.944)],st)
 for side in [-1,1]:
  tube('Center stack parting return',stack_silver,[(side*.129,.083,.045),(side*.125,.04,.046),(side*.118,-.13,.046),(side*.095,-.265,.044)],.0024,sides=7,parent=st)
 # Iconic TWIN round brushed-silver center air vents (NOT 3 stacked vents!) + driver & passenger vents.
 def outlet(g,r):
  for name,m,profile in [('Moulded recessed register',bezel_silver,[(.99,-.009),(1.06,-.005),(1.095,.003),(1.03,.008),(.92,.0085),(.88,.003),(.88,-.010)]),('Black flock vent tunnel',void,[(.90,.004),(.85,-.006),(.76,-.016),(.25,-.017),(.06,-.017)])]:
   rings=[[(r*rr*cos(2*pi*i/48),r*rr*sin(2*pi*i/48),z) for i in range(48)] for rr,z in profile]
   loft(name,m,rings,g,False)
  for j in range(-2,3):
   yy=r*.28*j;half=(max(.0,(r*.84)**2-yy*yy))**.5
   box('Circular duct pivoting shutter',satin,0,yy,.003,2*half,.0026,.009,.0008,rot=(-.32,0,0),parent=g)
  box('Serrated register thumb tab',bezel_silver,.002,.001,.0085,r*.36,.005,.006,.001,parent=g)
 # Twin large iconic S15 center round vents
 for x in [-.064,.064]:
  g=obj('Centre fresh-air register',None,(x,.058,.055),(0,0,0),st);outlet(g,.0415)
 # Sculpted red hazard button between vents and radio
 box('HazardRedCap',mat('Hazard red cap',(195,38,32),.42,.04),0,.014,.054,.024,.014,.012,.003,parent=st)
 # Outer round vents with silver bezel rings
 for x,w in [(-.97,.044),(.298,.040)]:
  g=obj('Outer fresh-air register',None,(x,-.359,-.626),(-.28,(-.20 if x>0 else .21),0));outlet(g,w)
 # Sculpted right A-pillar 52mm boost gauge pod seamlessly molded flush onto the right A-pillar!
 pod_cup=obj('APillarBoostPod',None,(.330,-.166,-.822),(-.12,-.30,0))
 pod_rings=[[(r*cos(2*pi*i/32),r*sin(2*pi*i/32),z) for i in range(32)] for r,z in [(.0335,.006),(.033,-.008),(.0315,-.034),(.027,-.058),(.018,-.072)]]
 loft('APillarPodCup',vinyl,pod_rings,pod_cup,False)
 # Molded mounting cradle connecting pod cup flush onto the right A-pillar trim
 tube('APillarPodMount',vinyl,[(.014,-.004,-.026),(.040,-.018,-.024),(.064,-.030,-.014)],[.030,.032,.034],sides=12,parent=pod_cup)
 # Door stamping with scalloped shoulders, raked woven insert and floating pull.
 for side in (-1,1):
  X=-.37+side*.769
  def door_x(u):return X-side*u
  rings=[];fabric=[];arm=[]
  for j in range(63):
   t=j/62;z=-.83+1.46*t;should=.035*sin(pi*t)**1.3;rise=.049*exp(-((t-.72)/.26)**2)
   top=-.233+.031*t;bot=-.790+.038*t
   row=[(0,bot),(.045,bot+.014),(.077,bot+.066),(.069,-.603+rise),(.078,-.549+rise),(.111,-.478+rise),(.118,-.451+rise),(.096,-.429+rise),(.067,-.432+rise),(.050,-.405+rise),(.043,-.336+rise),(.055,top-.052),(.055,top-.019),(.042,top),(.013,top+.004),(-.012,top-.011),(-.017,bot+.022)]
   rings.append([(door_x(u+should*.2),y,z) for u,y in row])
   if .12<t<.80:
    a=(t-.12)/.68;gate=sin(pi*a)**.43;cy=-.383+.022*t+rise
    fabric.append([(door_x(.067+du),cy+dy*gate,z) for du,dy in [(0,-.043),(.006,-.039),(.011,-.016),(.009,.025),(.005,.038),(0,.043),(-.005,.036),(-.007,-.029)]])
   if .20<t<.72:
    a=(t-.20)/.52;gate=.16+.84*sin(pi*a)**.42;cy=-.465+rise
    arm.append([(door_x(.074+du*gate),cy+dy*gate,z) for du,dy in [(0,-.032),(.051,-.025),(.061,-.005),(.057,.014),(.039,.022),(.002,.022),(-.003,.013)]])
  loft('Door full-depth panel '+str(side),satin,rings);loft('Door woven insert '+str(side),insert,fabric);loft('Soft armrest and pull '+str(side),hide,arm)
  pts=[(door_x(.101),-.387,-.38),(door_x(.116),-.381,-.353),(door_x(.130),-.372,-.299),(door_x(.117),-.363,-.256)]
  tube('Door opening lever',trim,pts,[.005,.008,.009,.005],sides=10)
  for j in range(2 if side==1 else 1):box('Power window rocker',soft,door_x(.125),-.439,-.382+j*.044,.031,.009,.033,.003,rot=(-.13,0,0))
 # OEM-size 356mm rim, separately skinned with thumb shelves. Domed horn pad
 # uses an original asymmetric shield outline instead of a cube, covers the actual spoke roots.
 wh=bpy.data.objects['Wheel']
 wheelpts=[];rads=[]
 for i in range(128):
  a=2*pi*i/128;c=cos(a);s=sin(a);grip=exp(-((abs(c)-.946)/.10)**2)*max(0,s);wheelpts.append((.178*c,.176*s-.001,-.004+.002*s));rads.append(.0164+.0056*grip)
 tube('Stock leather rim',hide,wheelpts,rads,18,aspect_y=1.055,parent=wh,closed_loop=True)
 for a0 in [0,pi]:
  pts=[];rad=[]
  for i in range(29):
   a=a0-.53+1.06*i/28;pts.append((.178*cos(a),.176*sin(a)-.001,-.004+.002*sin(a)));rad.append(.0168+.0017*sin(pi*i/28)**.44)
  tube('Fine-grain grip inset',get('PerfLeather'),pts,rad,14,parent=wh)
 # Interrupted baseball stitching on the visible inner seam, not a single red ring.
 for k in range(76):
  a=2*pi*k/76; da=.025
  tube('Saddle stitch',thread,[(r*cos(t),r*sin(t)-.001,z) for r,t,z in [(.165,a,.005),(.164,a+da,.007),(.165,a+2*da,.007)]],.00055,sides=4,parent=wh)
 horn=interpolate([(-.107,.024),(-.093,.047),(-.054,.053),(-.013,.054),(.050,.052),(.090,.046),(.106,.026),(.089,-.010),(.066,-.026),(.027,-.054),(0,-.062),(-.027,-.055),(-.070,-.027),(-.087,-.012)])
 plate('Horn pad gasket',soft,horn,[(-.022,.98,.95),(.006,1,1),(.012,1.0,1.0)],wh)
 plate('Integral horn and airbag cushion',hide,horn,[(.010,1,1),(.022,.991,.99),(.039,.917,.90),(.045,.707,.70),(.046,.52,.52)],wh)
 for s in [-1,1]:
  outline=interpolate([(s*.072,.028),(s*.114,.033),(s*.151,.049),(s*.173,.053),(s*.178,.018),(s*.159,.004),(s*.095,-.011),(s*.070,-.026)])
  plate('Raked wing spoke',hide,outline,[(-.017,.91,.85),(-.008,1,1),(.012,.98,.96),(.018,.83,.72)],wh)
 foot=interpolate([(-.032,-.027),(-.016,-.068),(-.027,-.130),(-.063,-.158),(-.044,-.17),(-.008,-.151),(.011,-.150),(.045,-.17),(.061,-.157),(.024,-.129),(.015,-.068),(.032,-.029)])
 plate('Lower split fork',satin,foot,[(-.017,.91,.98),(-.008,1,1),(.008,.97,1),(.012,.89,.96)],wh)
 # Original quiet brushed signature, no manufacturer mark.
 for sx in [-1,1]:tube('Horn pad chevron',trim,[(sx*.012,.010,.047),(sx*.002,.015,.048),(sx*.005,.005,.047)],.0012,sides=6,parent=wh)
 # Footwell shroud: covers the steering shaft wiring and hides the bright backs
 # of pedals when viewed through the wheel; the pedals still exist under the dash.
 hip=[]
 for i in range(35):
  x=-.222+i*.568/34;mid=exp(-(x/.128)**2)
  hh=-.489-.055*mid; zz=-.612-.041*mid
  hip.append([(x,y,z) for y,z in [(hh-.018,zz-.136),(hh-.009,zz-.045),(hh,zz-.016),(hh-.008,zz+.001),(hh-.027,zz+.009),(-.632,zz+.011),(-.670+.008*mid,zz-.012),(-.683,zz-.065),(-.661,zz-.110)]])
 loft('Column knee roll and electrical access cover',vinyl,hip)
 tube('Knee panel part reveal',soft,[(-.210,-.61,-.607),(-.117,-.626,-.632),(.015,-.629,-.640),(.193,-.622,-.604),(.322,-.612,-.601)],.0019,sides=6)
 # Smaller upper weather seal and clearly separate grained inner rail. These two cross-sections
 # explain the right-side top silhouette without a silver strip or brightly lit flat slab.
 for side in (-1,1):
  X=-.37+side*.769
  def d(u,y,z):return (X-side*u,y,z)
  def sideplate(n,m,outline,depth):
   xy=interpolate(outline)
   zc=sum(z for z,y in xy)/len(xy);yc=sum(y for z,y in xy)/len(xy)
   return loft(n,m,[[d(u,yc+(y-yc)*k,zc+(z-zc)*k) for z,y in xy] for u,k in depth])
  rails=[[],[]]
  for j in range(42):
   t=j/41;z=-.86+1.60*t;yy=-.230+.035*t
   rails[0].append([d(u,yy+h,z) for u,h in [(-.008,-.018),(-.006,.003),(-.001,.012),(.007,.014),(.013,.001),(.018,-.013),(.014,-.029)]])
   rails[1].append([d(u,yy+h,z) for u,h in [(.011,-.038),(.020,-.022),(.030,-.014),(.043,-.016),(.053,-.024),(.057,-.039),(.054,-.057),(.045,-.066),(.031,-.062)]])
  loft('Glass outer pinch and flock lip',soft,rails[0]);loft('Slim upper beltline bolster',hide,rails[1])
  # Quarter-elliptical forward pull recess opens into the door, actual recess + small lever.
  face=[(-.49,-.326),(-.46,-.315),(-.33,-.319),(-.286,-.329),(-.297,-.356),(-.335,-.363),(-.46,-.359),(-.489,-.346)]
  sideplate('Recessed latch pocket flange',satin,face,[(.070,.98),(.082,1),(.086,.97)])
  sideplate('Latch pocket internal dark bowl',void,face,[(.086,.88),(.087,.84)])
  tube('Brushed door release trigger',trim,[d(.091,-.349,-.450),d(.104,-.343,-.440),d(.112,-.336,-.396),d(.105,-.333,-.344)],[.003,.006,.006,.004],sides=10)
  # Woven forward portion of the sculpted insert; follows the actual seat-side face.
  outline=[(-.64,-.390),(-.55,-.366),(-.47,-.391),(-.23,-.389),(.015,-.352),(.248,-.342),(.290,-.359),(.258,-.409),(.110,-.435),(-.195,-.457),(-.464,-.455),(-.602,-.429)]
  sideplate('Inset cloth backing welt',soft,outline,[(.080,.965),(.086,1)])
  sideplate('Raised patterned door textile',insert,outline,[(.086,.981),(.092,.955),(.094,.914)])
  tube('Armrest stitched upper edge',thread,[d(.127,-.450,-.418),d(.132,-.445,-.32),d(.130,-.431,-.16),d(.130,-.416,.025),d(.123,-.403,.143)],.00070,sides=5)
 # Island console is not a loose stereo box: side cheeks carry into the IP rail.
 for side in [-1,1]:
  lines=[]
  for k,(y,xx,d0,r,h) in enumerate([(.081,.143,-.018,.024,.042),(.054,.151,-.013,.019,.049),(.018,.152,-.008,.015,.043),(-.063,.142,-.006,.012,.044),(-.154,.132,-.012,.011,.044),(-.253,.119,-.027,.014,.046),(-.315,.105,-.061,.014,.041)]):
   lines.append([(side*(xx+r*shape(cos(2*pi*i/16),.67)),y,d0+h*shape(sin(2*pi*i/16),.61)) for i in range(16)])
  loft('Waterfall flanking cheek',vinyl,lines,st)

 # Exterior bonnet and matching fender crowns as seen FROM the RHD seat.
 # The real screen lower edge is y=-.31,z=-1.14; start below it, keep pivoted wipers clear.
 paint=mat("Gunmetal blue coupe enamel",(53,65,69),.31,.56); gap=mat("Bonnet seam seal",(20,23,24),.87)
 def zhood(t):return -1.18-1.05*t
 def yhood(t,u):return -.386-.120*t-.057*t*t+.024*(1-u*u)+.018*exp(-((abs(u)-.80)/.14)**2)*sin(pi*t*.94)
 def hw(t):return .712+.014*sin(pi*t)-.019*t*t
 rows=[]
 for j in range(43):
  t=j/42;row=[]
  for k in range(79):
   u=-1+2*k/78;row.append((-.355+hw(t)*u,yhood(t,u),zhood(t)+.055*u*u*t))
  row.extend([(row[-1][0],row[-1][1]-.015,row[-1][2]),(row[0][0],row[0][1]-.015,row[0][2])]);rows.append(row)
 loft('Pressed bonnet crown',paint,rows)
 for side in [-1,1]:
  ribs=[]
  for j in range(42):
   t=j/41;outx=-.355+side*hw(t);y=yhood(t,side);z=zhood(t)+.055*t
   ribs.append([(outx+side*x,y+oy,z) for x,oy in [(.006,-.008),(.007,.001),(.020,.014),(.047,.023),(.081,.021),(.104,.012),(.115,-.009),(.118,-.040),(.104,-.068),(.016,-.043)]])
  loft('Front wing upper crown',paint,ribs)
  tube('Bonnet shut line',gap,[(-.355+side*(hw(k/39)+.003),yhood(k/39,side)-.006,zhood(k/39)+.055*k/39) for k in range(40)],.0028,sides=6)
