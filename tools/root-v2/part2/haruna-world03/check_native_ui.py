"""Run every baseline native cockpit/menu fixture plus World 03 bridge and forest assertions.
DOM/GLTF rendering, texture decoding and GPU calls remain fixtures; no real browser is implied.
"""
from pathlib import Path
import subprocess,tempfile,sys,argparse
from build_world03 import HERE,once
def run(overlay):
 s=(HERE.parent/'haruna-network/check_region_ui.mjs').read_text()
 s=once(s,'Camera:Eh,View:_4','Camera:Eh,Instanced:hl,Matrix:fr,Texture:or,View:_4')
 s=once(s,'globalThis.fetch=async u=>({ok:true,json:async()=>JSON.parse(readFileSync(fileURLToPath(u)))});',"""const assetReads=[];
 globalThis.fetch=async u=>{const p=fileURLToPath(u);assetReads.push(path.relative(assets,p));const raw=readFileSync(p);return {ok:true,json:async()=>JSON.parse(raw),arrayBuffer:async()=>Uint8Array.from(raw).buffer}};
 const textureReads=[];const texture=(u,colour,sx,sz)=>{const p=fileURLToPath(u),raw=readFileSync(p);assert.equal(raw.toString('ascii',8,12),'WEBP');assert.ok(colour&&sx===1&&sz===1);textureReads.push(path.relative(assets,p));const t=new native.Texture();t.colorSpace='srgb';return t};""")
 s=once(s,'ctx=vm.createContext({__installHaruna','ctx=vm.createContext({hl:native.Instanced,fr:native.Matrix,bw:texture,__installHaruna')
 s=once(s,"await button.onclick();assert.equal(mode.active,true);","assert.equal(assetReads.length,0);assert.equal(textureReads.length,0);await button.onclick();assert.equal(mode.active,true);")
 s=once(s,"console.log(JSON.stringify({entryBlob:", """
 const sourceLinks=[['Данные реки и моста','bridge/BRIDGE-LICENCES.md'],['Модели леса','ecology/ECOLOGY-SOURCES.md']];
 for(const [c,f] of sourceLinks){assert.equal(notice.children.find(n=>n?.textContent===c)?.href,pathToFileURL(path.join(assets,f)).href)}
 const meshes=[],instances=[];drawScene.traverse(o=>{if(o.isMesh&&o.name.startsWith('Shakemachi bridge / '))meshes.push(o);if(o.isInstancedMesh)instances.push(o)});
 assert.ok(meshes.length>=8&&instances.length>0);
 const attributes=m=>{const g=m.geometry,a=g.attributes.position;assert.ok(a.count&&a.array.every(Number.isFinite));assert.ok(g.attributes.normal.array.every(Number.isFinite));if(g.index)assert.ok(g.index.array.every(v=>v>=0&&v<a.count))};
 meshes.forEach(attributes);instances.forEach(m=>{attributes(m);assert.ok(m.instanceMatrix.array.every(Number.isFinite))});
 const loadCount=assetReads.length, {buildJunction,spawnPose,worldPoint}=await imp('haruna-network.mjs'), {createBridge}=await imp('bridge/bridge.mjs');
 const net=buildJunction(JSON.parse(readFileSync(path.join(assets,'haruna-road.json')))),bridge=createBridge(net),checkpoint='toge.shakemachi.checkpoint.1',v=JSON.parse(storage.get(checkpoint));
 v.pose=spawnPose(net,'lake',bridge.s1+1.35);storage.set(checkpoint,JSON.stringify(v));
 await button.onclick();assert.ok(mode.active);keys.add('KeyW');
 let on=0,steps=0,wheelProbes=0,left=false,minSt=Infinity,maxSt=-Infinity,contact,bridgeStart=mode.snapshot().pose;
 for(let i=0;i<=1200;i++){
  mode.frame(i*1000/120);steps++;const p=mode.snapshot().pose,st=bridge.station(p.x,p.z);
  minSt=Math.min(minSt,st);maxSt=Math.max(maxSt,st);
  if(st>=0&&st<=bridge.span){on++;assert.ok(!p.atLimit);
   for(const [f,l] of [[1.12,-.6775],[1.12,.6775],[-1.28,-.675],[-1.28,.675]]){const w=worldPoint(p,f,l);const h=net.hit(w[0],w[1]);assert.equal(h?.arm,'lake');assert.ok(Number.isFinite(h.y));wheelProbes++}
  }
  if(on>10&&st<-.5){left=true;break}
 }
 assert.ok(left&&maxSt>bridge.span&&minSt<0&&on>10);assert.equal(ctx.$.hits,0);assert.ok(assetReads.length===loadCount);
 assert.ok(textureReads.some(x=>x.endsWith('sugi-droop.webp'))&&textureReads.some(x=>x.endsWith('fern-scan.webp')));
 assert.ok(assetReads.some(x=>x.endsWith('SugiGrove.glb'))&&assetReads.some(x=>x.endsWith('FernBank.glb')));
 handlers.keydown({code:'Escape',preventDefault:no,stopImmediatePropagation:no});back.onclick();assert.equal(rig.parent,scene);assert.equal(ctx.$,car);
 console.log(JSON.stringify({nativeBridgeDrive:{spanM:bridge.span,steps,onDeckCentres:on,wheelProbes,nativeImpactCount:0,startedBeyondAbutment:maxSt>bridge.span,exitedOtherEnd:left},nativeBridgeMeshCount:meshes.length,nativeInstancedForestBatches:instances.length,localGLBRequests:assetReads,checkedWebPFiles:textureReads,entryBlob:""")
 with tempfile.TemporaryDirectory() as d:
  script=Path(d)/'world03-ui.mjs';script.write_text(s);subprocess.run(['node',str(script),str(overlay.resolve())],check=True)
if __name__=='__main__':
 a=argparse.ArgumentParser(description=__doc__);a.add_argument('overlay',type=Path);run(a.parse_args().overlay)
