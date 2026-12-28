"""Section 6/10: retain per-instance culling semantics with a bounded block broad phase."""
def patch_engine(source,once):
    source=once(source,"const __v2QA=new URLSearchParams(location.search);",
        'import {selectInstances as __astraSelect} from "./astra-cull.mjs";\nconst __v2QA=new URLSearchParams(location.search);\nconst __astraBlocks=__v2QA.get("culling")!=="linear";')
    source=once(source,"let used=0;\n   for(let j=0;j<n;j++)if(Sb(gb.planes,b.bounds,j)||(union&&__routeInShadow(shadows,b.bounds,j)))ids[used++]=j;",
        "const used=__astraSelect(b.bounds,n,gb.planes,union?shadows:null,ids,Sb,__routeInShadow,__astraBlocks);")
    # Count alone doesn't detect removing bank A and adding bank B in the same frame.
    source=once(source,"if(!reg){reg=[];db.set(scene,reg);}", """if(!reg){
    reg=[];db.set(scene,reg);
    const invalidate=()=>{reg.childrenLength=-1;};
    scene.addEventListener("childadded",invalidate);
    scene.addEventListener("childremoved",invalidate);
 }""")
    old=source.index("function Se(){if(pe)return;pe=!0;let e=le")
    end=source.index("return Object.assign((e,t)=>{let n=Math.floor(e/32),r=se(n,t);",old)
    source=source[:old]+"""const __forestPlan=__makeForestPlan(),__forestHas=id=>oe.has(se(id,de));
function Se(){
 if(pe||__forestPlan.next(ue,__forestHas)===null)return;
 pe=true;const epoch=le;
 const tick=deadline=>{
  if(epoch!==le)return;
  pe=false;const sector=__forestPlan.next(ue,__forestHas);
  if(sector===null)return;
  const budget=__idleSlice(deadline);
  if(budget&&be(sector,de,budget)&&sector===ue)xe(sector,de);
  Se();
 };
 if(typeof requestIdleCallback==="function")requestIdleCallback(tick,{timeout:90});else setTimeout(tick,16);
}
"""+source[end:]
    source=once(source,"ue=n,de=t,!oe.has(r)&&","__forestPlan.update(e,performance.now()),ue=n,de=t,!oe.has(r)&&")
    source=once(source,"le++,fe=null,oe.clear(),ce=0,pe=!1,me=NaN","__forestPlan.reset(),le++,fe=null,oe.clear(),ce=0,pe=!1,me=NaN")
    return 'import {createForestPrefetch as __makeForestPlan,idleSlice as __idleSlice} from "./astra-stream.mjs";\n'+source
