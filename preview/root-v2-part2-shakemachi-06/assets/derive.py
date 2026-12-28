#!/usr/bin/env python3
"""Extend the immutable World03 lake arm along versions pinned for 2017-01-01.
No online dependencies. Reading an original TIFF with --tile optionally needs GDAL.
"""
import argparse, bisect, json, math, hashlib
from pathlib import Path
from fetch_sources import EXT
B=Path(__file__).resolve().parent
J='922090491'
TILE_URL='https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N36_00_E138_00_DEM/Copernicus_DSM_COG_10_N36_00_E138_00_DEM.tif'
TILE_MD5='990c02e5fb403cfc6898f0fa936fbcdf'
def default_base():
    for p in (B.parent.parent/'haruna-geodata',B/'world03-geodata',B.parent/'world03-geodata'):
        if (p/'haruna-road.json').is_file():return p
    raise FileNotFoundError('Pass --base DIR with prior haruna-road.json and terrain-grid.json')
def write(o,p):p.write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n',encoding='utf-8')
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def scale(lat):
    phi=math.radians(lat);a=6378137.;e2=.0066943799901413165;q=1-e2*math.sin(phi)**2
    return math.radians(1)*a*math.cos(phi)/math.sqrt(q),math.radians(1)*a*(1-e2)/q**1.5
def crop(tile,osm):
    from osgeo import gdal
    if hashlib.md5(tile.read_bytes()).hexdigest()!=TILE_MD5:raise ValueError('Unrecognised N36E138 source tile')
    ds=gdal.Open(str(tile));gt=ds.GetGeoTransform();assert ds.RasterXSize==ds.RasterYSize==3600 and gt[2]==gt[4]==0
    lon=[n['lon'] for n in osm['nodes'].values()];lat=[n['lat'] for n in osm['nodes'].values()]
    x0=math.floor((min(lon)-gt[0])/gt[1])-10;x1=math.ceil((max(lon)-gt[0])/gt[1])+10
    y0=math.floor((max(lat)-gt[3])/gt[5])-10;y1=math.ceil((min(lat)-gt[3])/gt[5])+10
    z=ds.GetRasterBand(1).ReadAsArray(x0,y0,x1-x0+1,y1-y0+1)
    assert all(math.isfinite(v) and v>0 for v in z.flat)
    return dict(dataset='Copernicus GLO-30 public 2021, N36 E138',tileURL=TILE_URL,tileContentMD5=TILE_MD5,sourcePixelWindow=[x0,y0,int(z.shape[1]),int(z.shape[0])],lon0=gt[0]+(x0+.5)*gt[1],lat0=gt[3]+(y0+.5)*gt[5],dlon=gt[1],dlat=gt[5],cols=int(z.shape[1]),rows=int(z.shape[0]),metres=[round(float(v),4) for v in z.flat],licence='COPERNICUS-NOTICE.txt',kind='digital surface model, not a road-deck survey')
