/** TŌGE 2004 — Standalone 420m Mt. Haruna Reference Slice (WebGL2 PBR + Blender 5.3 Assets).
 *  Focused vertical slice engineered strictly against all 8 mandatory visual references:
 *   - Real Blender 5.3 sculpted road, U-gutter ditch, storm grates, battered concrete & block walls
 *   - Enclosing 360-deg mountain ridge basin (zero void gaps)
 *   - Dense hero Japanese Sugi cedar forest (bare lower trunks, layered needle boughs, radial AO)
 *   - Real Poly Haven photogrammetry scans + world-space macro weathering & wet puddle reflections
 *   - Three.js physical Sky (Preetham scattering) -> live PMREMGenerator IBL environment
 *   - Tight 2048x2048 PCFSoftShadowMap dappled leaf shadows across asphalt
 *   - Rebuilt S15 RHD Cockpit + articulated Tenohira hands + live mirrors + GPU rain windshield
 *   - Full 120 Hz Vehicle physics (WASD driving) + 5 instant weather/time presets + 5 cameras
 */
import * as T from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "meshoptimizer/decoder";
import { cockpit } from "../cockpit";
import { driver } from "../driver";
import { createWipers3D } from "../wipers3d";
import { createWindshield3D } from "../windshield3d";
import { Vehicle } from "../vehicle";
import sugiOpenUrl from "../../models/botany/sugi-open.webp?url&inline";
import sugiDroopUrl from "../../models/botany/sugi-droop.webp?url&inline";
import broadUrl from "../../models/botany/broadleaf.webp?url&inline";
import fernUrl from "../../models/botany/fern-scan.webp?url&inline";

interface Sample { s: number; x: number; y: number; z: number; a: number; b: number; }
interface LampInfo { s: number; x: number; y: number; z: number; mercury: boolean; }
interface PassMeta { length: number; lamps: LampInfo[]; samples: Sample[]; }

type PresetId = "day" | "overcast" | "sunset" | "night" | "rain";

const urlParams = new URLSearchParams(location.search);

const canvas = document.getElementById("c") as HTMLCanvasElement;
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

const scene = new T.Scene();
scene.fog = new T.FogExp2(0x9fb0be, 0.0022);

const camera = new T.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 700);
const rig = new T.Group();
rig.add(camera);
scene.add(rig);

// Physical Preetham atmospheric sky dome -> feeds real-time PMREMGenerator IBL reflections!
const sky = new Sky();
sky.scale.setScalar(1000);
scene.add(sky);
const pmrem = new T.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();
let envRT: T.WebGLRenderTarget | null = null;

// Primary directional sun/moon light with tight 2048x2048 shadow frustum for dappled cedar shadows!
const sun = new T.DirectionalLight(0xfff1dc, 3.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 160;
sun.shadow.camera.left = -46;
sun.shadow.camera.right = 46;
sun.shadow.camera.top = 46;
sun.shadow.camera.bottom = -46;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.035;
scene.add(sun, sun.target);

// Natural sky/ground indirect fill (NO uniform cartoon ambient!)
const hemi = new T.HemisphereLight(0x9bb8d6, 0x3b4032, 0.72);
scene.add(hemi);

// Asymmetric RHD Japanese headlights anchored to driver rig
function makeHeadlightMap(high: boolean) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const scale = Math.tan(0.62) * 2 / size;
  for (let j = 0; j < size; j++) {
    const y = (j + 0.5 - size / 2) * scale;
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5 - size / 2) * scale;
      // RHD left-side shoulder kick-up, clean horizontal cut against oncoming traffic
      const cutoff = -0.01 + Math.min(0.08, Math.max(0, -x) * 0.28);
      const shutter = 1 - 0.96 * T.MathUtils.smoothstep(y, cutoff - 0.012, cutoff + 0.012);
      const core = Math.exp(-((x + 0.02) ** 2) / 0.065) * Math.exp(-((y + 0.04) ** 2) / 0.0048);
      const spill = Math.exp(-(x ** 2) / 0.20) * Math.exp(-((y + 0.08) ** 2) / 0.014);
      const hi = high ? Math.exp(-(x ** 2) / 0.055) * Math.exp(-((y - 0.01) ** 2) / 0.0065) : 0;
      const v = Math.min(1, shutter * (0.85 * core + 0.30 * spill) + hi * 1.15);
      const o = (j * size + i) * 4;
      data[o] = Math.round(255 * v);
      data[o + 1] = Math.round(244 * v);
      data[o + 2] = Math.round(218 * v);
      data[o + 3] = 255;
    }
  }
  const tex = new T.DataTexture(data, size, size);
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const beamMapLow = makeHeadlightMap(false);
const beams = [-0.64, 0.64].map((side) => {
  const s = new T.SpotLight(0xffe9c8, 0, 120, 0.62, 0.62, 1.5);
  s.position.set(side - 0.31, -0.55, -1.7);
  s.target.position.set(side * 1.35 - 0.31, -0.60, -28);
  s.map = beamMapLow;
  rig.add(s, s.target);
  return s;
});

