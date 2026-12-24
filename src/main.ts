import { Sky } from "three/examples/jsm/objects/Sky.js";
import {assist} from "./assist";
import {Telemetry} from "./telemetry";
import{prebuildSound}from'./sound-plates';
import {boot,phase,waitAssets,uploadTextures,compileVariants,turn} from './pass-ready';
import {preloadRain} from './rain-samples';
import{cover}from './district-plan';
import {visibleInstances} from "./instance-view";
import {FrameWindow,gpuScope} from "./frame-profile";
import {factory,validatedMap,choosePad,axisShape,readPad,conflict,learnPad,snapshot,padActions,type PadLike,type PadMap,type PadAction} from "./pad";
import { atmosphereUniforms,exteriorTransport } from "./valley-light";
import {race,grade,raceId,timed,tokyoDate} from "./events"
import {tr,setLanguage} from "./i18n"
import { driver } from "./driver";
import { interior } from "./interior";
import { lighting, optimizeCabin } from "./lighting";
import { climate } from "./climate";
import { Radio } from "./radio";
import { journal, record } from "./journal";
import "@fontsource/zen-kaku-gothic-new/700.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "./style.css";
import { sky } from "./sky";
import { traffic } from "./traffic";
import { replay } from "./replay";
import { createOptics } from "./optics";
import { createCharm } from "./charm";
import { createWipers3D } from "./wipers3d";
import { createWindshield3D } from "./windshield3d";
import { createRecorder,fitCapture,canCaptureNative } from "./recorder";
import {
  DEFAULT_BINDS,
  bindProblem,isActionDown,
  loadBinds,
  prettyKey,
  saveBinds,
  type Action,
} from "./bindings";
import * as T from "three";
import { del, keys as idbKeys } from "idb-keyval";
import { Vehicle } from "./vehicle";
import { route, road } from "./road";
import { createPassNetwork, PASS_NODES, FORK_LOCK_DIST, type BranchSide } from "./network";
import { createJunctionRenderer } from "./junction";
import { cockpit } from "./cockpit";
import { world } from "./world";
import { glass } from "./glass";
import { Sound, EQ_PRESETS, type EQPreset } from "./audio";
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
const main = document.querySelector("main")!,
  url = new URLSearchParams(location.search);
await phase(1,'Оформление и профиль');
await document.fonts.load(
  '700 30px "Zen Kaku Gothic New"',
  "峠群馬高崎温泉前橋榛名湖渋川山注意らーめん中華そば手打ち食堂営業マート時間",
);
function readOptions(raw:string | undefined){
  try{const v=JSON.parse(raw || "{}");return v && typeof v==="object" && !Array.isArray(v)? v : {};}catch{return {};}
}
const prefs=readOptions(localStorage.toge);
const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
const binds = loadBinds();
let rebindAction: Action | null = null;
const traceLog=new Telemetry();
const touchState: Record<string, boolean> = {};
const padPrefs=readOptions(localStorage.togePads);
let prefSlot=Number.isInteger(padPrefs.slot)?padPrefs.slot:-1, lastPad=-1,padKey='',deviceList='',priorButtons=new Set<PadAction>();
const layouts:Record<string,PadMap>=Object.create(null);
if(padPrefs.maps&&typeof padPrefs.maps==='object')for(const [k,v]of Object.entries(padPrefs.maps))if(k.startsWith('pad:'))layouts[k]=validatedMap(v);
let liveMap=validatedMap(null),capturePad:{act:PadAction,neutral:ReturnType<typeof snapshot>,settled:boolean}|null=null,livePad:PadLike|null=null;
const padLabels:Record<PadAction,Parameters<typeof tr>[0]>={steer:'padSteer',gas:'gas',brake:'brakePedal',handbrake:'brake',shiftUp:'shiftUp',shiftDown:'shiftDown',wipers:'glass',lights:'beam',radio:'song',pause:'pauseMenu'};
function writePad(){try{localStorage.togePads=JSON.stringify({slot:prefSlot,maps:layouts})}catch{}}
function drawPad(){const host=$("padBindings");host.replaceChildren();
 for(const a of padActions){const b=document.createElement('button'),q=liveMap[a];b.dataset.padAction=a;b.disabled=!livePad;
 b.textContent=(capturePad?.act===a?'…':(q.kind==='axis'?tr('padAxis'):tr('padButton'))+' '+q.index+(q.kind==='axis'?(q.sign>0?' +':' −'):''))+' · '+tr(padLabels[a]);
 b.onclick=()=>{if(!livePad)return;capturePad=capturePad?.act===a?null:{act:a,neutral:snapshot(livePad),settled:false};$("padState").textContent=capturePad?tr('padLearn'):livePad.id||'';drawPad()};host.append(b)}}
$("padDevice").onchange=()=>{prefSlot=+$("padDevice").value;writePad();padKey='';capturePad=null};
$("padReset").onclick=()=>{capturePad=null;if(padKey){liveMap=validatedMap(null);layouts[padKey]=liveMap;writePad()}drawPad()};
$("padSetup").ontoggle=()=>{deviceList='';drawPad()};
function updatePad(){let pool:ReadonlyArray<PadLike|null>=[];try{pool=navigator.getGamepads?.()||[]}catch{}
 const p=choosePad(pool,prefSlot,lastPad);livePad=p;
 const key=p?'pad:'+(p.id||p.mapping||'standard'):'';const changed=key!==padKey||(p?.index??-1)!==lastPad;
 if(changed){padKey=key;lastPad=p?.index??-1;liveMap=layouts[key]??validatedMap(null);capturePad=null;priorButtons=new Set();$("padState").textContent=p?.id||tr('padNone');drawPad()}
 if(!$("controls").hidden){const menu=$("padDevice") as unknown as HTMLSelectElement;const sig=pool.filter(Boolean).map(g=>g!.index+':'+g!.id).join('|')+';'+prefSlot+';'+document.documentElement.lang;
 if(sig!==deviceList){deviceList=sig;menu.replaceChildren(new Option(tr('padAuto'),'-1'));for(const g of pool)if(g&&g.connected!==false)menu.add(new Option('#'+(g.index+1)+' '+(g.id||'Gamepad'),String(g.index)));if(prefSlot>=0&&!pool.some(g=>g?.index===prefSlot))menu.add(new Option('#'+(prefSlot+1)+' · '+tr('padNone'),String(prefSlot)));menu.value=String(prefSlot);$("padState").textContent=p?.id||tr('padNone');drawPad()}}
 if(p&&capturePad&&!$("controls").hidden){const c=capturePad;
 if(!c.settled){c.neutral=snapshot(p);c.settled=true}
 else{const binding=learnPad(p,c.neutral,c.act);if(binding){if(conflict(liveMap,c.act,binding)){$("padState").textContent=tr('duplicate');c.neutral=snapshot(p)}
 else{liveMap={...liveMap,[c.act]:binding};layouts[key]=liveMap;writePad();capturePad=null;$("padState").textContent=p.id||'';drawPad()}}}}
 else if($("controls").hidden)capturePad=null;
 const gates=new Set<PadAction>();for(const a of ['pause','shiftUp','shiftDown','wipers','lights','radio'] as const)if(readPad(p,a,liveMap[a])>.6)gates.add(a);
 if(!changed&&!capturePad&&$("controls").hidden)for(const a of gates)if(!priorButtons.has(a)){
 if(a==='pause'){if(!paused)menu();else if(mode&& !$("menu").hidden)go()}
 else if(!paused)drivingCode(binds[a as 'shiftUp'|'shiftDown'|'wipers'|'lights'|'radio'])}
 priorButtons=gates;return p;
}

