import * as T from "three";

const aperture = 0.62;
const smooth = T.MathUtils.smoothstep;
const peak = (slope: number, width: number) =>
  Math.exp(-(slope * slope) / (width * width));

/**
 * Linear RGB transmission on the lamp's unit projection plane. A DataTexture's
 * first scanline is the bottom of the cone. Positive x is the oncoming lane.
 */
function opticalPattern(high: boolean, fog: boolean) {
  const size = 256,
    scale = (Math.tan(aperture) * 2) / size;
  const hdr = new Float32Array(size * size * 3);
  let maxVal = 1;
  for (let j = 0; j < size; j++) {
    const y = (j + 0.5 - size / 2) * scale;
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5 - size / 2) * scale;
      // Dipped beam: left shoulder kick-up and a low horizontal cutoff
      // across the lane of oncoming traffic.
      const cutoff = -0.014 + Math.min(0.07, Math.max(0, -x) * 0.27);
      const shutter = 1 - 0.965 * smooth(y, cutoff - 0.012, cutoff + 0.012);
      const projector = peak(x + 0.025, 0.26) * peak(y + 0.036, 0.066);
      const spill = peak(x, 0.42) * peak(y + 0.072, 0.105);
      const dipped = shutter * (630 * projector + 145 * spill);
      const main = high ? 1760 * peak(x, 0.22) * peak(y - 0.008, 0.075) : 0;
      const amber = fog
        ? 328 *
          peak(x, 0.5) *
          peak(y + 0.08, 0.046) *
          (1 - smooth(y, -0.057, -0.018))
        : 0;
      const r = dipped + main + amber;
      const g = dipped + main + 0.59 * amber;
      const b = dipped + main + 0.13 * amber;
      const o3 = 3 * (j * size + i);
      hdr[o3] = r;
      hdr[o3 + 1] = g;
      hdr[o3 + 2] = b;
      if (r > maxVal) maxVal = r;
      if (g > maxVal) maxVal = g;
      if (b > maxVal) maxVal = b;
    }
  }
  // Normalize strictly into 0..255 so Uint8Array NEVER wraps into dark spheres or rainbow rings.
  const gain = Math.min(high ? 1650 : 920, maxVal);
  const pixels = new Uint8Array(size * size * 4);
  for (let k = 0; k < size * size; k++) {
    const o3 = 3 * k;
    const o4 = 4 * k;
    pixels[o4] = Math.min(255, Math.round((255 * hdr[o3]) / maxVal));
    pixels[o4 + 1] = Math.min(255, Math.round((255 * hdr[o3 + 1]) / maxVal));
    pixels[o4 + 2] = Math.min(255, Math.round((255 * hdr[o3 + 2]) / maxVal));
    pixels[o4 + 3] = 255;
  }
  const map = new T.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return { map, gain };
}

