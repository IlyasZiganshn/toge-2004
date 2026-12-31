/** The lens already samples the linear HDR scene. Apply the renderer's output
 * transform there, instead of writing another full-resolution RGBA16F frame
 * solely for OutputPass to sample. The standalone output is still needed for
 * HDR exterior capture when the player disables the lens. */
const lastLinearWrite = "gl_FragColor = vec4(max(col, 0.0), 1.0);";

// Mild derivative-gated directional edge integration. Reuse the exact scene
// pixel dimensions. The original central RGB HDR repair stays untouched. No extra screen pass, no texture
// bindings, no resolution/graphics setting or framebuffer sample change.
const KAS_AA_HEADER=`
float kasLensAALuma(vec3 c) {
  // Compressed perceptual luminance: stable near black and in bright HDR,
  // without applying tone mapping or altering the actual linear scene color.
  float Y=dot(max(c,vec3(0.)),vec3(.2126,.7152,.0722));
  return sqrt(Y/(1.+Y));
}
bool kasLensAASafe(vec3 c) {
  // Existing native HDR impulse repair is preserved on the main sample.
  // AA-only taps never propagate mixed-sign invalid radiance, NaN/Inf or
  // extremely bright point sources through an averaging kernel. Reject
  // them and retain the central source; no duplication of the native
  // costly conditional median reconstruction for these secondary taps.
  return all(greaterThanEqual(c,vec3(-.00001)))&&all(lessThanEqual(c,vec3(8.)));
}
vec3 kasLensAASmooth(vec2 uv,vec3 center,float mid) {
  if(!kasLensAASafe(center))return center;
  vec2 inv=1./max(uKasHDRSceneSize,vec2(1.));
  // Only called by the contrast-edge branch. Four diagonal source samples
  // give a stable local gradient, then just two directional taps. Short
  // support (<1 pixel) retains lettering, narrow markings and surface detail.
  vec3 nw=texture2D(tDiffuse,clamp(uv+vec2(-1.,1.)*inv,0.,1.)).rgb;
  vec3 ne=texture2D(tDiffuse,clamp(uv+vec2(1.,1.)*inv,0.,1.)).rgb;
  vec3 sw=texture2D(tDiffuse,clamp(uv+vec2(-1.,-1.)*inv,0.,1.)).rgb;
  vec3 se=texture2D(tDiffuse,clamp(uv+vec2(1.,-1.)*inv,0.,1.)).rgb;
  if(!kasLensAASafe(nw)||!kasLensAASafe(ne)||!kasLensAASafe(sw)||!kasLensAASafe(se))return center;
  float Nw=kasLensAALuma(nw),Ne=kasLensAALuma(ne),Sw=kasLensAALuma(sw),Se=kasLensAALuma(se);
  float lo=min(mid,min(min(Nw,Ne),min(Sw,Se)));
  float hi=max(mid,max(max(Nw,Ne),max(Sw,Se)));
  float span=hi-lo;
  if(span<=max(.025,.085*hi))return center;
  vec2 dir=vec2(-((Nw+Ne)-(Sw+Se)),(Nw+Sw)-(Ne+Se));
  // No directional information on a flat/isotropic micro-detail: do not
  // blur potentially meaningful pin-point lights or small gauge marks.
  if(dot(dir,dir)<.0001)return center;
  float reduce=max((Nw+Ne+Sw+Se)*.03125,.015625);
  dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+reduce),vec2(-2.0),vec2(2.0))*inv;
  vec3 a=texture2D(tDiffuse,clamp(uv-dir*.40,0.,1.)).rgb;
  vec3 b=texture2D(tDiffuse,clamp(uv+dir*.40,0.,1.)).rgb;
  if(!kasLensAASafe(a)||!kasLensAASafe(b))return center;
  vec3 aa=.5*(a+b);
  float aaY=kasLensAALuma(aa);
  if(aaY<lo-.001||aaY>hi+.001)return center;
  // Convex color mixing: no sharpening, halos, exposure or point-light gain.
  return mix(center,aa,.60*smoothstep(.025,.15,span));
}
`;
const KAS_AA_EDGE=`
      float kasAAMid=kasLensAALuma(col);
      // Derivatives of the existing central lens sample are computed
      // unconditionally. Flat/smooth locations perform NO new texture reads.
      vec2 kasAAGrad=vec2(dFdx(kasAAMid),dFdy(kasAAMid));
      float kasAAContrast=max(abs(kasAAGrad.x),abs(kasAAGrad.y));
      if(kasAAContrast>max(.018,.065*kasAAMid)) {
        col=kasLensAASmooth(uv,col,kasAAMid);
      }
`;
function calibrateNativeLens(lens) {
  const material=lens.material, fs=material.fragmentShader;
  const header='    void main() {\n      vec2 uv = barrel(vUv, uDistort);';
  const edge='      vec3 col = vec3(cr, cg, cb);\n      col=blurHands(tDiffuse,uv,col);';
  const grain='      col += n * uGrain * smoothstep(.0003,.012,luma) * clamp(1.1-luma*.65,0.,1.);';
  // The live entry must already have installed the original HDR-safe sample
  // bridge. Fail closed on mismatched shader source rather than guessing.
  if(fs.split(header).length!==2||fs.split(edge).length!==2||fs.split(grain).length!==2||
     !fs.includes('uniform vec2 uKasHDRSceneSize;')||
     !fs.includes('vec4 kasHDRSceneRead(sampler2D source,vec2 uv)')||
     fs.includes('kasLensAASmooth'))throw Error('Unexpected native lens anti-alias source');
  material.fragmentShader=fs.replace(header,KAS_AA_HEADER+'\n'+header)
    .replace(edge,'      vec3 col = vec3(cr, cg, cb);'+KAS_AA_EDGE+'      col=blurHands(tDiffuse,uv,col);')
    .replace(grain,'      col += n * (uGrain * .17) * smoothstep(.0003,.012,luma) * clamp(1.1-luma*.65,0.,1.);');
  material.needsUpdate=true;
}

