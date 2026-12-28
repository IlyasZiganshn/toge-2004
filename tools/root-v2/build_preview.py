"""Create a candidate from the immutable published v2-11 assets."""
from hashlib import sha1
from pathlib import Path
import argparse
import json
import re
import shutil

BASE_JS="game-geology-site-c62981561a999153.js"
BASE_BLOB="a682be3d1614050b3d0523bebe0b1dd6ddf503fc"
BASE_ORIGIN="/toge-2004/preview/root-v2-11/"
MODULES=("road-index.mjs","frame-monitor.mjs","scatter.mjs","loads.mjs")

def blob(data):
    return sha1(f"blob {len(data)}\0".encode()+data).hexdigest()

def once(text,old,new):
    if text.count(old)!=1:
        raise ValueError(f"Patch anchor occurs {text.count(old)} times: {old[:70]}")
    return text.replace(old,new,1)

def patch(source):
    imports='''import {createRoadIndex} from "./road-index.mjs";
import {makeFrameMonitor} from "./frame-monitor.mjs";
import {installScatter} from "./scatter.mjs";
import {trackLoads} from "./loads.mjs";
const __v2QA=new URLSearchParams(location.search);
const __v2Monitor=makeFrameMonitor({adaptive:__v2QA.get("adaptive")==="1"});
const __v2Road=createRoadIndex();
if(__v2QA.get("qa")==="1"){
  const loads=trackLoads();
  Object.defineProperty(window,"qaLoads",{get:()=>loads.snapshot(_k.info)});
  Object.defineProperty(window,"qaFoundation",{get:()=>__v2Monitor.snapshot()});
  window.qaFoundationReset=()=>{loads.reset();__v2Monitor.reset();};
  Object.defineProperty(window,"qaFoundationContact",{get:()=>({
    hits:__ae86Road.hits,misses:__ae86Road.misses,rebuilds:__ae86Road.rebuilds
  })});
  Object.defineProperty(window,"qaFoundationGPU",{get:()=>{
    const gl=_k.getContext(),ext=gl.getExtension("WEBGL_debug_renderer_info");
    return gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
  }});
  window.addEventListener("keydown",event=>{
    if(!event.repeat&&["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(event.code)){
      __v2Monitor.markInput();
    }
  },true);
}
'''
    source=once(source,
        "__ae86Road.routeStamp=routeStamp;__ae86Road.windowCenter=NaN;",
        "__ae86Road.routeStamp=routeStamp;__ae86Road.windowCenter=NaN;__v2Road.clear();")
    start=source.index(" const av=new G(),bv=new G(),cv=new G();",source.index("function __ae86PrepareRoad"))
    stop=source.index("\nfunction __ae86RoadAt",start)
    source=source[:start]+''' const result=__v2Road.fill(Sk,st,__ae86Road.bins);
 __ae86Road.meshes=result.meshes;
 __ae86Road.triangles=result.triangles;
 __v2Monitor.road(result);
}
'''+source[stop:]
    source=once(source,"r=tN?1:+Q(`quality`).value;_k.setPixelRatio(r)",
        "r=tN?1:+Q(`quality`).value*(+Q(`quality`).value<=1?__v2Monitor.scale:1);_k.setPixelRatio(r)")
    source=once(source,
        "__ae86PrepareRoad($,String(eM.seed)+`/`+gj);let t=+Q(`fpsCap`).value||0;",
        "let t=+Q(`fpsCap`).value||0;")
    source=once(source,
        "let n=Math.max(.1,e-tP);_j||vk.add(n);",
        '''const __v2Start=performance.now();
__ae86PrepareRoad($,String(eM.seed)+`/`+gj);
__v2Monitor.mark("surface index",__v2Start);
let n=Math.max(.1,e-tP);_j||vk.add(n);''')
    source=once(source,
        "_j||(bk=vk.read()),oP=0,sP=e",
        "_j||(bk=vk.read(),__v2Monitor.adjust(e,t,+Q(`quality`).value,tN)&&cN()),oP=0,sP=e")
    source=once(source,
        "xk.triangles=_k.info.render.triangles,oN.frame();let R=",
        "xk.triangles=_k.info.render.triangles,oN.frame(),_j||__v2Monitor.frame(n,__v2Start,yk.ms,xk.calls,xk.triangles);let R=")
    source=once(source,"l.uniforms.uHands.value=d4,o.addPass(l)",
        'l.uniforms.uHands.value=d4,__v2QA.get("air")==="half"&&installScatter(o,l,pS,lr,_),o.addPass(l)')
    # Match the production color space and tone mapping during warm-up.
    # Three.compileAsync dispatches synchronously, then polls KHR completion.
    source=once(source,"{stats:a,resize(e,t,n=1)", """{stats:a,
    precompile(scene,eye,renderer){
      const hdr=Q(`optics`).checked&&+Q(`quality`).value>=.8;
      const previous=renderer.getRenderTarget();
      const face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
      try{
        if(hdr)renderer.setRenderTarget(o.readBuffer);
        return renderer.compileAsync(scene,eye);
      }finally{
        renderer.setRenderTarget(previous,face,level);
      }
    },resize(e,t,n=1)""")
    source=once(source,"Promise.race([n.compileAsync(e,t),","Promise.race([EA.precompile(e,t,n),")
    source=once(source,"r=new Ty(e,n,t,i),l.push(r)", """r=new Ty(e,n,t,i),
      __v2QA.has("tracePrograms")&&t.shaderName?.startsWith("Coupe ")&&
      (window.qaLinks??=[]).push({ms:performance.now(),name:t.shaderName,
        flags:Object.fromEntries(Object.entries(t).filter(([key,val])=>
          typeof val==="boolean"||typeof val==="number"||key==="outputColorSpace"))}),
      l.push(r)""")
    source=once(source,"{reflect:ue,withLocalProbe:", """{reflect:ue,
      warmTraffic(renderer,scene,camera,car){
        const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace();
        const mip=renderer.getActiveMipmapLevel(),visible=car.visible;
        const batch=new hi();
        scene.traverse(obj=>{
          if(obj.isMesh&&obj.material?.name?.startsWith("Coupe "))batch.children.push(obj);
        });
        try{
          car.visible=false;
          renderer.setRenderTarget(i);
          return renderer.compileAsync(batch,camera,scene);
        }finally{
          car.visible=visible;
          renderer.setRenderTarget(target,face,mip);
        }
      },withLocalProbe:""")
    source=once(source,"return renderer.compileAsync(scene,eye);","""const main=renderer.compileAsync(scene,eye);
        return Promise.all([main,gA.warmTraffic(renderer,scene,eye,Ck)]);""")
    return imports+source

