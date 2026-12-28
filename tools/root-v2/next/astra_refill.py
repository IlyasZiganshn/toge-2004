"""Minimal paused recovery UI; no garage, service, economy or new world."""
MODULES=("astra-refill.mjs",)

def patch(source, once):
    source=once(source,"function fN(){_j=!0,",
        """
const __fMenu=__fCreateMenu({resume:Q('resume'),language:Q('language'),
  getCar:()=>$,isRide:()=>gj==='free'||gj==='endless',isPaused:()=>_j,onSave:()=>uN(true)});
if(fO.get('qa')==='1')Object.defineProperty(window,'qaAstraRefill',{get:()=>__fMenu.snapshot});
function fN(){_j=!0,""")
    source=once(source,"Q(`tips`).style.opacity=`0`,uN()}fN();",
        "Q(`tips`).style.opacity=`0`,uN(),__fMenu.refresh()}fN();")
    source=once(source,"function mN(){_j=!1,dO.hidden=!0,",
        "function mN(){_j=!1,__fMenu.refresh(),dO.hidden=!0,")
    source=once(source,"!_j&&!$.engine?Q(`hud`).textContent+=`   I - `+Z(`start`)",
        "!_j&&$.fuel<=0?Q(`hud`).textContent+=`   `+__fMenu.emptyHint():!_j&&!$.engine?Q(`hud`).textContent+=`   I - `+Z(`start`)")
    return "import {createRefillMenu as __fCreateMenu} from './astra-refill.mjs';\n"+source
