"""Collect only passing native reports pinned to this assembled candidate."""
import hashlib, json, sys
from pathlib import Path
def sha(data):return hashlib.sha256(data).hexdigest()
def require(value,what):
    if not value:raise ValueError(what)
def collect(source,assets,target):
    names=('clockwise','counterclockwise','northToShore','shoreToNorth','southToShore','shoreToSouth','turnForward','turnReverse','cornerForward','cornerReverse')
    records={}
    payload={}
    for n in names:
        b=(source/(n+'.json')).read_bytes()
        d=json.loads(b);require(d['direction']==n and d['hits']==0 and d['missingWheelContacts']==0 and d['geometricWheelChecks']==4*d['ticks'],n)
        require(d['entryHash']==sha((assets/d['entry']).read_bytes()),n+' engine mismatch')
        for k,v in d['pins'].items():require(v==sha((assets/k).read_bytes()),n+' dependency mismatch: '+k)
        if n in names[:2]:require(d['actualCycle'] and d['travelM']>6800 and (d['signedAreaEN']<0)==(n=='clockwise'),n+' incomplete circuit')
        records[n]=d;payload[n+'.json']=b
    b=(source/'geometry.json').read_bytes();g=json.loads(b)
    require(g['overlapPairs']==0 and g['wrongContact']==0 and g['oldTriangles']==g['unchangedOldTriangles'] and g['cycleRank']==1,'geometry')
    payload['geometry.json']=b
    summary={'method':'Compiled numerical proof against pinned W06 assets. Not visual browser verification. Distances below are repeated test travel, not unique route kilometres.','lapMetres':sum(records[n]['travelM']for n in names[:2]),'lapTicks':sum(records[n]['ticks']for n in names[:2]),'lapGeometricWheelChecks':sum(records[n]['geometricWheelChecks']for n in names[:2]),'allTestMetres':sum(r['travelM'] for r in records.values()),'allTestTicks':sum(r['ticks'] for r in records.values()),'allGeometricWheelChecks':sum(r['geometricWheelChecks'] for r in records.values()),'newOverlapPairs':g['overlapPairs'],'unchangedWorld05Triangles':g['unchangedOldTriangles'],'sha256':{k:sha(v) for k,v in sorted(payload.items())}}
    payload['summary.json']=(json.dumps(summary,ensure_ascii=False,indent=2)+'\n').encode()
    target.mkdir(exist_ok=True)
    for k,data in payload.items():
        p=target/k
        if p.exists():require(p.read_bytes()==data,'Refuse to replace different report '+k)
        else:p.write_bytes(data)
    return summary
if __name__=='__main__':print(json.dumps(collect(*(Path(s)for s in sys.argv[1:])),indent=2))
