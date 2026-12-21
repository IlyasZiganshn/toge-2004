import * as T from "three";
import {poleLightColor} from "./night-balance";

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
  const pixels = new Uint8Array(size * size * 4);
  // Preserve the full linear intensity range before quantizing to RGBA8.
  // Each Gaussian is bounded by one, so this is a conservative upper bound.
  const gain = 630 + 105 + (high ? 1760 : 0) + (fog ? 328 : 0);
  for (let j = 0; j < size; j++) {
    const y = (j + 0.5 - size / 2) * scale;
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5 - size / 2) * scale;
      // Dipped beam: left shoulder kick-up and a low horizontal cutoff
      // across the lane of oncoming traffic.
      const cutoff = -0.014 + Math.min(0.035, Math.max(0, -x) * 0.18);
      const shutter = 1 - 0.965 * smooth(y, cutoff - 0.012, cutoff + 0.012);
      const projector = peak(x + 0.025, 0.26) * peak(y + 0.036, 0.066);
      const spill = peak(x, 0.42) * peak(y + 0.072, 0.105);
      const dipped = shutter * (630 * projector + 105 * spill);
      const main = high ? 1760 * peak(x, 0.22) * peak(y - 0.008, 0.075) : 0;
      const amber = fog
        ? 328 *
          peak(x, 0.5) *
          peak(y + 0.08, 0.046) *
          (1 - smooth(y, -0.057, -0.018))
        : 0;
      const offset = 4 * (j * size + i);
      pixels[offset] = Math.round((255 * (dipped + main + amber)) / gain);
      pixels[offset + 1] = Math.round(
        (255 * (dipped + main + 0.59 * amber)) / gain,
      );
      pixels[offset + 2] = Math.round(
        (255 * (dipped + main + 0.13 * amber)) / gain,
      );
      pixels[offset + 3] = 255;
    }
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
        float nearFade=(1.0 - smoothstep(0.78, 0.98, vUv.y));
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
  // Restrained warm bounce right in front of the cluster (avoid washing out the A-pillar/doors).
  const dashGlow = new T.PointLight(0xff8438, 0, 0.62, 2.2);
  dashGlow.position.set(0.0, -0.22, -0.56);
  rig.add(dashGlow);
  const beams = [-0.64, 0.64].map((side) => {
    const lamp = new T.SpotLight(0xffefda, 0, 95, aperture, 0.56, 1.72);
    // Rig anchored at driver's eyes, 31 cm right of vehicle centre.
    lamp.position.set(side - 0.31, -0.55, -1.7);
    lamp.target.position.set(side * 1.13 - 0.31, -0.55, -25);
    rig.add(lamp, lamp.target);
    return lamp;
  });

  // Match world.ts poles. The active window spans exactly two 32 m cells.
  // Keep a fixed light count to avoid shader recompilation by the renderer.
  const pools = [0, 1].map(() => {
    const lamp = new T.SpotLight(0xffc177, 0, 15, 1.12, 0.58, 2);
    scene.add(lamp, lamp.target);
    return { lamp, distance: -Infinity };
  });
  let lastCell = NaN;
  return (
    s: number,
    level: number,
    high: boolean,
    fogLights: boolean,
    reset = false,
    haze = 0,
    volumetric = true,
  ) => {
    const { gain, map } = patterns[+high + 2 * +fogLights];
    for (const lamp of beams) {
      lamp.intensity = level * gain;
      lamp.target.position.y = high ? -0.55 : -0.74;
      lamp.map = map;
      lamp.distance = high ? 142 : 95;
    }
    const showVol = volumetric && level > 0.25;
    coneMat.uniforms.opacity.value = showVol
      ? Math.min(0.058, level * (0.012 + 0.047 * haze + (high ? 0.012 : 0)))
      : 0;
    coneMat.uniforms.color.value.setHex(fogLights && !high ? 0xffcb82 : 0xffe8c2);
    for (const m of cones) {
      m.visible = showVol;
      m.scale.set(high ? 1.15 : 0.92, 0.68, high ? 1.32 : 0.88);
    }
    dashGlow.intensity = level * 0.058;
    const cell = Math.ceil((s - 18) / 32);
    if (reset||cell !== lastCell) {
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
        pool.distance = idx * 32;
        pool.lamp.color.setHex(poleLightColor(idx));
        pool.lamp.position.copy(point(pool.distance, x));
        pool.lamp.position.y += 5.69;
        pool.lamp.target.position.copy(point(pool.distance, x + 1.65));
      }
    }
    for (const pool of pools) {
      const d = pool.distance - s;
      pool.lamp.intensity =
        level * 57 * smooth(d, -30, -12) * (1 - smooth(d, 49, 64));
    }
  };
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
