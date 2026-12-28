#!/usr/bin/env python3
"""Offline reproducible World06 road and terrain. --tile refreshes the shipped Copernicus crop."""
import argparse,json,math
from pathlib import Path
from fetch_sources import CUT, ROUTE, span
import geo_math as gm

HERE=Path(__file__).resolve().parent
OLD=HERE.parents[1]/'haruna-world05/geodata'
NODE='shore-west'; EDGE='shore-circuit';HOST='r28north';END='r28east-limit'
def line_and_spans(osm,origin):
    ids=[];records=[];point_index=0
    for wid,ver,a,b in ROUTE:
        w=osm['ways'][wid];assert w['version']==ver and w['timestamp']<=CUT
        t=w['tags'];assert t['highway'] in ('primary','tertiary','unclassified')
        assert all(t.get(k,'yes') not in ('no','private','destination','customers','permit','agricultural','forestry') for k in ('access','vehicle','motor_vehicle','motorcar'))
        assert t.get('oneway','no')=='no' and not any('conditional' in k for k in t)
        sub=span(w['nodes'],a,b);assert not ids or ids[-1]==a
        xy=[gm.projected(osm['nodes'][k]['lat'],osm['nodes'][k]['lon'],origin) for k in sub]
        dense=gm.densify(xy);last=point_index+len(dense)-1
        records.append(dict(way=wid,version=ver,timestamp=w['timestamp'],startNode=a,endNode=b,sourceStartIndex=w['nodes'].index(a),sourceEndIndex=w['nodes'].index(b),retainedVertexCount=len(sub),startPointIndex=point_index,endPointIndex=last,taggedHighway=t['highway'],taggedRef=t.get('ref'),taggedLanes=t.get('lanes'),lengthM=round(gm.chain(dense)[-1],3)))
        ids.extend(sub[1:] if ids else sub);point_index=last
    assert len(set(ids))==len(ids)
    return ids,[gm.projected(osm['nodes'][i]['lat'],osm['nodes'][i]['lon'],origin) for i in ids],records
def bounds(og,line,pad=150):
    x0,n0=og['x0'],og['n0'];s=og['step'];x1=x0+s*(og['cols']-1);n1=n0+s*(og['rows']-1)
    x,n=zip(*line)
    return (min(x0,s*math.floor((min(x)-pad)/s)),min(n0,s*math.floor((min(n)-pad)/s)),
        max(x1,s*math.ceil((max(x)+pad)/s)),max(n1,s*math.ceil((max(n)+pad)/s)))
def hostplane(pts,idx):
    # A tangent plane constrained to the original exactly shared center vertex;
    # no old road/height/terrain is modified. Fit longitudinal slope over ~23 m
    # on each available side; the cross slope is zero (a modeling assumption).
    idx=idx%len(pts);X,Y,N=pts[idx];sample=pts[max(0,idx-10):idx+11]
    near=[p for p in sample if math.hypot(p[0]-X,p[2]-N)<=23]
    dx=near[-1][0]-near[0][0];dn=near[-1][2]-near[0][2];L=math.hypot(dx,dn);ux,un=dx/L,dn/L
    s=[(p[0]-X)*ux+(p[2]-N)*un for p in near];g=sum(r*(p[1]-Y) for p,r in zip(near,s))/sum(r*r for r in s)
    err=max(abs(Y+r*g-p[1]) for r,p in zip(s,near))
    return (X,Y,N,ux*g,un*g,err)
def plane_record(p):
    return dict(east=p[0],height=p[1],north=p[2],dyPerEast=p[3],dyPerNorth=p[4],hostFitResidualM=round(p[5],4),collarM=gm.COLLAR_M)
