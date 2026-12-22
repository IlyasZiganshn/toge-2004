"""Period coupe: crowned tyres, open cast spokes, ventilated discs and layered rear lights.
Original geometry, metres; local +Z is forward. Not captured from the reference."""
def details(E):
 from math import pi,cos,sin
 G=E['groups'];part=E['part'];paint=E['paint'];trim=E['trim'];alloy=E['alloy'];tail=E['tail'];box=E['box'];cyl=E['cyl'];mat=E['mat']
 for k in list(G):
  if k[0] in ['Tyre','Rim lip','Rotor','Spoke','Hub','Brake drum','Wheel well','Tail inner','Tail outer','Rear diffuser']:del G[k]
 sidewall=mat('Coupe sidewall',(38,40,41),.90);drum=mat('Coupe grain iron',(92,87,79),.55,.67)
 face=mat('Coupe cast graphite',(120,125,128),.35,.69);lens=mat('Coupe smoked enclosure',(60,32,31),.23,.16)
 def revolve(n,m,side,z,profile,N=48):
  vs=[];fs=[]
  for x,r in profile:
   for i in range(N):
    a=2*pi*i/N;vs.append((side*x,.324+r*cos(a),z+r*sin(a)))
  for k in range(len(profile)-1):
   for i in range(N):
    ix=k*N+i;jx=k*N+(i+1)%N
    q=(ix,jx,jx+N,ix+N);fs.append(q if side<0 else q[::-1])
  part(n,m,vs,fs)
 for side in (-1,1):
  for z in (-1.295,1.255):
   revolve('Crowned tread',trim,side,z,[(.697,.230),(.706,.293),(.727,.314),(.745,.322),(.765,.325),(.850,.325),(.878,.320),(.893,.308),(.898,.294)])
   revolve('Sidewall recessed bead',sidewall,side,z,[(.898,.294),(.906,.274),(.908,.251),(.905,.236),(.897,.221),(.902,.209)])
   revolve('Forged annular rim lip',alloy,side,z,[(.865,.211),(.900,.230),(.912,.229),(.915,.223),(.907,.217),(.890,.208),(.884,.198),(.808,.198)])
   revolve('Iron rotor',drum,side,z,[(.867,.067),(.867,.164),(.878,.164),(.878,.067)])
   revolve('Raised hub',face,side,z,[(.874,.066),(.908,.065),(.917,.058),(.917,.005)],32)
   for i in range(5):
    a=2*pi*i/5+.23;ls=[(.047,-.021,.010,.914),(.101,-.030,.015,.903),(.157,-.023,.018,.896),(.209,-.014,.018,.896),(.215,-.012,.018,.890)]
    vs=[];fs=[]
    for r,offset,width,x in ls:
     for dx,dw in [(0,-1),(.004,-.72),(.004,.72),(0,1),(-.015,.82),(-.015,-.82)]:
      v=offset+width*dw;vs.append((side*(x+dx),.324+r*cos(a)-v*sin(a),z+r*sin(a)+v*cos(a)))
    for k in range(len(ls)-1):
     for j in range(6):
      q=(6*k+j,6*k+(j+1)%6,6*(k+1)+(j+1)%6,6*(k+1)+j);fs.append(q if side>0 else q[::-1])
    part('Swept forged spoke',face,vs,fs)
    cyl('Wheel nut',alloy,side*.918,.324+.041*cos(a),z+.041*sin(a),.008,.011,6,axis='x')
   # curved side fender rolled lip, interrupted by sill at the tyre bottom.
   vs=[];fs=[]
   for i in range(57):
    a=(-.235+1.47*i/56)*pi
    for x,r in [(.852,.354),(.876,.351),(.886,.342),(.878,.333)]:
     vs.append((side*x,.324+r*sin(a),z+r*cos(a)))
   for i in range(56):
    for j in range(3):
     k=i*4+j;q=(k,k+1,k+5,k+4);fs.append(q if side>0 else q[::-1])
   part('Stamped arch return',paint,vs,fs)
  for xx,r,y in [(.61,.065,.68),(.43,.054,.68)]:
   # optical cavities, concentric stepped lenses, several machined rings.
   cyl('Smoked tail bezel',lens,side*xx,y,-2.178,r*1.17,.024,40,axis='z')
   cyl('Tail lens',tail,side*xx,y,-2.194,r*.93,.015,40,axis='z')
   for rr in [.38,.69,.86]:
    vs=[];fs=[]
    for k in range(33):
     a=2*pi*k/32
     for dr,dz in [(-.002,0),(.002,.0025),(.003,0)]:
      vs.append((side*xx+(r*rr+dr)*cos(a),y+(r*rr+dr)*sin(a),-2.202-dz))
    for k in range(32):
     for j in range(2):
      i=k*3+j;fs.append((i,i+3,i+4,i+1))
    part('Optical tail fluting',lens,vs,fs)
 # Recessed license pocket with overhanging trunk lip instead of one flat bumper rectangle.
 box('Lower textured apron',trim,0,.265,-2.154,1.37,.114,.092)
 box('Pressed licence recess',trim,0,.558,-2.163,.440,.209,.019)
 box('Pressing lip below trunk',paint,0,.689,-2.165,.48,.023,.052)