export function lighting(
  scene: T.Scene,
  rig: T.Group,
  point: (s: number, x: number) => T.Vector3,
) {
  const patterns = [
    opticalPattern(false, false),
    opticalPattern(true, false),
    opticalPattern(false, true),
    opticalPattern(true, true),
  ];
  // Lightweight additive volumetric light cones visible in night rain, mist, and tunnels.
  const coneGeo = new T.ConeGeometry(3.8, 22, 18, 1, true);
  coneGeo.translate(0, -11, 0);
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: {
      color: { value: new T.Color(0xffe6ba) },
      opacity: { value: 0 },
    },
    vertexShader: `varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main(){
        vUv=uv;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vNormal=normalize(normalMatrix*normal);
        vView=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `uniform vec3 color; uniform float opacity;
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main(){
        float along=pow(vUv.y, 1.85);
        float nearFade=smoothstep(0.98, 0.78, vUv.y);
        float edge=pow(abs(dot(vNormal, vView)), 1.65);
        gl_FragColor=vec4(color, opacity * along * nearFade * edge);
      }`,
  });
  const cones = [-0.64, 0.64].map((side) => {
    const m = new T.Mesh(coneGeo, coneMat);
    m.position.set(side - 0.31, -0.58, -1.72);
    m.rotation.x = -0.055;
    m.frustumCulled = false;
    rig.add(m);
    return m;
  });
  // Restrained warm bounce right in front of the cluster (does not wash out A-pillars/doors).
  const dashGlow = new T.PointLight(0xff7e30, 0, 0.42, 2.4);
  dashGlow.position.set(0.0, -0.22, -0.56);
  rig.add(dashGlow);
  // Overhead cabin pass-under streetlight wash: sweeps dash, wheel & gloves when passing a pole.
  const cabinWash = new T.PointLight(0xffa452, 0, 2.4, 2.0);
  cabinWash.position.set(-0.08, 0.34, -0.82);
  rig.add(cabinWash);
  const lampState = { level: 0, color: 0xffa858 };
  const beams = [-0.64, 0.64].map((side) => {
    const lamp = new T.SpotLight(0xffebd0, 0, 102, aperture, 0.64, 1.65);
    // Rig anchored at driver's eyes, 31 cm right of vehicle centre.
    lamp.position.set(side - 0.31, -0.55, -1.7);
    lamp.target.position.set(side * 1.42 - 0.31, -0.55, -25);
    rig.add(lamp, lamp.target);
    return lamp;
  });

  // Match world.ts poles: alternating sodium-amber and mercury-cool-white fixtures.
  const isMercury = (k: number) => k === 0 || k === 2 || k === 10 || k === 12;
  const pools = [0, 1].map(() => {
    const lamp = new T.SpotLight(0xffa44e, 0, 24, 1.18, 0.72, 1.85);
    scene.add(lamp, lamp.target);
    return { lamp, distance: -Infinity, colorHex: 0xffa44e };
  });
  let lastCell = NaN;
  const update = (
    s: number,
    level: number,
    high: boolean,
    fogLights: boolean,
    reset = false,
    haze = 0,
    volumetric = true,
    headlightsOn = true,
  ) => {
    const { gain, map } = patterns[+high + 2 * +fogLights];
    const beamMult = headlightsOn ? 1 : fogLights ? 0.35 : 0;
    for (const lamp of beams) {
      lamp.intensity = level * gain * beamMult;
      lamp.map = map;
      lamp.distance = high ? 148 : 102;
    }
    const showVol = volumetric && level > 0.25 && beamMult > 0.1;
    coneMat.uniforms.opacity.value = showVol
      ? Math.min(0.068, level * (0.012 + 0.056 * haze + (high ? 0.018 : 0))) * beamMult
      : 0;
    coneMat.uniforms.color.value.setHex(fogLights && !high ? 0xffc674 : 0xffe4bc);
    for (const m of cones) {
      m.visible = showVol;
      m.scale.set(high ? 1.18 : 0.94, 0.72, high ? 1.38 : 0.92);
    }
    dashGlow.intensity = level * 0.032;
    const cell = Math.ceil((s - 18) / 32);
    if (reset || cell !== lastCell) {
      lastCell = cell;
      for (let j = 0; j < 2; j++) {
        const pool = pools[j];
        const idx = cell + j,
          k = ((idx % 20) + 20) % 20;
        if ((k >= 14 && k <= 17) || (k % 2 !== 0 && k !== 11)) {
          pool.distance = -Infinity;
          continue;
        }
        const x = (k >= 6 && k <= 8 ? -8.2 : -5.45) + 1.44;
        pool.colorHex = isMercury(k) ? 0xdbeaff : 0xff9e48;
        pool.lamp.color.setHex(pool.colorHex);
        pool.distance = idx * 32;
        pool.lamp.position.copy(point(pool.distance, x));
        pool.lamp.position.y += 5.69;
        pool.lamp.target.position.copy(point(pool.distance, x + 1.65));
      }
    }
    let bestWash = 0;
    let bestColor = 0xff9e48;
    for (const pool of pools) {
      const d = pool.distance - s;
      const intensity = level * 78 * smooth(d, -18, -5) * (1 - smooth(d, 26, 42));
      pool.lamp.intensity = intensity;
      // Cabin pass-under illumination sweeps smoothly from windshield down to steering wheel.
      const pass = smooth(d, -10, -1) * (1 - smooth(d, 2, 13));
      if (pass > bestWash) {
        bestWash = pass;
        bestColor = pool.colorHex;
        cabinWash.position.set(-0.22, 0.22, -0.58 - Math.max(-0.55, Math.min(0.6, d * 0.08)));
      }
    }
    cabinWash.color.setHex(bestColor);
    cabinWash.intensity = level * bestWash * 0.72;
    lampState.level = level * bestWash;
    lampState.color = bestColor;
    return lampState;
  };
  return update;
}

// Only the two headlamps use projected maps. The cabin sits behind both emitters.
// Keep street and traffic lights. Three unrolls this loop before compiling GLSL.
export function optimizeCabin(rig: T.Group) {
  const chunk = T.ShaderChunk.lights_fragment_begin;
  const start = chunk.indexOf("spotLight = spotLights[ i ];");
  const end = chunk.indexOf("#pragma unroll_loop_end", start);
  if (start < 0 || end < 0) return;
  const close = chunk.lastIndexOf("}", end);
  const filtered =
    chunk.slice(0, start) +
    "\n#if UNROLLED_LOOP_INDEX >= NUM_SPOT_LIGHT_MAPS\n" +
    chunk
      .slice(start, close)
      .replace("RE_Direct(", "if ( directLight.visible ) RE_Direct(") +
    "\n#endif\n" +
    chunk.slice(close);
  rig.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.renderOrder = -5;
    const m = o.material;
    if (m instanceof T.MeshStandardMaterial) {
      m.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <lights_fragment_begin>",
          filtered,
        );
      };
    }
  });
}
