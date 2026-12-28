// Validate the HTML-selected bundle's actual menu callbacks against its native geometry.
// Input is a complete offline mirror of Pages, not the repository root / legacy Vite game.
// This is a DOM/drive-state contract fixture, NOT a browser, real input event, or rendering signoff.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {runInNewContext} from "node:vm";
import {createHash} from "node:crypto";
const [root,name="root-v2-part2-world-01"]=process.argv.slice(2);
assert(root,"node check-integrated-menu.mjs MIRROR_ROOT [SNAPSHOT]");
const group="/toge-2004/preview/"+name+"/", page=path.join(root,group);
const html=await readFile(path.join(page,"index.html"),"utf8");
const entry=[...html.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"[^>]*>/g)].map(m=>m[1]);
assert.equal(entry.length,1);assert(entry[0].startsWith(group+"assets/"));const file=path.join(root,entry[0]);
const bundle=await readFile(file,"utf8"), manifest=JSON.parse(await readFile(path.join(page,"asset-origins.json")));
const blob=b=>createHash("sha1").update(Buffer.from("blob "+b.length+"\0")).update(b).digest("hex");
const snapBlob=blob(Buffer.from(bundle));assert.equal(manifest.resources[entry[0].slice(group.length)].gitBlob,snapBlob);
const localModules={};for(const match of bundle.matchAll(/^import[^\n;]+?\bfrom\s*["'](\.\/[^"'\n]+?\.mjs)["']/gm)){
 const ref=match[1],p=path.resolve(path.dirname(file),ref),r=manifest.resources["assets/"+ref.slice(2)];
 assert.equal(blob(await readFile(p)),r.gitBlob);assert.equal(r.url,group+"assets/"+ref.slice(2));
 localModules[ref]=p;
}
const get=async name=>import(pathToFileURL(localModules["./"+name]).href);
const [{createCourseAtlas},{createRefillMenu},{refuel,TANK_L,saveFuel,loadFuel}]=await Promise.all(["astra-part2-route.mjs","astra-refill.mjs","astra-fuel.mjs"].map(get));
const has=(x)=>assert(bundle.includes(x),x);
has("uN(),__fMenu.refresh(),__courseAtlas.refresh(true)}fN();");
has("function mN(){_j=!1,__fMenu.refresh(),__courseAtlas.close(),__courseAtlas.refresh()");
has("__courseAtlas.tick(e);pj(");
for(const id of ["menu","resume","language"])assert(html.includes('id="'+id+'"'));
function cut(a,b){const i=bundle.indexOf(a),j=bundle.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return bundle.slice(i,j)}
class V{
 constructor(x=0,y=0,z=0){this.set(x,y,z)} set(x,y,z){this.x=x;this.y=y;this.z=z;return this}
 clone(){return new V(this.x,this.y,this.z)} copy(v){return this.set(v.x,v.y,v.z)}
 lerp(b,t){return this.set(this.x+(b.x-this.x)*t,this.y+(b.y-this.y)*t,this.z+(b.z-this.z)*t)}
 add(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z)}
}
const mapping=[cut("var f3=2048,","function a6("),cut("function l6(","var u6="),cut("function CC(","function wC("),"g3(ck);",cut("var{point:fA,angle:pA",",gA=function(e,n)")+";", "({fA,CC,l6})"].join("\n");
const native=runInNewContext(mapping,{ck:2004,Sw:Math.sin,Cw:Math.cos,G:V,atob});
const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
function mount(car,initialMode="free"){
 const ids=new Map(),checks=[],saved=[];let focus=null;
 class Elem{
  constructor(tag){this.tag=tag;this.children=[];this.style={};this.attrs={};this.hidden=false;this.disabled=false;this.value="";this.textContent="";this.handlers=new Map();}
  set id(v){ids.set(v,this);this._id=v}get id(){return this._id}
  append(...c){for(const e of c){this.children.push(e);e.parentElement=this}}
  after(e){const a=this.parentElement.children;a.splice(a.indexOf(this)+1,0,e);e.parentElement=this.parentElement}
  replaceChildren(...c){this.children=[];this.append(...c)}
  setAttribute(k,v){this.attrs[k]=String(v)}
  addEventListener(n,f){const handlers=this.handlers.get(n)??[];handlers.push(f);this.handlers.set(n,handlers)}
  fire(n){for(const f of this.handlers.get(n)??[])f({target:this});if(n==="click"&&!this.hidden&&!this.disabled)this.onclick?.()}
  focus(){focus=this}
 }
 const doc={createElement:t=>new Elem(t),createElementNS:(n,t)=>new Elem(t),head:new Elem("head"),body:new Elem("body")};
 const menu=new Elem("nav");menu.id="menu";doc.body.append(menu);
 const resume=new Elem("button");resume.id="resume";menu.append(resume);
 const lang=new Elem("select");lang.id="language";lang.value="ru";menu.append(lang);
 const win={};Object.assign(globalThis,{document:doc,localStorage:storage});
 const context={...native,...{__fCreateMenu:createRefillMenu,__makeCourseAtlas:createCourseAtlas,Q:id=>ids.get(id),fO:new URLSearchParams("qa=1"),window:win,ck:2004,eM:{seed:2004,profile:"normal"},gj:initialMode,_j:true,gk:true,$:car,uN:force=>{assert.equal(force,true);saved.push(saveFuel(car));}}};
 const code=cut("const __fMenu=__fCreateMenu(","function fN(){_j=!0,lN()");
 const ui=runInNewContext(code+";({refill:__fMenu,atlas:__courseAtlas})",context);
 const press=id=>{const e=ids.get(id);assert(e&&!e.hidden&&!e.disabled,id);e.fire("click")};
 const refresh=()=>{ui.atlas.refresh(true);ui.refill.refresh()};
 refresh();return {context,ui,doc,ids,win,saved,press,refresh,focused:()=>focus};
}
const mkcar=()=>({s:170,x:-1.9,v:0,lateral:0,engine:false,fuel:.25,ignition:{phase:"off"},
 get fuelLitres(){return this.fuel*TANK_L},refuel(l){return refuel(this,l)}});