export function installLensPresentation(lens, output, split = false) {
  calibrateNativeLens(lens);
  if (!split) {
    const material = lens.material, fs = material.fragmentShader;
    if (fs.split(lastLinearWrite).length !== 2 ||
        fs.includes("#include <tonemapping_fragment>") ||
        fs.includes("#include <colorspace_fragment>")) {
      throw new Error("Unknown linear lens shader: refusing to apply output twice");
    }
    // ShaderMaterial (not RawShaderMaterial) supplies toneMappingExposure,
    // ACES and the actual display transfer/matrix for the screen framebuffer.
    material.fragmentShader = fs.replace(lastLinearWrite, lastLinearWrite +
      "\n      #include <tonemapping_fragment>\n      #include <colorspace_fragment>");
    material.toneMapped = true;
    material.depthTest = material.depthWrite = false;
    material.needsUpdate = true;
    // No intermediate pass needs the finished display image. Keeping the read
    // target fixed also keeps its depth attachment in lockstep with the scene.
    lens.needsSwap = false;
    output.needsSwap = false;
  }
  output.enabled = split;
  return { setExterior(value) { output.enabled = split || value; } };
}

/** UnrealBloomPass takes a full frame size and internally downsamples each mip.
 * EffectComposer previously resized it to full size, then the game resized it
 * back to half, disposing every mip twice per resize. Apply the existing half-
 * size policy at the pass boundary, including addPass and pixel-ratio changes. */
export function installBloomSizing(pass) {
  const set = pass.setSize.bind(pass);
  let width = -1, height = -1;
  pass.setSize = (w, h) => {
    const nextW = Math.max(1, Math.round(w * .5));
    const nextH = Math.max(1, Math.round(h * .5));
    if (nextW === width && nextH === height) return;
    set(nextW, nextH);
    width = nextW;
    height = nextH;
  };
}