def main():
    cli=argparse.ArgumentParser()
    cli.add_argument("baseline",type=Path)
    cli.add_argument("output",type=Path)
    cli.add_argument("--name",default="root-v2-14")
    args=cli.parse_args()
    if not re.fullmatch(r"[a-z0-9-]+",args.name):
        cli.error("invalid preview name")
    build(args.baseline,args.output,args.name)

def build(baseline,output,name,transform=patch,modules=MODULES):
    source=(baseline/"assets"/BASE_JS).read_bytes()
    if blob(source)!=BASE_BLOB:
        raise SystemExit("The JS input differs from the immutable v2-11 release")
    out=output
    (out/"assets").mkdir(parents=True,exist_ok=True)
    html=(baseline/"index.html").read_bytes().decode("utf-8")
    published=f"/toge-2004/preview/{name}/"
    body=transform(source.decode("utf-8")).encode("utf-8")
    js=f"game-foundation-{blob(body)[:16]}.js"
    html=once(html,f"../root-v2-11/assets/{BASE_JS}",published+"assets/"+js)
    (out/"index.html").write_bytes(html.encode("utf-8"))
    (out/"assets"/js).write_bytes(body)
    manifest=json.loads((baseline/"asset-origins.json").read_bytes())
    manifest.update({"logicalSnapshot":name,"immutableBase":"root-v2-11"})
    def entry(path,data):
        return {"url":published+path,"gitBlob":blob(data),"bytes":len(data)}
    manifest["resources"]["index.html"]=entry("index.html",html.encode("utf-8"))
    manifest["resources"][f"assets/{js}"]=entry(f"assets/{js}",body)
    for name in modules:
        item=Path(__file__).with_name(name)
        shutil.copyfile(item,out/"assets"/name)
        manifest["resources"][f"assets/{name}"]=entry(f"assets/{name}",item.read_bytes())
    (out/"asset-origins.json").write_text(json.dumps(manifest,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    print(json.dumps({"entry":js,"baseline":BASE_BLOB,"built":blob(body)}))

if __name__=="__main__":
    main()
