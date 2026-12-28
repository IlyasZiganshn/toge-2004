"""Patch only the optics composition in the pinned root-v2-11 bundle.

Run after the existing root-v2 patches; strict anchors reject unknown builds.
"""
def apply_optics_patch(source, once):
    source = once(source, "o.addPass(c);let l=new pS(SS);return",
        "installBloomSizing(c),o.addPass(c);let l=new pS(SS),__present=new xS;"
        "const __lensOut=installLensPresentation(l,__present,__v2QA.get('lens')==='split');return")
    source = once(source, "o.addPass(l),o.addPass(new xS)", "o.addPass(l),o.addPass(__present)")
    source = once(source, "c.enabled=false;l.enabled=false;",
        "c.enabled=false;l.enabled=false;__lensOut.setExterior(true);")
    source = once(source, "finally{c.enabled=bloom;l.enabled=optics;}",
        "finally{c.enabled=bloom;l.enabled=optics;__lensOut.setExterior(false);}")
    source = once(source, "o.setSize(e,t),c.setSize(Math.max(1,Math.round(e*n*.5)),Math.max(1,Math.round(t*n*.5)))",
        "o.setSize(e,t)")
    return 'import {installLensPresentation,installBloomSizing} from "./astra-optics.mjs";\n' + source