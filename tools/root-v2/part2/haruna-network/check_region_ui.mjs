// Actual candidate bridge + bundled Three r188 objects and camera + exact native
// AE86 solver. DOM, audio, GPU draw and decoded glTF images are test boundaries;
// this is not a user's rendered browser drive. Usage: node check_region_ui.mjs OVERLAY
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';import {pathToFileURL,fileURLToPath} from 'node:url';import path from 'node:path';import vm from 'node:vm';import {createHash}from'node:crypto';
const base=path.resolve(process.argv[2]),assets=path.join(base,'assets'),manifest=JSON.parse(readFileSync(path.join(base,'asset-origins.json'))),html=readFileSync(path.join(base,'index.html'),'utf8');
const entry=html.match(/<script type="module" crossorigin src="([^"]+)"/)[1],file=path.join(assets,path.basename(entry)),s=readFileSync(file,'utf8');
assert.equal(manifest.resources['assets/'+path.basename(entry)].url,entry);
const digest=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
assert.equal(manifest.resources['assets/'+path.basename(entry)].gitBlob,digest(Buffer.from(s)));
const imp=async n=>import(pathToFileURL(path.join(assets,n)).href);
const {installHaruna}=await imp('haruna-runtime.mjs'),fuel=await imp('astra-fuel.mjs'),tyre=await imp('astra-tyres.mjs');
function sl(a,b){const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)}
const native=vm.runInNewContext(sl('var e=`attached`',',v4=512,y4=')+';({Geometry:xo,Attr:q,Mesh:J,Material:Y,Group:hi,Scene:wi,Color:K,Fog:Ci,Hemi:mh,Sun:og,Vec:G,Camera:Eh,View:_4,math:U})',{console,performance,TextEncoder,TextDecoder,setTimeout,clearTimeout},{timeout:3000});
const Car=vm.runInNewContext('var '+sl('s6={model:','function l6(e,t)')+'\n'+sl('var xC=e=>','function CC(e,t)')+'\n'+sl('const AE86contact=','const AE86wallHull=')+'\n'+sl('function ae86Track(i)','function ae86BodyClearance(car)')+'\n'+sl('function wC(e,t,n,r,i,a,o,s,c,l,u,d,f)',',fw=[-4.1,-4.01,')+';dw',
 {C3:()=>1,l6:()=> 'asphalt',ae86BodyClearance:()=>100,__tg:tyre.treadGrip,__ts:tyre.stepTread,__tp:tyre.parkedTread,__tBrake:tyre.settleBrakes,__fBurn:fuel.burnFuel,__fEmpty:fuel.emptyTank},{timeout:3000});
const handlers={},storage=new Map(),ids={};
function node(tag){return {tag,children:[],style:{},hidden:false,value:'0',checked:false,append(...e){for(let x of e){this.children.push(x);if(typeof x==='object')x.parentElement=this}}}}
const Q=k=>ids[k]??=(node(k));
globalThis.document={createElement:node,body:node('body')};globalThis.window={addEventListener(k,f){handlers[k]=f}};
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
globalThis.fetch=async u=>({ok:true,json:async()=>JSON.parse(readFileSync(fileURLToPath(u)))});
Q('menu').parentElement=Q('menuLayer');Q('language').value='ru';Q('steering').value='100';Q('fov').value='64';Q('quality').value='1';Q('motion').value='100';Q('brightness').value='70';Q('touchOn').checked=true;
const car=new Car,rig=new native.Group,cam=new native.Camera(64,1,.015,530),scene=new native.Scene;rig.add(cam);scene.add(rig);car.s=778;car.fuel=.43;
const saved=JSON.stringify({s:car.s,fuel:car.fuel}),keys=new Set;let draws=0,drawScene,camera,restores=0,gpuTarget={old:true},exposure=1.11;
const no=()=>{},ctx=vm.createContext({__installHaruna:installHaruna,xo:native.Geometry,q:native.Attr,J:native.Mesh,Y:native.Material,hi:native.Group,wi:native.Scene,K:native.Color,Ci:native.Fog,xw:()=>({}),c7:async u=>{
 const buf=readFileSync(fileURLToPath(u));assert.equal(buf.readUInt32LE(0),0x46546c67);const j=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));assert.ok(j.meshes.length&&j.materials.length);const g=new native.Group;g.name=j.scenes[0].name||'LOD fixture';return g},
   Sk:scene,Ck:rig,wk:cam,aA:new native.Hemi(0xffffff,0x444444,1),oA:new native.Sun(0xffffff,1),G:native.Vec,iM:new native.View,U:native.math,
   Q,dO:Q('menuLayer'),$:car,dw:Car,__fSave:fuel.saveFuel,__fLoad:fuel.loadFuel,__fRefuel:fuel.refuel,hN:keys,yO:{},gO:{gas:'KeyW',left:'KeyA',right:'KeyD',brake:'KeyS'},yC:(k,b,a)=>k.has(b[a]),n8:x=>x,t8:()=>0,ok:()=>null,ek:{},
   fO:new URLSearchParams('qa=1'),performance,fN:()=>restores++,hM:no,SA:no,xA:no,CA:no,vA:no,__astraWire:no,
   _k:{toneMapping:4,toneMappingExposure:exposure,getRenderTarget:()=>gpuTarget,setRenderTarget:t=>gpuTarget=t,render(sc,c){draws++;drawScene=sc;camera=c;sc.updateMatrixWorld(true)}},
   hj:null,_j:true,nP:0,tP:0,EN:0,wN:0,eP:0,TN:0,CN:0,window:globalThis.window});
