import {test} from "node:test";
import assert from "node:assert/strict";
import {installLensPresentation, installBloomSizing} from "./astra-optics.mjs";
const fs="void main(){\n  gl_FragColor = vec4(max(col, 0.0), 1.0);\n}";
const pass=()=>({material:{fragmentShader:fs},needsSwap:true,enabled:true});
test("one HDR→display transform; no redundant scene-sized swap; exterior still presents",()=>{
  const lens=pass(), output=pass(), control=installLensPresentation(lens,output);
  assert.equal(lens.material.fragmentShader,fs.replace("1.0);","1.0);\n      #include <tonemapping_fragment>\n      #include <colorspace_fragment>"));
  assert.equal(lens.material.toneMapped,true);
  assert.equal(lens.material.depthTest,false);
  assert.equal(lens.needsSwap,false);
  assert.equal(output.needsSwap,false);
  assert.equal(output.enabled,false);
  control.setExterior(true); assert.equal(output.enabled,true);
  control.setExterior(false); assert.equal(output.enabled,false);
  assert.throws(()=>installLensPresentation(lens,output),/refusing/);
});
test("split A/B control leaves original shader, target swaps and output untouched",()=>{
  const lens=pass(), output=pass(), control=installLensPresentation(lens,output,true);
  assert.equal(lens.material.fragmentShader,fs);
  assert.equal(lens.needsSwap,true); assert.equal(output.needsSwap,true);
  for (const exterior of [false,true,false]) {control.setExterior(exterior);assert.equal(output.enabled,true);}
});
test("unknown artifact cannot silently produce a missing or duplicate transfer",()=>{
  const lens=pass();lens.material.fragmentShader="void main(){}";
  assert.throws(()=>installLensPresentation(lens,pass()),/Unknown linear lens/);
});
test("bloom pyramid receives only changed half-resolution dimensions (DPR already applied)",()=>{
 const events=[], pass={setSize(w,h){assert.equal(this,pass);events.push([w,h]);}};
 installBloomSizing(pass);pass.setSize(1920,1080);pass.setSize(1920,1080);pass.setSize(1921,1080);
 pass.setSize(1,0);pass.setSize(1,1);assert.deepEqual(events,[[960,540],[961,540],[1,1]]);
});