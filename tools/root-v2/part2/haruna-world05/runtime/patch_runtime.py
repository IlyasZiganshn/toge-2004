"""Fail-closed World 05 derivation. No mutations of any World 04 source."""
import hashlib
from pathlib import Path
HERE=Path(__file__).resolve().parent
def pin(s,h):
    b=s.encode()
    if hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()!=h: raise ValueError('Wrong World 04 source '+h)
def once(s,a,b):
    if s.count(a)!=1: raise ValueError('Expected one W04 anchor '+a[:60])
    return s.replace(a,b,1)
def patch_network(s):
    pin(s,'4b2f293bc40aa8879606d5243c796a5343786eae')
    s="import {prepareSecondary} from './world05-junction.mjs';\n"+s
    s=once(s,'shrine:2.65','shrine:2.65,r28east:3.2,r28north:3.2')
    i=s.index(' if(data.schema');j=s.index(' const origin=arms[0]',i)
    s=s[:i]+""" if(data.schema!==1||data.edges?.length!==5)throw Error('Expected two linked 3-way junctions');
 const node='junction',secondNode='lake-limit',ids=['inbound','lake','shrine','r28east','r28north'];
 const ed=Object.fromEntries(data.edges.map(e=>[e.id,e]));
 if(ids.some(id=>!ed[id])||ed.lake.from!==node||ed.lake.to!==secondNode)throw Error('Missing connector');
 const incidence=new Map();for(const e of data.edges)for(const n of [e.from,e.to])incidence.set(n,1+(incidence.get(n)||0));
 if(incidence.size!==6||incidence.get(node)!==3||incidence.get(secondNode)!==3)throw Error('Wrong road topology');
 const arms=ids.slice(0,3).map(id=>arm(ed[id],node)),outgoing=ids.slice(3).map(id=>arm(ed[id],secondNode));
 const allArms=[...arms,...outgoing],byId=Object.fromEntries(allArms.map(a=>[a.id,a]));
"""+s[j:]
    dsstart=s.index(' let ds=[cut];');dsend=s.index(' let last;for(let j',dsstart)
    series=s[dsstart:dsend]
    s=s[:dsstart]+""" let ds=series(a);
 if(a===byId.lake)ds=ds.filter(v=>v<=secondary.incomingStation);
"""+s[dsend:]
    s=once(s,' const sample=(a,s,l)=>',""" const series=a=>{"""+series+"""return ds};
 const secondary=prepareSecondary(byId.lake,outgoing,series);
 const sample=(a,s,l)=>""")
    s=once(s,'return[x,lerp(plane,f.p[1]-.014*Math.abs(l),w),z]',"""return[x,outgoing.includes(a)?secondary.height(a,s,x,z,f.p[1]-.014*Math.abs(l)):lerp(plane,f.p[1]-.014*Math.abs(l),w),z]""")
    s=once(s,'for(const a of arms){\n let ds=series(a);',"""for(const a of allArms){
 const extra=outgoing.includes(a);
 let ds=extra?[secondary.cuts[a.id]]:series(a);
 if(extra)for(const finish of a.d){const begin=ds.at(-1);if(finish<=begin)continue;const n=Math.ceil((finish-begin)/1.5);for(let j=1;j<n;j++)ds.push(begin+(finish-begin)*j/n);ds.push(finish)}""")
    s=once(s,'if(!last)rings.push({a,cur});',"""if(!last){if(extra)secondary.addRing(a,ds[j],cur);else rings.push({a,cur})}
 if(a===byId.lake&&j===ds.length-1)secondary.addRing(a,ds[j],cur);""")
    s=once(s,'if(a.seam===null)paint(cut+1,a.length-1);else{paint(cut+1,a.seam-1);paint(a.seam-1,a.length-1)}',"""if(extra)paint(ds[0]+1,a.length-1);else if(a.seam===null)paint(cut+1,a.length-1);else{paint(cut+1,a.seam-1);paint(a.seam-1,ds.at(-1)-1)}""")
    s=once(s,' const hit=(x,z)=>{',' secondary.deck(vertex,face,xyz);\n const hit=(x,z)=>{')
    s=once(s,'{node,origin,arms,byId,cut,','{node,origin,arms:allArms,byId,cut,secondary,junctions:[{node,origin}, {node:secondary.node,origin:secondary.origin}],')
    return s