vm.runInContext(sl('var __region=__installHaruna','function fP(e){'),ctx,{timeout:3000});
const mode=ctx.__region,menu=Q('menu'),button=menu.children.find(b=>b.id==='astraShakemachi'),panel=document.body.children.find(b=>b.id==='astraRegionPanel');
assert.ok(button&&panel);assert.equal(mode.active,false);
const notice=panel.children.find(n=>n?.children?.some(c=>c?.textContent==='Данные маршрута'));
assert.ok(notice);
for(const [caption,filename] of [['Данные маршрута','haruna-road.json'],['Лицензии','DATA-LICENCES.md'],['Рельеф','COPERNICUS-NOTICE.txt']]){
 const target=notice.children.find(l=>l?.textContent===caption);assert.equal(target?.href,pathToFileURL(path.join(assets,filename)).href);
 assert.ok(readFileSync(fileURLToPath(target.href)).length>10);
}
assert.equal(notice.children.find(c=>c?.textContent?.includes('OpenStreetMap'))?.href,'https://www.openstreetmap.org/copyright');

await button.onclick();assert.equal(mode.active,true);assert.equal(rig.parent.name,'Shakemachi separate network pilot');assert.notEqual(ctx.$,car);assert.equal(ctx._j,false);
const start=mode.snapshot().pose;keys.add('KeyW');for(let t=0;t<4500;t+=1000/60)mode.frame(t);
let running=mode.snapshot();assert.ok(running.pose.travel>2);assert.ok(Math.hypot(running.pose.x-start.x,running.pose.z-start.z)>2);assert.ok(camera===cam&&cam.parent===rig);assert.ok(Number.isFinite(rig.quaternion.w)&&cam.position.toArray().every(Number.isFinite));
const road=drawScene.getObjectByName('Shakemachi 33/126 — connected road contact triangles'),land=drawScene.getObjectByName('Shakemachi survey DSM / road-adjusted cut and fill');
assert.ok(road?.geometry?.isBufferGeometry&&land?.geometry?.isBufferGeometry);assert.equal(road.geometry.groups.length,2);assert.equal(road.geometry.index.count,running.geometry.triangles*3);
for(let m of [road,land])for(const k of ['position','normal','uv'])assert.ok(m.geometry.attributes[k].array.every(Number.isFinite));
assert.ok(running.frontage&&drawScene.getObjectByName('Fictional period-informed Shakemachi frontage'));
handlers.keydown({code:'Escape',preventDefault:no,stopImmediatePropagation:no,repeat:false});assert.ok(mode.paused);assert.ok(ctx._j);assert.ok(!keys.size);
const atPause=mode.snapshot().pose;mode.frame(6000);assert.equal(mode.snapshot().pose.travel,atPause.travel);
const back=panel.children.find(v=>v.textContent==='В меню');back.onclick();assert.equal(mode.active,false);assert.equal(rig.parent,scene);assert.equal(ctx.$,car);assert.equal(restores,1);assert.equal(JSON.stringify({s:car.s,fuel:car.fuel}),saved);
assert.deepEqual([...storage.keys()],['toge.shakemachi.checkpoint.1']);assert.equal(ctx._k.toneMappingExposure,exposure);assert.ok(gpuTarget.old);
await button.onclick();assert.ok(mode.active);assert.equal(mode.snapshot().pose.travel,atPause.travel);handlers.keydown({code:'Escape',preventDefault:no,stopImmediatePropagation:no});back.onclick();
console.log(JSON.stringify({entryBlob:manifest.resources['assets/'+path.basename(entry)].gitBlob,nativeThreeRoadFaces:road.geometry.index.count/3,nativeThreeTerrainFaces:land.geometry.index.count/3,menuLaunch:true,driveM:running.pose.travel,drawCallsToRendererFixture:draws,fixtureUsesNativeCamera:true,escapePauseAndExit:true,nativeControlCheckpointUnchanged:true,isolatedResumedCheckpoint:true,actualGlbHeadersChecked:3,localRegionNoticeLinks:true,realBrowserWebGL:false}));
