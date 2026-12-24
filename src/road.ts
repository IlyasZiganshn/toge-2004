import{mountainMaterial}from'./mountain-texture';import{bankRelief}from'./mountain-field';
import {cover,grade,verge,railSetback,onLayby,frontage,curbLimit} from './district-plan';
import {GUARDRAIL_INPUT} from "./lamp-transport";
import {visibleInstances} from "./instance-view";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as T from "three";
import { loadPBR } from "./pbr";
const { sin, cos } = Math;
import type { Profile } from './events';
import type { PassNetwork } from './network';
export function route(seed: number, profile: Profile = "normal") {
  let phase = (seed % 97) / 17 + (seed - 2004) * 0.000071;
  let net: PassNetwork | null = null;
  function angle(s: number) {
    if (net && net.enabled) return net.angle(s);
    // Raised-cosine approach to opposing switchbacks. Keeping heading under
    // 90 degrees ensures forward progress everywhere on the centre line.
    if (profile !== "normal") {
      const turn = s / 102 + phase + 0.19 * sin(s / 63);
      return 1.34 * Math.tanh(1.94 * sin(turn)) + 0.134 * sin(s / 29 + 0.4 * phase);
    }
    return (
      0.66 * sin(s / 74 + phase) +
      0.36 * sin(s / 33) +
      0.21 * sin(s / 19 + phase * 0.2)
    );
  }
  function height(s: number) {
    if (net && net.enabled) return net.height(s);
    if (profile !== "normal") return (profile === "up" ? 1 : -1) * (0.067 * s + 1.63 * (sin(s * Math.PI / 200 + phase) - sin(phase)) + 0.28 * sin(s * Math.PI * 3 / 200));

    return 4 * sin(s / 86) + 2 * cos(s / 49 + phase);
  }
  // Ring buffer with enough margin for the rear camera and streamed chunks.
  const pts = Array.from({ length: 2048 }, () => new T.Vector3());
  let end = 0;
  function point(s: number, x = 0) {
    const j = Math.floor(s) + 512;
    if (j <= end - pts.length) {
      end = 0;
      pts[0].set(0, 0, 0);
    }
    while (end <= j) {
      const a = angle(end - 511.5),
        prev = pts[end % 2048];
      pts[++end % 2048].set(prev.x + sin(a), 0, prev.z - cos(a));
    }
    const a = angle(s),
      p = pts[j % 2048].clone().lerp(pts[(j + 1) % 2048], s - Math.floor(s));
    return p.add(new T.Vector3(x * cos(a), height(s), x * sin(a)));
  }
  return {
    angle,
    height,
    point,
    setNetwork(next: PassNetwork | null) {
      net = next;
      end = 0;
      pts[0].set(0, 0, 0);
    },
    truncateFrom(minS: number) {
      const keep = Math.max(0, Math.floor(minS) + 511);
      if (keep < end) end = keep;
    },
    configure(next: number, kind: Profile) {
      if (next === seed && kind === profile) return false;
      seed = next;
      profile = kind;
      phase = (seed % 97) / 17 + (seed - 2004) * 0.000071;
      end = 0;
      pts[0].set(0, 0, 0);
      return true;
    },
  };
}

