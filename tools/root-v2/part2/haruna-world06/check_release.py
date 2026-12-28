"""Rebuild twice, verify actual HTTP/native/geometry/previous routes, pack reproducibly. Offline.
Build: --phase build; run selected tests: --phase tests --case <key>; pack: --phase pack.
Use all for the complete check. Reusing a test requires the exact same source and candidate hashes."""
import argparse,concurrent.futures,hashlib,json,os,subprocess,sys
from pathlib import Path
from build_world06 import HERE,BASE,NAME,ENTRY,PINS,checked_parent,build,assemble,prefix,require,disjoint,tree_hash,module
def save(dest,v):
    tmp=dest.with_suffix('.new');tmp.write_text(json.dumps(v,sort_keys=True,ensure_ascii=False,indent=2)+'\n');os.replace(tmp,dest)
def known(path):return json.loads(path.read_bytes())
def tests(parent,out):
    a=out/'candidate/overlay/assets';old=parent/prefix(BASE)[1:]/'assets';ov=a.parent;m=out/'candidate/mirror';qa=HERE.parents[3]/'qa/haruna-world06'
    node=['node','--max-old-space-size=6000'];py=[sys.executable,'-B']
    ops={'http-esm-graph':py+[HERE/'verify_world06.py',m,ov,parent],
         'geodata':py+[HERE/'geo/test_geodata.py','--base',old,'--sources',a/'world06-geodata','--lake',a/'lake/haruna-lake.json'],
         'native-controls':py+[HERE/'check_control06.py',parent,m],
         'native-scene':py+[HERE/'check_ui06.py',ov],
         'road-topology':node+[HERE/'runtime/check-geometry.mjs',old,a],
         'independent-lineage':py+[qa/'independent-lineage06.py',old,a],
         'independent-flora-radius':node+[qa/'independent-flora-radius06.mjs',a],
         'independent-roadpaint':node+[qa/'independent-roadpaint06.mjs',a],
         'independent-saves':node+[qa/'independent-saves06.mjs',old,a],
         'independent-native-scene':node+[qa/'independent-scene06.mjs',a],
         'independent-surfaces':py+[qa/'independent-surfaces06.py',old,a],
         'concession':node+[HERE/'environment/test_environment.mjs',a],
         'earthworks':node+[HERE/'terrain-detail/check-terrain-detail.mjs',a,'--require-hook','--forest'],
         'old-ten':py+[qa/'check-legacy06.py',old,a,'ten'],
         'old-six':py+[qa/'check-legacy06.py',old,a,'six']}
    for phase in ['clockwise','counterclockwise','northToShore','shoreToNorth','southToShore','shoreToSouth','turnForward','turnReverse','cornerForward','cornerReverse']:
        ops['drive-'+phase]=node+[HERE/'runtime/check-circuit-drive.mjs',a,phase]
    return ops
def signature(ov):
    # QA evidence or README edits should not invalidate native traces. Include every W06
    # executable source (even helpers), plus immutable predecessor source commit + candidate tree.
    h=hashlib.sha256()
    for d in [HERE,HERE.parents[3]/'qa/haruna-world06']:
        for f in sorted(d.rglob('*')):
            if f.suffix not in ('.py','.mjs') or '__pycache__' in f.parts:continue
            h.update(f.relative_to(HERE.parents[3]).as_posix().encode()+b'\0'+hashlib.sha256(f.read_bytes()).digest())
    return dict(executableSourceSHA256=h.hexdigest(),overlay=tree_hash(ov))
def main():
    cli=argparse.ArgumentParser(description=__doc__)
    for k in ['parent','world05zip','out']:cli.add_argument(k,type=Path)
    cli.add_argument('--phase',choices=['build','tests','pack','all'],default='all')
    cli.add_argument('--case',action='append');cli.add_argument('--jobs',type=int,default=1)
    v=cli.parse_args();parent,zip05,out=[getattr(v,k).resolve() for k in ['parent','world05zip','out']]
    require(all(disjoint(out,j) for j in [parent,zip05,HERE]),'Use separate output')
    pr=out/'proof';old=parent/prefix(BASE)[1:]
    if v.phase in ('build','all'):
        require(not out.exists(),'Use new output for build; select phase tests/pack to resume')
        parentproof=checked_parent(parent,zip05);pr.mkdir(parents=True);save(pr/'parent.json',parentproof)
        rows=[]
        for n in ('candidate','repeat'):
            ov=out/n/'overlay';mi=out/n/'mirror';r=build(old,ov)
            r.update(verifiedURLs=assemble(ov,parent,mi,NAME),mirrorTree=tree_hash(mi));rows.append(r)
        require(rows[0]==rows[1],'Separate builds produced different bytes')
        save(pr/'rebuild.json',rows)
    rows=known(pr/'rebuild.json');ov=out/'candidate/overlay';m=out/'candidate/mirror'
    require(rows[0]['overlayTree']==tree_hash(ov) and rows[0]['mirrorTree']==tree_hash(m),'Candidate changed since rebuild')
    ops=tests(parent,out);cases=v.case or list(ops)
    require(set(cases)<=ops.keys() and 1<=v.jobs<=6,'Unknown test or unsuitable job count')
    if v.phase in ('tests','pack','all'):
        basis=signature(ov)
        def run(key):
            dst=pr/(key+'.verified.json')
            if dst.is_file() and known(dst).get('verifiedInput')==basis:return key
            rp=subprocess.run(list(map(str,ops[key])),text=True,capture_output=True)
            if rp.returncode:
                # Keep retries outside the proof archive. Exit nonzero rather than generating a PASS.
                (out/(key+'-failure.log')).write_text(rp.stdout+'\n'+rp.stderr)
                raise RuntimeError(f'{key} exited {rp.returncode}: {rp.stderr[-1200:]}')
            try:body=json.loads(rp.stdout)
            except ValueError as e:raise ValueError(key+' must emit valid JSON') from e
            save(dst,dict(check=key,verifiedInput=basis,result=body));return key
        if v.phase in ('tests','all'):
            with concurrent.futures.ThreadPoolExecutor(max_workers=v.jobs) as pool:
                for k in pool.map(run,cases):print('PASS '+k,file=sys.stderr,flush=True)
        if v.phase in ('pack','all'):
            require(all((pr/(k+'.verified.json')).is_file() and known(pr/(k+'.verified.json')).get('verifiedInput')==basis for k in ops),'Not all tests have matching successful results')
            require(checked_parent(parent,zip05)==known(pr/'parent.json'),'W05 parent changed')
            pkg=module('w06_pack','pack_checkpoint.py');name='TOGE-World06-offline-'+rows[0]['mirrorTree']['sha256'][:12]+'.zip'
            both=[pkg.package(out/n/'mirror',p) for n,p in [('candidate',out/name),('repeat',out/'repeat'/name)]]
            require(both[0]==both[1],'Non-reproducible ZIP')
            save(pr/'archive.json',both[0]);print(json.dumps({'name':name,**both[0]}))
            return
    print(json.dumps({'phase':v.phase,'overlay':rows[0]['overlayTree'],'mirror':rows[0]['mirrorTree']}))
if __name__=='__main__':main()
