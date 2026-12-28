"""Shared math from the project’s World05 open geodata generator.
Projection, sampler and grade estimator intentionally unchanged (same EPSG:4326 origin).
The --tile crop function is the only part that imports GDAL.
"""
import bisect, hashlib, json, math
TILE_STEM="Copernicus_DSM_COG_10_N36_00_E138_00_DEM"
TILE_URL=f"https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/{TILE_STEM}/{TILE_STEM}.tif"
TILE_MD5="990c02e5fb403cfc6898f0fa936fbcdf"
COLLAR_M=30.
LIMIT=.09  # Each directional pass; final two-end design cap is 10%.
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
