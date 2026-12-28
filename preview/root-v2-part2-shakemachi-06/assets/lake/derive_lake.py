#!/usr/bin/env python3
"""Offline reconstruction from individually pinned OSM records. No GIS packages."""
import argparse, hashlib, json, math
from pathlib import Path
HERE=Path(__file__).resolve().parent
ORIGIN={"lat":36.4530577,"lon":138.8479745,"elevationM":821.993,"osmNode":"922090491"}
def cross(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
def area2(p):return sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(p,p[1:]+p[:1]))
def triangulate(p):
    # Deterministic ear clipping of the single simple counter-clockwise EN ring.
    active=list(range(len(p))); tris=[]
    while len(active)>3:
        best=None
        for i,b in enumerate(active):
            a,c=active[i-1],active[(i+1)%len(active)];v=cross(p[a],p[b],p[c])
            if v<=1.e-7:continue
            if any(min(cross(p[a],p[b],p[j]),cross(p[b],p[c],p[j]),cross(p[c],p[a],p[j]))>=-1.e-7 for j in active if j not in (a,b,c)):continue
            quality=v/(math.dist(p[a],p[b])**2+math.dist(p[b],p[c])**2+math.dist(p[c],p[a])**2)
            if best is None or quality>best[0]:best=quality,i,[a,b,c]
        if best is None:raise ValueError("Ring is not a supported simple polygon")
        _,i,t=best;tris.extend(t);active.pop(i)
    tris+=active
    if min(cross(*(p[k] for k in tris[i:i+3])) for i in range(0,len(tris),3))<=0:raise ValueError("Degenerate fill")
    return tris
def derive(raw):
    snap=json.loads(raw); rel=snap["relation"]; ways=snap["ways"]; nodes=snap["nodes"]
    assert (rel["id"],rel["version"],rel["tags"]["name"],rel["tags"]["natural"])==(3563406,3,"榛名湖","water")
    assert [(m["ref"],m["type"],m["role"]) for m in rel["members"]]==[(371973895,"way","outer"),(72865637,"way","outer")]
    assert [(w["id"],w["version"]) for w in ways]==[(371973895,1),(72865637,6)]
    assert snap["cutoffUTC"]=="2017-01-01T00:00:00Z"
    for o in [rel,*ways,*nodes]:
        assert o["timestamp"]<=snap["cutoffUTC"] and (o["nextEdit"] is None or snap["cutoffUTC"]<o["nextEdit"]) and o["version"]>=1
    w,v=[e["nodes"] for e in ways];assert w[-1]==v[0] and w[0]==v[-1]; ids=w+v[1:-1]
    by={e["id"]:e for e in nodes};assert len(ids)==len(set(ids))==len(by)==214 and set(ids)==set(by)
    phi=math.radians(ORIGIN["lat"]);a=6378137.;e2=.0066943799901413165;q=1-e2*math.sin(phi)**2
    mx=math.radians(1)*a*math.cos(phi)/math.sqrt(q);my=math.radians(1)*a*(1-e2)/q**1.5
    p=[[round((by[i]["lon"]-ORIGIN["lon"])*mx,3),round((by[i]["lat"]-ORIGIN["lat"])*my,3)] for i in ids]
    if area2(p)<0: p.reverse();ids.reverse()
    tri=triangulate(p); ar=area2(p)/2
    assert abs(sum(cross(*(p[k] for k in tri[i:i+3]))/2 for i in range(0,len(tri),3))-ar)<1.e-5
    return {"schema":1,"feature":"Lake Haruna / 榛名湖","cutoffUTC":snap["cutoffUTC"],"relation":3563406,"relationVersion":3,"origin":ORIGIN,
      "axis":"[east_m,north_m]; implicit closure; counter-clockwise; game Z = -north","ring":p,"triangles":tri,
      "areaM2":round(ar,3),"perimeterM":round(sum(math.dist(a,b) for a,b in zip(p,p[1:]+p[:1])),3),
      "levelMSL":1084,"stageSource":"Takasaki City Water Quality Management Center, updated 2023-12-18; nominal whole metres, not a dated gauge reading",
      "snapshotSHA256":hashlib.sha256(raw).hexdigest(),"licence":"Lake outline/fill database © OpenStreetMap contributors, ODbL 1.0. See LAKE-LICENCES.md; public source lake level is separate."}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--check",action="store_true");p.add_argument("--dir",type=Path,default=HERE);a=p.parse_args()
    result=derive((a.dir/"lake-osm-snapshot.json").read_bytes());encoded=(json.dumps(result,ensure_ascii=False,separators=(",",":"),allow_nan=False)+"\n").encode("utf8")
    f=a.dir/"haruna-lake.json"
    if a.check:
        if f.read_bytes()!=encoded:raise SystemExit("Packaged lake is not the pinned reconstruction")
    else:f.write_bytes(encoded)
    print(f"relation/3563406v3, {len(result['ring'])} historical vertices, {len(result['triangles'])//3} faces, {result['areaM2']} m²")