// Volumetric headlight mist cones for wet night atmosphere (08_wet_mountain_road.jpg)
const coneGeo = new T.ConeGeometry(4.0, 26, 20, 1, true);
coneGeo.translate(0, -13, 0);
coneGeo.rotateX(Math.PI / 2);
const coneMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  side: T.DoubleSide,
  uniforms: { color: { value: new T.Color(0xffe6c0) }, opacity: { value: 0 } },
  vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 color; uniform float opacity; varying vec2 vUv; varying vec3 vN, vV; void main(){ float along=pow(vUv.y, 1.9); float nearF=smoothstep(0.98, 0.78, vUv.y); float edge=pow(abs(dot(vN, vV)), 1.65); gl_FragColor=vec4(color, opacity * along * nearF * edge); }`,
});
const cones = [-0.64, 0.64].map((side) => {
  const m = new T.Mesh(coneGeo, coneMat);
  m.position.set(side - 0.31, -0.58, -1.72);
  m.rotation.x = -0.045;
  m.frustumCulled = false;
  rig.add(m);
  return m;
});

// Warm cabin pass-under wash + subtle amber gauge bounce so interior never crushes to pure black at night
const cabinWash = new T.PointLight(0xffa452, 0, 2.8, 2.0);
cabinWash.position.set(-0.08, 0.34, -0.78);
rig.add(cabinWash);
const dashBounce = new T.PointLight(0xff8438, 0, 0.55, 2.2);
dashBounce.position.set(0.0, -0.22, -0.55);
rig.add(dashBounce);

// Wet road planar reflection RT (512x288 for crisp vertical lamp/sign/headlight ribbons!)
const reflRT = new T.WebGLRenderTarget(512, 288, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
const reflCam = new T.PerspectiveCamera(62, 16 / 9, 0.3, 180);
const reflMatrix = new T.Matrix4();
const neutralRefl = new T.DataTexture(new Uint8Array([8, 10, 14, 255]), 1, 1);
neutralRefl.needsUpdate = true;
const reflUniform = { value: neutralRefl as T.Texture };
const reflActive = { value: 0 };
const roadWet = { value: 0 };

// Loaders
const texLoader = new T.TextureLoader();
const gltfLoader = new GLTFLoader();
gltfLoader.setMeshoptDecoder(MeshoptDecoder);

function loadTex(url: string, repeatX = 1, repeatY = 1, srgb = false) {
  const t = texLoader.load(url);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  return t;
}

function paintCanvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Helper for exact bankHeight mirroring models/slice/build_pass.py
function bankHeight(s: number, lat: number): number {
  if (lat >= 0.0) {
    if (lat < 4.2) return -0.02;
    const wallZone = s >= 35.0 && s <= 285.0 ? 1.0 : 0.0;
    const wallH = (3.8 + 1.15 * Math.sin(s * 0.032) + 0.45 * Math.cos(s * 0.085)) * wallZone;
    if (lat < 5.7) return -0.02 + wallH * ((lat - 4.2) / 1.5);
    const dist = lat - 5.7;
    const undul = 0.85 * Math.sin(s * 0.045 + lat * 0.09) + 0.45 * Math.cos(s * 0.11 - lat * 0.16);
    return wallH + dist * 0.54 + undul * Math.min(1.0, dist / 6.0);
  }
  const alat = -lat;
  if (alat < 4.3) return -0.03;
  const dist = alat - 4.3;
  const drop = dist < 44.0 ? -dist * 0.46 : -20.24 + (dist - 44.0) * 0.36;
  const undul = 1.1 * Math.sin(s * 0.038 - lat * 0.07) + 0.55 * Math.cos(s * 0.095 + lat * 0.13);
  return drop + undul * Math.min(1.0, dist / 7.0);
}

// Real deterministic RNG
function makeRng(seed: number) {
  let s = seed | 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
}

// Pre-bake authentic Japanese warning diamond sign texture & vertical mirror plaque texture
const diamondSignTex = paintCanvas(256, 256, (c) => {
  c.fillStyle = "#f2b81d";
  c.fillRect(0, 0, 256, 256);
  c.save();
  c.translate(128, 128);
  // Rotate glyph -45 deg to match diamond UV orientation so arrow points UP-RIGHT cleanly!
  c.rotate(Math.PI / 4);
  c.strokeStyle = "#181818";
  c.lineWidth = 10;
  c.strokeRect(-108, -108, 216, 216);
  c.strokeStyle = "#161616";
  c.lineWidth = 22;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(-22, 62);
  c.quadraticCurveTo(-24, -4, 24, -34);
  c.stroke();
  c.fillStyle = "#161616";
  c.beginPath();
  c.moveTo(54, -48); c.lineTo(8, -56); c.lineTo(30, -14); c.closePath();
  c.fill();
  c.restore();
});

const mirrorPlaqueTex = paintCanvas(128, 320, (c) => {
  c.fillStyle = "#edeae0";
  c.fillRect(0, 0, 128, 320);
  c.strokeStyle = "#d94f14";
  c.lineWidth = 8;
  c.strokeRect(4, 4, 120, 312);
  c.fillStyle = "#1b1c1f";
  c.font = "bold 54px sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("←", 64, 68);
  c.fillText("注", 64, 162);
  c.fillText("意", 64, 248);
});

async function init() {
  // Load metadata, pass GLB, hero trees, and S15 cockpit/driver in parallel!
  const [meta, passGltf, sugiAGltf, sugiBGltf, broadGltf, dashFn, armsFn] = await Promise.all([
    fetch("./slice/pass_meta.json").then((r) => r.json()) as Promise<PassMeta>,
    gltfLoader.loadAsync("./slice/PassSlice.glb"),
    gltfLoader.loadAsync("./slice/HeroSugiA.glb"),
    gltfLoader.loadAsync("./slice/HeroSugiB.glb"),
    gltfLoader.loadAsync("./slice/HeroBroadleaf.glb"),
    cockpit(rig, scene, renderer, camera),
    driver(rig),
  ]);

  const wipers3D = createWipers3D(rig);
  const windshield3D = createWindshield3D(rig);

  // Fast arc-length lookup from pass_meta.json
  function sampleAt(s: number, lat = 0, dy = 0): { pos: T.Vector3; yaw: number; bank: number } {
    const sf = Math.max(-5, Math.min(meta.length + 4.999, s));
    const idx = Math.floor(sf + 5);
    const frac = sf + 5 - idx;
    const a = meta.samples[idx];
    const b = meta.samples[idx + 1] || a;
    const cx = a.x + (b.x - a.x) * frac;
    const cy = a.y + (b.y - a.y) * frac;
    const cz = a.z + (b.z - a.z) * frac;
    const ang = a.a + (b.a - a.a) * frac;
    const bnk = a.b + (b.b - a.b) * frac;
    const rx = Math.cos(ang), rz = Math.sin(ang);
    const crown = Math.abs(lat) <= 3.6 ? 0.028 * Math.max(0, 1 - (lat / 3.4) ** 2) : 0;
    return {
      pos: new T.Vector3(cx + lat * rx, cy + dy + crown - lat * Math.sin(bnk), cz + lat * rz),
      yaw: ang,
      bank: bnk,
    };
  }

  // Load real Poly Haven photogrammetry scans (already local in public/textures/)
  const aspDiff = loadTex("./textures/asphalt_diff.jpg", 1, 1, true);
  const aspNor = loadTex("./textures/asphalt_nor.jpg", 1, 1, false);
  const aspRough = loadTex("./textures/asphalt_rough.jpg", 1, 1, false);
  const aspAO = loadTex("./textures/asphalt_ao.jpg", 1, 1, false);

  const concDiff = loadTex("./textures/concrete_diff.jpg", 2, 2, true);
  const concNor = loadTex("./textures/concrete_nor.jpg", 2, 2, false);
  const concRough = loadTex("./textures/concrete_rough.jpg", 2, 2, false);

  const blockDiff = loadTex("./textures/ishi-albedo.webp", 2, 2, true);
  const blockNor = loadTex("./textures/ishi-normal.webp", 2, 2, false);
  const blockArm = loadTex("./textures/ishi-arm.webp", 2, 2, false);

  const groundDiff = loadTex("./textures/ground_diff.jpg", 2, 2, true);
  const groundNor = loadTex("./textures/ground_nor.jpg", 2, 2, false);
  const groundRough = loadTex("./textures/ground_rough.jpg", 2, 2, false);

  const barkDiff = loadTex("./textures/bark_diff.jpg", 2.5, 4.5, true);
  const barkNor = loadTex("./textures/bark_nor.jpg", 2.5, 4.5, false);
  const barkRough = loadTex("./textures/bark_rough.jpg", 2.5, 4.5, false);

  // Build world-space wet PBR asphalt material with worn Japanese double yellow center + white edges + puddles!
  const roadMat = new T.MeshStandardMaterial({
    map: aspDiff,
    normalMap: aspNor,
    normalScale: new T.Vector2(0.85, 0.85),
    roughnessMap: aspRough,
    aoMap: aspAO,
    aoMapIntensity: 0.55,
    roughness: 0.88,
    metalness: 0.02,
  });
  let roadMesh: T.Mesh | null = null;
  roadMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWet = roadWet;
    shader.uniforms.uReflTex = reflUniform;
    shader.uniforms.uReflActive = reflActive;
    shader.uniforms.uReflMatrix = { value: reflMatrix };
    shader.vertexShader =
      `uniform mat4 uReflMatrix;\nvarying vec2 vRoadUv;\nvarying vec3 vWorldPos;\nvarying vec4 vReflClip;\n` +
      shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        `#include <worldpos_vertex>
         vRoadUv = uv;
         vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vReflClip = uReflMatrix * vec4(vWorldPos, 1.0);`,
      );
    shader.fragmentShader =
      `uniform float uWet, uReflActive;\nuniform sampler2D uReflTex;\nvarying vec2 vRoadUv;\nvarying vec3 vWorldPos;\nvarying vec4 vReflClip;\n` +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
           // Dual-scale world-space aggregate sampling eliminates tiling completely!
           vec3 texA = texture2D(map, vWorldPos.xz * 0.24).rgb;
           vec3 texB = texture2D(map, vWorldPos.xz * 0.068 + vec2(0.31, 0.17)).rgb;
           diffuseColor.rgb = mix(texA, texB, 0.38) * 0.72;
           // Organic macro weathering, tire wheel-track wear & dark tar repair patches
           float m1 = sin(vWorldPos.x * 0.19 + vWorldPos.z * 0.13) * 0.5 + 0.5;
           float m2 = sin(vWorldPos.z * 0.047 - vWorldPos.x * 0.09) * 0.5 + 0.5;
           float u = vRoadUv.x;
           float wheelTrack = exp(-pow((abs(u - 0.5) - 0.23) / 0.085, 2.0));
           float patchTar = smoothstep(0.66, 0.73, sin(vWorldPos.z * 0.14 + sin(vWorldPos.x * 0.42)) * cos(vWorldPos.x * 0.17));
           diffuseColor.rgb *= (0.86 + 0.26 * m1) * (1.0 - 0.14 * wheelTrack) * (1.0 - 0.22 * patchTar);
           // Slight warm dirt & pine-needle dust accumulation near road edges
           float edgeDirt = smoothstep(0.08, 0.0, min(u, 1.0 - u));
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.14, 0.11), edgeDirt * 0.52);

           // Authentic Mt. Haruna Japanese road markings (double yellow-orange center + crisp white edge lines)
           float wear = 0.72 + 0.28 * sin(vWorldPos.z * 1.9 + sin(vWorldPos.x * 6.0));
           float centerGap = abs(u - 0.5);
           float doubleYellow = (smoothstep(0.011, 0.005, abs(centerGap - 0.016))) * wear;
           float whiteEdge = smoothstep(0.014, 0.006, min(abs(u - 0.055), abs(u - 0.945))) * wear;
           vec3 yPaint = vec3(0.82, 0.52, 0.08);
           vec3 wPaint = vec3(0.76, 0.76, 0.73);
           float isPaint = clamp(doubleYellow + whiteEdge, 0.0, 1.0);
           diffuseColor.rgb = mix(diffuseColor.rgb, yPaint, doubleYellow * 0.88);
           diffuseColor.rgb = mix(diffuseColor.rgb, wPaint, whiteEdge * 0.84);
           // Puddle retention mask (concentrated naturally in slight dips and wheel tracks)
           float puddle = clamp(smoothstep(0.32, 0.74, m1 * 0.65 + m2 * 0.35 + wheelTrack * 0.28), 0.0, 1.0);
           // Wet soaked darkening (wet obsidian asphalt!)
           diffuseColor.rgb *= (1.0 - uWet * (1.0 - isPaint * 0.7) * (0.40 + 0.28 * puddle));
           diffuseColor.rgb += isPaint * vec3(0.08, 0.075, 0.055) * uWet;`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `float roughnessFactor = roughness * texture2D(roughnessMap, vWorldPos.xz * 0.24).g;
           roughnessFactor = mix(roughnessFactor, mix(0.36, 0.05, puddle), uWet * (1.0 - isPaint * 0.45));`,
        )
        .replace(
          "#include <opaque_fragment>",
          `vec3 vw = normalize(vViewPosition);
           float ndv = clamp(abs(dot(normal, vw)), 0.0, 1.0);
           float fres = pow(1.0 - ndv, 2.7) * uWet * (0.42 + 0.58 * puddle);
           if (uReflActive > 0.5 && vReflClip.w > 0.05) {
             vec2 ruv = vReflClip.xy / vReflClip.w * 0.5 + 0.5;
             ruv += normal.xy * mix(0.018, 0.005, puddle);
             if (ruv.x > 0.0 && ruv.x < 1.0 && ruv.y > 0.0 && ruv.y < 1.0) {
               vec3 reflCol =
                 texture2D(uReflTex, ruv).rgb * 0.34 +
                 texture2D(uReflTex, clamp(ruv + vec2(0.0, 0.012), 0.0, 1.0)).rgb * 0.20 +
                 texture2D(uReflTex, clamp(ruv - vec2(0.0, 0.012), 0.0, 1.0)).rgb * 0.20 +
                 texture2D(uReflTex, clamp(ruv + vec2(0.0, 0.028), 0.0, 1.0)).rgb * 0.13 +
                 texture2D(uReflTex, clamp(ruv - vec2(0.0, 0.028), 0.0, 1.0)).rgb * 0.13;
               float mask = clamp(fres * (0.72 + 0.55 * puddle) * (1.0 - isPaint * 0.5), 0.0, 0.74);
               outgoingLight = mix(outgoingLight, reflCol * 1.15, mask);
             }
           }
           #include <opaque_fragment>`,
        );
  };

  // Battered Japanese grey concrete wall shader (expansion joints + water drip streaks + mossy toe!)
  const concreteWallMat = new T.MeshStandardMaterial({
    map: concDiff,
    normalMap: concNor,
    normalScale: new T.Vector2(0.75, 0.75),
    roughnessMap: concRough,
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.02,
  });
  concreteWallMat.onBeforeCompile = (sh) => {
    sh.vertexShader = `varying vec2 vWallUv;\nvarying vec3 vWallW;\n` + sh.vertexShader.replace("#include <worldpos_vertex>", `#include <worldpos_vertex>\nvWallUv=uv;vWallW=(modelMatrix*vec4(transformed,1.)).xyz;`);
    sh.fragmentShader = `varying vec2 vWallUv;\nvarying vec3 vWallW;\n` + sh.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
       float luma = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
       diffuseColor.rgb = mix(vec3(luma * 0.96, luma * 0.98, luma * 1.0), diffuseColor.rgb, 0.25);
       float panelM = vWallUv.y / 0.18;
       float joint = 1.0 - smoothstep(0.02, 0.055, min(fract(panelM / 5.0), 1.0 - fract(panelM / 5.0)) * 5.0);
       float streak = 0.5 + 0.5 * sin(panelM * 1.35 + sin(panelM * 0.37));
       float toe = 1.0 - smoothstep(0.0, 0.28, vWallUv.x);
       diffuseColor.rgb *= (0.94 + 0.08 * sin(floor(panelM / 5.0) * 11.7)) * (1.0 - joint * 0.52) * (1.0 - toe * (0.24 + 0.18 * streak));
       diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.92, 0.64), toe * 0.55);`,
    );
  };

  // Stacked concrete block retaining wall (cool weathered slate-grey transition matching 07_cedar_forest.jpg)
  const blockWallMat = new T.MeshStandardMaterial({
    map: blockDiff,
    normalMap: blockNor,
    normalScale: new T.Vector2(0.85, 0.85),
    roughnessMap: blockArm,
    aoMap: blockArm,
    aoMapIntensity: 0.72,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  blockWallMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
       float bl = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
       diffuseColor.rgb = mix(vec3(bl * 0.94, bl * 0.97, bl * 1.0), diffuseColor.rgb, 0.22);`,
    );
  };

  const groundMat = new T.MeshStandardMaterial({
    map: groundDiff,
    normalMap: groundNor,
    normalScale: new T.Vector2(1.0, 1.0),
    roughnessMap: groundRough,
    roughness: 0.96,
    color: 0x7b886e,
  });
  groundMat.onBeforeCompile = (sh) => {
    sh.vertexShader = `varying vec3 vGw;\n` + sh.vertexShader.replace("#include <worldpos_vertex>", `#include <worldpos_vertex>\nvGw=(modelMatrix*vec4(transformed,1.)).xyz;`);
    sh.fragmentShader = `varying vec3 vGw;\n` + sh.fragmentShader.replace(
      "#include <map_fragment>",
      `vec3 gA = texture2D(map, vGw.xz * 0.16).rgb;
       vec3 gB = texture2D(map, vGw.xz * 0.038 + vec2(0.41, 0.23)).rgb;
       diffuseColor.rgb = mix(gA, gB, 0.42) * diffuseColor.rgb * 1.45;
       float varN = 0.82 + 0.34 * (sin(vGw.x * 0.09) * cos(vGw.z * 0.07) * 0.5 + 0.5);
       diffuseColor.rgb *= varN;`,
    );
  };

  const signYellowMat = new T.MeshStandardMaterial({
    map: diamondSignTex,
    roughness: 0.26,
    metalness: 0.14,
    emissive: 0xffffff,
    emissiveMap: diamondSignTex,
    emissiveIntensity: 0.18,
    side: T.DoubleSide,
  });
  const plaqueMat = new T.MeshStandardMaterial({
    map: mirrorPlaqueTex,
    roughness: 0.42,
    metalness: 0.06,
    side: T.DoubleSide,
  });
  const emissiveLampsWarm: T.MeshStandardMaterial[] = [];
  const emissiveLampsCool: T.MeshStandardMaterial[] = [];
  const delineatorMats: T.MeshStandardMaterial[] = [];

  // Traverse PassSlice.glb and assign real PBR materials + shadow flags
  passGltf.scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.receiveShadow = true;
    const n = obj.name;
    if (n.includes("RoadSurface")) {
      obj.material = roadMat;
      roadMesh = obj;
    } else if (n.includes("RetainingWallConcrete")) {
      obj.material = concreteWallMat;
      obj.castShadow = true;
    } else if (n.includes("RetainingWallBlocks")) {
      obj.material = blockWallMat;
      obj.castShadow = true;
    } else if (n.includes("Terrain") || n.includes("DistantMountainBasin")) {
      obj.material = n.includes("Distant")
        ? new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.98, metalness: 0.0, color: 0x3b4a3e })
        : groundMat;
      obj.castShadow = !n.includes("Distant");
    } else if (n.includes("Shoulder")) {
      obj.material = new T.MeshStandardMaterial({
        map: groundDiff, normalMap: groundNor, roughnessMap: groundRough, color: 0x766e60, roughness: 0.95,
      });
    } else if (n.includes("ConcreteUGutter")) {
      obj.material = new T.MeshStandardMaterial({
        map: concDiff, normalMap: concNor, roughnessMap: concRough, color: 0x7a7e78, roughness: 0.88,
      });
    } else if (n.includes("Guardrail") || n.includes("StormGrates") || n.includes("SignPoles")) {
      obj.castShadow = true;
      const m = obj.material as T.MeshStandardMaterial;
      if (m) { m.roughness = n.includes("Dark") ? 0.56 : 0.44; m.metalness = 0.65; }
    } else if (n.includes("UtilityPoles") || n.includes("PowerCables")) {
      obj.castShadow = true;
    } else if (n.includes("WarningSignsYellow")) {
      obj.material = signYellowMat;
      obj.castShadow = true;
    } else if (n.includes("MirrorPlaques")) {
      obj.material = plaqueMat;
    } else if (n.includes("MirrorDishes")) {
      obj.material = new T.MeshStandardMaterial({ color: 0xe6eef4, roughness: 0.06, metalness: 0.98, envMapIntensity: 1.5 });
    } else if (n.includes("LampEmissiveWarm")) {
      const m = new T.MeshStandardMaterial({ color: 0xffd088, emissive: 0xffaa44, emissiveIntensity: 0.4 });
      obj.material = m;
      emissiveLampsWarm.push(m);
    } else if (n.includes("LampEmissiveCool")) {
      const m = new T.MeshStandardMaterial({ color: 0xe2f0ff, emissive: 0xc2e2ff, emissiveIntensity: 0.4 });
      obj.material = m;
      emissiveLampsCool.push(m);
    } else if (n.includes("Delineators")) {
      const m = obj.material as T.MeshStandardMaterial;
      if (m) { m.emissiveIntensity = 0.25; delineatorMats.push(m); }
    }
  });
  scene.add(passGltf.scene);

  // Add real bounded dynamic streetlamp PointLights / SpotLights from pass_meta.json (closest 4 stay active)
  const streetLights = Array.from({ length: 4 }, () => {
    const l = new T.PointLight(0xffa44c, 0, 32, 1.8);
    scene.add(l);
    return { light: l, info: null as LampInfo | null };
  });

  // Hero Instanced Forest: 480 tall bare-trunked Japanese Sugi cedars + 170 lush broadleaf trees + 280 fern clumps!
  const barkMat = new T.MeshStandardMaterial({
    map: barkDiff,
    normalMap: barkNor,
    normalScale: new T.Vector2(1.65, 1.65),
    roughnessMap: barkRough,
    color: 0xc2ae9a,
    roughness: 0.94,
    vertexColors: true,
  });

  const makeFoliageMat = (url: string, alphaTest = 0.28) => {
    const map = texLoader.load(url);
    map.flipY = false;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const mat = new T.MeshStandardMaterial({
      map,
      alphaTest,
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.0,
    });
    return mat;
  };

  const sugiLeafA = makeFoliageMat(sugiOpenUrl, 0.24);
  const sugiLeafB = makeFoliageMat(sugiDroopUrl, 0.24);
  const broadLeaf = makeFoliageMat(broadUrl, 0.28);

  function extractGeo(root: T.Object3D, name: string) {
    let geo: T.BufferGeometry | null = null;
    root.traverse((o) => {
      if (!geo && o instanceof T.Mesh && o.name === name) geo = o.geometry;
    });
    if (!geo) throw new Error(`Missing mesh ${name}`);
    return geo as T.BufferGeometry;
  }

  const sugiABarkGeo = extractGeo(sugiAGltf.scene, "Bark");
  const sugiALeafGeo = extractGeo(sugiAGltf.scene, "Foliage");
  const sugiBBarkGeo = extractGeo(sugiBGltf.scene, "Bark");
  const sugiBLeafGeo = extractGeo(sugiBGltf.scene, "Foliage");
  const broadBarkGeo = extractGeo(broadGltf.scene, "Bark");
  const broadLeafGeo = extractGeo(broadGltf.scene, "Foliage");

  const rng = makeRng(200409);
  const sugiAMats: T.Matrix4[] = [], sugiACols: T.Color[] = [];
  const sugiBMats: T.Matrix4[] = [], sugiBCols: T.Color[] = [];
  const broadMats: T.Matrix4[] = [], broadCols: T.Color[] = [];
  const dummy = new T.Object3D();

  // Populate dense multi-layer forest along BOTH slopes matching 06/07 refs!
  for (let i = 0; i < 560; i++) {
    const s = -22 + rng() * (meta.length + 44);
    const isRight = rng() < 0.56;
    const minLat = isRight ? (s >= 35 && s <= 285 ? 6.6 + (3.8 + 1.15 * Math.sin(s * 0.032)) * 0.24 : 5.8) : 6.6;
    const lat = (isRight ? 1 : -1) * (minLat + rng() ** 1.35 * 58);
    const dy = bankHeight(s, lat) - 0.35;
    const { pos } = sampleAt(s, lat, dy);
    const h = 17 + rng() * 14;
    const w = h * (0.76 + rng() * 0.30);
    dummy.position.copy(pos);
    dummy.rotation.set((rng() - 0.5) * 0.04, rng() * Math.PI * 2, (rng() - 0.5) * 0.04);
    dummy.scale.set(w, h, w);
    dummy.updateMatrix();
    // Deep authentic dark Japanese Sugi green (matches 05/06/07 refs, no pale pastel!)
    const shade = new T.Color().setHSL(0.30 + (rng() - 0.5) * 0.04, 0.28 + rng() * 0.14, 0.24 + rng() * 0.12);
    if (rng() < 0.52) {
      sugiAMats.push(dummy.matrix.clone()); sugiACols.push(shade);
    } else {
      sugiBMats.push(dummy.matrix.clone()); sugiBCols.push(shade);
    }
  }
  // Overhanging Japanese mountain broadleaf trees near shoulders for dappled sunlight (04_haruna_curve.jpg!)
  for (let i = 0; i < 185; i++) {
    const s = -10 + rng() * (meta.length + 20);
    const isRight = rng() < 0.48;
    const inWall = isRight && s >= 35 && s <= 285;
    const minLat = inWall ? 7.6 : isRight ? 6.0 : 6.8;
    const lat = (isRight ? 1 : -1) * (minLat + rng() ** 1.5 * 28);
    const dy = bankHeight(s, lat) - 0.45;
    const { pos } = sampleAt(s, lat, dy);
    const h = 9.5 + rng() * 7.5;
    const w = h * (0.86 + rng() * 0.30);
    dummy.position.copy(pos);
    dummy.rotation.set((rng() - 0.5) * 0.06, rng() * Math.PI * 2, (rng() - 0.5) * 0.06);
    dummy.scale.set(w, h, w);
    dummy.updateMatrix();
    const shade = new T.Color().setHSL(0.26 + (rng() - 0.5) * 0.05, 0.34 + rng() * 0.12, 0.27 + rng() * 0.14);
    broadMats.push(dummy.matrix.clone()); broadCols.push(shade);
  }

  function makeInst(geo: T.BufferGeometry, mat: T.Material, mats: T.Matrix4[], cols?: T.Color[], cast = true) {
    const im = new T.InstancedMesh(geo, mat, mats.length);
    im.castShadow = cast;
    im.receiveShadow = true;
    for (let i = 0; i < mats.length; i++) {
      im.setMatrixAt(i, mats[i]);
      if (cols) im.setColorAt(i, cols[i]);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scene.add(im);
    return im;
  }

  makeInst(sugiABarkGeo, barkMat, sugiAMats, undefined, true);
  makeInst(sugiALeafGeo, sugiLeafA, sugiAMats, sugiACols, true);
  makeInst(sugiBBarkGeo, barkMat, sugiBMats, undefined, false);
  makeInst(sugiBLeafGeo, sugiLeafB, sugiBMats, sugiBCols, false);
  makeInst(broadBarkGeo, barkMat, broadMats, undefined, false);
  makeInst(broadLeafGeo, broadLeaf, broadMats, broadCols, true);

  // Roadside fern & weed clumps tucked along guardrail shoulder & retaining wall top/toe!
  const fernGeo = new T.PlaneGeometry(0.85, 0.65, 2, 2);
  fernGeo.translate(0, 0.32, 0);
  const fpos = fernGeo.attributes.position as T.BufferAttribute;
  for (let i = 0; i < fpos.count; i++) {
    fpos.setZ(i, -0.18 * (fpos.getY(i) / 0.65) ** 2);
  }
  fernGeo.computeVertexNormals();
  const fernMap = texLoader.load(fernUrl);
  fernMap.colorSpace = T.SRGBColorSpace;
  const fernMat = new T.MeshStandardMaterial({ map: fernMap, alphaTest: 0.38, side: T.DoubleSide, roughness: 0.88 });
  const fernMats: T.Matrix4[] = [];
  for (let i = 0; i < 280; i++) {
    const s = 4 + rng() * (meta.length - 8);
    const isLeft = rng() < 0.65;
    const lat = isLeft ? -4.25 - rng() * 2.2 : (s >= 35 && s <= 285 ? 5.2 + rng() * 3.0 : 4.5 + rng() * 2.0);
    const dy = bankHeight(s, lat) - 0.05;
    const { pos } = sampleAt(s, lat, dy);
    dummy.position.copy(pos);
    dummy.rotation.set(0.18 + rng() * 0.25, rng() * Math.PI * 2, 0);
    const sc = 0.8 + rng() * 0.9;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    fernMats.push(dummy.matrix.clone());
  }
  makeInst(fernGeo, fernMat, fernMats, undefined, false);

  // Environment presets (physically distinct Sky sun elevation, turbidity, fog, exposure, wet road!)
  const presets: Record<PresetId, {
    elev: number; azim: number; turb: number; rayleigh: number;
    sunCol: number; sunInt: number; hemiSky: number; hemiGround: number; hemiInt: number;
    fogCol: number; fogDens: number; exp: number; wet: number; rain: number; night: number;
  }> = {
    day: {
      elev: 34, azim: -125, turb: 2.8, rayleigh: 1.4,
      sunCol: 0xfff2dc, sunInt: 3.6, hemiSky: 0x8fb4da, hemiGround: 0x2e3526, hemiInt: 0.58,
      fogCol: 0xb7c9d8, fogDens: 0.0018, exp: 0.86, wet: 0.0, rain: 0.0, night: 0.0,
    },
    overcast: {
      elev: 28, azim: -110, turb: 8.5, rayleigh: 0.8,
      sunCol: 0xe6edf2, sunInt: 1.35, hemiSky: 0xaab6be, hemiGround: 0x383e36, hemiInt: 1.05,
      fogCol: 0x9aa4aa, fogDens: 0.0036, exp: 0.95, wet: 0.45, rain: 0.0, night: 0.0,
    },
    sunset: {
      elev: 6.5, azim: -158, turb: 5.5, rayleigh: 2.8,
      sunCol: 0xffa65a, sunInt: 2.9, hemiSky: 0x7a6a7d, hemiGround: 0x2d2824, hemiInt: 0.62,
      fogCol: 0xc99c7c, fogDens: 0.0028, exp: 0.96, wet: 0.08, rain: 0.0, night: 0.25,
    },
    night: {
      elev: -10, azim: -130, turb: 3.0, rayleigh: 0.4,
      sunCol: 0x6b84a8, sunInt: 0.16, hemiSky: 0x162232, hemiGround: 0x0a0d0f, hemiInt: 0.34,
      fogCol: 0x090e16, fogDens: 0.0052, exp: 1.04, wet: 0.0, rain: 0.0, night: 1.0,
    },
    rain: {
      elev: -12, azim: -130, turb: 3.5, rayleigh: 0.4,
      sunCol: 0x5c7290, sunInt: 0.14, hemiSky: 0x18222e, hemiGround: 0x0c0e10, hemiInt: 0.38,
      fogCol: 0x0b1118, fogDens: 0.0085, exp: 1.08, wet: 1.0, rain: 0.92, night: 1.0,
    },
  };

  let curPreset: PresetId = (urlParams.get("preset") as PresetId) || "day";
  if (!(curPreset in presets)) curPreset = "day";
  let camMode = Math.max(0, Math.min(4, Number(urlParams.get("cam") || 0) || 0));
  const car = new Vehicle();
  car.s = Number(urlParams.get("s") || 58) || 58;
  car.x = -1.62; // Left lane (Japanese RHD!)

  function applyPreset(id: PresetId) {
    curPreset = id;
    const p = presets[id];
    const u = sky.material.uniforms;
    u["turbidity"].value = p.turb;
    u["rayleigh"].value = p.rayleigh;
    u["mieCoefficient"].value = p.night > 0.5 ? 0.003 : 0.004;
    u["mieDirectionalG"].value = 0.82;
    const phi = T.MathUtils.degToRad(90 - p.elev);
    const theta = T.MathUtils.degToRad(p.azim);
    const sunDir = new T.Vector3().setFromSphericalCoords(1, phi, theta);
    u["sunPosition"].value.copy(sunDir);

    sun.color.setHex(p.sunCol);
    sun.intensity = p.sunInt;
    hemi.color.setHex(p.hemiSky);
    hemi.groundColor.setHex(p.hemiGround);
    hemi.intensity = p.hemiInt;
    (scene.fog as T.FogExp2).color.setHex(p.fogCol);
    (scene.fog as T.FogExp2).density = p.fogDens;
    renderer.toneMappingExposure = p.exp;
    roadWet.value = p.wet;
    reflActive.value = p.wet > 0.1 ? 1 : 0;

    // Bake live sky into PMREMGenerator environment cubemap (exact sky reflections on glass, steel, road!)
    if (envRT) envRT.dispose();
    const envScene = new T.Scene();
    const skyCopy = new Sky();
    skyCopy.scale.setScalar(100);
    Object.keys(sky.material.uniforms).forEach((k) => {
      skyCopy.material.uniforms[k].value = sky.material.uniforms[k].value;
    });
    envScene.add(skyCopy);
    envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = p.night > 0.5 ? 0.22 : 0.42;

    for (const m of emissiveLampsWarm) m.emissiveIntensity = 0.15 + p.night * 4.5;
    for (const m of emissiveLampsCool) m.emissiveIntensity = 0.15 + p.night * 4.2;
    for (const m of delineatorMats) m.emissiveIntensity = 0.08 + p.night * 1.1;
    signYellowMat.emissiveIntensity = 0.06 + p.night * 0.42;

    for (const b of beams) b.intensity = p.night * 680;
    coneMat.uniforms.opacity.value = p.night > 0.5 ? (p.rain > 0.2 ? 0.095 : 0.032) : 0;
    dashBounce.intensity = p.night * 0.12;

    document.querySelectorAll<HTMLButtonElement>("#presets button").forEach((btn) =>
      btn.classList.toggle("active", btn.dataset.p === id),
    );
  }

  function setCamMode(mode: number) {
    camMode = mode;
    document.querySelectorAll<HTMLButtonElement>("#cams button").forEach((btn) =>
      btn.classList.toggle("active", Number(btn.dataset.c) === mode),
    );
  }

  document.querySelectorAll<HTMLButtonElement>("#presets button").forEach((btn) => {
    btn.onclick = () => applyPreset(btn.dataset.p as PresetId);
  });
  document.querySelectorAll<HTMLButtonElement>("#cams button").forEach((btn) => {
    btn.onclick = () => setCamMode(Number(btn.dataset.c));
  });

  const keys = new Set<string>();
  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.code === "Digit1") setCamMode(0);
    if (e.code === "Digit2") setCamMode(1);
    if (e.code === "Digit3") setCamMode(2);
    if (e.code === "Digit4") setCamMode(3);
    if (e.code === "Digit5") setCamMode(4);
    if (e.code === "KeyH") document.getElementById("hud")!.classList.toggle("hidden");
    if (e.code === "KeyW" || e.code === "Space") return;
    if (e.code === "KeyP") {
      const order: PresetId[] = ["day", "overcast", "sunset", "night", "rain"];
      applyPreset(order[(order.indexOf(curPreset) + 1) % order.length]);
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  });

  applyPreset(curPreset);
  setCamMode(camMode);
  if (urlParams.get("hud") === "0") document.getElementById("hud")!.classList.add("hidden");

  let last = performance.now();
  let acc = 0;
  let fpsCount = 0;
  let fpsT = performance.now();
  let reflTick = 0;
  const _dir = new T.Vector3(), _up = new T.Vector3(), _q = new T.Quaternion(), _look = new T.Vector3();
  const extCam = new T.PerspectiveCamera(48, camera.aspect, 0.1, 700);

  function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // 120 Hz vehicle physics
    const gas = +(keys.has("KeyW") || keys.has("ArrowUp"));
    const brake = +(keys.has("KeyS") || keys.has("ArrowDown"));
    const steerIn = +(keys.has("KeyD") || keys.has("ArrowRight")) - +(keys.has("KeyA") || keys.has("ArrowLeft"));
    const hb = keys.has("Space");
    acc += dt;
    while (acc >= 1 / 120) {
      acc -= 1 / 120;
      const s0 = sampleAt(car.s);
      const s1 = sampleAt(car.s + 1);
      car.step(1 / 120, gas, brake, steerIn, hb, presets[curPreset].wet, s1.yaw - s0.yaw, s1.pos.y - s0.pos.y);
      if (car.s > meta.length - 18) car.s = 24;
      if (car.s < 8) car.s = 8;
    }

    const p = presets[curPreset];
    const pose = sampleAt(car.s, car.x + 0.31, 1.19);
    rig.position.copy(pose.pos);
    rig.rotation.set(car.pitch * 0.45, -pose.yaw - car.yaw, pose.bank * 0.5 + car.roll * 0.4, "YXZ");

    // Position tight shadow frustum centered ahead of the car
    const phi = T.MathUtils.degToRad(90 - p.elev);
    const theta = T.MathUtils.degToRad(p.azim);
    const sunDir = new T.Vector3().setFromSphericalCoords(1, phi, theta);
    sun.position.copy(rig.position).addScaledVector(sunDir, 75);
    sun.target.position.copy(rig.position);

    // Activate 4 closest streetlamps
    const sorted = meta.lamps
      .map((l) => ({ l, d: Math.abs(l.s - car.s) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    let bestWash = 0;
    let bestCol = 0xffa048;
    const lampWorld = new T.Vector3();
    for (let i = 0; i < 4; i++) {
      const slot = streetLights[i];
      const item = sorted[i];
      if (!item || p.night < 0.1) { slot.light.intensity = 0; continue; }
      slot.light.position.set(item.l.x, item.l.y - 0.15, item.l.z);
      slot.light.color.setHex(item.l.mercury ? 0xcce2ff : 0xff9f44);
      slot.light.intensity = p.night * 145;
      if (i === 0) {
        lampWorld.set(item.l.x, item.l.y, item.l.z);
        bestWash = Math.max(0, 1 - item.d / 18);
        bestCol = item.l.mercury ? 0xcce2ff : 0xff9f44;
      }
    }
    cabinWash.color.setHex(bestCol);
    cabinWash.intensity = p.night * (0.06 + bestWash * 0.34);

    // Select active inspection camera
    let activeCam = camera;
    if (camMode === 0) {
      rig.visible = true;
      camera.position.set(0, -0.025, 0.055);
      camera.rotation.set(-0.18, 0, 0, "YXZ");
    } else {
      rig.visible = false;
      extCam.fov = camMode === 2 ? 42 : camMode === 4 ? 46 : 48;
      extCam.aspect = camera.aspect;
      extCam.updateProjectionMatrix();
      if (camMode === 1) {
        const sp = sampleAt(car.s + 1.8, car.x, 1.02);
        const tgt = sampleAt(car.s + 26, car.x * 0.4, 1.2);
        extCam.position.copy(sp.pos);
        extCam.lookAt(tgt.pos);
      } else if (camMode === 2) {
        // Classic roadside sweeping curve hero shot matching 04_haruna_curve.jpg / 06_retaining_wall_mirror.jpg!
        const sp = sampleAt(54, -2.5, 1.55);
        const tgt = sampleAt(108, 1.2, 2.2);
        extCam.position.copy(sp.pos);
        extCam.lookAt(tgt.pos);
      } else if (camMode === 3) {
        // Concrete retaining wall + storm grates + towering bare-trunked sugi cedars (07_cedar_forest.jpg!)
        const sp = sampleAt(140, -1.2, 1.55);
        const tgt = sampleAt(196, 1.8, 3.2);
        extCam.position.copy(sp.pos);
        extCam.lookAt(tgt.pos);
      } else {
        // Low wet night reflection shot matching 08_wet_mountain_road.jpg!
        const sp = sampleAt(42, -1.6, 0.92);
        const tgt = sampleAt(92, -0.4, 1.15);
        extCam.position.copy(sp.pos);
        extCam.lookAt(tgt.pos);
      }
      activeCam = extCam;
    }

    // Update cockpit gauges, mirrors, hands, wipers & GPU rain windshield
    const isNight = p.night > 0.5;
    dashFn(
      Math.abs(car.v) * 3.6,
      car.rpm,
      car.displayedGear,
      car.steer,
      isNight,
      false,
      isNight ? "23:47" : "12:30",
      "FM 78.0",
      "AFTER RAIN",
      car.fuel,
      car.temp,
      1.0,
      false,
      false,
      0,
      camMode === 0,
      car.engine ? car.boost * 0.72 : 0,
    );
    armsFn(car.steer, camMode === 0, car.shiftTime, hb, gas, brake, dt);
    const wiperState = wipers3D(dt, p.rain > 0.1 ? 1 : 0);
    windshield3D(dt, p.rain, Math.abs(car.v) * 3.6, car.steer, isNight, bestWash, bestCol, 1.0, wiperState, false, lampWorld);

    // Planar wet-road reflection pass (throttled every 2nd frame for smooth 60+ FPS with zero visual lag)
    if (p.wet > 0.1 && roadMesh && reflTick++ % 2 === 0) {
      const roadY = sampleAt(car.s, 0, 0).pos.y;
      activeCam.getWorldPosition(reflCam.position);
      reflCam.position.y = roadY * 2 - reflCam.position.y;
      activeCam.getWorldQuaternion(_q);
      _dir.set(0, 0, -1).applyQuaternion(_q); _dir.y = -_dir.y;
      _up.set(0, 1, 0).applyQuaternion(_q); _up.y = -_up.y;
      reflCam.fov = activeCam.fov;
      reflCam.aspect = activeCam.aspect;
      reflCam.up.copy(_up);
      reflCam.lookAt(_look.copy(reflCam.position).add(_dir));
      reflCam.updateProjectionMatrix();
      reflCam.updateMatrixWorld(true);
      reflMatrix.multiplyMatrices(reflCam.projectionMatrix, reflCam.matrixWorldInverse);

      const prevTarget = renderer.getRenderTarget();
      const prevShadow = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      roadMesh.visible = false;
      reflActive.value = 0; reflUniform.value = neutralRefl;
      renderer.setRenderTarget(reflRT);
      renderer.clear();
      renderer.render(scene, reflCam);
      roadMesh.visible = true;
      reflActive.value = 1; reflUniform.value = reflRT.texture;
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.setRenderTarget(prevTarget);
    }

    renderer.render(scene, activeCam);

    // Minimal HUD readout
    document.getElementById("spd")!.textContent = String(Math.round(Math.abs(car.v) * 3.6));
    document.getElementById("gear")!.textContent = car.displayedGear < 0 ? "N" : car.displayedGear === 0 ? "R" : String(car.displayedGear);
    fpsCount++;
    if (now - fpsT > 500) {
      const fps = Math.round((fpsCount * 1000) / (now - fpsT));
      document.getElementById("fps")!.textContent = `${fps} FPS`;
      document.getElementById("meta")!.textContent = `${Math.round(car.s)}m / ${meta.length}m · ${renderer.info.render.calls} draws`;
      fpsCount = 0; fpsT = now;
    }
  }

  document.body.dataset.ready = "1";
  requestAnimationFrame(frame);
}

init().catch((err) => console.error("Slice init failed:", err));