// Power-of-two tile with periodic noise in road space.
function pavement(gravel: boolean) {
  const w = gravel ? 128 : 512,
    h = gravel ? 512 : 2048,
    size = w * h;
  let seed = gravel ? 891 : 47;
  function random() {
    return (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function field(dx: number, dy: number) {
    const nx = w / dx,
      ny = h / dy;
    const arr = Float32Array.from({ length: nx * ny }, () => random() * 2 - 1);
    const values = new Float32Array(size);
    for (let y = 0; y < h; y++) {
      const j = Math.floor(y / dy),
        lo = j * nx,
        hi = ((j + 1) % ny) * nx;
      const ty = y / dy - j,
        v = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < w; x++) {
        const i = Math.floor(x / dx),
          next = (i + 1) % nx;
        const tx = x / dx - i,
          u = tx * tx * (3 - 2 * tx);
        values[y * w + x] =
          ((1 - u) * arr[lo + i] + u * arr[lo + next]) * (1 - v) +
          ((1 - u) * arr[hi + i] + u * arr[hi + next]) * v;
      }
    }
    return values;
  }
  const basin = field(32, 64),
    stain = field(8, 16),
    chips = field(2, 2),
    wear = field(4, 128);
  const rgb = new Uint8ClampedArray(size * 4),
    packed = new Uint8ClampedArray(size * 4),
    norm = new Uint8ClampedArray(size * 4);
  const z = new Float32Array(size);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  if (!gravel) {
    c.strokeStyle = "#fff";
    for (let j = 0; j < 52; j++) {
      let x = random() * w,
        y = 128 + random() * (h - 300);
      c.beginPath();
      c.moveTo(x, y);
      const bias = random() * 7 - 3.5;
      for (let l = 0; l < 16; l++)
        c.lineTo((x += bias + random() * 8 - 4), (y += random() * 10 - 1));
      c.lineWidth = 0.55 + random() * 1.35;
      c.stroke();
    }
  }
  const crack = c.getImageData(0, 0, w, h).data;
  for (let y = 0; y < h; y++) {
    const drift = 3 * sin((y * 2 * Math.PI) / h) + sin((y * 12 * Math.PI) / h);
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        k = i * 4;
      const g = random() - 0.5,
        f = crack[k + 3] / 255;
      const a = basin[i],
        b = stain[i],
        chip = chips[i],
        line = wear[i];
      const dx = Math.abs(x - 256);
      const edge = Math.min(x, w - x);
      const d = Math.abs(Math.abs(x - 256 - drift) - 128) - 54;
      const track = gravel ? 0 : Math.max(0, 1 - Math.abs(d) / 20);
      const seam =
        Math.min(
          Math.max(Math.abs(x - 347) - 39, Math.abs(y - 322) - 76),
          Math.max(Math.abs(x - 159) - 59, Math.abs(y - 1512) - 18),
          Math.max(Math.abs(x - 53) - 12, Math.abs(y - 943) - 140),
        ) +
        b * 2 +
        chip;
      const repair = !gravel && seam < 0 ? 1 : 0,
        joint = gravel ? 0 : Math.max(0, 1 - Math.abs(seam) / 2);
      const orange = dx + g + chip * 0.3 < 4.8;
      const paint =
        !gravel &&
        (orange || Math.abs(dx - 224) + g + chip * 0.6 < 5.3) &&
        g + b * 0.21 + chip * 0.08 > -0.59
          ? 1
          : 0;
      const pool = gravel
        ? 0
        : Math.min(
            1,
            Math.max(0, (a + 0.4 * b + 0.15 * chip + 0.23 * track - 0.4) * 3.1),
          );
      const shade = gravel
        ? 0.55 + 0.45 * Math.min(1, edge / 17)
        : 0.74 + 0.26 * Math.min(1, edge / 36);
      const base =
        (gravel
          ? 74 + g * 50 + chip * 32 + b * 15
          : 58 +
            g * 32 +
            chip * 16 +
            6 * a +
            b * 6 +
            6 * line -
            10 * track -
            10 * repair -
            26 * joint) * shade;
      const value =
        (paint ? 186 + g * 28 + line * 10 + chip * 14 : base) * (1 - 0.52 * f);
      rgb[k] = value + (gravel ? 5 : 0);
      rgb[k + 1] = paint && orange ? value * 0.66 : value + 1;
      rgb[k + 2] =
        paint && orange ? value * 0.17 : gravel ? value - 8 : value + 3;
      rgb[k + 3] = 255;
      z[i] =
        (g * 0.52 + chip * 0.47 + b * 0.35) * (gravel ? 2 : 1) -
        f * 0.7 -
        joint * 0.5 +
        0.32 * paint;
      // R/G dry and saturated roughness, B runoff retention, A paint.
      packed[k] = 229 + g * 29 + chip * 12 - 24 * track - 31 * paint;
      packed[k + 1] = gravel
        ? 163 + chip * 32
        : 95 + g * 28 + chip * 9 - 18 * track - 8 * repair - 48 * pool;
      packed[k + 2] = pool * 255;
      packed[k + 3] = paint * 255;
    }
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const du =
        z[y * w + ((x - 1) & (w - 1))] - z[y * w + ((x + 1) & (w - 1))];
      const dv =
        z[((y - 1) & (h - 1)) * w + x] - z[((y + 1) & (h - 1)) * w + x];
      norm[4 * i] = 128 + du * 54;
      norm[4 * i + 1] = 128 + dv * 54;
      norm[4 * i + 2] = 255;
      norm[4 * i + 3] = 255;
    }
  function texture(bytes: Uint8ClampedArray, srgb = false) {
    const t = new T.DataTexture(new Uint8Array(bytes.buffer), w, h);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.magFilter = T.LinearFilter;
    t.generateMipmaps = true;
    t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  return {
    map: texture(rgb, true),
    roughnessMap: texture(packed),
    normalMap: texture(norm),
  };
}
export function road(scene: T.Scene, point: ReturnType<typeof route>["point"]) {
  const moisture = { value: 0 };
  const reflTex = new T.WebGLRenderTarget(448, 252, {
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  });
  const reflCam = new T.PerspectiveCamera(64, 16 / 9, 0.25, 135);
  // Disabling a branch with a uniform does not unbind its sampler. WebGL
  // rejects even a non-sampling branch if the active colour attachment is
  // bound as a texture: gravel and shoulders then silently vanish in puddles.
  const neutral=new T.DataTexture(new Uint8Array([12,14,16,255]),1,1);neutral.needsUpdate=true;
  const reflSampler:{value:T.Texture}={value:reflTex.texture};
  const reflActive = { value: 0 };
  const reflMatrix = new T.Matrix4();
  const surface = pavement(false);
  // Real CC0 Poly Haven photogrammetric scans blended in shader for asphalt aggregate, forest floor & concrete curb.
  const scanAsphalt = loadPBR("asphalt", 2, 2);
  const scanGround = loadPBR("ground", 4, 4);
  const scanConcrete = loadPBR("concrete", 2, 2);
  function material(maps: ReturnType<typeof pavement>, useAsphaltScan = false) {
    const m = new T.MeshStandardMaterial(maps);
    if (useAsphaltScan) {
      m.aoMap = scanAsphalt.aoMap;
      m.aoMapIntensity = 0.45;
    }
    m.onBeforeCompile = (shader) => {
      shader.uniforms.roadWet = moisture;
      shader.uniforms.uScanDiff = { value: scanAsphalt.map };
      shader.uniforms.uScanNor = { value: scanAsphalt.normalMap };
      shader.uniforms.uScanRough = { value: scanAsphalt.roughnessMap };
      shader.uniforms.uUseScan = { value: useAsphaltScan ? 1.0 : 0.0 };
      shader.uniforms.uReflTex = reflSampler;
      shader.uniforms.uReflActive = reflActive;
      shader.uniforms.uReflMatrix = { value: reflMatrix };
      shader.vertexShader =
        "uniform mat4 uReflMatrix;\nvarying vec3 vRoadWorld;\nvarying vec4 vReflClip;\n" +
        shader.vertexShader.replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nvRoadWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvReflClip = uReflMatrix * vec4(vRoadWorld, 1.0);",
        );
      shader.fragmentShader =
        "uniform float roadWet, uUseScan, uReflActive;\nuniform sampler2D uScanDiff, uScanNor, uScanRough, uReflTex;\nvarying vec3 vRoadWorld;\nvarying vec4 vReflClip;\n" +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
     #include <map_fragment>
     if (uUseScan > 0.5) {
       vec2 scanUvA = vRoadWorld.xz * 0.25;
       vec2 scanUvB = vRoadWorld.xz * 0.068 + vec2(0.31, 0.17);
       vec3 sd = mix(texture2D(uScanDiff, scanUvA).rgb, texture2D(uScanDiff, scanUvB).rgb, 0.42);
       float isPaint = texture2D(roughnessMap, vRoughnessMapUv).a;
       diffuseColor.rgb = mix(sd * 0.46, diffuseColor.rgb, isPaint * 0.88);
     }
    `,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `
     vec4 aggregate=texture2D(roughnessMap,vRoughnessMapUv);
     // Macro world-space variation breaks up tiling repetition across the mountain pass.
     float macroA=sin(vRoadWorld.x*0.17+vRoadWorld.z*0.09)*0.5+0.5;
     float macroB=sin(vRoadWorld.z*0.037-vRoadWorld.x*0.11)*0.5+0.5;
     float macro=0.84+0.32*(macroA*0.6+macroB*0.4);
     float scanR = uUseScan > 0.5 ? texture2D(uScanRough, vRoadWorld.xz * 0.28).g : 0.75;
     float patchWet=clamp(roadWet*(0.76+0.44*macroA),0.0,1.0);
     float retained=clamp(patchWet+aggregate.b*patchWet*(1.0-patchWet)*2.8,0.0,1.0);
     // Localized puddles get glossy while surrounding damp scanned aggregate stays textured.
     float dryR = mix(aggregate.r, scanR * 0.96 + 0.08, uUseScan * 0.65);
     float roughnessFactor=mix(dryR,mix(aggregate.g*0.62,0.06,aggregate.b*aggregate.b),retained);
     // Deep soaked asphalt darkening (wet night road reads obsidian-dark like 01_windshield_night.jpg & 08_wet_mountain_road.jpg).
     diffuseColor.rgb*=macro*(1.0-retained*(1.0-aggregate.a)*(0.38+0.26*aggregate.b));
     // Crisp retroreflective sheen on painted edge/center markings.
     diffuseColor.rgb+=vec3(0.085,0.078,0.056)*aggregate.a*retained*0.85;
    `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            T.ShaderChunk.normal_fragment_maps.replace(
              "mapN.xy *= normalScale;",
              `
      if (uUseScan > 0.5) {
        vec2 sn = texture2D(uScanNor, vRoadWorld.xz * 0.28).xy * 2.0 - 1.0;
        mapN.xy = mix(mapN.xy, sn, 0.58);
      }
      mapN.xy *= normalScale * mix(0.92,0.48-0.43*aggregate.b,retained);
    `,
            ),
          )
          .replace(
            "#include <opaque_fragment>",
            `
     // Grazing-angle wet Fresnel sky + anisotropic vertical reflection streaks (lights, signs, oncoming cars).
     vec3 vw=normalize(vViewPosition);
     float ndv=clamp(abs(dot(normal,vw)),0.0,1.0);
     float fres=pow(1.0-ndv,2.7)*retained*(0.42+0.58*aggregate.b);
     if (uUseScan > 0.5 && uReflActive > 0.5 && vReflClip.w > 0.05) {
       vec2 ruv = vReflClip.xy / vReflClip.w * 0.5 + 0.5;
       ruv += mapN.xy * mix(0.022, 0.008, aggregate.b);
       if (ruv.x > 0.0 && ruv.x < 1.0 && ruv.y > 0.0 && ruv.y < 1.0) {
         // Vertically elongated anisotropic smear mimics wet asphalt micro-facets stretching lamp & sign reflections.
         vec3 reflCol = (
           texture2D(uReflTex, ruv).rgb * 0.36 +
           texture2D(uReflTex, clamp(ruv + vec2(0.0, 0.012), 0.0, 1.0)).rgb * 0.20 +
           texture2D(uReflTex, clamp(ruv - vec2(0.0, 0.012), 0.0, 1.0)).rgb * 0.20 +
           texture2D(uReflTex, clamp(ruv + vec2(0.0, 0.028), 0.0, 1.0)).rgb * 0.12 +
           texture2D(uReflTex, clamp(ruv - vec2(0.0, 0.028), 0.0, 1.0)).rgb * 0.12
         );
         float mask = clamp(fres * (0.72 + 0.64 * aggregate.b) * (1.0 - aggregate.a * 0.55), 0.0, 0.78);
         outgoingLight = mix(outgoingLight, reflCol * 1.38, mask);
       }
     }
     #include <opaque_fragment>
    `,
          );
    };
    return m;
  }
  const asphalt = material(surface, true),
    shoulder = material(pavement(true), false);
  // Layered mossy mountain soil, rock strata and fallen cedar litter for embankments.
  const bankColor = document.createElement("canvas");
  bankColor.width = bankColor.height = 512;
  const bc = bankColor.getContext("2d")!;
  const bankBump = document.createElement("canvas");
  bankBump.width = bankBump.height = 512;
  const bb = bankBump.getContext("2d")!;
  {
    let seed = 404;
    const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    bc.fillStyle = "#2b3320";
    bc.fillRect(0, 0, 512, 512);
    bb.fillStyle = "#808080";
    bb.fillRect(0, 0, 512, 512);
    // Broad organic moss and damp soil strata.
    for (let i = 0; i < 420; i++) {
      const x = rng() * 512, y = rng() * 512, rx = 14 + rng() * 52, ry = 8 + rng() * 28;
      const pick = rng();
      bc.fillStyle =
        pick < 0.36 ? `rgba(54, 69, 36, ${0.22 + rng() * 0.22})` :
        pick < 0.65 ? `rgba(38, 44, 28, ${0.25 + rng() * 0.22})` :
        pick < 0.85 ? `rgba(68, 56, 40, ${0.2 + rng() * 0.2})` :
                      `rgba(78, 82, 74, ${0.18 + rng() * 0.18})`;
      bc.beginPath();
      bc.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      bc.fill();
      const v = Math.floor(85 + rng() * 90);
      bb.fillStyle = `rgba(${v},${v},${v},0.22)`;
      bb.beginPath();
      bb.ellipse(x, y, rx * 0.9, ry * 0.9, rng() * Math.PI, 0, Math.PI * 2);
      bb.fill();
    }
    // Fine pebbles, cedar needles, and damp grass blades.
    for (let i = 0; i < 4500; i++) {
      const x = rng() * 512, y = rng() * 512;
      const isGrass = rng() < 0.62;
      bc.fillStyle = isGrass
        ? `hsla(${72 + rng() * 38}, ${26 + rng() * 28}%, ${15 + rng() * 14}%, 0.55)`
        : `rgba(${56 + rng() * 44}, ${44 + rng() * 28}, ${30 + rng() * 22}, 0.5)`;
      bc.fillRect(x, y, isGrass ? 1.5 : 2 + rng() * 2, isGrass ? 3 + rng() * 6 : 2);
      const b = isGrass ? 170 : 120;
      bb.fillStyle = `rgba(${b},${b},${b},0.3)`;
      bb.fillRect(x, y, 2, isGrass ? 4 : 2);
    }
  }
  const earthMap = new T.CanvasTexture(bankColor);
  earthMap.colorSpace = T.SRGBColorSpace;
  earthMap.wrapS = earthMap.wrapT = T.RepeatWrapping;
  earthMap.repeat.set(2, 4);
  earthMap.anisotropy = 4;
  const earthBump = new T.CanvasTexture(bankBump);
  earthBump.wrapS = earthBump.wrapT = T.RepeatWrapping;
  earthBump.repeat.set(2, 4);
  // A real U-shaped concrete channel below carriageway grade, not a picture of a grate.
  const gutterMat=new T.MeshStandardMaterial({name:'Ishi precast U-channel',map:scanConcrete.map,color:0x777b74,normalMap:scanConcrete.normalMap,normalScale:new T.Vector2(.44,.44),roughnessMap:scanConcrete.roughnessMap,roughness:.91,metalness:0,side:T.DoubleSide});
  const drainWater=new T.MeshStandardMaterial({name:'Rain standing in channel',color:0x26342e,roughness:.20,metalness:.08,envMapIntensity:.57});
  const zinc=new T.MeshStandardMaterial({name:'Ishi galvanized crossed grating',color:0x757a71,metalness:.58,roughness:.55});
  const members:T.BufferGeometry[]=[];const bar=(x:number,y:number,z:number,w:number,h:number,d:number)=>{members.push(new T.BoxGeometry(w,h,d).translate(x,y,z))};
  for(const x of [-.227,.227])bar(x,-.010,0,.023,.040,.72);
  for(const z of [-.350,.350])bar(0,-.010,z,.475,.038,.021);
  for(let i=0;i<11;i++)bar(-.193+i*.0386,-.014,0,.008,.040,.68);
  for(const z of [-.221,0,.221])bar(0,-.023,z,.432,.011,.009);
  const grating=mergeGeometries(members)!;grating.userData.keepAcrossRoadCells=true;for(const m of members)m.dispose();
  const earth = new T.MeshStandardMaterial({
      map: scanGround.map,
      normalMap: scanGround.normalMap,
      normalScale: new T.Vector2(1.2, 1.2),
      roughnessMap: scanGround.roughnessMap,
      aoMap: scanGround.aoMap,
      aoMapIntensity: 0.55,
      color: 0x8e9a84,
      roughness: 0.96,
      metalness: 0.0,
      side: T.DoubleSide,
    });
  const naturalBank=mountainMaterial(earth.clone());naturalBank.userData.ridge=false;naturalBank.name="Tanigawa rooted cut bank";
  // Weathered galvanized Japanese W-beam steel guardrail (corrugation, zinc grain, road grime).
  const railCanvas = document.createElement("canvas");
  railCanvas.width = 128;
  railCanvas.height = 256;
  const rc = railCanvas.getContext("2d")!;
  {
    const g = rc.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0.0, "#64696e");
    g.addColorStop(0.18, "#8e9499");
    g.addColorStop(0.45, "#54595e");
    g.addColorStop(0.55, "#54595e");
    g.addColorStop(0.82, "#878d92");
    g.addColorStop(1.0, "#4f5459");
    rc.fillStyle = g;
    rc.fillRect(0, 0, 128, 256);
    let s = 91;
    const rn = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 900; i++) {
      const v = Math.floor(110 + rn() * 70);
      rc.fillStyle = `rgba(${v},${v + 2},${v + 4},0.16)`;
      rc.fillRect(rn() * 128, rn() * 256, 3 + rn() * 6, 3 + rn() * 8);
    }
    // Splice overlap seam and galvanized mounting bolts.
    rc.fillStyle = "rgba(40,42,46,0.45)";
    rc.fillRect(0, 126, 128, 3);
    for (const bx of [22, 64, 106]) {
      rc.fillStyle = "rgba(50,52,56,0.65)";
      rc.beginPath();
      rc.arc(bx, 120, 3.2, 0, Math.PI * 2);
      rc.fill();
    }
    // Lower road-spray grime & subtle rust undertone.
    const grime = rc.createLinearGradient(0, 0, 48, 0);
    grime.addColorStop(0, "rgba(58,50,40,0.42)");
    grime.addColorStop(1, "rgba(58,50,40,0)");
    rc.fillStyle = grime;
    rc.fillRect(0, 0, 48, 256);
  }
  const railMap = new T.CanvasTexture(railCanvas);
  railMap.colorSpace = T.SRGBColorSpace;
  railMap.wrapS = railMap.wrapT = T.RepeatWrapping;
  const rail = new T.MeshStandardMaterial({
      map: railMap,
      roughness: 0.58,
      metalness: 0.36,
      side: T.DoubleSide,
    }),
    amber = new T.MeshStandardMaterial({color:0xf2ad3c,roughness:.22,metalness:.14,emissive:0xffa030,emissiveIntensity:.34,side:T.DoubleSide});
  rail.name="W-beam weathered galvanizing";
  rail.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_begin>",T.ShaderChunk.lights_fragment_begin.replace("#undef SPOT_LIGHT_MAP_INDEX",GUARDRAIL_INPUT+"\n#undef SPOT_LIGHT_MAP_INDEX"));};
  const delineator = new T.CylinderGeometry(.047,.046,.025,12);
  delineator.rotateX(Math.PI/2);
  const markerBacking = new T.CylinderGeometry(.056,.050,.065,12);
  markerBacking.rotateX(Math.PI/2);
  const backMat=new T.MeshStandardMaterial({color:0x626762,roughness:.65,metalness:.25});
  const bay = material(surface, true);
  const chunks = new Map<number, T.Group>();
  function chunk(k: number,active=true) {
    let g = new T.Group();
    function strip(profile: number[][], mat: T.Material, step = 2,mode:''|'ground'|'steel'|'shoulder'|'curb'='') {
      const pos: number[] = [],
        uv: number[] = [],
        ix: number[] = [], facies:number[]=[];
      for (let i = 0; i <= 64; i += step)
        profile.forEach(([x, h], j) => {
          const ss=k*64+i;if(mode==="ground"){h=grade(ss,x,h);const depth=Math.max(0,Math.abs(x)-6),f=Math.min(1,depth/13)*(1-verge(ss,Math.sign(x))*.74),r=.55*Math.sin(ss*.041+x*.21)+.43*Math.cos(ss*.064-x*.34);facies.push(f*Math.max(0,.40+.50*r+.14*bankRelief(ss,x)),.44-.26*r);}if(mode==="steel" || (mode==="shoulder"&&j===0))x+=Math.sign(x)*railSetback(ss,Math.sign(x));
          if(mode==="curb")x-=curbLimit(ss);
          let p = point(ss, x),
            n = pos.length / 3,
            m = profile.length;
          pos.push(p.x, p.y + h, p.z);
          uv.push(
            mat === bay ? 0.12 + j * 0.26 : j,
            i /
              (mat === shoulder ? 8 : mat === asphalt || mat === bay ? 32 : 16),
          );
          if (i && j && !(mode==="steel"&&x<0&&frontage(ss-step*.5)) && !(mode==="curb"&&!frontage(ss-step*.5))) ix.push(n - m - 1, n - m, n, n - m - 1, n, n - 1);
        });
      let a = new T.BufferGeometry();
      a.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      a.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      if(mode==="ground")a.setAttribute("localGround",new T.Float32BufferAttribute(facies,2));
      a.setIndex(ix);
      a.computeVertexNormals();
      const mesh = new T.Mesh(a,mode==="ground"?naturalBank:mat);
      mesh.receiveShadow =
        mat === asphalt || mat === shoulder || mat === earth || mat === bay || mat === gutterMat;
      if(mat===rail){mesh.castShadow=true;mesh.receiveShadow=true;}
      g.add(mesh);
    }
    strip(
      [
        [-4.1, 0],
        [4.1, 0],
      ],
      asphalt,
    );
    strip(
      [
        [-32,-13.6],[-29.5,-12.61],[-27,-11.45],[-25,-10.21],[-23,-8.97],[-20,-7.11],[-17.5,-5.56],[-16,-4.63],[-14,-3.39],[-12,-2.16],[-10,-.91],
        [-8.6, -0.05],
        [4.43,-.05],[4.53,-.31],[5.20,-.31],[5.31,-.05],
        [8.6, -0.05],
        [10,.82],[12,2.06],[14,3.30],[15,3.92],[17,5.16],[20,7.02],[23,8.88],[26,10.75],[29.5,12.88],[32,14.4],
      ],
      earth,2,"ground",
    );
    if (cover(k*64+2)==="bore") {
      const arch = Array.from({ length: 21 }, (_, i) => [
        -5.05 * Math.cos((i * Math.PI) / 20),
        2.6 + 3.85 * Math.sin((i * Math.PI) / 20),
      ]);
      strip([[-5.05, 0], ...arch, [5.05, 0]], rail);
      strip(
        [
          [-5.2, 0],
          [-5.6, 7.6],
          [5.6, 7.6],
          [5.2, 0],
        ],
        earth,
      );
      // Batch segmented delineators and overhead sodium tunnel luminaire bays into 1 mesh
      // and arch ribs into 1 lightweight ribbon BufferGeometry (replaces 48 strips + 8 TubeGeometry).
      const lampPos: number[] = [], lampUv: number[] = [], lampIx: number[] = [];
      const addQuad = (a0: number[], a1: number[], s0: number, s1: number) => {
        const base = lampPos.length / 3;
        const p00 = point(k * 64 + s0, a0[0]), p01 = point(k * 64 + s0, a1[0]);
        const p10 = point(k * 64 + s1, a0[0]), p11 = point(k * 64 + s1, a1[0]);
        lampPos.push(
          p00.x, p00.y + a0[1], p00.z, p01.x, p01.y + a1[1], p01.z,
          p10.x, p10.y + a0[1], p10.z, p11.x, p11.y + a1[1], p11.z,
        );
        lampUv.push(0, 0, 1, 0, 0, 1, 1, 1);
        lampIx.push(base, base + 1, base + 3, base, base + 3, base + 2);
      };
      for (const d of [-1, 1]) {
        for (let i = 4; i < 60; i += 4)
          addQuad([4.94 * d, 0.90], [4.94 * d, 1.00], i + 1.0, i + 1.9);
        for (let i = 4; i < 60; i += 8)
          addQuad([3.62 * d, 5.25], [3.41 * d, 5.41], i + 2.4, i + 5.6);
      }
      const lampGeo = new T.BufferGeometry();
      lampGeo.setAttribute("position", new T.Float32BufferAttribute(lampPos, 3));
      lampGeo.setAttribute("uv", new T.Float32BufferAttribute(lampUv, 2));
      lampGeo.setIndex(lampIx);
      lampGeo.computeVertexNormals();
      g.add(new T.Mesh(lampGeo, amber));
      const ribPos: number[] = [], ribUv: number[] = [], ribIx: number[] = [];
      for (let i = 0; i < 64; i += 8) {
        const s0 = k * 64 + i - 0.08, s1 = k * 64 + i + 0.08, base = ribPos.length / 3;
        for (let j = 0; j < arch.length; j++) {
          const [ax, ay] = arch[j], p0 = point(s0, ax), p1 = point(s1, ax);
          const len = Math.hypot(ax, ay - 2.6) || 1;
          const nx = (ax / len) * 0.09, ny = ((ay - 2.6) / len) * 0.09;
          ribPos.push(p0.x - nx, p0.y + ay - ny, p0.z, p1.x - nx, p1.y + ay - ny, p1.z);
          ribUv.push(0, j / (arch.length - 1), 1, j / (arch.length - 1));
          if (j) { const n = base + j * 2; ribIx.push(n - 2, n - 1, n + 1, n - 2, n + 1, n); }
        }
      }
      const ribGeo = new T.BufferGeometry();
      ribGeo.setAttribute("position", new T.Float32BufferAttribute(ribPos, 3));
      ribGeo.setAttribute("uv", new T.Float32BufferAttribute(ribUv, 2));
      ribGeo.setIndex(ribIx);
      ribGeo.computeVertexNormals();
      g.add(new T.Mesh(ribGeo, earth));
    }
    for (let d of [-1, 1]) {
      if (d < 0 && onLayby(k*64+4)) {
        strip(
          [
            [-8.4, -0.02],
            [-4.1, 0],
          ],
          bay,
        );
        for (const h of [0.42, 0.78])
          strip(
            [
              [-8.44, h - 0.04],
              [-8.37, h + 0.04],
            ],
            rail,
          );
        const posts = new T.InstancedMesh(
          new T.BoxGeometry(0.09, 0.9, 0.09),
          rail,
          32,
        );
        for (let i = 0; i < 32; i++) {
          const p = point(k * 64 + 2 * i, -8.44);
          p.y += 0.38;
          posts.setMatrixAt(i, new T.Matrix4().setPosition(p));
        }
        g.add(posts);
        continue;
      }
      if(d===1){
        strip([[4.1,0],[4.55,-.016]],shoulder);strip([[5.19,-.035],[5.4,-.04]],shoulder);
        strip([[4.545,-.013],[4.611,-.013],[4.645,-.223],[4.677,-.239],[5.055,-.239],[5.094,-.218],[5.132,-.028],[5.193,-.028]],gutterMat,1);
        strip([[4.65,-.207],[5.09,-.207]],drainWater,2);
        const grid=new T.InstancedMesh(grating,zinc,10);grid.name='Ishi galvanised storm grids';grid.castShadow=grid.receiveShadow=true;
        const m=new T.Object3D();let num=0;for(let j=0;j<8;j++){
          const base=k*64+4+j*8;
          for(const ss of (j%5===1?[base,base+.731]:[base])){
           const p=point(ss,4.87),q=point(ss+.25,4.87),v=q.sub(p);
           p.y-=.012;m.position.copy(p);m.rotation.set(-Math.atan2(v.y,Math.hypot(v.x,v.z)),Math.atan2(v.x,v.z),-.022,'YXZ');m.updateMatrix();grid.setMatrixAt(num++,m.matrix);
          }
        }grid.count=num;grid.computeBoundingSphere();g.add(grid);
      }else{strip([[-5.4,-.04],[-4.1,0]],shoulder,2,"shoulder");if([1,2,22,23].includes(((k%32)+32)%32))strip([[-4.54,.128],[-4.38,.128],[-4.36,.02]],shoulder,1,"curb");}
      strip(
        [
          [4.42, 0.43],
          [4.36, 0.49],
          [4.42, 0.58],
          [4.36, 0.68],
          [4.42, 0.76],
        ].map(([x, h]) => [x * d, h]),
        rail,2,"steel",
      );
      for (let n=0;n<3;n++) {
        const count=n?8:16;
        const inst=new T.InstancedMesh(n===2?delineator:n===1?markerBacking:new T.BoxGeometry(.09,.80,.105),n===2?amber:n===1?backMat:rail,count);
        const matrix=new T.Object3D();let shown=0;
        for(let i=0;i<count;i++) {
          const ss=k*64+i*(n?8:4), off=d*((n?4.405:4.47)+railSetback(ss,d));
          if(d<0&&frontage(ss))continue;const p=point(ss,off), direction=point(ss+0.5,off).sub(p);
          p.y+=n?.791:.39;
          // Center the facing disc on the steel tab; no glowing blocks in daylight.
          if(n===2)p.addScaledVector(direction.clone().normalize(),d<0?-.035:.035);
          matrix.position.copy(p);matrix.rotation.y=Math.atan2(direction.x,direction.z);matrix.updateMatrix();
          inst.setMatrixAt(shown++,matrix.matrix);
        }inst.count=shown;
        if(n===0){inst.castShadow=true;inst.receiveShadow=true;}
        g.add(inst);
      }
    }
    g.visible=active;scene.add(g);
    chunks.set(k, g);
  }
  let reflFrame = 0;
  const _reflDir = new T.Vector3(), _reflUp = new T.Vector3(), _reflLook = new T.Vector3(), _reflQ = new T.Quaternion();
  const reflUpdate = (
    renderer: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    rig: T.Group,
    wet: number,
  ) => {
    reflActive.value = wet > 0.08 ? 1 : 0;
    if (wet <= 0.08 || reflFrame++ % 3 !== 0) return;
    const roadY = rig.position.y - 1.19;
    camera.getWorldPosition(reflCam.position);
    reflCam.position.y = roadY * 2 - reflCam.position.y;
    camera.getWorldQuaternion(_reflQ);
    _reflDir.set(0, 0, -1).applyQuaternion(_reflQ);
    _reflDir.y = -_reflDir.y;
    _reflUp.set(0, 1, 0).applyQuaternion(_reflQ);
    _reflUp.y = -_reflUp.y;
    reflCam.fov = camera.fov;
    reflCam.aspect = camera.aspect;
    reflCam.up.copy(_reflUp);
    reflCam.lookAt(_reflLook.copy(reflCam.position).add(_reflDir));
    reflCam.updateProjectionMatrix();
    reflCam.updateMatrixWorld(true);
    reflMatrix.multiplyMatrices(reflCam.projectionMatrix, reflCam.matrixWorldInverse);

    const saved = renderer.getRenderTarget();
    const prevAuto = renderer.info.autoReset;
    const prevShadow = renderer.shadowMap.autoUpdate;
    const hiddenRoad: T.Object3D[] = [];
    for (const g of chunks.values()) {
      for (const ch of g.children) {
        if (ch instanceof T.Mesh && (ch.material === asphalt || ch.material === bay)) {
          ch.visible = false;
          hiddenRoad.push(ch);
        }
      }
    }
    // Skip dense foliage InstancedMeshes in the tiny puddle pass (~90% faster, keeps lights/signs/buildings/cars reflected).
    for (const obj of scene.children) {
      if (obj instanceof T.InstancedMesh && obj.count > 120 && obj.visible) {
        obj.visible = false;
        hiddenRoad.push(obj);
      }
    }
    renderer.info.autoReset = false;
    renderer.shadowMap.autoUpdate = false;
    rig.visible = false;
    reflActive.value = 0;reflSampler.value=neutral;
    try {
      renderer.setRenderTarget(reflTex);
      renderer.clear();
      visibleInstances(scene,reflCam,false,()=>renderer.render(scene,reflCam));
    } finally {
      for (const ch of hiddenRoad) ch.visible = true;
      rig.visible = true;
      reflActive.value = 1;reflSampler.value=reflTex.texture;
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.setRenderTarget(saved);
      renderer.info.autoReset = prevAuto;
    }
  };
  let center=NaN,job=0,lastWet=-1;
  const pending=new Set<number>();let built=0;
  const dispose=(j:number,g:T.Group)=>{scene.remove(g);for(const a of g.children){if(!(a as T.Mesh).geometry.userData.keepAcrossRoadCells)(a as T.Mesh).geometry.dispose();if(a instanceof T.InstancedMesh)a.dispose()}chunks.delete(j)};
  const background=(k:number,id:number)=>{if(id!==job||chunks.has(k)||pending.has(k))return;pending.add(k);const run=()=>{pending.delete(k);if(id!==job||chunks.has(k)||k<center-4||k>center+10)return;chunk(k,k>=center-2&&k<=center+4);built++;};
   if(typeof requestIdleCallback==='function')requestIdleCallback(run,{timeout:120});else setTimeout(run,16);};
  const step=(s:number,wet:number,reset=false)=>{
    moisture.value=T.MathUtils.clamp(wet,0,1);drainWater.visible=wet>.28;lastWet=wet;
    const k=Math.floor(s/64);if(k===center&&!reset)return;
    if(reset){job++;pending.clear();for(const [i,g]of chunks)dispose(i,g);}
    center=k;for(const [i,g]of chunks){if(i<k-4||i>k+10){dispose(i,g);continue;}g.visible=i>=k-2&&i<=k+4;}
    for(let i=k-2;i<=k+3;i++){if(!chunks.has(i))chunk(i);else chunks.get(i)!.visible=true;}
    if(chunks.has(k+4))chunks.get(k+4)!.visible=true;
    else background(k+4,job);
    background(k+5,job);background(k+6,job);if(!chunks.has(k-3))background(k-3,job);
  };
  const clear=()=>{job++;pending.clear();for(const [i,g] of chunks)dispose(i,g);center=NaN;};
  const invalidateFrom=(minS:number)=>{
    const kMin=Math.floor(minS/64);
    job++;
    pending.clear();
    for(const [i,g] of Array.from(chunks.entries())){
      if(i>=kMin)dispose(i,g);
    }
    center=NaN;
  };
  const prepare=async(s:number,ahead:number,tick:(i:number,n:number)=>Promise<void>)=>{
    const k=Math.floor(s/64),n=ahead+3;center=NaN;for(let i=-2;i<=ahead;i++){if(!chunks.has(k+i)){chunk(k+i,i<=4);built++;}await tick(i+3,n);}
    // Active and prefetched geometry share their exact native resources; never a simplified pre-start mesh.
    return n;
  };
  return Object.assign(step,{reflect:reflUpdate,prepare,clear,invalidateFrom,preloadStats:()=>({cached:chunks.size,built,lastWet})});
}