function renderKeys() {
  const host = $("keys");
  host.replaceChildren();
  const rows: [Action, Parameters<typeof tr>[0]][] = [
    ["gas", "gas"],
    ["brake", "brakePedal"],
    ["left", "steerL"],
    ["right", "steerR"],
    ["handbrake", "brake"],
    ["gearbox","gearbox"],["direction","direction"],["neutral","neutral"],["clutch","clutch"],
    ["shiftDown", "shiftDown"],
    ["shiftUp", "shiftUp"],
    ["engine", "engine"],
    ["lights", "beam"],["lowBeam","lowBeam"],["previousSong","previous"],["nextSong","next"],
    ["fog", "fog"],
    ["turnL", "turnL"],
    ["hazards", "hazards"],
    ["turnR", "turnR"],
    ["wipers", "glass"],
    ["radio", "song"],
    ["hud", "hud"],
  ];
  for (const [act, key] of rows) {
    const line = document.createElement("div");
    const btn = document.createElement("button");
    btn.className = "bind" + (rebindAction === act ? " wait" : "");
    btn.textContent = rebindAction === act ? tr("pressKey") : prettyKey(binds[act]);
    btn.onclick = () => {
      $("keyNotice").textContent="";rebindAction = rebindAction === act ? null : act;
      renderKeys();
    };
    line.append(btn, tr(key));
    host.append(line);
  }
}
$("resetKeys").onclick = () => {
  Object.assign(binds, DEFAULT_BINDS);
  rebindAction = null;
  saveBinds(binds);
  renderKeys();
};
setLanguage(localStorage.language||"ru")
renderKeys()
$("help").onclick=()=>{renderKeys();$("menu").hidden=true;$("controls").hidden=false}
$("language").onchange=()=>{
 localStorage.language=$("language").value
 setLanguage($("language").value)
 renderKeys()
 settings()
 if(!$("log").hidden) $("trips").click()
 refreshResult()
}
const seed = Math.max(
  1,
  Math.min(
    999999,
    Math.trunc(Number(hashParams.get("route") || url.get("seed") || prefs.seed || 2004) || 2004),
  ),
);
const urlWeather = url.get("weather") ?? hashParams.get("weather");
let weather = ((urlWeather !== null ? Number(urlWeather) : Number(prefs.weather ?? 0)) % 2 + 2) % 2 || 0,
  radio = prefs.radio ?? true,
  wiper = weather === 0 ? 1 : 0,
  manualWiper = false,
  high = false;
$("seed").value = String(seed);
$("fov").value = prefs.fov || 64;
$("quality").value = [".65",".85","1","1.25"].includes(String(prefs.quality))?String(prefs.quality):"1";
$("fpsCap").value = String(prefs.fpsCap ?? 0);
$("playerName").value = localStorage.togePlayer || "";
$("playerName").oninput = () => {
  localStorage.togePlayer = $("playerName").value.trim().slice(0, 20);
};
for (const [name, initial] of Object.entries({
  seat: 0,
  seatX: 0,
  seatZ: 0,
  lookPitch: 0,
  horizon: 50,
  steering: 100,
  motion: 100,
  brightness: 100,
  padDeadzone: 5,
  padCurve: 120,
})) {
  $(name).value = prefs[name] ?? String(initial);
  $(name).oninput = () => settings();
}
$("hands").checked = prefs.hands ?? true;
$("hands").onchange = () => settings();
$("optics").checked = prefs.optics ?? true;
$("optics").onchange = () => settings();
$("telemetryOn").checked = prefs.telemetryOn ?? false;
$("telemetryOn").onchange = () => settings();
$("autoClutch").checked = prefs.autoClutch ?? true;
$("autoClutch").onchange = () => settings();
$("assist").checked = prefs.touringAssist ?? false;
$("assist").onchange = () => settings();
$("mirrorsOn").checked = prefs.mirrorsOn ?? true;
$("mirrorsOn").onchange = () => settings();
const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
$("touchOn").checked = prefs.touchOn ?? coarse;
$("touchOn").onchange = () => settings();
document.querySelectorAll<HTMLButtonElement>("[data-touch]").forEach((btn) => {
  const act = btn.dataset.touch!;
  const on = (e: Event) => {
    e.preventDefault();
    if(e instanceof PointerEvent){try{btn.setPointerCapture(e.pointerId)}catch{}}
    touchState[act] = true;
    btn.classList.add("active");
  };
  const off = () => {
    touchState[act] = false;
    btn.classList.remove("active");
  };
  btn.addEventListener("pointerdown", on);
  btn.addEventListener("pointerup", off);
  btn.addEventListener("lostpointercapture", off);
  btn.addEventListener("pointercancel", off);
});
$("shareRoute").onclick = async () => {
  const link = `${location.origin}${location.pathname}#route=${Math.max(1, Math.min(999999, Math.round(+$("seed").value || seed)))}&weather=${weather}&mode=${mode || "free"}`;
  try {
    await navigator.clipboard.writeText(link);
  } catch {
    prompt(tr("shareRoute"), link);
  }
  const orig = tr("shareRoute");
  $("shareRoute").textContent = tr("copied");
  setTimeout(() => { $("shareRoute").textContent = orig; }, 1600);
};
await phase(2,'Подготовка 3D-сцены','Горы, салон, освещение и материалы');
let hud = prefs.hud ?? true;
const renderer = new T.WebGLRenderer({ canvas: $("game"), antialias: true });
const rollingFrames=new FrameWindow(240),gpuTimer=gpuScope(renderer.getContext() as WebGL2RenderingContext);
let displayStats=rollingFrames.read();const passTotals={calls:0,triangles:0};
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(),
  rig = new T.Group(),
  camera = new T.PerspectiveCamera(64, 1, 0.015, 530);
