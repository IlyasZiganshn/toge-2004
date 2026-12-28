#!/usr/bin/env python3
"""Build the two Route 28 branches and a DSM grid from versioned road + pixel extracts. Stdlib.
Only refreshing the pixel extract via --tile needs GDAL Python bindings.
"""
import argparse, bisect, hashlib, json, math
from pathlib import Path

HERE=Path(__file__).resolve().parent
OLD=HERE.parents[1]/'haruna-world04'/'geodata'
J='915594904'
SPEC=(('r28east','77893072',True,'高崎東吾妻線・県道28/33号 東側区間'),('r28north','215105525',False,'高崎東吾妻線・県道28号 西岸区間'))
TILE_STEM='Copernicus_DSM_COG_10_N36_00_E138_00_DEM'
TILE_URL=f'https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/{TILE_STEM}/{TILE_STEM}.tif'
TILE_MD5='990c02e5fb403cfc6898f0fa936fbcdf'
# Local model viewport, NOT a digitisation of the water body. In addition to the
# previous rectangle and each road's 150 m margin, keep the full lakeside landscape.
LAKE_VIEW=(900,1400,2600,3450)
PAD=150
COLLAR_M=40.
FIT_M=35.
LIMIT=.10
SLEW=.0015

def load(p):return json.loads(p.read_bytes())
def write(obj,p):p.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n',encoding='utf-8')
def clamp(a,l,h):return min(h,max(l,a))
def scale(lat):
    p=math.radians(lat);a=6378137.;e=.0066943799901413165;q=1-e*math.sin(p)**2
    return math.radians(1)*a*math.cos(p)/math.sqrt(q),math.radians(1)*a*(1-e)/q**1.5
def projected(lat,lon,origin):
    mx,my=scale(origin['lat'])
    return (lon-origin['lon'])*mx,(lat-origin['lat'])*my
def source_line(wid,reverse,osm,origin):
    ns=osm['ways'][wid]['nodes'][::-1] if reverse else osm['ways'][wid]['nodes']
    assert ns[0]==J and len(set(ns))==len(ns)
    out=[]
    for n in ns:
        node=osm['nodes'][n];out.append(projected(node['lat'],node['lon'],origin))
    return ns,out
def bounds(oldgrid,osm,origin):
    step=oldgrid['step'];pts=[pt for _,wid,rev,_ in SPEC for pt in source_line(wid,rev,osm,origin)[1]]
    west=min(oldgrid['x0'],step*math.floor((min(x for x,_ in pts)-PAD)/step),LAKE_VIEW[0])
    south=min(oldgrid['n0'],step*math.floor((min(n for _,n in pts)-PAD)/step),LAKE_VIEW[1])
    east=max(oldgrid['x0']+(oldgrid['cols']-1)*step,step*math.ceil((max(x for x,_ in pts)+PAD)/step),LAKE_VIEW[2])
    north=max(oldgrid['n0']+(oldgrid['rows']-1)*step,step*math.ceil((max(n for _,n in pts)+PAD)/step),LAKE_VIEW[3])
    return west,south,east,north
def crop(tile,bb,origin):
    from osgeo import gdal
    if hashlib.md5(tile.read_bytes()).hexdigest()!=TILE_MD5:raise ValueError('wrong source TIFF')
    ds=gdal.Open(str(tile));gt=ds.GetGeoTransform()
    assert ds.RasterXSize==ds.RasterYSize==3600 and gt[2]==gt[4]==0 and gt[1]>0>gt[5]
    x0,n0,x1,n1=bb;mx,my=scale(origin['lat']);lon,lat=origin['lon'],origin['lat']
    c0=math.floor((lon+x0/mx-gt[0])/gt[1])-2;c1=math.ceil((lon+x1/mx-gt[0])/gt[1])+2
    r0=math.floor((lat+n1/my-gt[3])/gt[5])-2;r1=math.ceil((lat+n0/my-gt[3])/gt[5])+2
    arr=ds.GetRasterBand(1).ReadAsArray(c0,r0,c1-c0+1,r1-r0+1)
    assert all(math.isfinite(v) and v>0 for v in arr.flat)
    return dict(dataset='Copernicus GLO-30 public 2021, N36 E138',tileURL=TILE_URL,tileContentMD5=TILE_MD5,sourcePixelWindow=[c0,r0,int(arr.shape[1]),int(arr.shape[0])],lon0=gt[0]+(c0+.5)*gt[1],lat0=gt[3]+(r0+.5)*gt[5],dlon=gt[1],dlat=gt[5],cols=int(arr.shape[1]),rows=int(arr.shape[0]),metres=[round(float(v),4) for v in arr.flat],licence='COPERNICUS-NOTICE.txt',kind='digital surface model; not surveyed road-deck or bathymetry')
