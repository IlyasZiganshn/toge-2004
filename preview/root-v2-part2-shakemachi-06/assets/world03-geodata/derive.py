#!/usr/bin/env python3
"""Rebuild Haruna geometry from the pinned OSM extracts and Copernicus GLO-30 height grid."""
from pathlib import Path
import argparse, json, math, hashlib
BASE=Path(__file__).resolve().parent
J='922090491'
FULL_SOURCE='https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N36_00_E138_00_DEM/Copernicus_DSM_COG_10_N36_00_E138_00_DEM.tif'
TILE_MD5='990c02e5fb403cfc6898f0fa936fbcdf'
def write(o,p):
    p.write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n',encoding='utf8')
def gtconst(lat):
    # WGS84 curvature of ellipsoid at the local tangent point.
    phi=math.radians(lat); a=6378137.; ecc2=0.0066943799901413165; q=1-ecc2*math.sin(phi)**2
    return (math.radians(1)*a*math.cos(phi)/math.sqrt(q),math.radians(1)*a*(1-ecc2)/q**1.5)
def crop(tile,snapshot):
    from osgeo import gdal
    buf=Path(tile).read_bytes()
    if hashlib.md5(buf).hexdigest()!=TILE_MD5: raise ValueError('Unrecognised DEM source: expected exact public N36E138 tile ETag')
    ds=gdal.Open(str(tile));gt=ds.GetGeoTransform(); assert gt[2]==gt[4]==0 and ds.RasterXSize==ds.RasterYSize==3600
    lon=[v['lon'] for v in snapshot['nodes'].values()];lat=[v['lat'] for v in snapshot['nodes'].values()]
    # Pixel index of NW sample. All graph + 150m margin and exterior bilinear taps fall inside this crop.
    x0=math.floor((min(lon)-gt[0])/gt[1]) - 10; x1=math.ceil((max(lon)-gt[0])/gt[1])+10
    y0=math.floor((max(lat)-gt[3])/gt[5]) - 10; y1=math.ceil((min(lat)-gt[3])/gt[5])+10
    z=ds.GetRasterBand(1).ReadAsArray(x0,y0,x1-x0+1,y1-y0+1)
    return {'dataset':'Copernicus GLO-30 public 2021, N36 E138','tileURL':FULL_SOURCE,'tileContentMD5':TILE_MD5,
            'sourcePixelWindow':[x0,y0,z.shape[1],z.shape[0]],'lon0':gt[0]+(x0+.5)*gt[1],
            'lat0':gt[3]+(y0+.5)*gt[5],'dlon':gt[1],'dlat':gt[5],
            'cols':int(z.shape[1]),'rows':int(z.shape[0]),'metres':[round(float(h),4) for h in z.flat],
            'licence':'COPERNICUS-NOTICE.txt','kind':'digital surface model, not a road-deck survey'}