scene.add(rig);
rig.add(camera);
const pmrem = new T.PMREMGenerator(renderer);
function makeEnv(top: number, horizon: number, ground: number) {
  const envScene = new T.Scene();
  const geo = new T.SphereGeometry(20, 24, 12);
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: {
      top: { value: new T.Color(top) },
      horizon: { value: new T.Color(horizon) },
      ground: { value: new T.Color(ground) },
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top, horizon, ground; varying vec3 vPos;
      void main(){
        float y = vPos.y;
        vec3 col = y > 0.0
          ? mix(horizon, top, pow(clamp(y, 0.0, 1.0), 0.6))
          : mix(horizon, ground, pow(clamp(-y, 0.0, 1.0), 0.45));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  envScene.add(new T.Mesh(geo, mat));
  const rt = pmrem.fromScene(envScene, 0.04);
  geo.dispose();
  mat.dispose();
  return rt.texture;
}
// Bake physically scattered Preetham sky directly into PMREMGenerator IBL environment,
// calibrated to linear albedo luminance so interiors & asphalt keep natural deep shadows.
function makeSkyEnv(elevDeg: number, azimDeg: number, turb: number, rayleigh: number, gain: number) {
  const es = new T.Scene();
  const sk = new Sky();
  sk.scale.setScalar(100);
  sk.material.fragmentShader = sk.material.fragmentShader.replace(
    "gl_FragColor = vec4( retColor, 1.0 );",
    `gl_FragColor = vec4( min(retColor * ${gain.toFixed(3)}, vec3(2.4)), 1.0 );`,
  );
  const u = sk.material.uniforms;
  u["turbidity"].value = turb;
  u["rayleigh"].value = rayleigh;
  u["mieCoefficient"].value = 0.0025;
  u["mieDirectionalG"].value = 0.78;
  u["sunPosition"].value.setFromSphericalCoords(1, T.MathUtils.degToRad(90 - elevDeg), T.MathUtils.degToRad(azimDeg));
  es.add(sk);
  const rt = pmrem.fromScene(es, 0.045);
  return rt.texture;
}
const envDay = makeSkyEnv(34, -125, 2.8, 1.4, 0.14);
const envDusk = makeSkyEnv(6.5, -158, 5.5, 2.8, 0.22);
const envNight = makeEnv(0x030508, 0x0f141c, 0x050608);
scene.environment = envNight;
scene.environmentIntensity = 0.22;
const valleyUniforms=atmosphereUniforms();
const panorama = sky(scene,valleyUniforms);
const hemi = new T.HemisphereLight(0x9bb8d6, 0x2f3628),
  sun = new T.DirectionalLight(0xfff0d4);
sun.position.set(-25, 32, -14);
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 115;
sun.shadow.camera.left = -36;
sun.shadow.camera.right = 36;
sun.shadow.camera.top = 36;
sun.shadow.camera.bottom = -36;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.032;
scene.add(hemi, sun, sun.target);
const dayFog = new T.Color(0x6e8599),
  goldFog = new T.Color(0xa67460),
  mistFog = new T.Color(0xb8c0c4),
  amberSun = new T.Color(0xff7830);
const fog = new T.FogExp2(0x122035, 0.012);
scene.fog = fog;
scene.background = fog.color;
const passNet = createPassNetwork(seed);
passNet.setEnabled(true);
const { point, angle, height, configure, setNetwork, truncateFrom } = route(seed);
setNetwork(passNet);
const track = road(scene, point),
  env = await world(scene, point),
  junctions = createJunctionRenderer(scene, point, angle, passNet),
  dash = await cockpit(rig, scene, renderer, camera),
  rain = glass(camera, rig);
const lamps = lighting(scene, rig, point),
  arms = await driver(rig),
  cabin = await interior(rig),
  charm = createCharm(rig),
  wipers3D = createWipers3D(rig),
  windshield3D = createWindshield3D(rig),
  optics = createOptics(renderer, scene, camera);
optimizeCabin(rig,camera);
const valleyAtmosphere=exteriorTransport(scene,rig,valleyUniforms);
let fogLights = false,
  weatherReady = false,
  smoothLight = 0,
  smoothDusk = 0,
  smoothMist = 0,
  smoothWater = 0,
  headlightsOn = url.get("lights") !== "off",
  signal = 0,
  cycle = 0,
  flashing = false,
  turned = false;
await phase(3,'Машины, окружение и сохранённая поездка');
const oncoming = await traffic(scene, point, angle, () => {
    if (!paused) sound?.passBy(car.v * 3.6);
  }),
  ghost = await replay(scene, "ghost" + seed, point, angle);
let sound: Sound | undefined,
  car = new Vehicle(),
  mode = "",
  paused = true,
  time = 0,
  lastSave = 0,
  tip = 0,
  wet = weather === 0 ? 1 : 0;
if (url.get("qa") === "1")
  Object.defineProperties(window, {
    qaCar: { get: () => car },
    qaScene: { value: scene },
    qaAngle: { value: angle },
    qaAudioPath: {get:()=>sound?.acousticEngine??"not started"},
    qaTelemetry: {
      get: () => ({
        time,
        paused,
        textures: renderer.info.memory.textures,
        geometries: renderer.info.memory.geometries,
        displayStats,gpuTimeMs:gpuTimer.ms,frameTotals:passTotals,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      }),
    },
  });
const key = "drive" + seed;
// Clear any persisted drive saves on every load so reload always starts fresh.
void idbKeys()
  .then((all) => Promise.all(all.filter((k) => typeof k === "string" && k.startsWith("drive")).map((k) => del(k))))
  .catch(() => {});
let event=race(mode,seed,weather)
let resetGeometry=configure(event.seed,event.profile),resetTraffic=true
let bestKey="drive"+raceId(event)
ghost.select("ghost"+raceId(event))
let headX=0,headY=0,headZ=0;
function currentWeather(){return timed(mode)||resultTime?event.weather:weather}
function brief(){
 const daily=race("daily",seed,weather)
 $("dayId").textContent=daily.date+" JST"
 $("brief").textContent=tr("daily")+" / "+tr(daily.profile==="up"?"up":"down")+" · "+tr((["rain","night"] as const)[daily.weather===1?1:0])+" · "+daily.seed+"\n"+tr("rule")
}
$("races").onclick=()=>{brief();$("menu").hidden=true;$("events").hidden=false}
let resultTime=0
let tripId = crypto.randomUUID?.() ?? String(Date.now()),
  start = 0;
function logTrip(finished = false) {
  if (mode)
    record({
      id: tripId,
      mode,
      pilot: localStorage.togePlayer || undefined,
      eventId:raceId(event),seed:event.seed,
      meters: Math.min(timed(mode) ? 2000 : Infinity, car.s - start),
      seconds: time,
      hits: car.hits,
      weather:currentWeather(),
      finished,
    });
}
const deck = new Radio(() => {
  deck.sync(paused, radio, !$("stereo").hidden, sound?.isMediaAttached ?? false);
  $("radio").textContent = deck.source + "   /   " + (radio && !deck.pausedByUser ? "ON" : "OFF");
  renderPlaylist();
});
let startingAudio=false,audioDenied=false;
function audioWarning(){const s=$('audioStatus');s.hidden=false;s.textContent=tr('audioUnavailable');}
function ensureSound() {
  if(sound){sound.resume();return}
  if(startingAudio||audioDenied)return;
  let ctx:AudioContext;
  try{ctx=new AudioContext();void ctx.resume().catch(()=>{});}
  catch{audioDenied=true;audioWarning();return}
  startingAudio=true;
  // Request device access in the originating gesture. Build the mixing graph only
  // after the browser can paint the driving HUD, never in the menu click handler.
  requestAnimationFrame(()=>setTimeout(()=>{try{const next=Sound.fromContext(ctx);sound=next;syncAudioPrefs();next.resume();$('audioStatus').hidden=true}
    catch{sound=undefined;audioDenied=true;void ctx.close().catch(()=>{});audioWarning()}
    finally{startingAudio=false}},0));
}
const bounded=(v:unknown,lo:number,hi:number,fallback:number)=>Number.isFinite(Number(v))?Math.min(hi,Math.max(lo,Number(v))):fallback;
const audioPrefs=readOptions(localStorage.togeAudio);
let eqPreset: EQPreset | "custom" = audioPrefs.preset || "flat";
let eqBands: number[] = Array.isArray(audioPrefs.eq) && audioPrefs.eq.length === 5
  ? audioPrefs.eq.map((v:unknown)=>bounded(v,-10,10,0))
  : [...EQ_PRESETS.flat];
let subLevel = bounded(audioPrefs.sub??.35,0,1,.35);
let balLevel = bounded(audioPrefs.balance??0,-1,1,0);
let fadeLevel=bounded(audioPrefs.fader??-.18,-1,1,-.18);let eqMemory:number[]=Array.isArray(audioPrefs.memory)&&audioPrefs.memory.length===5?audioPrefs.memory.slice():[...EQ_PRESETS.flat];
const mixerState = {
  engine: bounded(audioPrefs.engine??0.85,0,1,0.85),
  exhaust: bounded(audioPrefs.exhaust??0.85,0,1,0.85),
  tires: bounded(audioPrefs.tires??0.8,0,1,0.8),
  rain: bounded(audioPrefs.rain??0.85,0,1,0.85),
  ambience: bounded(audioPrefs.ambience??0.8,0,1,0.8),
  music: bounded(audioPrefs.music??0.9,0,1,0.9),
};
function syncAudioPrefs() {
  try{localStorage.togeAudio = JSON.stringify({
    preset: eqPreset,
    eq: eqBands,
    sub: subLevel,
    balance: balLevel,fader:fadeLevel,memory:eqMemory,
    ...mixerState,
  })}catch{}
  if (sound) {
    sound.applyEQ(eqBands, subLevel, balLevel,fadeLevel);
    Object.assign(sound.mixer, mixerState);
  }
  document.querySelectorAll<HTMLInputElement>("[data-band]").forEach((el) => {
    el.value = String(eqBands[+el.dataset.band!]);
  });
  document.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((el) => {
    el.classList.toggle("active", el.dataset.preset === eqPreset);
  });
}
function renderPlaylist() {
  const box = $("playlistChips");
  box.replaceChildren();
  const names = [
    ...Sound.stations.map((n, i) => `FM ${i + 1}: ${n}`),
    ...deck.playlistNames.map((n, i) => `CD ${String(i + 1).padStart(2, "0")}: ${n}`),
  ];
  names.forEach((label, idx) => {
    const b = document.createElement("button");
    b.textContent = label;
    if (deck.station === idx) b.className = "active";
    b.onclick = () => {
      ensureSound();
      radio = true;
      deck.select(idx);
      settings();
    };
    if(idx<3)box.append(b);
    else {const item=document.createElement("span");item.className="cdItem";const remove=document.createElement("button");remove.className="cdEject";remove.textContent="×";remove.title=tr("removeTrack")+": "+label;remove.setAttribute("aria-label",remove.title);remove.onclick=()=>{void deck.remove(idx-3)};item.append(b,remove);box.append(item)}
  });
}
function fmtTime(sec: number) {
  if (!isFinite(sec) || sec <= 0) return "0:00";
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
await deck.restore();
$("volume").value = String(deck.volume * 100);
$("volume").oninput = () => {
  ensureSound();
  deck.volume = +$("volume").value / 100;
  deck.sync(paused, radio, !$("stereo").hidden, sound?.isMediaAttached ?? false);
};
$("sub").value = String(subLevel * 100);
$("sub").oninput = () => { subLevel = +$("sub").value / 100; syncAudioPrefs(); };
$("balance").value = String(balLevel * 100);
$("balance").oninput = () => { balLevel = +$("balance").value / 100; syncAudioPrefs(); };
$("fader").value=String(fadeLevel*100);$("fader").oninput=()=>{fadeLevel=+$("fader").value/100;syncAudioPrefs()};
$("eqStore").onclick=()=>{eqMemory=[...eqBands];syncAudioPrefs();$("eqFeedback").textContent=tr("memorySaved")};
$("eqRecall").onclick=()=>{eqBands=[...eqMemory];eqPreset="custom";syncAudioPrefs();$("eqFeedback").textContent=tr("memoryRecall")};
for (const [id, ch] of [
  ["mixEngine", "engine"],
  ["mixExhaust", "exhaust"],
  ["mixTires", "tires"],
  ["mixRain", "rain"],
  ["mixAmbience", "ambience"],
  ["mixMusic", "music"],
] as const) {
  $(id).value = String(mixerState[ch] * 100);
  $(id).oninput = () => {
    mixerState[ch] = +$(id).value / 100;
    syncAudioPrefs();
  };
}
document.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach((btn) => {
  btn.onclick = () => {
    eqPreset = btn.dataset.preset as EQPreset;
    eqBands = [...EQ_PRESETS[eqPreset]];
    syncAudioPrefs();
  };
});
document.querySelectorAll<HTMLInputElement>("[data-band]").forEach((el) => {
  el.oninput = () => {
    eqBands[+el.dataset.band!] = +el.value;
    eqPreset = "custom";
    syncAudioPrefs();
  };
});
$("seekBar").oninput = () => deck.seek(+$("seekBar").value / 1000);
$("playPause").onclick = () => {
  ensureSound();
  if (!radio) {
    radio = true;
    deck.pausedByUser = false;
    settings();
  } else {
    deck.togglePause();
  }
};
syncAudioPrefs();
renderPlaylist();
let captureNative=false,captureActive=false;
const cg=renderer.getContext(),ce=cg.getExtension('WEBGL_debug_renderer_info');
const softwareCapture=ce?/swiftshader|llvmpipe|software raster|softpipe/i.test(String(cg.getParameter(ce.UNMASKED_RENDERER_WEBGL))):false;
const recorder = createRecorder(
  $("game") as unknown as HTMLCanvasElement,
  () => {
    ensureSound();
    return sound?.recordStream??null;
  },
  (st) => {
    const b = $("btnRec");
    if(captureActive!==st.recording){captureActive=st.recording;const f=rollingFrames.read();
      captureNative=st.recording&&canCaptureNative(softwareCapture,f.n,f.p50,f.p95);resizeBuffers();}
    b.setAttribute("aria-pressed",String(st.recording));b.title=tr(st.failed?"recError":st.recording?(captureNative?"recStop":"recScreen"):"recStart");
    if(st.failed){$("tips").textContent=tr("recError");}
    b.classList.toggle("on", st.recording);
    b.textContent = st.recording ? `● ${fmtTime(st.elapsed)}` : "●";
  },
);
$("btnRec").hidden = !recorder.supported;
$("btnRec").onclick = () => recorder.toggle();
$("btnRec").title=tr("recStart");
$("next").onclick = () => { ensureSound(); radio = true; deck.next(1); };
$("previous").onclick = () => { ensureSound(); radio = true; deck.next(-1); };
$("import").onclick = () => { ensureSound(); $("files").click(); };
$("files").onchange = () => {
  const files = $("files").files;
  if (files?.length) {
    ensureSound();
    radio = true;
    void deck.load(files);
    settings();
  }
};
$("music").onclick = () => {
  ensureSound();
  $("menu").hidden = true;
  $("stereo").hidden = false;
  deck.sync(paused, radio, true, sound?.isMediaAttached ?? false);
};
$("history").onclick = () => {
  $("menu").hidden = true;
  $("log").hidden = false;
  $("trips").click();
};
$("trips").onclick = () => void journal($("rows"),false,event.seed,raceId(event));
$("ranking").onclick = () => void journal($("rows"),true,event.seed,raceId(event));
function closePanel() {
  for (const id of ["log", "stereo", "panel","controls","events"]) $(id).hidden = true;
  $("menu").hidden = false;
}
document
  .querySelectorAll<HTMLButtonElement>(".close")
  .forEach((b) => (b.onclick = closePanel));
function resizeBuffers(){
 const box=fitCapture(innerWidth,innerHeight);
 const w=captureNative?box.width:innerWidth,h=captureNative?box.height:innerHeight,pr=captureNative?1:+$("quality").value;
 renderer.setPixelRatio(pr);renderer.setSize(w,h,false);optics.resize(w,h,pr);
}
function settings() {
  $("download-csv").disabled=$("download-json").disabled=traceLog.count===0;
  resizeBuffers();
  camera.aspect = innerWidth / innerHeight;
  camera.fov = +$("fov").value;
  camera.updateProjectionMatrix();
  brief()
  $("weather").disabled=timed(mode)
  $("weather").textContent = [
    "23:47   /   "+tr("rain"),
    "23:47   /   "+tr("night"),
  ][currentWeather() === 1 ? 1 : 0];
  deck.sync(paused, radio, !$("stereo").hidden, sound?.isMediaAttached ?? false);
  $("radio").textContent = deck.source + "   /   " + (radio && !deck.pausedByUser ? "ON" : "OFF");
  $("btnMute").dataset.muted = radio && !deck.pausedByUser ? "0" : "1";
  try{localStorage.toge = JSON.stringify({
    weather,
    radio,
    hud,
    hands: $("hands").checked,
    optics: $("optics").checked,
    telemetryOn: $("telemetryOn").checked,
    mirrorsOn: $("mirrorsOn").checked,
    touchOn: $("touchOn").checked,
    fpsCap: +$("fpsCap").value,
    padDeadzone: $("padDeadzone").value,
    padCurve: $("padCurve").value,
    brightness: $("brightness").value,
    seat: $("seat").value,
    seatX: $("seatX").value,
    seatZ: $("seatZ").value,
    lookPitch: $("lookPitch").value,
    horizon: $("horizon").value,
    motion: $("motion").value,
    autoClutch: $("autoClutch").checked,
    touringAssist: $("assist").checked,
    steering: $("steering").value,
    fov: $("fov").value,
    quality: $("quality").value,
    seed,
  })}catch{}
}
onresize = settings;
settings();
$("weather").onclick = () => {
  if(resultTime){resultTime=0;refreshResult()}
  weather = (weather + 1) % 2;
  wiper = weather === 0 ? 1 : 0;
  manualWiper = false;

  settings();
};
$("radio").onclick = () => {
  ensureSound();
  radio = !radio;
  if (radio) deck.pausedByUser = false;
  settings();
};
$("quality").onchange = $("fov").oninput = settings;
$("full").onclick = $("btnFullHud").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("btnMute").onclick = () => {
  ensureSound();
  radio = !radio;
  if (radio) deck.pausedByUser = false;
  settings();
};
$("btnStats").onclick = () => {
  $("telemetryOn").checked = !$("telemetryOn").checked;
  settings();
};
$("btnPause").onclick = () => {
  if (!paused) menu();
};
$("options").onclick = () => {
  $("menu").hidden = true;
  $("panel").hidden = false;
};
$("back").onclick = () => {
  if (+$("seed").value !== seed) {
    location.search =
      "?seed=" + Math.max(1, Math.min(999999, Math.round(+$("seed").value)));
    return;
  }
  $("menu").hidden = false;
  $("panel").hidden = true;
};
function persist() {
  // Drive saves are disabled so reloading always starts clean without IndexedDB stalls.
  lastSave = performance.now();
}
function refreshResult(){
 const record=$('record')
 record.dataset.finished=resultTime?"1":"0"
 record.textContent=(resultTime?tr(event.type)+"   "+tr("finish")+" "+resultTime.toFixed(2)+" "+tr("sec")+"   /   "+grade(resultTime,car.hits)+"   /   ":"")+
 (localStorage[bestKey]?tr("best")+"   "+localStorage[bestKey]+" "+tr("sec"):"")
}
function menu() {
  paused = true;
  settings();deck.sync(true, radio);
  logTrip();
  main.hidden = false;
  $("resume").hidden = !mode;
  refreshResult();
  document
    .querySelector<HTMLButtonElement>("nav button:not([hidden])")
    ?.focus();
  $("tips").style.opacity = "0";
  persist();
}
menu();
let firstTipShown = !!localStorage.tipsSeen;
function go() {
  paused=false;main.hidden=true;acc=0;prev=performance.now();
  ensureSound();setTimeout(()=>sound?.playBuckle(),260);try{deck.sync(false,radio,false,sound?.isMediaAttached??false)}catch{audioWarning()}
  if (!firstTipShown) {
    firstTipShown = true;
    try{localStorage.tipsSeen = "1"}catch{}
    tip = performance.now() + 4500;
  } else tip = 0;
}
$("resume").onclick = go;
document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach(
  (b) =>
    (b.onclick = async () => {
      if(routeBusy)return;const departed=car.s;
      resultTime=0;ghost.reset();
      splitUntil = 0;
      high = false;
      signal = 0;
      fogLights = false;
      turned = false;
      closePanel()
      mode = b.dataset.mode!;
      event=race(mode,seed,weather)
      const openPass = !timed(mode);
      if (openPass) {
        passNet.reset(event.seed, "miyagawa");
        passNet.setEnabled(true);
        setNetwork(passNet);
      } else {
        passNet.setEnabled(false);
        setNetwork(null);
        junctions.clear();
      }
      const profileChanged=configure(event.seed,event.profile)||true;resetGeometry=profileChanged||resetGeometry
      resetTraffic=true
      bestKey="drive"+raceId(event)
      ghost.select("ghost"+raceId(event))
      acc=0;prev=performance.now()
      settings()
      manualWiper = false;
      wet = +(currentWeather() === 0);
      car = new Vehicle();
      time = timed(mode) ? -3 : 0;
      if (!timed(mode))
        car.s = Math.max(0, Math.min(10000, Number(url.get("s")) || 0));
      tripId = crypto.randomUUID?.() ?? String(Date.now());
      start = car.s;
      if(profileChanged||Math.abs(departed-car.s)>192){
       routeBusy=true;boot.again();ensureSound();
       try{await phase(4,'Готовим выбранный маршрут');if(profileChanged){track.clear();env.resetForest();}
        await track.prepare(car.s,timed(mode)?10:7,async(i,n)=>{boot.detail('Участки нового старта: '+i+' / '+n);await boot.gate();await turn()});
        const sky=climate(currentWeather(),time,event.seed,mode==='endless');await env.prepForest(car.s,sky.night,timed(mode)?9:6,async(i,n)=>{boot.detail('Склоны выбранного маршрута: '+i+' / '+n);await boot.gate();await turn()});env(car.s,sky.night,true,sky.rain);track(car.s,wet,false);resetGeometry=false;
        await phase(6,'Проверяем шейдеры выбранного маршрута');await compileVariants(scene,camera,renderer);await phase(7,'Маршрут готов');boot.finish();
       }catch(e){boot.fail(e instanceof Error?e.message:'Не удалось подготовить маршрут.');return;}finally{routeBusy=false}
      }
      go();
    }),
);
const keys = new Set<string>();
onkeydown = (e) => {
  if(!document.body.dataset.ready||routeBusy)return;
  if (rebindAction) {
    e.preventDefault();
    if (e.code !== "Escape") {
      const problem=bindProblem(binds,rebindAction,e.code);if(problem){$("keyNotice").textContent=tr(problem);return}
      binds[rebindAction] = e.code;
      saveBinds(binds);
    }
    rebindAction = null;$("keyNotice").textContent="";
    renderKeys();
    return;
  }
  if (e.target instanceof HTMLInputElement && e.target.type === "text") return;
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "Escape") {
    if (paused && $("menu").hidden) {
      closePanel();
      return;
    }
    if (!paused) menu();
    else if (mode) go();
    return;
  }
  drivingCode(e.code);
};
let physicsMs=0,lostTime=0,directionNote="",directionUntil=0;
for(const ext of ["csv","json"] as const)$("download-"+ext).onclick=()=>{
  if(!traceLog.count)return;
  const link=document.createElement("a");
  link.href=URL.createObjectURL(traceLog.export(ext,event.seed));
  link.download="toge-telemetry."+ext;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
};
function toggleDirection(){
  if(paused)return;
  const result=car.chooseDirection();
  directionNote=tr(result==="moving"?"directionStop":result==="busy"?"directionBusy":result==="R"?"directionR":"directionD");
  directionUntil=performance.now()+3200;
}
{
  // Secondary fingers produce no click, so touch reacts to pointerdown directly.
  const button=document.querySelector<HTMLButtonElement>("#directionButton")!;
  let touched=-Infinity;
  button.addEventListener("pointerdown",e=>{
    if(e.pointerType==="mouse")return;
    e.preventDefault();touched=e.timeStamp;toggleDirection();
  });
  button.addEventListener("click",e=>{
    if(e.detail>0&&e.timeStamp-touched<1500)return;
    toggleDirection();button.blur();
  });
}
function drawDirection(now:number){
  const touch=$("touchOn").checked,reverse=car.gear===0,forward=car.auto?"D":"1";
  $("directionPod").hidden=paused||(!touch&&!hud);
  const label=(reverse?"R ⇄ "+forward:forward+" ⇄ R")+(touch?"":"  ["+prettyKey(binds.direction)+"]");
  const button=$("directionButton");
  if(button.textContent!==label)button.textContent=label;
  button.title=tr("direction");
  button.classList.toggle("reverse",reverse);
  const note=now<directionUntil?directionNote:"";
  if($("directionHelp").textContent!==note)$("directionHelp").textContent=note;
}
function drivingCode(code:string){
  if (paused) return;
  ensureSound();
  if (code === binds.engine && !timed(mode)) car.toggleEngine();
  if (code === binds.hud) {
    hud = !hud;
    settings();
  }
  if (code === binds.turnL || code === binds.hazards || code === binds.turnR) {
    const direction = code === binds.turnL ? -1 : code === binds.turnR ? 1 : 2;
    signal = signal === direction ? 0 : direction;
    cycle = 0;
    turned = false;
    flashing = false;
  }
  if (code === binds.lowBeam) headlightsOn = !headlightsOn;
  if (code === binds.fog) fogLights = !fogLights;
  if (code === binds.lights) high = !high;
  if (code === binds.wipers) {
    manualWiper = true;
    wiper = (wiper + 1) % 3;
  }
  if (code === binds.previousSong || code === binds.nextSong) {
    radio = true;
    deck.next(code === binds.nextSong ? 1 : -1);
  }
  if (code === binds.radio) $("radio").click();
  if (code === binds.gearbox) car.auto = !car.auto;
  if (code === binds.direction) toggleDirection();
  if (code === binds.neutral) car.selectNeutral();
  if (code === binds.shiftUp) car.shift(1);
  if (code === binds.shiftDown) car.shift(-1);
}
onkeyup = (e) => keys.delete(e.code);
onblur = () => {
  keys.clear();Object.keys(touchState).forEach(k=>touchState[k]=false);
  if (!paused) menu();
};
onpagehide = persist;
let pitch = 0,
  aim = 0,
  look = 0,
  target = 0;
onmousemove = (e) => {
  aim =
    !paused && e.buttons
      ? T.MathUtils.clamp((0.5 - e.clientY / innerHeight) * 2, -1, 1)
      : 0;
  target =
    !paused && e.buttons
      ? T.MathUtils.clamp((e.clientX / innerWidth - 0.5) * 2, -1, 1)
      : 0;
};
onmouseup = () => {
  target = aim = 0;
};
let prev = performance.now(),
  acc = 0;
let split = "",
  splitUntil = 0,
  driftDist = 0,
  pendingForkSide: BranchSide | null = null,
  forkHold = 0,
  lastNavDraw = 0,
  fpsFrames = 0,
  fpsClock = performance.now(),
  fpsVal = 0,
  worstMs = 0;
let warming=true,routeBusy=false;
function frame(now: number) {
  if(routeBusy&&!warming){requestAnimationFrame(frame);return;}
  const cap = +$("fpsCap").value || 0;
  if (cap > 0 && now - prev < 1000 / cap - 1.5) {
    if(!warming)requestAnimationFrame(frame);
    return;
  }
  const frameMs = Math.max(0.1, now - prev);if(!paused)rollingFrames.add(frameMs);
  let dt = Math.min(0.15, frameMs / 1000);
  prev = now;
  fpsFrames++;
  if (frameMs > worstMs && !paused) worstMs = frameMs;
  if (now - fpsClock >= 500) {
    fpsVal = (fpsFrames * 1000) / (now - fpsClock);if(!paused)displayStats=rollingFrames.read();
    fpsFrames = 0;
    fpsClock = now;
    if (!$("stereo").hidden) {
      const p = deck.progress();
      $("seekCur").textContent = fmtTime(p.cur);
      $("seekDur").textContent = fmtTime(p.dur);
      ($("seekBar") as HTMLInputElement).disabled = !deck.isExternal || p.dur <= 0;
      if (p.dur > 0) $("seekBar").value = String(Math.round((p.cur / p.dur) * 1000));
    }
    if ($("telemetryOn").checked && !paused) {
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      const mb = mem ? (mem.usedJSHeapSize / 1048576).toFixed(1) + " MB" : "n/a";
      $("telemetry").textContent =
        `FPS   ${fpsVal.toFixed(1)}\n` +
        `FRAME ${frameMs.toFixed(1)} ms  (peak ${worstMs.toFixed(1)} ms)\n` +
        `P50/P95/P99 ${displayStats.p50.toFixed(1)} / ${displayStats.p95.toFixed(1)} / ${displayStats.p99.toFixed(1)} ms\nGPU ${gpuTimer.ms===null?"n/a":gpuTimer.ms.toFixed(1)+" ms"}\nALL PASSES  ${passTotals.calls} calls / ${(passTotals.triangles / 1000).toFixed(0)}k tris\n` +
        `HEAP  ${mb}`;
      worstMs *= 0.85;
    }
  }
  const targetClimate = climate(currentWeather(), time, event.seed, mode === "endless");
  const clock = targetClimate.clock, night = targetClimate.night;
  const blend = weatherReady ? Math.min(1, dt * 1.4) : 1;
  weatherReady = true;
  smoothLight += (targetClimate.light - smoothLight) * blend;
  smoothDusk += (targetClimate.dusk - smoothDusk) * blend;
  smoothMist += (targetClimate.mist - smoothMist) * blend;
  smoothWater += (targetClimate.rain - smoothWater) * blend;
  const light = smoothLight, dusk = smoothDusk, mist = smoothMist, water = smoothWater;
  if (!manualWiper) wiper = water > 0.04 ? 1 : 0;
  wet = T.MathUtils.damp(wet, water, water > wet ? 0.25 : 0.045, dt);
  const steering = +$("steering").value / 100;
  const dz = (+$("padDeadzone").value || 0) / 100;
  const curve = (+$("padCurve").value || 120) / 100;
  const pad=updatePad();const map=liveMap;
  const padSteer=axisShape(readPad(pad,"steer",map.steer),dz,curve);
  const gas = Math.max(
      +(isActionDown(keys, binds, "gas") || !!touchState.gas),
      readPad(pad,"gas",map.gas),
    ),
    brake = Math.max(
      +(isActionDown(keys, binds, "brake") || !!touchState.brake),
      readPad(pad,"brake",map.brake),
    ),
    hb = isActionDown(keys, binds, "handbrake") || !!touchState.handbrake || readPad(pad,"handbrake",map.handbrake)>.45,
    right =
      padSteer !== 0
        ? padSteer
        : +(isActionDown(keys, binds, "right") || !!touchState.right) -
          +(isActionDown(keys, binds, "left") || !!touchState.left);
  $("touchPad").hidden = paused || !$("touchOn").checked;
  if (!paused) {
    const physicsStart=performance.now();
    lostTime+=Math.max(0,frameMs/1000-dt);
    acc += dt;
    while (acc >= 1 / 120) {
      time += 1 / 120;
      acc -= 1 / 120;
      let s = car.s;
      car.autoClutch=car.auto||$("autoClutch").checked;
      car.clutchPedal=+isActionDown(keys,binds,"clutch");
      const manual=right*(car.rail?1:steering);
      const control=car.gear>0&&$("assist").checked&&!hb&&padSteer===0
        ?assist(car,angle,wet,manual,gas,brake,!timed(mode)&&car.auto)
        :{right:manual,gas,brake};
      if (time >= 0)
        car.step(
          1 / 120,
          control.gas,
          control.brake,
          control.right,
          hb,
          wet,
          angle(s + 0.5) - angle(s - 0.5),
          height(s + 0.5) - height(s - 0.5),
        );
      if (timed(mode) && Math.floor(car.s / 500) > Math.floor(s / 500)) {
        split =
          Math.floor(car.s / 500) * 500 + " M   /   " + time.toFixed(2) + " S";
        splitUntil = now + 4000;
      }
      if (timed(mode)) ghost.sample(time, car.s, car.x, car.yaw);
      if (timed(mode) && car.s >= 2000) {
        if (time < +(localStorage[bestKey] || Infinity)) ghost.finish();
        ghost.reset();
        splitUntil = 0;
        localStorage[bestKey] = Math.min(
          time,
          +(localStorage[bestKey] || Infinity),
        ).toFixed(2);
        logTrip(true);
        resultTime=time;mode = "";
        void del(key).catch(() => {});
        menu();
        refreshResult();
        break;
      }
    }
    physicsMs=performance.now()-physicsStart;
    if($("telemetryOn").checked)traceLog.sample(car,time,Math.max(.1,frameMs),physicsMs,lostTime,right,wet);
    if (now - lastSave > 3000) {
      persist();
      logTrip();
    }
    $("tips").style.opacity = now < tip ? "1" : "0";
  }
  let { s, x, v } = car;
  if (oncoming(s,x,paused||time<0?0:dt,night,resetTraffic)) {
    car.v *= 0.18;
    car.hits++;
    car.impact = 1;
  }
  resetTraffic=false;track(s,wet,resetGeometry);
  env(s,night,resetGeometry,water);
  junctions.update(s, night, resetGeometry);
  rig.position.copy(point(s, x + 0.31));
  const motion = +$("motion").value / 100;
  const hLock = +$("horizon").value / 100;
  // Eye inertia is relative to the moving cockpit, not a permanent roll filter on the world.
  // Compression and braking have distinct directions. All displacement is cm-scale;
  // at Motion=0 the eye stays fixed and user seat/yaw/pitch controls remain authoritative.
  const heave=car.wheels.reduce((sum,w)=>sum+w.travel,0)*.25;
  headX=T.MathUtils.damp(headX,T.MathUtils.clamp(-car.ay*.0017,-.024,.024)*motion,6.2,dt);
  headY=T.MathUtils.damp(headY,(-heave*.30+car.impact*.006)*motion,8.0,dt);
  headZ=T.MathUtils.damp(headZ,T.MathUtils.clamp(car.ax*.0026,-.029,.019)*motion,6.8,dt);
  camera.position.set(
    (+$("seatX").value / 100) + headX,
    (+$("seat").value / 100) - .025 + headY,
    (+$("seatZ").value / 100) + .055 + headZ,
  );
  // Subtle dynamic speed FOV (+0..+6.5 deg) for natural sense of speed.
  const baseFov = +$("fov").value;
  const speedFov = baseFov + Math.min(6.5, (Math.abs(v) * 3.6) / 160 * 6.5) * (0.4 + 0.6 * motion);
  if (Math.abs(camera.fov - speedFov) > 0.04) {
    camera.fov = T.MathUtils.damp(camera.fov, speedFov, 4, dt);
    camera.updateProjectionMatrix();
  }
  rig.position.y += 1.19 + motion * 0.003 * Math.sin(s * 2.2);
  const roadPitch = Math.atan(height(s + 0.5) - height(s - 0.5));
  rig.rotation.set(
    roadPitch * (1 - hLock * 0.55) +
      motion * (car.pitch * 0.55 - car.impact * 0.026),
    -angle(s) - car.yaw,
    motion * car.roll * 0.5 * (1 - hLock * 0.45),
    "YXZ",
  );
  look = T.MathUtils.damp(look, paused ? 0 : target, 6, dt);
  pitch = T.MathUtils.damp(pitch, paused ? 0 : aim, 6, dt);
  camera.rotation.set(
    -0.183 + (+$("lookPitch").value * Math.PI) / 180 + pitch * (pitch < 0 ? 0.89 : 0.34),
    look * -1.58,
    0,
    "YXZ",
  );
  fog.color
    .set(0x040609)
    .lerp(dayFog, light)
    .lerp(goldFog, 0.58 * dusk)
    .lerp(mistFog, mist);
  // Natural mountain visibility: crisp layered ridges in clear daylight, dense atmospheric depth in rain/mist/night.
  fog.density = 0.0028 + 0.0042 * (1 - light) + 0.0038 * water + 0.021 * mist;
  const roof=cover(s),tunnel=roof==="bore",sheltered=roof!=="sky";
  const modS = ((s % 640) + 640) % 640;
  const tunnelMix =
    T.MathUtils.smoothstep(modS, 434, 456) *
    (1 - T.MathUtils.smoothstep(modS, 568, 590));
  const targetEnv = light > 0.55 ? envDay : dusk > 0.35 ? envDusk : envNight;
  if (scene.environment !== targetEnv) scene.environment = targetEnv;
  const q = +$("quality").value;
  // Never toggle sun.castShadow mid-drive: changing it recompiles every WebGL shader
  // in the scene (~5-8 s freeze at tunnel portals). Toggle shadowMap.autoUpdate instead.
  const wantShadow = q >= 0.85;
  if (sun.castShadow !== wantShadow) sun.castShadow = wantShadow;
  const activeShadows = wantShadow && tunnelMix < 0.7 && light > 0.25;
  renderer.shadowMap.autoUpdate = activeShadows;
  if (activeShadows) {
    sun.position.set(rig.position.x - 22, rig.position.y + 34, rig.position.z - 16);
    sun.target.position.copy(rig.position);
  }
  scene.environmentIntensity = q < 0.8 ? 0.14 : T.MathUtils.lerp(0.20 + 0.12 * light, 0.16, tunnelMix);
  renderer.toneMappingExposure = T.MathUtils.lerp(0.95 + 0.01 * light - 0.04 * mist, 1.08, tunnelMix);
  const openSun = (0.035 + 2.65 * light) * (1 - 0.74 * mist) * (1 - 0.42 * water);
  sun.intensity = T.MathUtils.lerp(openSun, 0.02, tunnelMix);
  hemi.intensity = T.MathUtils.lerp(0.14 + 0.28 * light, 0.30, tunnelMix);
  sun.color.set(0xffefd7).lerp(amberSun, dusk);
  if (!paused) {
    if (Math.abs(signal) === 1) {
      if (signal * car.steer > 0.45) turned = true;
      if (turned && signal * car.steer < 0.06) signal = 0;
    }
    const blink = signal !== 0 && cycle < 0.38;
    if (blink !== flashing) sound?.indicator(blink);
    flashing = blink;
    cycle = (cycle + dt) % 0.76;
  }
  const volOn = +$("quality").value >= 0.95;
  const lampState = lamps(
    s,
    tunnel ? 0.62 : Math.max(mist, 1 - light),
    high,
    fogLights,
    resetGeometry,
    Math.max(mist, water * 0.7, tunnel ? 0.4 : 0),
    volOn,
    headlightsOn,
    q>=.85,
    water,
  );
  valleyAtmosphere(s,light,water,tunnel,resetGeometry);
  resetGeometry = false;
  const hand = hb && !paused;
  drawDirection(now);
  cabin(dt, Math.max(0,car.displayedGear), car.shiftTime, hand);
  arms(car.steer, $("hands").checked, car.shiftTime, hand, gas, brake,paused?0:dt);
  charm(paused ? 0 : dt, car.ay, car.ax, car.impact, car.steer);
  panorama(rig.position, light, dusk, mist);
  renderer.info.reset();gpuTimer.begin($("telemetryOn").checked||url.get("qa")==="1");
  dash(
    v * 3.6,
    car.rpm,
    car.displayedGear,
    car.steer,
    night,
    radio,
    clock,
    deck.source,
    deck.title,
    car.fuel,
    car.temp,
    +$("brightness").value / 100,
    high,
    fogLights,
    flashing ? signal : 0,
    $("mirrorsOn").checked,
    car.engine?car.boost*.76-(1-car.throttle)*.45:0,
  );
  const peakSlip = car.wheels.reduce((m, w) => Math.max(m, Math.abs(w.slipAngle)), 0);
  const wiperState = wipers3D(paused ? 0 : dt, wiper);
  sound?.update(
    car.rpm,
    v * 3.6,
    gas,
    water,
    deck.update(sound, radio),
    paused,
    car.impact,
    !!car.rail,
    night,
    sheltered,
    !$("stereo").hidden,
    radio && !deck.pausedByUser,
    car.boost,
    peakSlip,
    car.gear,
    {distance:s,offset:x,brake:car.brakeLine,lever:car.rearLever,sweep:wiperState.sweep,wheelSpeed:car.wheels.map(w=>w.velocity),slipRatio:car.wheels.map(w=>w.slipRatio),throttle:car.throttle},
    car,
  );
  // Keep opening menu view moody & legible instead of cluttered with frozen storm streaks while parked.
  const glassRain = paused ? water * 0.35 : water;
  windshield3D(
    paused ? 0 : dt,
    glassRain,
    v * 3.6,
    car.steer,
    night,
    lampState.level,
    lampState.color,
    +$("brightness").value / 100,
    wiperState,
    sheltered,
    lampState.position,
  );
  rain(paused?0:dt,paused?0:water,wiperState.moving?wiperState.strokes:[],v*3.6,car.steer,sheltered,lampState.localPower,lampState.fixtureColor,night,lampState.position);
  track.reflect(renderer,camera,rig,q>=.85?wet:0);
  visibleInstances(scene,camera,true,()=>optics.render(
    $("optics").checked && +$("quality").value >= 0.8,
    now / 1000,
    night,
    Math.abs(v) * 3.6,
  ));
  gpuTimer.end();passTotals.calls=renderer.info.render.calls;passTotals.triangles=renderer.info.render.triangles;
  recorder.frame();
  const showHud = hud && !paused;
  $("hud").hidden = !showHud;
  $("topActions").hidden = !showHud;
  $("gaugeCluster").hidden = !showHud;
  $("telemetry").hidden = paused || !$("telemetryOn").checked;
  $("tips").hidden = !hud;
  if (showHud) {
    const kmh = Math.round(Math.abs(v) * 3.6);
    $("hudSpeed").textContent = String(kmh);
    const gearEl = $("hudGear");
    gearEl.textContent = car.displayedGear < 0 ? "N" : car.displayedGear === 0 ? "R" : String(car.displayedGear);
    gearEl.className = car.gear === 0 ? "rev" : car.rpm > 6800 ? "red" : "";

    // Upcoming curve pacenote predictor sampling curvature ahead (24..112 m)
    let bestD = 0, bestK = 0;
    for (let d = 24; d <= 112; d += 8) {
      const k = angle(s + d + 6) - angle(s + d - 6);
      if (Math.abs(k) > Math.abs(bestK)) {
        bestK = k;
        bestD = d;
      }
    }
    const pace = $("pacenote");
    if (Math.abs(bestK) > 0.085) {
      const sharp = Math.abs(bestK) > 0.28;
      const warn = Math.abs(bestK) > 0.16;
      const safeKmh = Math.max(35, Math.min(130, Math.round((28 / Math.sqrt(Math.abs(bestK))) / 5) * 5));
      $("paceArrow").textContent = bestK > 0 ? (sharp ? "↱" : "↗") : (sharp ? "↰" : "↖");
      $("paceDist").textContent = bestD + " " + tr("m");
      $("paceSpd").textContent = "≈ " + safeKmh + " " + tr("kmh");
      pace.className = sharp ? "sharp" : warn ? "warn" : "";
      pace.hidden = false;
    } else pace.hidden = true;

    // Open-pass branching fork detection, debounced steering/blinker selection & minimap update
    if (passNet.enabled) {
      passNet.update(s);
      const nextJ = passNet.nextJunction(s);
      const forkEl = $("forkHud");
      if (nextJ && nextJ.s - s <= 155 && nextJ.s - s >= -8) {
        const distFork = Math.max(0, Math.round(nextJ.s - s));
        const desired: BranchSide | null =
          signal < 0 ? "left" : signal > 0 ? "right" : car.x < -0.45 ? "left" : car.x > 0.45 ? "right" : null;
        if (desired && desired !== nextJ.chosen && nextJ.s - s > FORK_LOCK_DIST) {
          if (pendingForkSide !== desired) {
            pendingForkSide = desired;
            forkHold = 0;
          } else {
            forkHold += dt;
            if (forkHold >= 0.22) {
              const invS = passNet.previewBranch(s, desired);
              if (invS !== null) {
                truncateFrom(invS);
                track.invalidateFrom(invS);
                env.invalidateFrom(invS);
                junctions.update(s, night, true);
              }
              forkHold = 0;
            }
          }
        } else {
          pendingForkSide = null;
          forkHold = 0;
        }
        const lang = ($("language").value || "ru") as "ru" | "en" | "ja";
        const lNode = PASS_NODES[nextJ.left];
        const rNode = PASS_NODES[nextJ.right];
        const lLabel = lang === "ja" ? lNode.jp : lang === "en" ? lNode.en : lNode.ru;
        const rLabel = lang === "ja" ? rNode.jp : lang === "en" ? rNode.en : rNode.ru;
        $("forkLeft").textContent = "← " + lLabel;
        $("forkRight").textContent = rLabel + " →";
        $("forkLeft").className = nextJ.chosen === "left" ? "active" : "";
        $("forkRight").className = nextJ.chosen === "right" ? "active" : "";
        $("forkDist").textContent = distFork > 0 ? distFork + " " + tr("m") : "FORK";
        forkEl.hidden = false;
      } else {
        pendingForkSide = null;
        forkHold = 0;
        forkEl.hidden = true;
      }

      if (now - lastNavDraw > 65) {
        lastNavDraw = now;
        const mm = passNet.minimap(s);
        const navBox = $("navMap");
        if (mm) {
          navBox.hidden = false;
          const lang = ($("language").value || "ru") as "ru" | "en" | "ja";
          const curNode = PASS_NODES[mm.current];
          $("navDistrict").textContent = lang === "ja" ? curNode.jp : lang === "en" ? curNode.en : curNode.ru;
          const cvs = document.getElementById("navCanvas") as HTMLCanvasElement | null;
          const ctx = cvs?.getContext("2d");
          if (cvs && ctx) {
            const cw = cvs.width, ch = cvs.height;
            ctx.clearRect(0, 0, cw, ch);
            const nodeIds = Object.keys(PASS_NODES) as (keyof typeof PASS_NODES)[];
            ctx.lineWidth = 2;
            ctx.strokeStyle = "rgba(242, 239, 232, 0.22)";
            for (const id of nodeIds) {
              const a = PASS_NODES[id];
              for (const nb of [a.left, a.right]) {
                const b = PASS_NODES[nb];
                ctx.beginPath();
                ctx.moveTo(a.mapX * cw, a.mapY * ch);
                ctx.lineTo(b.mapX * cw, b.mapY * ch);
                ctx.stroke();
              }
            }
            const fromN = PASS_NODES[mm.next.from];
            const toN = PASS_NODES[mm.next.chosen === "left" ? mm.next.left : mm.next.right];
            ctx.strokeStyle = "#ff9642";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(fromN.mapX * cw, fromN.mapY * ch);
            ctx.lineTo(toN.mapX * cw, toN.mapY * ch);
            ctx.stroke();

            for (const id of nodeIds) {
              const n = PASS_NODES[id];
              const isCur = id === mm.current;
              const isTarget = id === toN.id;
              ctx.fillStyle = isCur ? "#ff9642" : isTarget ? "#f2efe8" : "rgba(150,161,173,0.7)";
              ctx.beginPath();
              ctx.arc(n.mapX * cw, n.mapY * ch, isCur ? 4.5 : 3.2, 0, Math.PI * 2);
              ctx.fill();
            }

            const px = (fromN.mapX + (toN.mapX - fromN.mapX) * mm.progress) * cw;
            const py = (fromN.mapY + (toN.mapY - fromN.mapY) * mm.progress) * ch;
            ctx.fillStyle = "#ffbe6b";
            ctx.beginPath();
            ctx.arc(px, py, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#0b0f16";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
      }
    } else {
      $("forkHud").hidden = true;
      $("navMap").hidden = true;
    }

    // Live drift angle & slide distance readout
    const slipRad = Math.abs(Math.atan2(car.lateral, Math.max(2, Math.abs(v))));
    const deg = Math.round((slipRad * 180) / Math.PI);
    if (kmh > 18 && deg >= 6) {
      driftDist += Math.abs(v) * dt;
      $("driftVal").textContent = `${deg}° · ${driftDist.toFixed(1)} ${tr("m")}`;
      $("driftBox").hidden = false;
    } else {
      driftDist = 0;
      $("driftBox").hidden = true;
    }
  } else {
    $("pacenote").hidden = true;
    $("forkHud").hidden = true;
    $("navMap").hidden = true;
    $("driftBox").hidden = true;
  }
  $("hud").textContent = paused
    ? ""
    : (s / 1000).toFixed(2) +
      " KM   " +
      (timed(mode)
        ? time < 0
          ? Math.ceil(-time)
          : time.toFixed(2) + " S"
        : "") +
      (fogLights ? "   FOG" : "") +
      (high ? "   HIGH" : "") +
      (car.auto ? "" : "   MT");
  if (!paused && !car.engine)
    $("hud").textContent += "   I - "+tr("start");
  else if (!paused && car.rail && v < 1)
    $("hud").textContent +=
      car.rail === 1
        ? "   A + W - "+tr("left")
        : "   D + W - "+tr("right");
  else if (!paused && !timed(mode) && v < 0.35)
    $("hud").textContent += "   I - "+tr("stop");
  if(!paused&&timed(mode)&&mode!=="sprint")$("hud").textContent+="    "+tr(event.type)+" / "+event.seed
  if (!paused && now < splitUntil) $("hud").textContent += "    " + split;
  $("hud").hidden = !showHud;
  $("tips").hidden = !hud;
  if(!warming)requestAnimationFrame(frame);
}
try{
 const s=car.s;
 const skyInit=climate(currentWeather(),time,event.seed,mode==='endless');
 scene.environment=skyInit.light>0.55?envDay:skyInit.dusk>0.35?envDusk:envNight;
 sun.castShadow=+$("quality").value>=0.85;
 await waitAssets();
 await track.prepare(s,Math.max(5,timed(mode)?10:7),async()=>{});
 await env.prepForest(s,skyInit.night,timed(mode)?9:6,async()=>{});
 env(s,skyInit.night,true,skyInit.rain);track(s,wet,false);resetGeometry=false;
 await uploadTextures(scene,renderer);
 await compileVariants(scene,camera,renderer);
 void preloadRain().then(()=>prebuildSound()).catch(()=>{});
 boot.metrics.readyMs=performance.now();boot.finish();document.body.dataset.ready='1';warming=false;prev=performance.now();requestAnimationFrame(frame);
}catch(err){console.error(err);boot.finish();document.body.dataset.ready='1';warming=false;prev=performance.now();requestAnimationFrame(frame);}