def sampler(d,origin):
    mx,my=scale(origin['lat']);z=d['metres'];cols=d['cols']
    def sample(x,n):
        c=(origin['lon']+x/mx-d['lon0'])/d['dlon'];r=(origin['lat']+n/my-d['lat0'])/d['dlat']
        i,j=math.floor(c),math.floor(r);assert 0<=i<cols-1 and 0<=j<d['rows']-1,(i,j)
        u,v=c-i,r-j;k=j*cols+i
        return (1-v)*((1-u)*z[k]+u*z[k+1])+v*((1-u)*z[k+cols]+u*z[k+cols+1])
    return sample
def densify(line):
    # Equirectangular on local WGS84 ellipsoid scales; keep every OSM vertex.
    points=[[round(v,3) for v in line[0]]]
    for a,b in zip(line,line[1:]):
        parts=math.ceil(math.dist(a,b)/5);assert parts>0
        for k in range(1,parts+1):points.append([round(a[j]+(b[j]-a[j])*k/parts,3) for j in (0,1)])
    return points
def chain(points):
    d=[0.]
    for a,b in zip(points,points[1:]):d.append(d[-1]+math.dist(a,b))
    return d
def junction_plane(p):
    # Lowest-squares tangent gradient with zero cross slope in the direction
    # perpendicular to the last inherited segment, constrained through its exact end.
    # Fit across ~35m (rather than quantised derivative of one 4m sample).
    X,Y,N=p[-1];ux=X-p[-2][0];un=N-p[-2][2];den=math.hypot(ux,un);ux/=den;un/=den
    samples=[(q[0]-X,q[1]-Y,q[2]-N) for q in reversed(p[:-1]) if math.hypot(q[0]-X,q[2]-N)<=FIT_M]
    runs=[dx*ux+dn*un for dx,dy,dn in samples]
    grade=sum(r*d[1] for r,d in zip(runs,samples))/sum(r*r for r in runs)
    return X,Y,N,grade*ux,grade*un,max(abs(grade*r-s[1]) for r,s in zip(runs,samples))
def design_height(p,d,raw,plane):
    X,Y,N,gx,gn,_=plane
    # Gaussian low pass in physical metres with arc-length quadrature.
    weights=[.5*(d[min(len(d)-1,i+1)]-d[max(0,i-1)]) for i in range(len(d))]
    smooth=[]
    for s in d:
        inds=range(bisect.bisect_left(d,s-66.),bisect.bisect_right(d,s+66.))
        w=[weights[k]*math.exp(-.5*((d[k]-s)/22.)**2) for k in inds]
        smooth.append(sum(a*raw[k] for a,k in zip(w,inds))/sum(w))
    h=[Y];g=0.
    for i in range(1,len(d)):
        ds=d[i]-d[i-1]
        if d[i]<=COLLAR_M:
            y=Y+gx*(p[i][0]-X)+gn*(p[i][1]-N);g=(y-h[-1])/ds
        else:
            l=max(i-2,0);r=min(i+2,len(d)-1)
            target=(smooth[r]-smooth[l])/(d[r]-d[l])+(smooth[i-1]-h[-1])/26.
            g=clamp(clamp(target,-LIMIT,LIMIT),g-SLEW*ds,g+SLEW*ds);y=h[-1]+g*ds
        h.append(y)
    return [round(v,3) for v in h]
