"""Check independently collected fourth-world evidence and create reproducible play/source ZIPs.
For an ordinary clean replay use check_release.py; this collector does not invent missing test runs.
It additionally accepts a prior run of the legacy numerical suites ONLY when every driving input
is byte-identical between the tested candidate and the frozen one, and all old metrics match."""
from pathlib import Path
import argparse,hashlib,json,shutil,sys
from build_world06 import HERE,NAME,BASE,ENTRY,PINS,blob,checked_parent,tree_hash,prefix,require,module
def read(p):return json.loads(p.read_bytes())
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def write(p,v):p.write_text(json.dumps(v,sort_keys=True,ensure_ascii=False,indent=2)+'\n')
def collect(out,prior,archive05,legacy):
    q=out/'proof';ov=out/'candidate/overlay';a=ov/'assets';m=out/'candidate/mirror'
    again=out/'repeat/mirror';la=legacy/'candidate/overlay/assets'
    base=prior/prefix(BASE)[1:];b=base/'assets';rows=read(q/'rebuild.json');parent=read(q/'parent.json')
    require(checked_parent(prior,archive05)==parent,'World05 changed')
    require(rows[0]==rows[1] and rows[0]['overlayTree']==tree_hash(ov)==tree_hash(out/'repeat/overlay') and rows[0]['mirrorTree']==tree_hash(m)==tree_hash(again),'Twin builds changed')
    for k in ['http-esm-graph','geodata','native-scene','native-controls']:
        record=read(q/(k+'.verified.json'));require(record['check']==k and record['verifiedInput']['overlay']==rows[0]['overlayTree'],'Tested different candidate '+k)
    http=read(q/'http-esm-graph.verified.json')['result'];require(http['indexedUniqueHTTP200']==rows[0]['verifiedURLs'] and http['bootstrapAndLocalESMSyntaxChecks']==len(http['activeModules']),'HTTP proof')
    geo=read(q/'geodata.verified.json')['result'];require(geo['exactRebuild'] and geo['cycleRank']==1 and geo['roadSHA256']==digest(a/'haruna-road.json'),'Geodata not reproducible')
    require(read(q/'native-controls.verified.json')['result']['sameGeometryObservations'],'Changed baseline controls')
    ui=read(q/'native-scene.verified.json')['result'];require(ui['menuLaunch'] and ui['nativeThreeRoadFaces']>70000 and len(ui['nativeW06SceneNames'])==3 and ui['escapePauseAndExit'] and ui['isolatedResumedCheckpoint'],'No actual selected regional scene')
    lineage=read(q/'independent-lineage-verification.json');require(lineage['visitedLakeRingVerticesInsidePhysicalLoop']==214 and lineage['northTailNodeNotUsedAsJunction'],'Lake not encompassed')
    surface=read(q/'independent-surfaces.json');require(all(v<0 for v in surface['maxSkirtBottomAboveSoilByArmM'].values()) and surface['waterRoadIntersectionM2']==0 and surface['minClearanceM']>0 and surface['oldIdenticalFaces']==surface['oldTotalFaces'],'Clipping or contact regression')
    scene=read(q/'independent-scene.json');require(scene['concessionVertices']>10000 and scene['earthworkVertices']>4000 and scene['plantFootprints']>100000 and all(scene[k]==0 for k in ['concessionOrApronRoadVertices','shorelineWetVertices','invalidGeometryNormals','plantFootprintsInExcludedRegions']),'Incomplete or bad full scene proof')
    terrain=read(q/'terrain-detail.json');require(terrain['detailSHA256']==digest(a/'terrain-detail/terrain-detail.mjs') and terrain['drawHook'] and terrain['earthAreaM2']>3000 and all(terrain[k]==0 for k in ['earthSelfOverlapM2','allDetailRoadOverlapM2','allDetailWaterOverlapM2']) and terrain['exactToeMaxAboveSoilM']<0 and terrain['correctedApproachGapM']<0,'Incomplete or bad earthwork proof')
    for case in ['independent-saves','independent-roadpaint','independent-flora-radius']:
        r=read(q/(case+'.json'));require(r.get('matchedThirdToFourthInputs') and r.get('result'),'Missing identity-backed isolated proof '+case)
        for f,d in r['matchedThirdToFourthInputs'].items():require(d==digest(a/f),'Different isolated input '+f)
    env=HERE/'environment';epins=read(env/'proof-input-digests.json');require(len(epins)>=10 and all(d==digest(a/f) for f,d in epins.items()),'Concession not pinned to final runtime')
    e=read(env/'geometry-and-placement-proof.json');require(e['site'] and e['models'],'No model/placement proof')
    # New lap test pins the real compiled entry and each numerical runtime input, not the renderer.
    rr=HERE/'runtime';runtime=module('w06_native_collector','runtime/collect_proof.py')
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        dst=Path(tmp)/'rechecked';runtime.collect(rr/'proof',a,dst)
        require(tree_hash(rr/'proof')==tree_hash(dst),'Mismatch verifying new drives on frozen assets')
    native=read(rr/'proof/summary.json')
    names=[Path(ENTRY).name,'haruna-road.json','haruna-network.mjs','world05-junction.mjs','world06-network.mjs','astra-fuel.mjs','astra-tyres.mjs']
    pins={f:digest(a/f) for f in names};require(all(pins[f]==digest(la/f) for f in names),'Legacy driving dependencies changed; rerun on final candidate')
    legacyStats={}
    for count,srcN in [('six','legacy-regression.json'),('ten','full-routes.json')]:
        direct=q/('actual-final-old-'+count+'.json')
        if direct.exists():
            row={'result':read(direct),'verifiedInput':{'overlay':tree_hash(ov)}}
        else:
            row=read(legacy/'proof'/('old-'+count+'.verified.json'))
            require(row['verifiedInput']['overlay']==tree_hash(legacy/'candidate/overlay'),'Legacy case tested another unverified path')
        d=row['result'];wanted=read(HERE.parents[3]/'qa/haruna-world06/fresh-w05-ten.json' if count=='ten' else HERE.parents[3]/'qa/haruna-world05'/srcN)
        require(d['previousMetricsIdentical'] and d['checks']==wanted['checks'] and d['entryBlob']==PINS[ENTRY] and d['dataBlob']==blob((a/'haruna-road.json').read_bytes()) and d['networkBlob']==blob((a/'haruna-network.mjs').read_bytes()),'Bad W05 regression: '+count)
        require(all(v['pass'] and v['hits']==0 and v['missingWheelContacts']==0 for v in d['checks'].values()),'Failed old route')
        write(q/('frozen-legacy-'+count+'.json'),{'method':'Actual native W06 replay; tested assembly and frozen assembly have byte-identical solver, road dataset, fuel/tyres and transitive contact modules. Old W05 baseline metrics matched exactly.','testedTree':row['verifiedInput']['overlay'],'frozenTree':tree_hash(ov),'identicalInputs':pins,'result':d})
        legacyStats[count]=d['travelMetres']
    short=tree_hash(m)['sha256'][:12];name='TOGE-World06-offline-'+short+'.zip';pkg=module('w06pk','pack_checkpoint.py')
    if (out/name).exists():
        import zipfile
        info=read(q/'archive.json')
        require(info['sha256']==digest(out/name)==digest(out/'repeat'/name) and info['mirrorTree']==tree_hash(m),'Existing frozen archives do not match this selected mirror')
        for archive,snapshot in [(out/name,m),(out/'repeat'/name,again)]:
            with zipfile.ZipFile(archive) as z:
                expect=sorted(p.relative_to(snapshot).as_posix() for p in snapshot.rglob('*') if p.is_file())
                require(z.namelist()==expect and z.testzip() is None and all(z.read(f)==(snapshot/f).read_bytes() for f in expect),'Previously produced ZIP does not unpack exactly')
    else:
        info=pkg.package(m,out/name);dup=pkg.package(again,out/'repeat'/name);require(info==dup,'Deterministic play package differs');write(q/'archive.json',info)
    report=dict(parent=parent['mirrorTree'],overlay=rows[0]['overlayTree'],mirror=rows[0]['mirrorTree'],archive=info,uniqueHTTP200=http['indexedUniqueHTTP200'],reachableJS=http['bootstrapAndLocalESMSyntaxChecks'],legacyTravel=legacyStats,newNative=native,actualBrowser=False,scope='Frozen private partial World 06; not whole Part II or an exact historical survey.')
    write(q/'freeze.json',report)
    return out/name,report
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    for k in ['release','world05mirror','world05zip','legacy_test_release']:ap.add_argument(k,type=Path)
    aa=ap.parse_args();play,report=collect(*(p.resolve() for p in vars(aa).values()));print(json.dumps(report,indent=2))
