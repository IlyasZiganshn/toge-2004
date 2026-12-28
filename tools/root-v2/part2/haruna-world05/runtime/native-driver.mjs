// Read the shipped AE86 solver and source tyre/fuel modules, fail on ambiguous boundaries.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import vm from 'node:vm';import assert from 'node:assert/strict';
export async function fixture(dir){
const raw=p=>fs.readFileSync(path.join(dir,p)),load=p=>import(pathToFileURL(path.resolve(dir,p))),entry=fs.readdirSync(dir).find(x=>/^game-.*[.]js$/.test(x)),source=raw(entry).toString();
const [native,tyres,fuel]=await Promise.all(['haruna-network.mjs','astra-tyres.mjs','astra-fuel.mjs'].map(load)),data=JSON.parse(raw('haruna-road.json')),net=native.buildJunction(data);
const sl=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert(i>=0&&j>i&&source.lastIndexOf(a)===i,'unique '+a);return source.slice(i,j)};
const carText='var '+sl('s6={model:','function l6(e,t)')+';'+sl('var xC=e=>','function CC(e,t)')+sl('const AE86contact=','const AE86wallHull=')+sl('function ae86Track(i)','function ae86BodyClearance(car)')+sl('function wC(e,t,n,r,i,a,o,s,c,l,u,d,f)',',fw=[-4.1,-4.01,')+';dw';
const Vehicle=vm.runInNewContext(carText,{__tg:tyres.treadGrip,__ts:tyres.stepTread,__tp:tyres.parkedTread,__tBrake:tyres.settleBrakes,__fTank:fuel.TANK_L,__fBurn:fuel.burnFuel,__fEmpty:fuel.emptyTank,__fRefuel:fuel.refuel,__fSave:fuel.saveFuel,__fLoad:fuel.loadFuel,C3:()=>1,l6:()=>{throw Error('network must bind actual tyre surface')},ae86BodyClearance:()=>{throw Error('network must bind body clearance')}},{timeout:2000});
return {native,data,net,entry,raw,Vehicle,fuel};
}
