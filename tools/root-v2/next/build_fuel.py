"""Fuel-only continuation from the exact published 68d0 artifact.

Does not include other automotive experiments or alter either existing preview.
An optional cache creates an offline mirror without network downloads.
"""
from pathlib import Path
import argparse
import hashlib
import json
import re
import sys

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from build_astra import assemble
from astra_fuel import patch as fuel
from astra_refill import patch as refill
BASE="root-v2-astra"
ENTRY="game-foundation-68d0b0e0d9515240.js"
PINS={"index.html":"bc7c82abf2667e8e1743aa64f278f3bf6a55cf40",
      "asset-origins.json":"4be73cd0e4b9174dff02457f0428ea1d88f99396",
      "assets/"+ENTRY:"68d0b0e0d95152408e3407425e40f75c99ccebcc"}
BASE_MODULES=("astra-cull.mjs","astra-optics.mjs","astra-stream.mjs","astra-tyres.mjs",
              "frame-monitor.mjs","loads.mjs","road-index.mjs","scatter.mjs")
NEW_MODULES=("astra-fuel.mjs","astra-refill.mjs")
def blob(data):
    return hashlib.sha1(("blob "+str(len(data))+"\0").encode()+data).hexdigest()
def once(s,old,new):
    n=s.count(old)
    if n!=1:raise ValueError(f"Expected one anchor, found {n}: {old[:120]!r}")
    return s.replace(old,new,1)
def verified(path,sha):
    data=path.read_bytes()
    if blob(data)!=sha:raise ValueError(f"Unverified artifact: {path}")
    return data
def build(base,out,name):
    if not re.fullmatch("[a-z0-9-]+",name) or name in (BASE,"root-v2-11"):
        raise ValueError("Use a distinct preview name")
    if out.exists():raise ValueError("Output must be a new directory")
    pinned={p:verified(base/p,sha) for p,sha in PINS.items()}
    manifest=json.loads(pinned["asset-origins.json"])
    if manifest["logicalSnapshot"]!=BASE:raise ValueError("Wrong input snapshot")
    result=refill(fuel(pinned["assets/"+ENTRY].decode("utf-8"),once),once).encode("utf-8")
    entry="game-fuel-"+blob(result)[:16]+".js"
    prefix=f"/toge-2004/preview/{name}/"
    html=once(pinned["index.html"].decode("utf-8"),
              f"/toge-2004/preview/{BASE}/assets/{ENTRY}",prefix+"assets/"+entry).encode("utf-8")
    files={"index.html":html,"assets/"+entry:result}
    for mod in BASE_MODULES:
        path="assets/"+mod
        files[path]=verified(HERE.parent/mod,manifest["resources"][path]["gitBlob"])
    files.update({"assets/"+mod:(HERE/mod).read_bytes() for mod in NEW_MODULES})
    manifest.update(logicalSnapshot=name,immutableBase=BASE,immutableEntryBlob=PINS["assets/"+ENTRY])
    for path,data in files.items():
        manifest["resources"][path]={"url":prefix+path,"gitBlob":blob(data),"bytes":len(data)}
    files["asset-origins.json"]=json.dumps(manifest,ensure_ascii=False,separators=(",",":")).encode("utf-8")
    for path,data in files.items():
        p=out/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    print(json.dumps({"preview":name,"entry":entry,"blob":blob(result),"files":len(files)},sort_keys=True))
    return entry
def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("baseline",type=Path);cli.add_argument("output",type=Path)
    cli.add_argument("--name",default="root-v2-astra-fuel")
    cli.add_argument("--cache",type=Path);cli.add_argument("--mirror",type=Path)
    a=cli.parse_args()
    if bool(a.cache)!=bool(a.mirror):cli.error("--cache and --mirror must be paired")
    if a.mirror and a.mirror.exists():cli.error("Mirror must be new")
    if a.baseline.resolve()==a.output.resolve():cli.error("Do not overwrite immutable input")
    build(a.baseline,a.output,a.name)
    if a.mirror:print("Verified resource paths:",assemble(a.output,a.cache,a.mirror,a.name))
if __name__=="__main__":main()
