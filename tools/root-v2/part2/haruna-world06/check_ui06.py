"""Real compiled game/Three/vehicle objects with the prior in-memory DOM, IO/texture/renderer boundary.
Verify W06 objects are in the presented scene, not just standalone asset builders."""
import argparse, json, subprocess, sys
from pathlib import Path
from build_world06 import HERE,once
def check(overlay):
    anchor="script.write_text(s);"
    template=(HERE.parent/'haruna-world03/check_native_ui.py').read_text()
    augment="""
 const w6sign=notice.children.find(n=>n?.href===pathToFileURL(path.join(assets,'world06-geodata/DATA-LICENCES.md')).href);
 assert.ok(w6sign,'W06 cartography source link absent from in-game panel');
 const newVisibleGroups=[];drawScene.traverse(o=>{if(o.name)newVisibleGroups.push(o.name)});
 const W06names=newVisibleGroups.filter(n=>/fictional 2004 boat concession|R28 modeled earthwork|rough-stone toe dressing/i.test(n));
 assert.equal(W06names.length,3,'Required boat concession and two earthwork meshes missing: '+W06names.join('; '));
 assert.ok(mode.snapshot().lakeConcession);
 assert.ok(notice.children.some(n=>n?.href===pathToFileURL(path.join(assets,'environment/CONCESSION-SOURCES.md')).href));
 const details=mode.snapshot().geometry;
 assert.ok(details.physicalGraph && details.junctions.includes('shore-west'),'Wrong active physical network');
 assert.ok(assetReads.includes('lake/haruna-lake.json'));
 for(const k of ['lake/LAKE-LICENCES.md','lake/lake-osm-snapshot.json'])assert.ok(notice.children.some(n=>n?.href===pathToFileURL(path.join(assets,k)).href));
 """
    fixture="s=once(s,'Shakemachi 33/126 — connected road contact triangles','Shakemachi 33/126/28 — connected road contact triangles')\n  "
    fixture+="s=once(s,'const loadCount=assetReads.length,',"+repr(augment+'\n const loadCount=assetReads.length,')+")\n  "
    fixture+="s=once(s,'nativeBridgeDrive:{spanM:', 'nativeW06SceneNames:W06names,activePhysicalGraph:details.physicalGraph,nativeBridgeDrive:{spanM:')\n  "+anchor
    code=once(template,anchor,fixture)
    gl={'__file__':str(HERE.parent/'haruna-world03/check_native_ui.py'),'__name__':'w06ui'}
    exec(compile(code,gl['__file__'],'exec'),gl);gl['run'](overlay.resolve())
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('overlay',type=Path);check(p.parse_args().overlay)
