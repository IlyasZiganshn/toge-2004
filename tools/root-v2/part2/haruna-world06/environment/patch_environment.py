"""World06 strictly additive boat concession; receives the road-patched bundle (bytes)."""
from pathlib import Path
HERE=Path(__file__).resolve().parent
def patch_assets(files):
    k='assets/haruna-runtime.mjs'
    src=files[k].decode()
    def once(a,b):
        nonlocal src
        if src.count(a)!=1: raise ValueError('Boat concession: runtime anchor mismatch: '+a[:62])
        src=src.replace(a,b,1)
    once("import {createLake}", "import {installLakeLot} from './environment/lake-lot.mjs';\nimport {createLake}")
    once('lake.addToScene(T,scene);','lake.addToScene(T,scene);\n const lakeLot=installLakeLot(T,scene,net,ground,lake);')
    once('bridge.contains(x,z,r)||lake.blocked(x,z,r)','bridge.contains(x,z,r)||lake.blocked(x,z,r)||lakeLot.blocked(x,z,r)')
    once('return {scene,house,models,sun,ground,ecology};','return {scene,house,models,sun,ground,ecology,lakeLot};')
    once('ride.ecology.update(pose.x,pose.z);','ride.ecology.update(pose.x,pose.z);ride.lakeLot.update(pose.x,pose.z);')
    once('frontage:loaded?.house||null','lakeConcession:loaded?.lakeLot?.summary||null,frontage:loaded?.house||null')
    once("link(notice,'Модели леса',url('ecology/ECOLOGY-SOURCES.md'));","link(notice,'Модели леса',url('ecology/ECOLOGY-SOURCES.md'));notice.append(' · ');link(notice,'Прокат лодок: источники и реконструкция',url('environment/CONCESSION-SOURCES.md'));")
    files[k]=src.encode()
    for name in ['boathouse-geometry.mjs','lake-lot.mjs','CONCESSION-SOURCES.md']:
        k='assets/environment/'+name
        if k in files: raise ValueError('Duplicate concession asset '+k)
        files[k]=(HERE/name).read_bytes()
    return files