def patch_runtime(s):
    pin(s,'1e9259dbd191baf24d7865312f41bab4530d5b72')
    s=once(s,"from './world04-ground.mjs';","from './world05-ground.mjs';\nimport {createLake} from './lake/haruna-lake.mjs';")
    s=once(s,'grid,bridge){\n const mesh','grid,bridge,lake){\n const mesh')
    s=once(s,'const g=tile.ground;mesh','const g=tile.ground;lake.conditionGround(g);mesh')
    s=once(s,'grid,models,assets){','grid,models,assets,lake){')
    s=once(s,'const bridge=createBridge(net),ground=addTerrainAndRoad(T,scene,net,grid,bridge),','lake.validate(net,grid);const bridge=createBridge(net),ground=addTerrainAndRoad(T,scene,net,grid,bridge,lake),')
    s=once(s,'bridge.addToScene(T,scene,ground.bridgeGround);','bridge.addToScene(T,scene,ground.bridgeGround);lake.addToScene(T,scene);')
    s=once(s,'=>bridge.contains(x,z,r)','=>bridge.contains(x,z,r)||lake.blocked(x,z,r)')
    s=once(s,"link(notice,'Модели леса',url('ecology/ECOLOGY-SOURCES.md'));","link(notice,'Модели леса',url('ecology/ECOLOGY-SOURCES.md'));notice.append(' · ');link(notice,'Озеро Харуна',url('lake/LAKE-LICENCES.md'));notice.append(' · ');link(notice,'Береговая линия',url('lake/lake-osm-snapshot.json'));")
    s=once(s,'assets,...models]=await','assets,water,...models]=await')
    s=once(s,'loadEcologyAssets(),...[0,1,2]',"loadEcologyAssets(),json('lake/haruna-lake.json'),...[0,1,2]")
    s=once(s,'makeScene(T,net,grid,models,assets)','makeScene(T,net,grid,models,assets,createLake(water,data.origin))')
    s=once(s,"junction:'перекрёсток 33/126'", "junction:'перекрёсток 33/126',junction28:'развилка 33/28',r28east:'28/33 · восточное направление',r28north:'28 · северное направление'")
    s=once(s,'33: Такасаки ↔ озеро Харуна · 126: подъезд к святилищу','33: Такасаки ↔ озеро Харуна · 126: святилище · 28: дорога вдоль озера')
    s=once(s,'geometry:net&&{junction:net.node,','geometry:net&&{junction:net.node,junctions:net.junctions.map(j=>j.node),')
    s=once(s,'Shakemachi 33/126 — connected road contact triangles','Shakemachi 33/126/28 — connected road contact triangles')
    # Keep each inherited skirt exactly as shipped. The long new east strips
    # can chord across a sub-row DSM dip: sink only those new skirts another
    # 15 cm, behind the road mesh, to meet the exact terrain between samples.
    s=once(s,'boundaries.set(k,[a,b])','boundaries.set(k,[a,b,net.triangles[t/3].id])')
    s=once(s,'for(const [i,j] of boundaries.values()){','for(const [i,j,roadId] of boundaries.values()){const bury=roadId===\'r28east\'?.20:.05;')
    s=once(s,'aa=[a[0],Math.min(a[1]-.05,ground.at(a[0],a[2])-.05),a[2]],bb=[b[0],Math.min(b[1]-.05,ground.at(b[0],b[2])-.05),b[2]]','aa=[a[0],Math.min(a[1]-bury,ground.at(a[0],a[2])-bury),a[2]],bb=[b[0],Math.min(b[1]-bury,ground.at(b[0],b[2])-bury),b[2]]')

    return s
def patch_layout(s):
    pin(s,'2b65a7df01ad14a7e0bb4257a1a8246ce298798b')
    s=once(s,'const oldRim=',"""const newer=a=>a.id==='r28east'||a.id==='r28north';
const area04=(x,z)=>x>=-600&&x<=1600&&z>=-2075&&z<=1175;
const rim04=(x,z,r)=>x-r< -600||x+r>1600||z-r< -2075||z+r>1175;
const oldRim=""")
    s=once(s,'segments=[],original=[]','segments=[],original=[],prior=[]')
    s=once(s,'segments.push(seg);if(a.seam==null||a.d[i]<=a.seam)original.push(seg)','segments.push(seg);if(!newer(a)){prior.push(seg);if(a.seam==null||a.d[i]<=a.seam)original.push(seg)}')
    s=once(s,'oldArea(x,z)?original:segments','oldArea(x,z)?original:area04(x,z)?prior:segments')
    s=once(s,'if(mask.blocked(x,z,r)||nearWood','if(kind<3&&area04(x,z)&&rim04(x,z,r))return;\n  if(mask.blocked(x,z,r)||nearWood')
    s=once(s,"a.seam==null||s<a.seam-1);","!newer(a)&&(a.seam==null||s<a.seam-1));")
    return s
def additional_assets():
    return {'assets/'+n:HERE/n for n in ('world05-junction.mjs','world05-ground.mjs')}
