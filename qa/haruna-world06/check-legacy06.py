"""Reuse the pinned W05 full-route controller. Only navigation data is fixed to old endpoints; all sampled contact, dynamics and fuel come from the selected candidate assets."""
import argparse,concurrent.futures,json,pathlib,subprocess,tempfile
HERE=pathlib.Path(__file__).resolve().parent;OLD=HERE.parent/'haruna-world05'
def run(prior,assets,which,workers=1):
    if not 1<=workers<=6:raise ValueError("1–6 independent route workers")
    fixture=(OLD/'check-routes.mjs').read_text();anchor='for(const e of data.edges){'
    if fixture.count(anchor)!=1:raise ValueError('W05 fixture drift')
    # The old path guide uses the original 10/12-m reserves (and the older suite's 100-m lake reserve).
    fixture=fixture.replace(anchor,'for(const e of JSON.parse(fs.readFileSync('+json.dumps(str((prior/'haruna-road.json').resolve()))+',"utf8")).edges){')
    with tempfile.TemporaryDirectory() as tmp:
        src=pathlib.Path(tmp)/'w05-guide.mjs';src.write_text(fixture)
        cmd=['node',str(src),str(assets.resolve())]
        if which=='six':cmd+=['--legacy']
        reference=(HERE/'fresh-w05-ten.json' if which=='ten' else OLD/'legacy-regression.json')
        old=json.loads(reference.read_bytes())
        # Independent one-route processes use identical pinned inputs. Aggregate reports are
        # strictly equivalent to the sequential fixture: each drive starts from its own fresh Vehicle.
        def single(pair):
            f,t=pair.split(' -> ');r=subprocess.run(cmd+['--only='+f+':'+t],capture_output=True,text=True)
            if r.returncode:raise RuntimeError(r.stderr[-1800:])
            j=json.loads(r.stdout);assert list(j['checks'])==[pair];return j
        with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:parts=list(pool.map(single,old['checks']))
        actual={**parts[0],'checks':{k:v for part in parts for k,v in part['checks'].items()}}
        assert all(p['entryBlob']==actual['entryBlob'] and p['networkBlob']==actual['networkBlob'] and p['dataBlob']==actual['dataBlob'] for p in parts)
    assert actual['vehicleSliceSHA256']==old['vehicleSliceSHA256'] and actual['entryBlob']=='0d2997b1d38c2cf6c1fe08f1388cb20b53ea770a'
    assert len(actual['checks'])==len(old['checks'])==(10 if which=='ten' else 6)
    for k,v in actual['checks'].items():
        assert v==old['checks'][k] and v['pass'] and v['hits']==0 and v['missingWheelContacts']==0,(k,v,old['checks'][k])
    return dict(actual,previousMetricsIdentical=True,oldTarget='W05 original terminal reserves, including northern tail and former eastern end.',travelMetres=sum(v['travelM'] for v in actual['checks'].values()))
if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__)
    for x in ('prior','assets'):a.add_argument(x,type=pathlib.Path)
    a.add_argument('suite',choices=('six','ten'));a.add_argument('--workers',type=int,default=1);v=a.parse_args();print(json.dumps(run(v.prior,v.assets,v.suite,v.workers),indent=2))
