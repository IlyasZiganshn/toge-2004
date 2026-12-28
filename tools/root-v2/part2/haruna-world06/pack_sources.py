"""Private W06-only source/proof backup for replay on the pinned Git baseline. No git or network writes."""
import argparse,hashlib,json,os,subprocess,zipfile
from pathlib import Path
from build_world06 import HERE,PARENT_SOURCE,require,strip_safe,disjoint

def package(proof,playzip,out):
    repo=HERE.parents[3];roots=[HERE,repo/'qa/haruna-world06']
    head=subprocess.check_output(['git','-C',repo,'rev-parse','HEAD'],text=True).strip()
    require(head==PARENT_SOURCE,'Not the pinned checkout')
    require(not out.exists() and all(disjoint(p,out) for p in [*roots,proof]),'Use fresh external output')
    files={}
    def put(name,raw):
        require(strip_safe(name) and name not in files,'Unexpected path or collision '+name)
        files[name]=raw
    for directory in [*roots,proof]:
        for p in sorted(directory.rglob('*')):
            rel=p.relative_to(directory)
            if any(i=='__pycache__' or i.startswith('.') for i in rel.parts) or not p.is_file():continue
            require(not p.is_symlink(),'Symlink in source proof')
            if directory==proof:
                if p.suffix=='.log':continue  # transient executor stderr is not provenance
                require(p.suffix in ('.json','.md','.png','.webp'), 'Unexpected proof '+str(rel))
                key='proof/'+rel.as_posix()
            else:
                require(p.suffix in ('.mjs','.json','.md','.txt','.py','.glb','.png','.webp','.geojson','.csv'),'Unexpected file type '+str(rel))
                key=p.relative_to(repo).as_posix()
            put(key,p.read_bytes())
    archive=json.loads(files['proof/archive.json']);digest=hashlib.sha256(playzip.read_bytes()).hexdigest()
    require(archive['sha256']==digest and playzip.stat().st_size==archive['bytes'],'Wrong playable ZIP')
    tree=hashlib.sha256()
    for f,b in sorted(files.items()):tree.update((f+'\0'+str(len(b))+'\0'+hashlib.sha256(b).hexdigest()+'\n').encode())
    d={'format':1,'repository':'https://github.com/IlyasZiganshn/toge-2004','restoreOnCommit':head,
        'restoreOnly':['tools/root-v2/part2/haruna-world06','qa/haruna-world06'],
        'proofDirectory':'proof/','sourceAndProofFileCount':len(files),'sourceAndProofTreeSHA256':tree.hexdigest(),
        'playableFilename':playzip.name,'playableArchiveSHA256':digest,
        'usage':'Extract and add the two restoreOnly directories to the pinned original source checkout. See haruna-world06/README.md. No previous files replaced.'}
    put('checkpoint.json',(json.dumps(d,ensure_ascii=False,indent=2,sort_keys=True)+'\n').encode())
    part=out.with_name(out.name+'.partial')
    with zipfile.ZipFile(part,'x') as z:
        for f,b in sorted(files.items()):
            i=zipfile.ZipInfo(f,(2004,8,1,0,0,0));i.create_system=3;i.external_attr=0o100644<<16
            z.writestr(i,b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=6)
    with zipfile.ZipFile(part) as z:
        require(z.namelist()==sorted(files) and z.testzip() is None and all(z.read(f)==b for f,b in files.items()), 'Source archive did not round-trip')
    os.link(part,out);part.unlink()
    return {**d,'sourceZIPFiles':len(files),'sourceZIPBytes':out.stat().st_size,'sourceZIPSHA256':hashlib.sha256(out.read_bytes()).hexdigest()}
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    for x in ['proof','playable_zip','output']:ap.add_argument(x,type=Path)
    a=ap.parse_args();print(json.dumps(package(*(v.resolve() for v in vars(a).values())),indent=2,sort_keys=True))
