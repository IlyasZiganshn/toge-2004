import {guardrails} from "./barrier";
import { reflectionProbe } from "./wet-reflection";
import aggregateDetail from "./masonry.webp?inline";
import stone from "./pavement/stone.webp?inline";
import micro from "./pavement/micro.webp?inline";
import pores from "./pavement/pores.webp?inline";
import * as T from "three";
const { sin, cos } = Math;
import type {Profile} from './events'
export function route(seed: number, profile:Profile="normal") {
  let phase = (seed % 97) / 17 + (seed - 2004) * 0.000071;
  function angle(s: number) {
    // Raised-cosine approach to opposing switchbacks. Keeping heading under
    // 90 degrees ensures forward progress everywhere on the centre line.
    if(profile!=="normal"){
      const turn=s/102+phase+.19*sin(s/63)
      return 1.34*Math.tanh(1.94*sin(turn))+.134*sin(s/29+.4*phase)
    }
    return (
      0.66 * sin(s / 74 + phase) +
      0.36 * sin(s / 33) +
      0.21 * sin(s / 19 + phase * 0.2)
    );
  }
  function height(s: number) {
    if(profile!=="normal")return (profile==="up"?1:-1)*(.067*s+1.63*(sin(s*Math.PI/200+phase)-sin(phase))+.28*sin(s*Math.PI*3/200))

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
  return { angle, height, point, configure(next:number,kind:Profile){
      if(next===seed&&kind===profile)return false
      seed=next;profile=kind
      phase=(seed%97)/17+(seed-2004)*.000071
      end=0
      pts[0].set(0,0,0)
      return true
    } };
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
      // Water collects in worn wheel paths and along the drainage edges. Use
      // broad connected basins, rather than reflecting off individual stones.
      const gutter = Math.max(0, 1 - edge / 76);
      const pool = gravel
        ? 0
        : Math.min(1, Math.max(
            0,
            (0.55 * a + 0.19 * b + 0.34 * track + 0.39 * gutter + 0.13 * joint - 0.17) * 1.65,
          ));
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
        : 137 + g * 27 + chip * 9 - 14 * track - 8 * repair;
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
export async function road(scene: T.Scene, point: ReturnType<typeof route>["point"],
  rig:T.Group,eye:T.PerspectiveCamera,renderer:T.WebGLRenderer) {
  const probe=reflectionProbe(scene,rig,eye,renderer);
  const moisture = { value: 0 };
  const loader=new T.TextureLoader();
  const [albedo,detail,cavity]=await Promise.all([stone,micro,pores].map(url=>loader.loadAsync(url)));
  for(const t of [albedo,detail,cavity]){
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.anisotropy=8;
  }
  albedo.colorSpace=T.SRGBColorSpace;
  const surface = pavement(false);
  function material(maps: ReturnType<typeof pavement>) {
    const m = new T.MeshStandardMaterial(maps);
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms,probe.uniforms);
      shader.uniforms.roadWet = moisture;
      shader.uniforms.stones={value:albedo};
      shader.uniforms.grains={value:detail};
      shader.uniforms.pores={value:cavity};
      shader.uniforms.paved={value:maps===surface?1:0};
      shader.fragmentShader =
        "uniform sampler2D roadImage; uniform mat4 roadProjection; uniform float reflectionWeight; uniform float roadWet,paved; uniform sampler2D stones,grains,pores;\n" +
        shader.fragmentShader
          .replace(
            "#include <roughnessmap_fragment>",
            `
     vec4 aggregate=texture2D(roughnessMap,vRoughnessMapUv);
     // Absolute longitudinal UV prevents the weather pattern resetting in
     // each streamed strip. Incommensurate wavelengths conceal the 32m tile.
     float travel = vRoughnessMapUv.y;
     float macro = 0.5 + 0.24 * sin(travel * 2.31 + 0.6)
                       + 0.20 * sin(travel * 0.87 + 1.3);
     vec2 metres=vRoughnessMapUv*vec2(8.2,32.);
     vec2 grainUV=metres/3.;
     vec2 coarseUV=mat2(.8,-.6,.6,.8)*metres/8.43;
     vec3 macroPores=texture2D(pores,coarseUV).rgb;
     vec3 pore=texture2D(pores,grainUV).rgb;
     float bare=(1.-aggregate.a)*paved;
     float depression=clamp((.64-macroPores.b)*2.8+.4,0.,1.);
     vec3 chips=texture2D(stones,grainUV).rgb;
     vec3 dust=texture2D(stones,coarseUV).rgb;
     vec3 rock=clamp(chips*6.4+dust*1.75+.08,vec3(.31),vec3(2.3));
     diffuseColor.rgb*=mix(vec3(1.),rock*(.57+.54*pore.r),bare);
     float saturation = smoothstep(0.0, 0.8, roadWet);
     float film = roadWet * smoothstep(0.57, 0.92, aggregate.b * 0.64 + macro * 0.13 + depression*.23
                                                               + roadWet * 0.15);
     film *= bare;
     float roughnessFactor = mix(mix(aggregate.r, aggregate.g, saturation), 0.15, film);
     roughnessFactor=clamp(roughnessFactor+bare*(pore.g-.78)*(.9-.6*film),.12,1.);
     float asphaltOnly = 1.0 - aggregate.a;
     diffuseColor.rgb *= (1.0 + asphaltOnly * (macro - 0.5) * 0.13)
                       * (1.0 - asphaltOnly * (saturation * 0.17 + film * 0.25));
    `,
          )
          .replace("#include <opaque_fragment>", `
      if(reflectionWeight>0. && bare>0.){
        vec4 projected=roadProjection*vec4(-vViewPosition,1.);
        vec2 coord=projected.xy/max(.01,projected.w)*.5+.5;
        vec2 bounds=smoothstep(vec2(0.),vec2(.055),min(coord,1.-coord));
        float cosTheta=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float fresnel=.021+.979*pow(1.-cosTheta,5.);
        float fade=(1.-smoothstep(16.,46.,length(vViewPosition)))*bounds.x*bounds.y;
        vec2 ripple=grit*vec2(.018,.035)*(.95-.69*film);
        vec3 reflected=textureLod(roadImage,coord+ripple,.8+roughnessFactor*4.).rgb;
        float strength=reflectionWeight*bare*fade*fresnel*(.24+.73*film);
        outgoingLight+=strength*(reflected-reflectedLight.indirectSpecular);
        outgoingLight=max(outgoingLight,vec3(0.));
      }
      #include <opaque_fragment>
    `)
          .replace(
            "#include <normal_fragment_maps>",
            T.ShaderChunk.normal_fragment_maps.replace(
              "mapN.xy *= normalScale;",
              `
      vec2 grit=texture2D(grains,grainUV).rg*2.-1.;
      mapN.xy = (mapN.xy*normalScale*.67 + grit*bare*.56)*mix(mix(.94,.55,saturation),.12,film);
      mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));
    `,
            ),
          );
    };
    return m;
  }
  const asphalt = material(surface),
    shoulder = material(pavement(true));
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
  const earth = new T.MeshStandardMaterial({
      map: earthMap,
      bumpMap: earthBump,
      bumpScale: 0.14,
      roughness: 0.95,
      metalness: 0.0,
      side: T.DoubleSide,
    });
  // Weathered galvanized Japanese W-beam steel guardrail (corrugation, zinc grain, road grime).
  const railCanvas = document.createElement("canvas");
  railCanvas.width = 128;
  railCanvas.height = 256;
  const rc = railCanvas.getContext("2d")!;
  {
    const g = rc.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0.0, "#7c8186");
    g.addColorStop(0.18, "#aeb4b8");
    g.addColorStop(0.45, "#686d72");
    g.addColorStop(0.55, "#686d72");
    g.addColorStop(0.82, "#a9afb3");
    g.addColorStop(1.0, "#64696e");
    rc.fillStyle = g;
    rc.fillRect(0, 0, 128, 256);
    let s = 91;
    const rn = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 900; i++) {
      const v = Math.floor(110 + rn() * 70);
      rc.fillStyle = `rgba(${v},${v + 2},${v + 4},0.16)`;
      rc.fillRect(rn() * 128, rn() * 256, 3 + rn() * 6, 3 + rn() * 8);
    }
    // Galvanized sheet lap at each support.
    rc.fillStyle="rgba(40,42,46,0.48)";
    rc.fillRect(0,0,128,1);
    rc.fillStyle="rgba(255,255,245,0.42)";
    rc.fillRect(0,1,128,1);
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
  railMap.anisotropy=8;
  const barriers=guardrails(point,railMap);
  const rail = new T.MeshStandardMaterial({
      map: railMap,
      roughness: 0.58,
      metalness: 0.36,
      side: T.DoubleSide,
    }),
    amber = new T.MeshBasicMaterial({ color: 0xffad44, side: T.DoubleSide });
  const litter = new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.83});
  const bay = material(surface);
  const finish=await loader.loadAsync(aggregateDetail);
  finish.colorSpace=T.SRGBColorSpace;
  finish.wrapS=finish.wrapT=T.RepeatWrapping;
  finish.anisotropy=4;
  const concrete=new T.MeshStandardMaterial({map:finish,bumpMap:finish,bumpScale:.005,
    color:0xb0aba1,roughness:.93,side:T.DoubleSide});
  const drain=new T.MeshStandardMaterial({color:0x242523,roughness:.88,side:T.DoubleSide});
  const chunks = new Map<number, T.Group>();
  const barrierList=barriers;
  const sharedGrate=new T.PlaneGeometry().rotateX(-Math.PI/2);
  const sharedJoint=new T.PlaneGeometry().rotateX(-Math.PI/2);
  function chunk(k: number) {
    let g = new T.Group();
    // Build folded leaves directly on the road triangles. A single draw per
    // chunk, with deterministic clusters confined mostly to the gutters.
    function leaves(vertices:number[]){
      let state=(Math.imul(k,1597334677)^0xf125b9)>>>0;
      const rand=()=> (state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
      const positions:number[]=[],colors:number[]=[],indices:number[]=[];
      const p=new T.Vector3(),va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3();
      for(let cluster=0;cluster<13;cluster++){
        const side=rand()<.5?-1:1, centre=2+60*rand(), count=4+Math.floor(rand()*17);
        for(let i=0;i<count;i++){
          const s=centre+3*(rand()-.5), x=side*(4.01-rand()**3*(rand()<.1?2.2:.45));
          const turn=rand()*Math.PI*2, length=.055+.089*rand(), width=length*(.16+.13*rand());
          const tint=new T.Color().setHSL(.052+rand()*.16,.28+rand()*.38,.043+rand()*.084);
          const base=positions.length/3;
          for(let row=0;row<=6;row++){
            const f=row/6;
            for(let rib=-1;rib<=1;rib++){
              const u=(f-.5)*length, v=width*(rib+.08)*Math.sin(Math.PI*f)**.78;
              const a=16+(x+u*Math.cos(turn)-v*Math.sin(turn))*16/4.1;
              const b=(s+u*Math.sin(turn)+v*Math.cos(turn))/2;
              const col=Math.floor(a),line=Math.floor(b),j=line*33+col;
              // Same diagonal as strip(): lower-left to upper-right.
              const h=a-col,t=b-line;
              va.fromArray(vertices,j*3);
              vb.fromArray(vertices,(j+(h>t?1:33))*3);
              vc.fromArray(vertices,(j+34)*3);
              p.copy(va).multiplyScalar(1-Math.max(h,t)).addScaledVector(vb,Math.abs(h-t)).addScaledVector(vc,Math.min(h,t));
              positions.push(p.x,p.y+.002+.004*Math.abs(rib)*Math.sin(f*Math.PI)+.007*f**4,p.z);
              const shade=rib===0?1.18:.64+.24*rand();
              colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
              if(row&&rib>-1){
                const n=base+row*3+rib+1;
                indices.push(n-4,n-3,n,n-4,n,n-1);
              }
            }
          }
        }
      }
      const geometry=new T.BufferGeometry();
      geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh=new T.Mesh(geometry,litter);
      mesh.receiveShadow=true;
      g.add(mesh);
    }
    function strip(profile: number[][], mat: T.Material, step = 2, start=0, end=64) {
      const pos: number[] = [],
        uv: number[] = [],
        ix: number[] = [];
      for (let i = start; i <= end; i += step)
        profile.forEach(([x, h], j) => {
          let p = point(k * 64 + i, x),
            n = pos.length / 3,
            m = profile.length;
          const rut=Math.abs(Math.abs(x)-2.05)-.865;
          const crown=mat===asphalt ? .047*(1-(x/4.1)**2)
            -.011*Math.exp(-rut*rut/.078)*(.75+.25*sin((k*64+i)*.41)):0;
          pos.push(p.x,p.y+h+crown,p.z);
          uv.push(
            mat === asphalt ? x/8.2+.5 : mat === bay ? 0.12 + j * 0.26 : j,
            (mat === asphalt || mat === bay || mat === shoulder ? k * 64 + i : i)
              / (mat === shoulder ? 8 : mat === asphalt || mat === bay ? 32 : 16),
          );
          if (i>start && j) ix.push(n - m - 1, n - m, n, n - m - 1, n, n - 1);
        });
      if(mat===asphalt && (k%10+10)%10!==7 && (k%10+10)%10!==8)leaves(pos);
      let a = new T.BufferGeometry();
      a.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
      a.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      a.setIndex(ix);
      a.computeVertexNormals();
      const mesh = new T.Mesh(a, mat);
      mesh.receiveShadow = mat === concrete || mat === asphalt || mat === shoulder || mat === earth || mat === bay;
      g.add(mesh);
    }
    strip(
      Array.from({length:33},(_,j)=>[(j-16)*4.1/16,0]),
      asphalt,
    );
    strip(
      [
        [-27, -11.45],
        [-8.6, -0.05],
        [8.6, -0.05],
        [26, 10.75],
      ],
      earth,
    );
    if (k % 10 === 7 || k % 10 === 8) {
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
      // Batch all low delineators and overhead sodium bays into a single mesh per chunk
      // instead of 48 separate strip() meshes and normal passes.
      const lampPos: number[] = [], lampUv: number[] = [], lampIx: number[] = [];
      const addQuadBand = (a0: number[], a1: number[], start: number, end: number) => {
        for (const [s0, s1] of [[start, end]]) {
          const base = lampPos.length / 3;
          const p00 = point(k * 64 + s0, a0[0]), p01 = point(k * 64 + s0, a1[0]);
          const p10 = point(k * 64 + s1, a0[0]), p11 = point(k * 64 + s1, a1[0]);
          lampPos.push(
            p00.x, p00.y + a0[1], p00.z,
            p01.x, p01.y + a1[1], p01.z,
            p10.x, p10.y + a0[1], p10.z,
            p11.x, p11.y + a1[1], p11.z,
          );
          lampUv.push(0, 0, 1, 0, 0, 1, 1, 1);
          lampIx.push(base, base + 1, base + 3, base, base + 3, base + 2);
        }
      };
      for (const d of [-1, 1]) {
        for (let i = 0; i < 64; i += 4)
          addQuadBand([5.01 * d, 0.92], [5.01 * d, 1.05], i + 1.0, i + 2.1);
        for (let i = 0; i < 64; i += 8)
          addQuadBand([3.62 * d, 5.25], [3.41 * d, 5.41], i + 2.4, i + 5.6);
      }
      const lampGeo = new T.BufferGeometry();
      lampGeo.setAttribute("position", new T.Float32BufferAttribute(lampPos, 3));
      lampGeo.setAttribute("uv", new T.Float32BufferAttribute(lampUv, 2));
      lampGeo.setIndex(lampIx);
      lampGeo.computeVertexNormals();
      g.add(new T.Mesh(lampGeo, amber));
      // Batch all 8 tunnel arch ribs into one lightweight ribbon BufferGeometry
      // instead of 8 TubeGeometry(CatmullRomCurve3) allocations mid-drive.
      const ribPos: number[] = [], ribUv: number[] = [], ribIx: number[] = [];
      for (let i = 0; i < 64; i += 8) {
        const s0 = k * 64 + i - 0.08, s1 = k * 64 + i + 0.08;
        const base = ribPos.length / 3;
        for (let j = 0; j < arch.length; j++) {
          const [ax, ay] = arch[j];
          const p0 = point(s0, ax), p1 = point(s1, ax);
          const inset = 0.09, len = Math.hypot(ax, ay - 2.6) || 1;
          const nx = (ax / len) * inset, ny = ((ay - 2.6) / len) * inset;
          ribPos.push(p0.x - nx, p0.y + ay - ny, p0.z, p1.x - nx, p1.y + ay - ny, p1.z);
          ribUv.push(0, j / (arch.length - 1), 1, j / (arch.length - 1));
          if (j) {
            const n = base + j * 2;
            ribIx.push(n - 2, n - 1, n + 1, n - 2, n + 1, n);
          }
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
      if (d < 0 && k % 10 === 3) {
        strip(
          [
            [-8.4, -0.02],
            [-4.1, 0],
          ],
          bay,
        );
        barriers.build(g,k*64,k*64+64,d);
        continue;
      }
      // The raised kerb follows the same 4.36 m boundary as the vehicle.
      const block=(k%10+10)%10;
      const villageEnd=block===5?64:block===6?32:0;
      if(villageEnd){
        const walk=(section:number[][],mat:T.Material)=>{
          const cross=section.map(([x,y])=>[x*d,y]);
          strip(d===1?cross:cross.reverse(),mat,1,0,villageEnd);
        };
        walk([[4.1,0],[4.13,-.018],[4.33,-.018],[4.36,0]],drain);
        walk([[4.36,-.04],[4.36,.124],[4.385,.15],[4.54,.15],
          [4.55,.134],[5.88,.116],[6.15,.04],[6.15,-.06]],concrete);
        // The grate sits flush in the channel. Its underside and ends are buried.
        const parts=new T.InstancedMesh(sharedJoint,drain,villageEnd);
        const bars=new T.InstancedMesh(sharedGrate,rail,villageEnd*14);
        parts.userData.shared=bars.userData.shared=true;
        const stamp=new T.Object3D();
        let index=0;
        const pA=new T.Vector3(),pB=new T.Vector3();
        for(let i=0;i<villageEnd;i++){
          const s=k*64+i;
          const axis=point(s,1).sub(point(s,0));
          stamp.rotation.y=Math.atan2(-axis.z,axis.x);
          stamp.position.copy(point(s,d*5.21));
          stamp.position.y+=.128;
          stamp.rotation.z=-d*.0135;
          stamp.scale.set(1.3,1,.009);
          stamp.updateMatrix();
          parts.setMatrixAt(i,stamp.matrix);
          stamp.rotation.z=0;
          // Interpolate between metre endpoints instead of calling point() 14 times per metre.
          pA.copy(point(s,d*4.23));
          pB.copy(point(s+1,d*4.23));
          for(let j=0;j<14;j++){
            stamp.position.lerpVectors(pA,pB,(j+.5)/14);
            stamp.position.y-=.001;
            stamp.scale.set(.235,1,.029);
            stamp.updateMatrix();
            bars.setMatrixAt(index++,stamp.matrix);
          }
        }
        parts.receiveShadow=bars.receiveShadow=true;
        g.add(parts,bars);
        if(villageEnd===64)continue;
      }
      const verge = [
        [4.1 * d, 0],
        [5.4 * d, -0.04],
      ];
      strip(d === 1 ? verge : verge.reverse(), shoulder,2,villageEnd);
      barriers.build(g,k*64+villageEnd,k*64+64,d);
    }
    scene.add(g);
    chunks.set(k, g);
  }
  const stream = (s: number, wet: number,reset=false) => {
    moisture.value = T.MathUtils.clamp(wet, 0, 1);
    let k = Math.floor(s / 64);
    for (let [j, g] of chunks)
      if (reset||j < k - 2 || j > k + 4) {
        scene.remove(g);
        g.children.forEach((a) => {
          if(!a.userData.shared)barrierList.release(a as T.Mesh);
          if (a instanceof T.InstancedMesh) a.dispose();
        });
        chunks.delete(j);
      }
    // Build all chunks immediately on cold start/reset; while driving, amortize to at most
    // 1 ahead chunk per frame so streaming never causes multi-chunk frame hitches.
    const immediate = reset || chunks.size === 0;
    let built = 0;
    for (let i = k - 2; i <= k + 4; i++) {
      if (!chunks.has(i)) {
        chunk(i);
        if (!immediate && ++built >= 1) break;
      }
    }
    barriers.update(s);
  };
  const hidden=[asphalt,shoulder,bay];
  return Object.assign(stream,{reflect(s:number,quality:number){
    const centre=point(s,0);
    centre.y+=.031;
    const ahead=point(s+9,0);
    ahead.y+=.031;
    probe.update(centre,ahead,moisture.value,quality,hidden);
  }});
}