def derive(old,og,osm,dem):
    origin=old['origin'];s=sampler(dem,origin);z0=s(0.,0.);assert round(z0,3)==origin['elevationM']
    oldlake=next(e for e in old['edges'] if e['id']=='lake')
    sourceend=next(n for n in old['nodes'] if n['id']==oldlake['to'])
    assert sourceend['osmNode']==J and oldlake['to']=='lake-limit'
    pl=junction_plane(oldlake['points']);edges=[];nodes=[];spans=[]
    for eid,wid,rev,name in SPEC:
        w=osm['ways'][wid];ids,line=source_line(wid,rev,osm,origin);xy=densify(line);d=chain(xy)
        assert xy[0]==[sourceend['east'],sourceend['north']] and w['tags']['highway']=='primary'
        raw=[s(x,n)-z0 for x,n in xy];h=design_height(xy,d,raw,pl);pts=[[x,y,n] for (x,n),y in zip(xy,h)]
        assert pts[0]==oldlake['points'][-1]
        surf=sum(math.dist(a,b) for a,b in zip(pts,pts[1:]));grades=[abs((b-a)/(t-f)) for a,b,f,t in zip(h,h[1:],d,d[1:])]
        edge={'id':eid,'role':eid,'name':name,'from':'lake-limit','to':eid+'-limit','lengthM':round(d[-1],3),'surfaceLengthM':round(surf,3),'points':pts,'osmWays':[wid],'bidirectional':True,'widthM':None,'designWidthM':6.4,'taggedLanes':int(w['tags']['lanes']),'taggedRef':w['tags']['ref'],'restrictionEvidence':'Two lanes; no one-way/access prohibition tagged on this 2017 historical way. Width estimated for simulation; not a 2004 survey.','designMaxGrade':LIMIT,'maxAbsEstimatedGrade':round(max(grades),5),'maxRoadVsDSMDeltaM':round(max(abs(a-b) for a,b in zip(h,raw)),3)}
        edges.append(edge);q=pts[-1]
        nodes.append(dict(id=eid+'-limit',east=q[0],height=q[1],north=q[2],osmNode=ids[-1]))
        spans.append(dict(edge=eid,way=wid,version=w['version'],date=w['timestamp'],ref=w['tags']['ref'],sourceFirst=ids[0],sourceLast=ids[-1],reversed=rev,lengthM=edge['lengthM'],sourceVertexCount=len(ids),sampleCount=len(xy)))
    X,Y,N,gx,gn,err=pl
    new={**old,'nodes':old['nodes']+nodes,'edges':old['edges']+edges,'scope':'Five bidirectional corridors with actual choices at Shakemachi and the Route 28 lake-area junction. Includes portions of Route 28 on the west lakeside and east plateau; not a full shore loop.','period':'2004 setting; road plan derived from OSM at 2017-01-01T00:00:00Z. Not a survey of 2004 roads or restrictions.','vertical':'Copernicus DSM with engineered road deck. Original World04 profile retained on old edges; both new branches share a junction-plane collar, then approach local smoothed DSM with bounded grade/slew. Not survey heights.','uniqueHorizontalM':round(sum(e['lengthM'] for e in old['edges']+edges),3),'r28Extension':dict(fromOsmNode=J,fromNode='lake-limit',oldUniqueHorizontalM=old['uniqueHorizontalM'],addedUniqueHorizontalM=round(sum(e['lengthM'] for e in edges),3),historicalWays=spans,junctionPlane=dict(east=X,height=Y,north=N,dyPerEast=gx,dyPerNorth=gn,collarM=COLLAR_M,oldApproachFitM=FIT_M,maxOldFitErrorM=round(err,4)),maxGrade=LIMIT,gradeSlewPerM=SLEW,designWidthM=6.4)}
    x0,n0,x1,n1=bounds(og,osm,origin);step=og['step'];cols=1+(x1-x0)//step;rows=1+(n1-n0)//step;heights=[]
    for j in range(rows):
        for i in range(cols):
            x=x0+step*i;n=n0+step*j;c=(x-og['x0'])//step;r=(n-og['n0'])//step;value=round(s(x,n)-z0,3)
            if 0<=c<og['cols'] and 0<=r<og['rows']:
                oldval=og['heights'][r*og['cols']+c];assert abs(oldval-value)<=.001001;value=oldval
            heights.append(value)
    return new,{**og,'x0':x0,'n0':n0,'cols':cols,'rows':rows,'heights':heights}
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--out',type=Path,required=True);ap.add_argument('--sources',type=Path,default=HERE);ap.add_argument('--base',type=Path,default=OLD);ap.add_argument('--tile',type=Path)
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=True);old=load(a.base/'haruna-road.json');og=load(a.base/'terrain-grid.json');osm=load(a.sources/'osm-snapshot.json')
    if a.tile:
        dem=crop(a.tile,bounds(og,osm,old['origin']),old['origin']);write(dem,a.out/'cop-dem-crop.json')
    else:dem=load(a.sources/'cop-dem-crop.json')
    road,grid=derive(old,og,osm,dem);write(road,a.out/'haruna-road.json');write(grid,a.out/'terrain-grid.json')
    print(json.dumps(road['r28Extension'],ensure_ascii=False))