def derive(old,og,osm,dem):
    origin=old['origin'];ids,line,spans=line_and_spans(osm,origin)
    host=next(e for e in old['edges'] if e['id']==HOST);east=next(e for e in old['edges'] if e['id']=='r28east')
    xy=gm.densify(line);d=gm.chain(xy);lst=xy[0];idx=next(i for i,p in enumerate(host['points']) if [p[0],p[2]]==lst)
    assert idx==215 and xy[-1]==[east['points'][-1][k] for k in (0,2)]
    pl1=hostplane(host['points'],idx);pl2=hostplane(east['points'],-1)
    sample=gm.sampler(dem,origin);z0=sample(0,0);assert round(z0,3)==origin['elevationM']
    raw=[sample(x,n)-z0 for x,n in xy];forward=gm.design_height(xy,d,raw,pl1)
    bxy=xy[::-1];backward=gm.design_height(bxy,gm.chain(bxy),raw[::-1],pl2)[::-1]
    # Same measured horizontal line in both directions. Each candidate relaxes
    # towards the DSM from *its* welded end. Cross-fade only in central 40%.
    h=[]
    for f,b,s in zip(forward,backward,d):
        w=gm.clamp((s/d[-1]-.3)/.4,0,1);w=w*w*(3-2*w);h.append(round((1-w)*f+w*b,3))
    pts=[[x,y,n] for (x,n),y in zip(xy,h)]
    assert pts[0]==host['points'][idx] and pts[-1]==east['points'][-1]
    grades=[(h[i+1]-h[i])/(d[i+1]-d[i]) for i in range(len(h)-1)]
    assert max(map(abs,grades))<=.10, 'final blended roadway exceeds hard grade cap'
    edge=dict(id=EDGE,role=EDGE,name='榛名湖北岸・東岸と県道33/28号',**{'from':NODE,'to':END},lengthM=round(d[-1],3),surfaceLengthM=round(sum(math.dist(a,b) for a,b in zip(pts,pts[1:])),3),points=pts,osmWays=[row['way'] for row in spans],bidirectional=True,widthM=None,designWidthM=6.0,taggedLanes=None,taggedRef=None,restrictionEvidence='2017 ways tagged tertiary, unclassified and primary, no explicit one-way or motor-vehicle prohibition on the selected way spans. Not a survey of legal access/signs in 2004.',designMaxGrade=.10,maxAbsEstimatedGrade=round(max(map(abs,grades)),5),maxRoadVsDSMDeltaM=round(max(abs(z-r) for z,r in zip(h,raw)),3))
    P=pts[0];node=dict(id=NODE,east=P[0],height=P[1],north=P[2],osmNode=ids[0]);total=round(old['uniqueHorizontalM']+edge['lengthM'],3)
    # north host still physically present once. Logical topology splits it at its
    # existing sample: its 88 m post-fork tail remains accessible, not double counted.
    northpart=round(gm.chain([[p[0],p[2]] for p in host['points'][:idx+1]])[-1],3)
    circuit=round(northpart+east['lengthM']+edge['lengthM'],3)
    meta=dict(junctions=[dict(node=NODE,host=HOST,pointIndex=idx)],addedEdge=EDGE,addedUniqueHorizontalM=edge['lengthM'],oldUniqueHorizontalM=old['uniqueHorizontalM'],loopHorizontalM=circuit,northHostPrefixM=northpart,
        sourceVertices=len(ids),sourceSpans=spans,westPlane=plane_record(pl1),eastPlane=plane_record(pl2),
        scope='One circuit around the lake using a main-road eastern detour, not a complete shore-hugging road. The short 2017 service=driveway was not used.')
    graph={**old,'nodes':old['nodes']+[node],'edges':old['edges']+[edge],'uniqueHorizontalM':total,'scope':'Six physical centerlines; at the interior west fork, the northern lake road and eastern plateau form one connected circuit. The Route 28 northern tail remains drivable.','period':'2004 fictional setting, source plan as of 2017-01-01T00:00:00Z; not surveyed 2004 geometry/signs.','vertical':'Existing World05 grades preserved. New road: Copernicus GLO-30 DSM, tangent transition at each original-road join and smoothed engineering grade, not surveyed.','world06':meta}
    x0,n0,x1,n1=bounds(og,line);s=og['step'];cols=1+(x1-x0)//s;rows=1+(n1-n0)//s;heights=[]
    for j in range(rows):
        for i in range(cols):
            x=x0+i*s;n=n0+j*s;r=(n-og['n0'])//s;c=(x-og['x0'])//s;v=round(sample(x,n)-z0,3)
            if 0<=c<og['cols'] and 0<=r<og['rows']:
                prev=og['heights'][r*og['cols']+c];assert abs(prev-v)<=.001001;v=prev
            heights.append(v)
    return graph,{**og,'x0':x0,'n0':n0,'cols':cols,'rows':rows,'heights':heights}
if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('--base',type=Path,default=OLD);a.add_argument('--sources',type=Path,default=HERE);a.add_argument('--out',type=Path,required=True);a.add_argument('--tile',type=Path);a=a.parse_args()
    a.out.mkdir(parents=True,exist_ok=True);old=gm.load(a.base/'haruna-road.json');og=gm.load(a.base/'terrain-grid.json');osm=gm.load(a.sources/'osm-snapshot.json')
    if a.tile:
        dem=gm.crop(a.tile,bounds(og,line_and_spans(osm,old['origin'])[1]),old['origin']);gm.write(dem,a.out/'cop-dem-crop.json')
    else:dem=gm.load(a.sources/'cop-dem-crop.json')
    road,grid=derive(old,og,osm,dem);gm.write(road,a.out/'haruna-road.json');gm.write(grid,a.out/'terrain-grid.json')
    print(json.dumps(dict(addedM=road['world06']['addedUniqueHorizontalM'],total=road['uniqueHorizontalM'],lap=road['world06']['loopHorizontalM'],size=[grid['cols'],grid['rows']])))
