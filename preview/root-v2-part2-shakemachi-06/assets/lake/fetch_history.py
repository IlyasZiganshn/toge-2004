#!/usr/bin/env python3
"""Rebuild one pinned 2017 waterbody; retrieves public OSM API data only."""
import argparse, json, time, urllib.request
from pathlib import Path
CUT = "2017-01-01T00:00:00Z"
API = "https://api.openstreetmap.org/api/0.6/"
HERE = Path(__file__).resolve().parent

def get(path):
    for attempt in range(3):
        try:
            req = urllib.request.Request(API + path, headers={"User-Agent":"TOGE2004-HarunaLake/1.0 public-source verification","Accept":"application/json"})
            with urllib.request.urlopen(req, timeout=35) as response:
                return json.load(response)["elements"]
        except Exception:
            if attempt == 2: raise
            time.sleep(2 + 2 * attempt)

def clean(row):
    return {k:row[k] for k in ("id","version","timestamp","tags","members","nodes","lat","lon") if k in row}

def exact(kind,ids):
    ids=sorted(set(ids)); rows=[]
    for start in range(0,len(ids),40):
        part=ids[start:start+40]
        batch=get(f"{kind}s.json?{kind}s=" + ",".join(part))
        if len(batch)!=len(part): raise ValueError(f"Incomplete {kind} batch: {part!r}")
        rows.extend(batch)
    return rows

def from_history(kind,id_):
    rows=sorted(get(f"{kind}/{id_}/history.json"),key=lambda r:r["version"])
    old=[r for r in rows if r["timestamp"]<=CUT]
    if not old or not old[-1].get("visible", True): raise ValueError(f"absent {kind}/{id_}")
    r=old[-1]; after=next((q for q in rows if q["version"]==r["version"]+1),None)
    return dict(**clean(r),nextEdit=after["timestamp"] if after else None)

def coordinates(ids):
    next_ts={}; result={}; current=exact("node",[str(n) for n in ids])
    while current:
        todo=[]
        for r in current:
            id_=r["id"]
            if r["timestamp"] <= CUT:
                if not r.get("visible",True): raise ValueError("deleted lake node")
                result[id_]={**{k:r[k] for k in ("id","version","timestamp","lat","lon")},"nextEdit":next_ts.get(id_)}
            else:
                if r["version"]<2: raise ValueError("post-cut node in old way")
                next_ts[id_]=r["timestamp"]
                todo.append(f'{id_}v{r["version"]-1}')
        current=exact("node",todo)
    if set(result)!=set(ids): raise ValueError("Missing lake vertices")
    return [result[i] for i in sorted(result)]

def snapshot():
    rel=from_history("relation",3563406)
    if rel["version"]!=3 or rel["tags"].get("natural")!="water": raise ValueError("Unexpected relation")
    members=rel["members"]
    if any((m["role"],m["type"])!=("outer","way") for m in members): raise ValueError("Unexpected ring topology")
    ways=[from_history("way",m["ref"]) for m in members]
    nodes=coordinates({n for w in ways for n in w["nodes"]})
    return {"schema":1,"cutoffUTC":CUT,"licence":"© OpenStreetMap contributors; ODbL 1.0; https://www.openstreetmap.org/copyright", "relation":rel,"ways":ways,"nodes":nodes}

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--out",type=Path,default=HERE/"lake-osm-snapshot.json");a=p.parse_args()
    o=snapshot();a.out.write_text(json.dumps(o,ensure_ascii=False,separators=(",",":"),allow_nan=False)+"\n")
    print(len(o["nodes"]),[(w["id"],w["version"],len(w["nodes"])) for w in o["ways"]],flush=True)
