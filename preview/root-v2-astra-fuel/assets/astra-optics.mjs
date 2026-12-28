/** The lens already samples the linear HDR scene. Apply the renderer's output
 * transform there, instead of writing another full-resolution RGBA16F frame
 * solely for OutputPass to sample. The standalone output is still needed for
 * HDR exterior capture when the player disables the lens. */
const lastLinearWrite = "gl_FragColor = vec4(max(col, 0.0), 1.0);";
export function installLensPresentation(lens, output, split = false) {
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