def derive(d,terrain):
    osm=d['nodes'];lon0=osm[J]['lon'];lat0=osm[J]['lat']; mx,my=gtconst(lat0)
    def xy(i):return ((osm[i]['lon']-lon0)*mx,(osm[i]['lat']-lat0)*my)
    def z(x,n):
        lon=lon0+x/mx;lat=lat0+n/my
        a=(lon-terrain['lon0'])/terrain['dlon'];b=(lat-terrain['lat0'])/terrain['dlat'];i,j=math.floor(a),math.floor(b)
        k=terrain['cols']; h=terrain['metres']; assert 0<=i<k-1 and 0<=j<terrain['rows']-1
        a-=i;b-=j
        return (1-b)*((1-a)*h[j*k+i]+a*h[j*k+i+1])+b*((1-a)*h[(j+1)*k+i]+a*h[(j+1)*k+i+1])
    z0=z(0,0)
    way=d['ways']
    lake=way['198364674']['nodes'][::-1]
    for i in ('198364672','198364673'):
        ns=way[i]['nodes'][::-1]; assert ns[0]==lake[-1]; lake+=ns[1:]
    groups=[('inbound','south','junction','渋川松井田線・高崎方面',way['215296699']['nodes'][::-1],['215296699']),
        ('lake','junction','lake-limit','渋川松井田線・榛名湖方面',lake,['198364674','198364672','198364673']),
        ('shrine','junction','shrine-limit','榛名山箕郷線・榛名神社参道',way['197005594']['nodes'][::-1],['197005594'])]
    rawEdges=[]; graphNodes={};xmin=1e9; xmax=-xmin;nmin=xmin;nmax=-nmin
    for role,fr,to,name,src,wayrefs in groups:
        # Keep every source vertex, inserting collinear samples no farther than 5 m apart.
        pts=[xy(src[0])]; dist=[0.]
        for i in src[1:]:
            x,n=xy(i);ox,on=pts[-1];ln=math.hypot(x-ox,n-on); assert ln>0
            count=math.ceil(ln/5)
            for s in range(1,count+1):
                pts.append((ox+(x-ox)*s/count,on+(n-on)*s/count)); dist.append(dist[-1]+ln/count)
        raw=[z(x,n) for x,n in pts]
        # Distance-aware, normalized Gaussian road-formation approximation, tapered at the
        # graph junction to match the exact shared DSM elevation. Not survey-grade.
        out=[]; delta=[]; srcend=dist[-1]; maxGrade=0
        for j,((x,n),s) in enumerate(zip(pts,dist)):
            vals=[(math.exp(-.5*((t-s)/19.)**2)*((dist[min(k+1,len(dist)-1)]-dist[max(k-1,0)])*.5), h)
                  for k,(t,h) in enumerate(zip(dist,raw)) if abs(t-s)<=57]
            smooth=sum(w*h for w,h in vals)/sum(w for w,h in vals)
            jDist=srcend-s if to=='junction' else s
            # Preserve endpoint values and ease the smoothing in over 30m.
            blend=min(1,max(0,min(s,srcend-s)/30)); blend=blend*blend*(3-2*blend)
            h=raw[j]+blend*(smooth-raw[j]); delta.append(h-raw[j])
            if jDist < 1e-7: h=z0; x=n=0.
            out.append([round(x,3),round(h-z0,3),round(n,3)])
            xmin=min(xmin,x);xmax=max(xmax,x);nmin=min(nmin,n);nmax=max(nmax,n)
        # A DSM follows tree tops and roofs. A road deck should not reproduce every 30 m
        # canopy slope; form a labelled engineering approximation without moving the road or
        # its height anchors. Symmetric upper/lower Lipschitz envelopes keep the grade within
        # an assumed 15% envelope, NOT a measured local limit. Clip to both endpoint cones.
        gradeLimit=.15
        h=[p[1] for p in out];lo=h[:];hi=h[:]
        if abs(h[0]-h[-1])>gradeLimit*srcend: raise ValueError('Incompatible fixed road endpoints')
        for stepIndex in (1,-1):
            ix=range(1,len(h)) if stepIndex==1 else range(len(h)-2,-1,-1)
            for k in ix:
                prev=k-stepIndex; allowance=gradeLimit*abs(dist[k]-dist[prev])
                lo[k]=min(lo[k],lo[prev]+allowance);hi[k]=max(hi[k],hi[prev]-allowance)
        for k,(distance,low,high) in enumerate(zip(dist,lo,hi)):
            elevation=max(h[0]-gradeLimit*distance,h[-1]-gradeLimit*(srcend-distance),
                          min(h[0]+gradeLimit*distance,h[-1]+gradeLimit*(srcend-distance),(low+high)/2))
            out[k][1]=round(elevation,3)
        delta=[p[1]+z0-rr for p,rr in zip(out,raw)]
        len2=sum(math.hypot(b[0]-a[0],b[2]-a[2]) for a,b in zip(out,out[1:]));len3=sum(math.dist(a,b) for a,b in zip(out,out[1:]))
        maxGrade=max(abs(b[1]-a[1])/math.hypot(b[0]-a[0],b[2]-a[2]) for a,b in zip(out,out[1:]))
        for nid,p,ref in [(fr,out[0],src[0]),(to,out[-1],src[-1])]:
            nd=dict(id=nid,east=p[0],height=p[1],north=p[2],osmNode=ref)
            if nid in graphNodes:assert graphNodes[nid]==nd
            graphNodes[nid]=nd
        rawEdges.append(dict(id=role,role=role,name=name,**{'from':fr,'to':to},points=out,lengthM=round(len2,3),surfaceLengthM=round(len3,3),osmWays=wayrefs,
           bidirectional=True,widthM=None,restrictionEvidence='OSM highway class; no oneway/access prohibition tagged on these historical ways; statutory 2004 restrictions not verified.',
           designMaxGrade=gradeLimit,maxAbsEstimatedGrade=round(maxGrade,4),maxRoadVsDSMDeltaM=round(max(map(abs,delta)),3)))
    network=dict(schema=1,title='榛名町・社家町 | Shakemachi, Haruna Town',origin=dict(lat=lat0,lon=lon0,elevationM=round(z0,3),osmNode=J),
        coordinateOrder='east_m,relative_height_m,north_m',worldZ='minus north_m',
        period='2004 setting; network digitization snapshot 2017-01-01 predates documented later reconstruction. Not an August 2004 survey.',
        scope='Three drivable arms only; cut at bounds. No implied route all the way to Haruna Lake or shrine inner precinct.',
        horizontal='ODbL 1.0, © OpenStreetMap contributors. 2017-01-01 snapshot; WGS84 local tangent scale, NOT modern map rendering.',
        vertical='Copernicus GLO-30 2021 public DSM, bilinear interpolation, 19 m Gaussian and labelled 15% road-formation assumption; includes vegetation and structures, NOT a road survey.',
        dataNotice='DATA-LICENCES.md',nodes=list(graphNodes.values()),edges=rawEdges,uniqueHorizontalM=round(sum(e['lengthM'] for e in rawEdges),3))
    step=25; x0=step*math.floor((xmin-150)/step);n0=step*math.floor((nmin-150)/step)
    cols=1+math.ceil((xmax+150-x0)/step);rows=1+math.ceil((nmax+150-n0)/step)
    grid=dict(schema=1,x0=x0,n0=n0,step=step,cols=cols,rows=rows,axis='columns east, rows north, heights relative to origin.elevationM',
        origin=network['origin'],source='Copernicus GLO-30, native ~30 m; bilinear resampling to 25 m spacing does not create detail.',
        licence='COPERNICUS-NOTICE.txt',heights=[round(z(x0+i*step,n0+j*step)-z0,3) for j in range(rows) for i in range(cols)])
    return network,grid
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--tile',type=Path,help='regenerate compact source DEM from full pinned GeoTIFF (requires GDAL)');ap.add_argument('--out',type=Path,default=BASE);args=ap.parse_args()
    d=json.loads((BASE/'osm-snapshot.json').read_text());args.out.mkdir(parents=True,exist_ok=True)
    if args.tile:
        dem=crop(args.tile,d);write(dem,args.out/'cop-dem-crop.json')
    else:dem=json.loads((BASE/'cop-dem-crop.json').read_text())
    network,grid=derive(d,dem);write(network,args.out/'haruna-road.json');write(grid,args.out/'terrain-grid.json')
    print(json.dumps({'origin':network['origin'],'uniqueHorizontalM':network['uniqueHorizontalM'],'edges':[(e['id'],e['lengthM'],len(e['points']),e['maxAbsEstimatedGrade'],e['maxRoadVsDSMDeltaM']) for e in network['edges']],'grid':[grid['cols'],grid['rows']]},ensure_ascii=False))