const car=mkcar(),a=mount(car);
a.press("astraCourseOpen");assert.equal(a.ids.get("menu").hidden,true);assert.equal(a.win.qaPart2Route.panelOpen,true);
assert.equal(a.focused().id,"astraCourseTarget");const picker=a.ids.get("astraCourseTarget");assert.equal(picker.children.length,9);
picker.value="park";a.press("astraCourseGuide");assert.equal(a.win.qaPart2Route.selected,"park");assert.equal(store.get("toge.course.target.2004"),"park");
assert(a.win.qaPart2Route.plan.metres>54&&a.win.qaPart2Route.plan.metres<65);assert.equal(a.ids.get("astraCourseHud").hidden,true);
a.press("astraCourseBack");assert.equal(a.ids.get("menu").hidden,false);assert.equal(a.win.qaPart2Route.panelOpen,false);
a.press("astraRefill");assert.equal(a.saved.length,1);assert.equal(a.win.qaAstraRefill.full,true);assert.equal(a.ids.get("astraRefill").disabled,true);assert.equal(car.fuelLitres,55);
a.context._j=false;a.refresh();const hud=a.ids.get("astraCourseHud");assert.equal(hud.hidden,false);assert(a.ids.get("astraRefill").hidden);
const lang=a.ids.get("language");lang.value="en";lang.fire("change");assert.match(hud.textContent,/Continue ahead/);
Object.assign(car,{s:224,x:-5.35,v:2});a.ui.atlas.tick(1000);assert.match(hud.textContent,/Stop inside the lay-by/);
car.v=0;a.ui.atlas.tick(1300);assert.match(hud.textContent,/Destination reached/);
a.context.gk=false;a.ui.atlas.tick(1700);assert(hud.hidden);
for(const [field,value] of [["gj","sprint"],["ck",2005]]){const was=a.context[field];a.context[field]=value;a.refresh();assert(a.ids.get("astraCourseOpen").hidden);assert.equal(a.win.qaPart2Route.plan,null);a.context[field]=was}
car.s=2100;a.refresh();assert(a.ids.get("astraCourseOpen").hidden);car.s=170;
const c2=mkcar();loadFuel(c2,a.saved[0]);const b=mount(c2);assert.equal(c2.fuelLitres,55);assert.equal(b.win.qaAstraRefill.full,true);assert.equal(b.win.qaPart2Route.selected,"park");
b.press("astraCourseOpen");b.press("astraCourseClear");assert.equal(b.win.qaPart2Route.plan,null);assert.equal(store.size,0);b.press("astraCourseBack");
console.log(JSON.stringify({method:"shipped HTML and imports, exact compiled menu wiring/native geometry; DOM + car state fixtures, no browser",entryBlob:snapBlob,verifiedImports:Object.keys(localModules).length,checks:["menu → map → destination → map back","fuel 13.75 L → 55 L; save callback and disabled state","HUD pause/hide, translated guidance and arrival","non-free, seed and corridor gating","same store/rehydration and route clear"],result:"PASS"},null,2));