def derive(old,og,osm,dem):
    nodes=osm['nodes'];ways=osm['ways'];lon0=nodes[J]['lon'];lat0=nodes[J]['lat'];mx,my=scale(lat0)
    def xy(n):return ((nodes[n]['lon']-lon0)*mx,(nodes[n]['lat']-lat0)*my)
    def sample(x,n):
        a=(lon0+x/mx-dem['lon0'])/dem['dlon'];b=(lat0+n/my-dem['lat0'])/dem['dlat'];i=math.floor(a);j=math.floor(b)
        k=dem['cols'];v=dem['metres'];assert 0<=i<k-1 and 0<=j<dem['rows']-1;a-=i;b-=j
        return (1-b)*((1-a)*v[j*k+i]+a*v[j*k+i+1])+b*((1-a)*v[(j+1)*k+i]+a*v[(j+1)*k+i+1])
    z0=sample(0.,0.);assert round(z0,3)==old['origin']['elevationM']
    oldedge=next(e for e in old['edges'] if e['id']=='lake');oldp=oldedge['points']
    points=[[oldp[-1][0],oldp[-1][2]]];ids=['922090554'];srcmarks=[]
    for wid in EXT:
        wn=ways[wid]['nodes'][::-1];assert wn[0]==ids[-1] and ways[wid]['tags']['ref']=='33';start=len(points)-1
        for nid in wn[1:]:
            a=xy(ids[-1]);b=xy(nid);length=math.dist(a,b);parts=math.ceil(length/5.);assert length>0
            for i in range(1,parts+1):
                point=[round(a[k]+(b[k]-a[k])*i/parts,3) for k in (0,1)];assert point!=points[-1];points.append(point)
            ids.append(nid)
        srcmarks.append((wid,start,len(points)-1))
    assert len(ids)==len(set(ids)) and ids[-1]=='915594904'
    d=[0.]
    for a,b in zip(points,points[1:]):d.append(d[-1]+math.dist(a,b))
    raw=[sample(*p)-z0 for p in points]
    weights=[.5*(d[min(len(d)-1,i+1)]-d[max(0,i-1)]) for i in range(len(d))]
    smooth=[]
    for si in d:
        ix=range(bisect.bisect_left(d,si-57.),bisect.bisect_right(d,si+57.))
        w=[weights[k]*math.exp(-.5*((d[k]-si)/19.)**2) for k in ix]
        smooth.append(sum(v*raw[k] for v,k in zip(w,ix))/sum(w))
    run=lambda a,b:math.hypot(b[0]-a[0],b[2]-a[2])
    g=(oldp[-1][1]-oldp[-2][1])/run(oldp[-1],oldp[-2]);lim=.1498;slew=.002
    y=oldp[-1][1];h=[y];clamp=lambda a,lo,hi:max(lo,min(hi,a))
    # The inner edge of a finite-width road is shorter than its centre at the
    # digitised bends. Locally reserve longitudinal slope for that inner edge;
    # keep all OSM horizontal vertices and the occupied World03 surface untouched.
    caps=[lim for _ in d]
    for k in range(1,len(points)-1):
        a,b,c=points[k-1:k+2]; ux,uz=b[0]-a[0],b[1]-a[1];vx,vz=c[0]-b[0],c[1]-b[1]
        deg=abs(math.degrees(math.atan2(ux*vz-uz*vx,ux*vx+uz*vz)))
        if deg<=9:continue
        local=lim-(lim-.108)*clamp((deg-9)/21.,0,1)
        for i in range(max(1,bisect.bisect_left(d,d[k]-6)),min(len(d),bisect.bisect_right(d,d[k]+6)+1)):
            caps[i]=min(caps[i],local)
    for i in range(len(d)-2,0,-1):caps[i]=min(caps[i],caps[i+1]+slew*(d[i+1]-d[i]))
    for i in range(2,len(d)):caps[i]=min(caps[i],caps[i-1]+slew*(d[i]-d[i-1]))
    for i in range(1,len(d)):
        ds=d[i]-d[i-1];r=min(len(d)-1,i+2);l=max(0,i-2)
        target=(smooth[r]-smooth[l])/(d[r]-d[l])+(smooth[i-1]-y)/20.
        if i>1:g=clamp(clamp(target,-caps[i],caps[i]),g-ds*slew,g+ds*slew)
        y+=g*ds;h.append(round(y,3))
    pp=oldp+[[p[0],y,p[1]] for p,y in zip(points[1:],h[1:])]
    cum0=sum(run(a,b) for a,b in zip(oldp,oldp[1:]))
    marks=[dict(way=wid,version=ways[wid]['version'],sourceFirst=ways[wid]['nodes'][-1],sourceLast=ways[wid]['nodes'][0],reversed=True,taggedBridge=ways[wid]['tags'].get('bridge')=='yes',fromChainageM=round(cum0+d[s],3),toChainageM=round(cum0+d[t],3),lengthM=round(d[t]-d[s],3)) for wid,s,t in srcmarks]
    grades=[abs(a[1]-b[1])/run(a,b) for a,b in zip(pp,pp[1:])]
    maxdelta=max(abs(a-b) for a,b in zip(h,raw))
    edge={**oldedge,'points':pp,'osmWays':oldedge['osmWays']+EXT,'lengthM':round(cum0+d[-1],3),'surfaceLengthM':round(sum(math.dist(a,b) for a,b in zip(pp,pp[1:])),3),'maxAbsEstimatedGrade':round(max(grades),4),'maxRoadVsDSMDeltaM':round(max(oldedge['maxRoadVsDSMDeltaM'],maxdelta),3)}
    oldEnd=next(q for q in old['nodes'] if q['id']=='lake-limit');newEnd={**oldEnd,'east':pp[-1][0],'north':pp[-1][2],'height':pp[-1][1],'osmNode':ids[-1]}
    edges=[edge if e is oldedge else e for e in old['edges']]
    net={**old,'nodes':[newEnd if n is oldEnd else n for n in old['nodes']],'edges':edges,
        'scope':'Three arms. Extended Route 33 ends at the historical junction with Route 28 in the Haruna Lake area; roads beyond this cut, lake water, and a shoreline circuit are not contained in the graph.',
        'period':'2004 setting; horizontal geometry from OSM at 2017-01-01T00:00:00Z. This is not a survey of the road in 2004.',
        'vertical':'Copernicus GLO-30 2021 public DSM; World03 approach retained. New section follows a 19 m Gaussian DSM profile with bounded engineering grade and rate of grade change, not a measured road or bridge deck.',
        'uniqueHorizontalM':round(sum(e['lengthM'] for e in edges),3),
        'extension':{'fromOsmNode':ids[0],'toOsmNode':ids[-1],'oldLakeCutM':round(cum0,3),'addedUniqueHorizontalM':round(d[-1],3),'oldLakeSampleCount':len(oldp),'newWaySpans':marks,'addedDesignGrade':lim,'addedDesignGradeSlewPerM':slew,'tightBendDesignGrade':.108,'estimatedSuffixMaxAbsGrade':round(max(grades[len(oldp)-1:]),5),'estimatedSuffixMaxRoadVsDSMDeltaM':round(maxdelta,3)}}
    step=og['step'];allpts=[p for e in edges for p in e['points']];xs=[p[0] for p in allpts];ys=[p[2] for p in allpts]
    x0=min(og['x0'],step*math.floor((min(xs)-150)/step));n0=min(og['n0'],step*math.floor((min(ys)-150)/step))
    x1=max(og['x0']+(og['cols']-1)*step,step*math.ceil((max(xs)+150)/step));n1=max(og['n0']+(og['rows']-1)*step,step*math.ceil((max(ys)+150)/step))
    cols=1+(x1-x0)//step;rows=1+(n1-n0)//step;heights=[]
    for j in range(rows):
        for i in range(cols):
            x=x0+i*step;n=n0+j*step;oc=(x-og['x0'])//step;orr=(n-og['n0'])//step;val=round(sample(x,n)-z0,3)
            if 0<=oc<og['cols'] and 0<=orr<og['rows']:
                oldval=og['heights'][orr*og['cols']+oc];assert abs(val-oldval)<=.001001;val=oldval
            heights.append(val)
    return net,{**og,'x0':x0,'n0':n0,'cols':cols,'rows':rows,'heights':heights}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--base',type=Path);p.add_argument('--sources',type=Path,default=B);p.add_argument('--tile',type=Path)
    a=p.parse_args();base=a.base or default_base();out=a.out;out.mkdir(parents=True,exist_ok=True);osm=read(a.sources/'osm-snapshot.json')
    dem=crop(a.tile,osm) if a.tile else read(a.sources/'cop-dem-crop.json')
    if a.tile:write(dem,out/'cop-dem-crop.json')
    road,grid=derive(read(base/'haruna-road.json'),read(base/'terrain-grid.json'),osm,dem)
    write(road,out/'haruna-road.json');write(grid,out/'terrain-grid.json')
    print(json.dumps({'totalM':road['uniqueHorizontalM'],'addedM':road['extension']['addedUniqueHorizontalM'],'end':road['extension']['toOsmNode'],'terrain':[grid[k] for k in ('x0','n0','cols','rows')]}))
