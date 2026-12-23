import {Telemetry,build} from "./telemetry";
import {driverFov} from "./viewport";
import { assist } from "./assist";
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
import { pickScale, viewportChanged, type Viewport } from "./viewport";
import { createCharm } from "./charm";
import { createRecorder } from "./recorder";
import {
  DEFAULT_BINDS,
  isActionDown,
  loadBinds,
  prettyKey,
  saveBinds,
  type Action,
} from "./bindings";
import * as T from "three";
import { del, keys as idbKeys } from "idb-keyval";
import { Vehicle } from "./vehicle";
import { route, road } from "./road";
import { cockpit } from "./cockpit";
import { world } from "./world";
import { glass } from "./glass";
import { mountWipers } from "./wipers";
import { readPreferences } from "./preferences";
import { wetNightWeight } from "./night-balance";
import { Sound, EQ_PRESETS, type EQPreset } from "./audio";
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
const main = document.querySelector("main")!,
  url = new URLSearchParams(location.search);
await document.fonts.load(
  '700 30px "Zen Kaku Gothic New"',
  "峠群馬高崎温泉前橋榛名湖渋川山注意らーめん中華そば手打ち食堂営業マート時間",
);
const prefs = readPreferences(localStorage.toge);
const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
const binds = loadBinds();
let rebindAction: Action | null = null;
const touchState: Record<string, boolean> = {};
function renderKeys() {
  const host = $("keys");
  host.replaceChildren();
  const rows: [Action, Parameters<typeof tr>[0]][] = [
    ["gas", "gas"],
    ["brake", "brakePedal"],
    ["left", "steerL"],
    ["right", "steerR"],
    ["handbrake", "brake"],
    ["gearbox", "gearbox"],
    ["neutral","neutral"],
    ["clutch","clutch"],
    ["shiftDown", "shiftDown"],
    ["shiftUp", "shiftUp"],
    ["engine", "engine"],
    ["lights", "beam"],
    ["fog", "fog"],
    ["turnL", "turnL"],
    ["hazards", "hazards"],
    ["turnR", "turnR"],
    ["wipers", "glass"],
    ["window", "window"],
    ["horn", "horn"],
    ["radio", "song"],
    ["hud", "hud"],
  ];
  for (const [act, key] of rows) {
    const line = document.createElement("div");
    const btn = document.createElement("button");
    btn.className = "bind" + (rebindAction === act ? " wait" : "");
    btn.textContent = rebindAction === act ? tr("pressKey") : prettyKey(binds[act]);
    btn.onclick = () => {
      rebindAction = rebindAction === act ? null : act;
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
let weather = Number(hashParams.get("weather") ?? prefs.weather ?? 0) % 5 || 0,
  radio = prefs.radio ?? true,
  wiper = weather === 0 ? 1 : 0,
  manualWiper = false,
  high = false;
$("seed").value = String(seed);
$("fov").value = prefs.fov || 58;
const qualityControl = document.querySelector<HTMLSelectElement>("#quality")!;
const qualityOptions = Array.from(qualityControl.options, option => option.value);
qualityControl.value = pickScale(prefs.quality, qualityOptions);
$("fpsCap").value = String(prefs.fpsCap ?? 0);
$("playerName").value = localStorage.togePlayer || "";
$("playerName").oninput = () => {
  localStorage.togePlayer = $("playerName").value.trim().slice(0, 20);
};
for (const [name, initial] of Object.entries({
  seat: 2,
  seatX: 0,
  seatZ: 8,
  lookPitch: 0,
  horizon: 50,
  steering: 100,
  motion: 100,
  speedZoom: 45,
  brightness: 100,
  padDeadzone: 5,
  padCurve: 120,
})) {
  $(name).value = prefs[name] ?? String(initial);
  $(name).oninput = () => settings();
}
$("autoClutch").checked=prefs.autoClutch??true;
$("autoClutch").onchange=()=>settings();
$("assist").checked = prefs.touringAssist ?? false;
$("assist").onchange = () => settings();
$("hands").checked = prefs.hands ?? true;
$("hands").onchange = () => settings();
$("optics").checked = prefs.optics ?? true;
$("optics").onchange = () => settings();
$("telemetryOn").checked = prefs.telemetryOn ?? false;
$("telemetryOn").onchange = () => settings();
$("mirrorsOn").checked = prefs.mirrorsOn ?? true;
$("mirrorsOn").onchange = () => settings();
const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
$("touchOn").checked = prefs.touchOn ?? coarse;
$("touchOn").onchange = () => settings();
document.querySelectorAll<HTMLButtonElement>("[data-touch]").forEach((btn) => {
  const act = btn.dataset.touch!;
  const on = (e: Event) => {
    e.preventDefault();
    touchState[act] = true;
    btn.classList.add("active");
  };
  const off = () => {
    touchState[act] = false;
    btn.classList.remove("active");
  };
  btn.addEventListener("pointerdown", on);
  btn.addEventListener("pointerup", off);
  btn.addEventListener("pointerleave", off);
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
let hud = prefs.hud ?? true;
function startRenderer() {
  const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
  try {
    return new T.WebGLRenderer({ canvas, antialias: true });
  } catch (error) {
    const message = {
      ru: "Не удалось запустить 3D. Проверьте поддержку WebGL 2 и аппаратное ускорение в браузере, затем перезагрузите страницу.",
      en: "Could not start 3D. Check WebGL 2 support and hardware acceleration, then reload the page.",
      ja: "3D を起動できません。ブラウザで WebGL 2 とハードウェア アクセラレーションを確認し、ページを再読み込みしてください。",
    };
    const language = localStorage.language as keyof typeof message;
    const alert = document.createElement("p");
    alert.id = "render-error";
    alert.setAttribute("role", "alert");
    alert.textContent = message[language] ?? message.ru;
    document.querySelector("#menu")?.prepend(alert);
    for (const button of document.querySelectorAll<HTMLButtonElement>("#menu button"))
      button.disabled = true;
    throw error;
  }
}
const renderer = startRenderer();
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
const envDay = makeEnv(0x6d9fd6, 0xdfe9ee, 0x3f4739);
const envDusk = makeEnv(0x4b4f82, 0xe89b6e, 0x2c2726);
const envNight = makeEnv(0x0c1428, 0x2b3850, 0x101318);
scene.environment = envNight;
scene.environmentIntensity = 0.72;
const panorama = sky(scene);
const hemi = new T.HemisphereLight(0xc2dcff, 0x4d4942),
  sun = new T.DirectionalLight(0xffe9ce);
sun.position.set(-25, 32, -14);
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 110;
sun.shadow.camera.left = -36;
sun.shadow.camera.right = 36;
sun.shadow.camera.top = 36;
sun.shadow.camera.bottom = -36;
sun.shadow.bias = -0.0005;
scene.add(hemi, sun, sun.target);
const dayFog = new T.Color(0x6d8794),
  goldFog = new T.Color(0xad8980),
  mistFog = new T.Color(0xc8ced0),
  amberSun = new T.Color(0xff8844);
const fog = new T.FogExp2(0x122035, 0.012);
scene.fog = fog;
scene.background = fog.color;
const { point, angle, height,configure } = route(seed),
  track = await road(scene, point,rig,camera,renderer),
  env = await world(scene, point),
  dash = await cockpit(rig, scene, renderer, camera),
  rain = glass(document.querySelector("#glass")!, camera, rig),
  wipers = mountWipers(rig);
const lamps = lighting(scene, rig, point),
  arms = await driver(rig),
  cabin = await interior(rig),
  charm = createCharm(rig),
  optics = createOptics(renderer, scene, camera);
optimizeCabin(rig);
let fogLights = false,
  signal = 0,
  cycle = 0,
  flashing = false,
  turned = false;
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
const initNight = weather === 0 || weather === 3;
scene.environment = initNight ? envNight : weather === 2 ? envDusk : envDay;
sun.castShadow = +$("quality").value >= 0.85;
// Pre-stream initial scenery and compile shaders for ALL scene objects (including
// pooled village buildings, traffic rigs and dash indicators that start hidden)
// with the active shadow/environment configuration so nothing recompiles mid-drive.
track(car.s, wet, true);
env(car.s, initNight, true);
const hiddenOnes: T.Object3D[] = [];
const uploadedTex = new Set<T.Texture>();
scene.traverse((o) => {
  if (!o.visible) {
    hiddenOnes.push(o);
    o.visible = true;
  }
  const mat = (o as T.Mesh).material;
  if (!mat) return;
  for (const m of Array.isArray(mat) ? mat : [mat]) {
    for (const key of ["map", "normalMap", "bumpMap", "roughnessMap", "metalnessMap", "emissiveMap"] as const) {
      const tex = (m as unknown as Record<string, T.Texture | undefined>)[key];
      if (tex && !uploadedTex.has(tex)) {
        uploadedTex.add(tex);
        renderer.initTexture(tex);
      }
    }
  }
});
try {
  renderer.compile(scene, camera);
} finally {
  for (const o of hiddenOnes) o.visible = false;
}
let disableProbe=false,disableHeadlights=false,freezeTraffic=false;
let weatherReady=false,smoothLight=0,smoothDusk=0,smoothMist=0,smoothWater=0;
if (url.get("qa") === "1")
  Object.defineProperties(window, {
    qaTrafficFrozen: {set:(frozen:boolean)=>{freezeTraffic=frozen},get:()=>freezeTraffic},
    qaHeadlights: {set:(on:boolean)=>{disableHeadlights=!on},get:()=>!disableHeadlights},
    qaProbe: {set:(on:boolean)=>{disableProbe=!on},get:()=>!disableProbe},
    qaCar: { get: () => car },
    qaScene: { value: scene },
    qaWipers: { get: () => ({ phase: wipers.phase, mode: wiper }) },
    qaDrive: { get: () => ({ mode, eventId: raceId(event), weather: currentWeather(), seed: event.seed }) },
    qaAngle: { value: angle },
    qaTelemetry: {
      get: () => ({
        time,
        paused,
        textures: renderer.info.memory.textures,
        geometries: renderer.info.memory.geometries,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      }),
    },
  });
const traceLog=new Telemetry();
let physicsMs=0,lostTime=0;
for(const ext of ["json","csv"] as const){
  $("download-"+ext).onclick=()=>{
    if(!traceLog.count)return;
    const link=document.createElement("a");
    link.href=URL.createObjectURL(traceLog.export(ext,seed));
    link.download="toge-"+build+"-"+seed+"."+ext;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  };
}
const key = "drive" + seed;
// Clear any persisted drive saves on every page load so reload always starts fresh.
void idbKeys()
  .then((all) => Promise.all(all.filter((k) => typeof k === "string" && k.startsWith("drive")).map((k) => del(k))))
  .catch(() => {});
let event=race(mode,seed,weather)
let resetGeometry=configure(event.seed,event.profile),resetTraffic=true
let bestKey="drive"+raceId(event)
ghost.select("ghost"+raceId(event))
function currentWeather(){return timed(mode)||resultTime?event.weather:weather}
function brief(){
 const daily=race("daily",seed,weather)
 $("dayId").textContent=daily.date+" JST"
 $("brief").textContent=tr("daily")+" / "+tr(daily.profile==="up"?"up":"down")+" · "+tr((["rain","day","dusk","night","mist"] as const)[daily.weather])+" · "+daily.seed+"\n"+tr("rule")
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
      meters: timed(mode) ? Math.max(0,Math.min(2000,car.s-start)) : car.travelMeters,
      seconds: time,
      hits: car.hits,
      weather:currentWeather(),
      finished,
    });
}
const deck = new Radio(() => {
  syncStereo();

  renderPlaylist();
});
const audioPrefs = readPreferences(localStorage.togeAudio);
let eqPreset: EQPreset = audioPrefs.preset || "flat";
let eqBands: number[] = Array.isArray(audioPrefs.eq) && audioPrefs.eq.length === 5
  ? audioPrefs.eq
  : [...EQ_PRESETS.flat];
let subLevel = Number(audioPrefs.sub ?? 0.35);
let balLevel = Number(audioPrefs.balance ?? 0);
const mixerState = {
  engine: Number(audioPrefs.engine ?? 0.85),
  exhaust: Number(audioPrefs.exhaust ?? 0.85),
  tires: Number(audioPrefs.tires ?? 0.8),
  rain: Number(audioPrefs.rain ?? 0.85),
  ambience: Number(audioPrefs.ambience ?? 0.8),
  music: Number(audioPrefs.music ?? 0.9),
};
function syncStereo() {
  const enabled=radio&&!deck.pausedByUser;
  $("radio").textContent=deck.source+"   /   "+(enabled?"ON":"OFF");
  $("btnMute").textContent=enabled?"🔊":"🔇";
  $("miniTitle").textContent=deck.title;
  $("miniTitle").title=deck.title;
  $("miniPlay").textContent=enabled?"Ⅱ":"▶";
  $("miniVol").value=String(Math.round(deck.volume*100));
  $("playPause").textContent=enabled?"Ⅱ":"▶";
  $("sourceLabel").textContent=deck.source+"   /   "+(enabled?"PLAY":"PAUSE");
  $("volNum").textContent=String(Math.round(deck.volume*100));
  $("repeat").setAttribute("aria-pressed",String(deck.mediaElement.loop));
  $("seekRow").hidden=!deck.isExternal;
  for(const [id,label] of Object.entries({playPause:tr(enabled?"pauseTrack":"playTrack"),previous:tr("previous"),next:tr("next"),seekBar:tr("seek")})){
    const mirror = ({previous:"miniPrev",next:"miniNext",playPause:"miniPlay"} as Record<string,string>)[id];
    if(mirror)$(mirror).setAttribute("aria-label",label);
    $(id).title=label;
    $(id).setAttribute("aria-label",label);
  }
  $("cdTools").hidden=!deck.isExternal;
  $("shuffle").setAttribute("aria-pressed",String(deck.shuffle));
  $("shuffle").disabled=deck.playlistNames.length<2;
  const audible = !!sound && (!paused || !$("stereo").hidden) && radio && !deck.pausedByUser;
  const routed = sound?.attachMedia(deck.mediaElement) ?? false;
  sound?.setStereo(Math.min(deck.station, 2), deck.volume,
    audible ? (deck.isExternal ? "file" : "fm") : "off");
  deck.sync(!!sound && (!paused || !$("stereo").hidden), radio, routed, mixerState.music);
}
function unlockSound() {
  if (!sound) {
    sound = new Sound();
    syncAudioPrefs();
  }
  sound.resume();
}
function syncAudioPrefs() {
  localStorage.togeAudio = JSON.stringify({
    preset: eqPreset,
    eq: eqBands,
    sub: subLevel,
    balance: balLevel,
    ...mixerState,
  });
  if (sound) {
    sound.applyEQ(eqBands, subLevel, balLevel);
    Object.assign(sound.mixer, mixerState);
    syncStereo();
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
    b.title = label;
    if (deck.station === idx) b.className = "active";
    b.onclick = () => {
      unlockSound();
      radio = true;
      deck.select(idx);
      settings();
    };
    box.append(b);
  });
  const active=box.querySelector<HTMLElement>(".active");
  if(active)box.scrollTop=active.offsetTop-box.clientHeight/2+active.clientHeight/2;
}
function fmtTime(sec: number) {
  if (!isFinite(sec) || sec <= 0) return "0:00";
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
await deck.restore();
$("volume").value = String(deck.volume * 100);
$("volume").oninput = () => {
  deck.volume = +$("volume").value / 100;
  syncStereo();
};
$("sub").value = String(subLevel * 100);
$("sub").oninput = () => { subLevel = +$("sub").value / 100; syncAudioPrefs(); };
$("balance").value = String(balLevel * 100);
$("balance").oninput = () => { balLevel = +$("balance").value / 100; syncAudioPrefs(); };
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
    eqPreset = "flat";
    syncAudioPrefs();
  };
});
$("seekBar").oninput = () => deck.seek(+$("seekBar").value / 1000);
$("playPause").onclick = () => {
  unlockSound();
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
const recorder = createRecorder(
  $("game") as unknown as HTMLCanvasElement,
  $("glass") as unknown as HTMLCanvasElement,
  () => {
    unlockSound();
    return sound!.recordStream;
  },
  (st) => {
    const b = $("btnRec");
    b.classList.toggle("on", st.recording);
    b.textContent = st.recording ? `● ${fmtTime(st.elapsed)}` : "●";
  },
);
$("btnRec").hidden = !recorder.supported;
$("btnRec").onclick = () => recorder.toggle();
function changeTrack(delta:number){
  unlockSound();
  radio=true;
  deck.next(delta);
  settings();
}
$("next").onclick=()=>changeTrack(1);
$("previous").onclick=()=>changeTrack(-1);
$("repeat").onclick=()=>deck.toggleRepeat();
$("tone").addEventListener("toggle",()=>{
  const panel=$("stereo");
  panel.scrollTop=($("tone") as unknown as HTMLDetailsElement).open?panel.scrollHeight:0;
});
const meter = document.querySelector<HTMLCanvasElement>("#levels")!.getContext("2d")!;
const bins = new Uint8Array(512);
let lastMeter=0;
function drawLevels(now:number){
  if(!sound||$("stereo").hidden||now-lastMeter<50)return;
  lastMeter=now;
  sound.meter.getByteFrequencyData(bins);
  meter.clearRect(0,0,180,72);
  for(let i=0;i<18;i++){
    const lo=Math.floor(1.38**i), hi=Math.max(lo+1,Math.floor(1.38**(i+1)));
    let peak=0;
    for(let j=lo;j<hi;j++)peak=Math.max(peak,bins[j]);
    for(let r=0;r<12;r++){
      meter.fillStyle=r<peak/22?"#ffb365":"#452e1d";
      meter.fillRect(i*10,67-r*6,7,4);
    }
  }
}
$("shuffle").onclick=()=>deck.toggleShuffle();
$("removeTrack").onclick=()=>void deck.removeCurrent();
$("import").onclick = () => $("files").click();
$("files").onchange = () => {
  const files = $("files").files;
  if (files?.length) {
    unlockSound();
    radio = true;
    void deck.load(files);
    $("files").value="";
    settings();
  }
};
$("music").onclick = () => {
  $("menu").hidden = true;
  $("stereo").hidden = false;
  renderPlaylist();
  unlockSound();
  syncStereo();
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
  syncStereo();
}
document
  .querySelectorAll<HTMLButtonElement>(".close")
  .forEach((b) => (b.onclick = closePanel));
let viewport: Viewport | undefined;
function resizeView() {
  qualityControl.value = pickScale(qualityControl.value, qualityOptions);
  const next = { width: Math.max(1, innerWidth), height: Math.max(1, innerHeight),
    scale: +qualityControl.value };
  if (viewportChanged(viewport, next)) {
    renderer.setDrawingBufferSize(next.width, next.height, next.scale);
    optics.resize(next.width, next.height, next.scale);
    viewport = next;
  }
  camera.aspect = next.width / next.height;
  camera.fov = driverFov(+$("fov").value,camera.aspect,car.v,+$("speedZoom").value/100);
  camera.updateProjectionMatrix();
}
function settings() {
  resizeView();
  brief()
  $("download-json").disabled=$("download-csv").disabled=traceLog.count===0;
  $("weather").disabled=timed(mode)
  $("weather").textContent = [
    "23:47   /   "+tr("rain"),
    "12:30   /   "+tr("day"),
    "18:45   /   "+tr("dusk"),
    "23:47   /   "+tr("night"),
    "06:05   /   "+tr("mist"),
  ][currentWeather()];
  syncStereo();


  localStorage.toge = JSON.stringify({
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
    speedZoom: $("speedZoom").value,
    autoClutch: $("autoClutch").checked,
    touringAssist: $("assist").checked,
    steering: $("steering").value,
    fov: $("fov").value,
    quality: $("quality").value,
    seed,
  });
}
window.addEventListener("resize", resizeView);
settings();
$("weather").onclick = () => {
  if(resultTime){resultTime=0;refreshResult()}
  weather = (weather + 1) % 5;
  wiper = weather === 0 ? 1 : 0;
  manualWiper = false;

  settings();
};
$("radio").onclick = () => {
  if(!paused||!$("stereo").hidden)unlockSound();
  radio=!radio||deck.pausedByUser;
  deck.pausedByUser=false;
  settings();
};
$("quality").onchange = $("fov").oninput = settings;
$("full").onclick = $("btnFullHud").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("miniVol").oninput=()=>{
  $("volume").value=$("miniVol").value;
  $("volume").dispatchEvent(new Event("input"));
};
$("miniPlay").onclick=()=>$("playPause").click();
$("miniPrev").onclick=()=>changeTrack(-1);
$("miniNext").onclick=()=>changeTrack(1);
$("miniToggle").onclick=()=>$("mini").hidden=!$("mini").hidden;
$("btnMute").onclick=()=>$("radio").click();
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
  // Drive saves are disabled so reloading the page always starts clean without stalls.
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
  settings();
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
  unlockSound();
  paused = false;
  syncStereo();
  main.hidden = true;
  if (!firstTipShown) {
    firstTipShown = true;
    localStorage.tipsSeen = "1";
    tip = performance.now() + 4500;
  } else tip = 0;
}
$("resume").onclick = go;
document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach(
  (b) =>
    (b.onclick = () => {
      resultTime=0;ghost.reset();traceLog.clear();lostTime=0;
      splitUntil = 0;
      high = false;
      signal = 0;
      fogLights = false;
      turned = false;
      closePanel()
      mode = b.dataset.mode!;
      event=race(mode,seed,weather)
      resetGeometry=configure(event.seed,event.profile)||resetGeometry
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
      go();
      sound?.playBuckle();
    }),
);
const keys = new Set<string>();
onkeydown = (e) => {
  if (rebindAction) {
    e.preventDefault();
    if (e.code !== "Escape") {
      binds[rebindAction] = e.code;
      saveBinds(binds);
    }
    rebindAction = null;
    renderKeys();
    return;
  }
  if (e.target instanceof HTMLInputElement && e.target.type === "text") return;
  if (!$("stereo").hidden && e.code!=="Escape") {
    if(e.code==="Space" && !(e.target instanceof HTMLButtonElement)){
      e.preventDefault();
      if(!e.repeat)$("playPause").click();
    }
    if(!e.repeat && (e.code==="BracketLeft" || e.code==="BracketRight"))changeTrack(e.code==="BracketLeft"?-1:1);
    return;
  }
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
  if (paused) return;
  if (e.code === binds.engine && (!timed(mode)||!car.engine)) car.toggleEngine();
  if (e.code === binds.hud) {
    hud = !hud;
    settings();
  }
  if (e.code === binds.turnL || e.code === binds.hazards || e.code === binds.turnR) {
    const direction = e.code === binds.turnL ? -1 : e.code === binds.turnR ? 1 : 2;
    signal = signal === direction ? 0 : direction;
    cycle = 0;
    turned = false;
    flashing = false;
  }
  if (e.code === binds.fog) fogLights = !fogLights;
  if (e.code === binds.lights) high = !high;
  if (e.code === binds.wipers) {
    manualWiper = true;
    wiper = (wiper + 1) % 3;
  }
  if (e.code === binds.window) sound?.toggleWindow();
  if (e.code === binds.horn) sound?.setHorn(true);
  if (e.code === "BracketLeft" || e.code === "BracketRight") {
    changeTrack(e.code === "BracketRight" ? 1 : -1);
  }
  if (e.code === binds.radio) $("radio").click();
  if (e.code === binds.gearbox) car.auto = !car.auto;
  if(e.code===binds.neutral)car.selectNeutral();
  if (e.code === binds.shiftUp) car.shift(1);
  if (e.code === binds.shiftDown) car.shift(-1);
};
onkeyup = (e) => {
  keys.delete(e.code);
  if (e.code === binds.horn) sound?.setHorn(false);
};
function clearDriveInput() {
  keys.clear();
  sound?.setHorn(false);
  for (const action of Object.keys(touchState)) touchState[action] = false;
  document.querySelectorAll("[data-touch].active").forEach(button => button.classList.remove("active"));
}
window.addEventListener("blur", clearDriveInput);
document.addEventListener("visibilitychange", () => {
  if(document.hidden){clearDriveInput();if(!paused)menu();sound?.suspend();}
  else if(!paused||!$("stereo").hidden)sound?.resume();
});
onblur = () => {
  keys.clear();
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
let headX=0,headZ=0,driftLook=0;
let prev = performance.now(),
  acc = 0;
let split = "",
  splitUntil = 0,
  driftDist = 0,
  fpsFrames = 0,
  fpsClock = performance.now(),
  fpsVal = 0,
  worstMs = 0;
function frame(now: number) {
  const cap = +$("fpsCap").value || 0;
  if (cap > 0 && now - prev < 1000 / cap - 1.5) {
    requestAnimationFrame(frame);
    return;
  }
  const frameMs = Math.max(0.1, now - prev);
  let dt = Math.min(0.15, frameMs / 1000);
  prev = now;
  drawLevels(now);
  fpsFrames++;
  if (frameMs > worstMs && !paused) worstMs = frameMs;
  if (now - fpsClock >= 500) {
    fpsVal = (fpsFrames * 1000) / (now - fpsClock);
    fpsFrames = 0;
    fpsClock = now;
    if (!$("stereo").hidden) {
      const p = deck.progress();
      $("seekCur").textContent = fmtTime(p.cur);
      $("seekDur").textContent = fmtTime(p.dur);
      ($("seekBar") as HTMLInputElement).disabled = !deck.isExternal || p.dur <= 0;
      $("seekBar").value = String(deck.isExternal&&p.dur>0?Math.round((p.cur/p.dur)*1000):0);
    }
    if ($("telemetryOn").checked && !paused) {
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      const mb = mem ? (mem.usedJSHeapSize / 1048576).toFixed(1) + " MB" : "n/a";
      $("telemetry").textContent =
        `FPS   ${fpsVal.toFixed(1)}\n` +
        `FRAME ${frameMs.toFixed(1)} ms  (peak ${worstMs.toFixed(1)} ms)\n` +
        `DRAW  ${optics.stats.calls} calls / ${(optics.stats.tris / 1000).toFixed(0)}k tris\n` +
        `HEAP  ${mb}    PHYS ${physicsMs.toFixed(2)} ms\n` +
        `AX ${car.ax.toFixed(2)}   AY ${car.ay.toFixed(2)} m/s²\n` +
        `RPM ${Math.round(car.rpm)}   ${car.engineTorque.toFixed(0)} Nm    CL ${car.clutch.toFixed(2)}\n` +
        car.wheels.map((w,i)=>["FL","FR","RL","RR"][i]+" "+w.surface+" "+Math.round(w.load)+" N "+w.slipRatio.toFixed(2)+(w.absActive?" ABS":"")).join("\n");
      worstMs *= 0.85;
    }
  }
  const targetClimate = climate(currentWeather(), time, event.seed, mode === "endless");
  const clock = targetClimate.clock;
  const night = targetClimate.night;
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
  const pad = navigator.getGamepads?.()[0];
  const rawAxis = pad?.axes[0] || 0;
  const absA = Math.abs(rawAxis);
  const padSteer =
    absA > dz
      ? Math.sign(rawAxis) * Math.pow((absA - dz) / Math.max(0.01, 1 - dz), curve)
      : 0;
  const gas = Math.max(
      +(isActionDown(keys, binds, "gas") || !!touchState.gas),
      pad?.buttons[7]?.value || 0,
    ),
    brake = Math.max(
      +(isActionDown(keys, binds, "brake") || !!touchState.brake),
      pad?.buttons[6]?.value || 0,
    ),
    hb = isActionDown(keys, binds, "handbrake") || !!touchState.handbrake,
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
      const manual = right * (car.rail ? 1 : steering);
      const control = car.gear>0 && $("assist").checked && !hb && !padSteer && !pad?.buttons[7]?.value
        ? assist(car, angle, wet, manual, gas, brake, !timed(mode) && car.auto)
        : {right:manual, gas, brake};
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
      if (timed(mode) && car.s>=500 && Math.floor(car.s / 500) > Math.floor(s / 500)) {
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
    if($("telemetryOn").checked)traceLog.sample(car,time,frameMs,physicsMs,lostTime,right,wet);
    if (now - lastSave > 3000) {
      persist();
      logTrip();
    }
    $("tips").style.opacity = now < tip ? "1" : "0";
  }
  let { s, x, v } = car;
  if (oncoming(s,x,freezeTraffic||paused||time<0?0:dt,night,resetTraffic)) {
    car.v *= 0.18;
    car.hits++;
    car.impact = 1;
  }
  resetTraffic=false;track(s,wet,resetGeometry);
  env(s,night,resetGeometry);
  rig.position.copy(point(s, x + 0.31));
  const motion = +$("motion").value / 100;
  const hLock = +$("horizon").value / 100;
  const headDt = paused ? 0 : dt;
  headX = T.MathUtils.damp(headX,T.MathUtils.clamp(-car.ay*.004,-.038,.038),8,headDt);
  headZ = T.MathUtils.damp(headZ,T.MathUtils.clamp(car.ax*.004,-.034,.025),9,headDt);
  const velocityAngle = Math.atan2(car.lateral,Math.max(4,v));
  driftLook = T.MathUtils.damp(driftLook,T.MathUtils.clamp(velocityAngle*.58,-.26,.26),7,headDt);
  camera.position.set(
    +$("seatX").value / 100 + motion*headX,
    +$("seat").value / 100,
    +$("seatZ").value / 100 + motion*headZ,
  );
  // Subtle dynamic speed FOV (+0..+6.5 deg) for natural sense of speed.
  const baseFov = +$("fov").value;
  const speedFov = driverFov(baseFov,camera.aspect,v,+$("speedZoom").value/100);
  if (Math.abs(camera.fov - speedFov) > 0.04) {
    camera.fov = T.MathUtils.damp(camera.fov, speedFov, 4, dt);
    camera.updateProjectionMatrix();
  }
  rig.position.y += 1.19 + motion * car.heave;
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
    -0.153 + (+$("lookPitch").value * Math.PI) / 180 + pitch * (pitch < 0 ? 0.89 : 0.34),
    look * -1.58 - motion*driftLook,
    0,
    "YXZ",
  );
  fog.color
    .set(0x101828)
    .lerp(dayFog, light)
    .lerp(goldFog, 0.6 * dusk)
    .lerp(mistFog, mist);
  fog.density = 0.01 + 0.002 * (1 - light) + 0.002 * water + 0.025 * mist;
  const modS = ((s % 640) + 640) % 640;
  const tunnel = modS > 448 && modS < 576;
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
  const wetNight = wetNightWeight(light, water);
  const openEnv = q < 0.8 ? 0.25 : 0.48 + 0.48 * light - 0.14 * wetNight;
  scene.environmentIntensity = T.MathUtils.lerp(openEnv, 0.34, tunnelMix);
  const openExp = 1.02 + 0.1 * light - 0.08 * mist;
  renderer.toneMappingExposure = T.MathUtils.lerp(openExp, 1.18, tunnelMix);
  const openSun = (0.07 + 2.3 * light) * (1 - 0.76 * mist) * (1 - 0.42 * water);
  sun.intensity = T.MathUtils.lerp(openSun, 0.04, tunnelMix);
  const openHemi = 0.44 + 1.18 * light - 0.12 * wetNight;
  hemi.intensity = T.MathUtils.lerp(openHemi, 0.68, tunnelMix);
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
  lamps(
    s,
    disableHeadlights ? 0 : tunnel ? 0.62 : Math.max(mist, 1 - light),
    high,
    fogLights,
    resetGeometry,
    Math.max(mist, water * 0.7, tunnel ? 0.4 : 0),
    volOn,
  );
  resetGeometry = false;
  const hand = hb && !paused;
  const grips = cabin(headDt, car.gear, car.shiftTime, hand, car.previousGear,+$("seatZ").value/100,+$("seat").value/100);
  arms(car.steer, $("hands").checked, car.shiftTime, hand, gas, brake, grips, headDt,1-car.clutch);
  charm(paused ? 0 : dt, car.ay, car.ax, car.impact, car.steer);
  panorama(rig.position, light, dusk, mist, wetNight);
  dash(
    car.indicatedSpeed,
    car.indicatedRpm,
    car.displayedGear,
    car.steer,
    night,
    radio&&!deck.pausedByUser,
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
    car.travelMeters,
    water,
  );
  const bladesMoved = wipers.step(paused ? 0 : dt, wiper);
  sound?.update(car,camera,water,wet,paused,night,tunnel,hand,wipers.phase,high);
  track.reflect(s,disableProbe?0:q);
  optics.render(
    $("optics").checked && +$("quality").value >= 0.8,
    now / 1000,
    night,
    Math.abs(v) * 3.6,
    wetNight,
  );
  rain(dt, water, v * 3.6, car.steer, tunnel, wipers.blades, bladesMoved, light);
  const showHud = hud && !paused;
  $("hud").hidden = !showHud;
  $("topActions").hidden = !showHud;
  $("gaugeCluster").hidden = !showHud;
  $("telemetry").hidden = paused || !$("telemetryOn").checked;
  $("tips").hidden = !hud;
  if (showHud) {
    const kmh = Math.round(car.indicatedSpeed);
    $("hudSpeed").textContent = String(kmh);
    const gearEl = $("hudGear");
    gearEl.textContent = car.displayedGear < 0 ? "N" : car.displayedGear === 0 ? "R" : String(car.displayedGear);
    gearEl.className = car.displayedGear === 0 ? "rev" : car.rpm > 6800 ? "red" : "";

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
    $("driftBox").hidden = true;
  }
  $("hud").textContent = paused
    ? ""
    : ((timed(mode)?Math.max(0,s):car.travelMeters) / 1000).toFixed(2) +
      " KM   " +
      (timed(mode)
        ? time < 0
          ? Math.ceil(-time)
          : time.toFixed(2) + " S"
        : "") +
      (fogLights ? "   FOG" : "") +
      (high ? "   HIGH" : "") +
      (car.auto ? "" : "   MT");
  if(!paused && (car.ignition.phase==="prime"||car.ignition.phase==="crank"))
    $("hud").textContent+="   "+tr("starting");
  else if (!paused && !car.engine)
    $("hud").textContent += "   "+prettyKey(binds.engine)+" - "+tr("start");
  else if (!paused && car.rail && v < 1)
    $("hud").textContent +=
      car.rail === 1
        ? "   A + W - "+tr("left")
        : "   D + W - "+tr("right");
  else if (!paused && car.gear<0)
    $("hud").textContent+="   "+prettyKey(binds.shiftUp)+" - "+tr("shiftUp");
  else if (!paused && !timed(mode) && Math.abs(v) < 0.35)
    $("hud").textContent += "   I - "+tr("stop");
  if(!paused&&timed(mode)&&mode!=="sprint")$("hud").textContent+="    "+tr(event.type)+" / "+event.seed
  if (!paused && now < splitUntil) $("hud").textContent += "    " + split;
  $("hud").hidden = !showHud;
  $("tips").hidden = !hud;
  if (!document.body.dataset.ready) document.body.dataset.ready = "1";
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
