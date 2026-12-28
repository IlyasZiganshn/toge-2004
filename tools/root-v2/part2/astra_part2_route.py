"""Connected course atlas for the verified c003 fuel-only runtime.
No route, contact, streaming, fuel or engine physics replacements.
"""
MODULES=("astra-part2-route.mjs",)
def once(s,old,new):
    n=s.count(old)
    if n!=1:raise ValueError(f"Expected one route anchor; found {n}: {old[:95]!r}")
    return s.replace(old,new,1)

def patch(source):
    source=once(source,"function fN(){_j=!0,lN()", """const __courseAtlas=__makeCourseAtlas({
  menu:Q('menu'),language:Q('language'),getCar:()=>$,
  available:()=>ck===2004&&eM.seed===2004&&eM.profile==='normal'&&(!gj||gj==='free'||gj==='endless')&&$.s>=0&&$.s<=2048,
  paused:()=>_j,hudVisible:()=>gk,point:fA,rail:CC,surface:l6
});
if(fO.get('qa')==='1')Object.defineProperty(window,'qaPart2Route',{get:()=>__courseAtlas.snapshot});
function fN(){_j=!0,lN()""")
    source=once(source,"uN(),__fMenu.refresh()}fN();", "uN(),__fMenu.refresh(),__courseAtlas.refresh(true)}fN();")
    source=once(source,"function mN(){_j=!1,__fMenu.refresh(),dO.hidden=!0", "function mN(){_j=!1,__fMenu.refresh(),__courseAtlas.close(),__courseAtlas.refresh(),dO.hidden=!0")
    source=once(source,"for(let e of[`log`,`stereo`,`panel`,`controls`,`events`])Q(e).hidden=!0;", "for(let e of[`log`,`stereo`,`panel`,`controls`,`events`,`astraCourseAtlas`])Q(e).hidden=!0;")
    source=once(source,"let{s:S,x:C,v:w}=$;pj(", "let{s:S,x:C,v:w}=$;__courseAtlas.tick(e);pj(")
    return 'import {createCourseAtlas as __makeCourseAtlas} from "./astra-part2-route.mjs";\n'+source
