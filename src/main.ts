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
import * as T from "three";
import { get, set } from "idb-keyval";
import { Vehicle } from "./vehicle";
import { route, road } from "./road";
import { cockpit } from "./cockpit";
import { world } from "./world";
import { glass } from "./glass";
import { Sound } from "./audio";
const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
const main = document.querySelector("main")!,
  url = new URLSearchParams(location.search);
await document.fonts.load(
  '700 30px "Zen Kaku Gothic New"',
  "峠群馬高崎温泉前橋榛名湖渋川山注意らーめん中華そば手打ち食堂営業マート時間",
);
const prefs = JSON.parse(localStorage.toge || "{}");
setLanguage(localStorage.language||"ru")
$("help").onclick=()=>{$("menu").hidden=true;$("controls").hidden=false}
$("language").onchange=()=>{
 localStorage.language=$("language").value
 setLanguage($("language").value)
 settings()
 if(!$("log").hidden) $("trips").click()
 refreshResult()
}
const seed = Math.max(
  1,
  Math.min(
    999999,
    Math.trunc(Number(url.get("seed") || prefs.seed || 2004) || 2004),
  ),
);
let weather = prefs.weather ?? 0,
  radio = prefs.radio ?? true,
  wiper = weather === 0 ? 1 : 0,
  manualWiper = false,
  high = false;
$("seed").value = String(seed);
$("fov").value = prefs.fov || 64;
$("quality").value = prefs.quality || 1;
for (const [name, initial] of Object.entries({
  seat: 0,
  steering: 100,
  motion: 100,
  brightness: 100,
})) {
  $(name).value = prefs[name] ?? String(initial);
  $(name).oninput = () => settings();
}
$("hands").checked = prefs.hands ?? true;
$("hands").onchange = () => settings();
let hud = prefs.hud ?? true;
const renderer = new T.WebGLRenderer({ canvas: $("game"), antialias: true });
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
const hemi = new T.HemisphereLight(0xb6d7ff, 0x73645c),
  sun = new T.DirectionalLight(0xffe5c5);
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
const dayFog = new T.Color(0x637f88),
  goldFog = new T.Color(0xad8980),
  mistFog = new T.Color(0xc8ced0),
  amberSun = new T.Color(0xff8844);
const fog = new T.FogExp2(0x122035, 0.012);
scene.fog = fog;
scene.background = fog.color;
const { point, angle, height,configure } = route(seed),
  track = road(scene, point),
  env = await world(scene, point),
  dash = await cockpit(rig, scene, renderer),
  rain = glass(document.querySelector("#glass")!, camera);
const lamps = lighting(scene, rig, point),
  arms = await driver(rig),
  cabin = await interior(rig);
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
if (url.get("qa") === "1")
  Object.defineProperties(window, {
    qaCar: { get: () => car },
    qaScene: { value: scene },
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
const key = "drive" + seed,
  save = await get(key).catch(() => null);
if (save) {
  Object.assign(car, save.car);
  ghost.restore(save.trace || []);
  mode = save.mode;
  time = save.time;
  wet = save.wet ?? wet;
  high = save.high ?? false;
  manualWiper = save.manualWiper ?? false;
  wiper = save.wiper ?? wiper;
}
let event=race(mode,seed,save?.event?.weather??weather,save?.event?.date)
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
let tripId = save?.tripId || (crypto.randomUUID?.() ?? String(Date.now())),
  start = save?.start || 0;
function logTrip(finished = false) {
  if (mode)
    record({
      id: tripId,
      mode,
      eventId:raceId(event),seed:event.seed,
      meters: Math.min(timed(mode) ? 2000 : Infinity, car.s - start),
      seconds: time,
      hits: car.hits,
      weather:currentWeather(),
      finished,
    });
}
const deck = new Radio(() => {
  deck.sync(paused, radio);
  $("radio").textContent = deck.source + "   /   " + (radio ? "ON" : "OFF");
});
await deck.restore();
$("volume").value = String(deck.volume * 100);
$("volume").oninput = () => {
  deck.volume = +$("volume").value / 100;
  deck.sync(paused, radio);
};
$("next").onclick = () => deck.next(1);
$("previous").onclick = () => deck.next(-1);
$("import").onclick = () => $("files").click();
$("files").onchange = () => {
  const files = $("files").files;
  if (files?.length) {
    radio = true;
    void deck.load(files);
    settings();
  }
};
$("music").onclick = () => {
  $("menu").hidden = true;
  $("stereo").hidden = false;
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
function settings() {
  renderer.setPixelRatio(+$("quality").value);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = +$("fov").value;
  camera.updateProjectionMatrix();
  brief()
  $("weather").disabled=timed(mode)
  $("weather").textContent = [
    "23:47   /   "+tr("rain"),
    "12:30   /   "+tr("day"),
    "18:45   /   "+tr("dusk"),
    "23:47   /   "+tr("night"),
    "06:05   /   "+tr("mist"),
  ][currentWeather()];
  deck.sync(paused, radio);
  $("radio").textContent = deck.source + "   /   " + (radio ? "ON" : "OFF");
  localStorage.toge = JSON.stringify({
    weather,
    radio,
    hud,
    hands: $("hands").checked,
    brightness: $("brightness").value,
    seat: $("seat").value,
    motion: $("motion").value,
    steering: $("steering").value,
    fov: $("fov").value,
    quality: $("quality").value,
    seed,
  });
}
onresize = settings;
settings();
$("weather").onclick = () => {
  if(resultTime){resultTime=0;refreshResult()}
  weather = (weather + 1) % 5;
  wiper = weather === 0 ? 1 : 0;
  manualWiper = false;

  settings();
};
$("radio").onclick = () => {
  radio = !radio;
  settings();
};
$("quality").onchange = $("fov").oninput = settings;
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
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
  if (mode)
    void set(key, {
      car,
      mode,
      time,
      tripId,event,
      start,
      wet,
      high,
      wiper,
      manualWiper,
      trace: ghost.snapshot(),
    }).catch(() => {});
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
  sound ??= new Sound();
  paused = false;
  deck.sync(false, radio);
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
      resultTime=0;ghost.reset();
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
    }),
);
const keys = new Set<string>();
onkeydown = (e) => {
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
  if (e.code === "KeyI" && !timed(mode)) car.toggleEngine();
  if (e.code === "KeyH") {
    hud = !hud;
    settings();
  }
  if (["KeyZ", "KeyX", "KeyC"].includes(e.code)) {
    const direction = e.code === "KeyZ" ? -1 : e.code === "KeyC" ? 1 : 2;
    signal = signal === direction ? 0 : direction;
    cycle = 0;
    turned = false;
    flashing = false;
  }
  if (e.code === "KeyF") fogLights = !fogLights;
  if (e.code === "KeyL") high = !high;
  if (e.code === "KeyV") {
    manualWiper = true;
    wiper = (wiper + 1) % 3;
  }
  if (e.code === "BracketLeft" || e.code === "BracketRight") {
    radio = true;
    deck.next(e.code === "BracketRight" ? 1 : -1);
  }
  if (e.code === "KeyM") $("radio").click();
  if (e.code === "KeyT") car.auto = !car.auto;
  if (e.code === "KeyE") car.shift(1);
  if (e.code === "KeyQ") car.shift(-1);
};
onkeyup = (e) => keys.delete(e.code);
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
let prev = performance.now(),
  acc = 0;
let split = "",
  splitUntil = 0;
function frame(now: number) {
  let dt = Math.min(0.15, (now - prev) / 1000);
  prev = now;
  const {
    night,
    light,
    dusk,
    clock,
    mist,
    rain: water,
  } = climate(currentWeather(), time, event.seed, mode === "endless");
  if (!manualWiper) wiper = water > 0.04 ? 1 : 0;
  wet = T.MathUtils.damp(wet, water, water > wet ? 0.25 : 0.045, dt);
  const steering = +$("steering").value / 100;
  const pad = navigator.getGamepads?.()[0],
    down = (a: string, b: string) => +(keys.has(a) || keys.has(b));
  let gas = Math.max(down("KeyW", "ArrowUp"), pad?.buttons[7]?.value || 0),
    brake = Math.max(down("KeyS", "ArrowDown"), pad?.buttons[6]?.value || 0),
    axis = pad?.axes[0] || 0,
    right =
      Math.abs(axis) > 0.035
        ? axis
        : down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft");
  if (!paused) {
    acc += dt;
    while (acc >= 1 / 120) {
      time += 1 / 120;
      acc -= 1 / 120;
      let s = car.s;
      if (time >= 0)
        car.step(
          1 / 120,
          gas,
          brake,
          right * (car.rail ? 1 : steering),
          keys.has("Space"),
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
        void set(key, null);
        menu();
        refreshResult();
        break;
      }
    }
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
  env(s,night,resetGeometry);
  rig.position.copy(point(s, x + 0.31));
  const motion = +$("motion").value / 100;
  camera.position.y = +$("seat").value / 100;
  rig.position.y += 1.19 + motion * 0.003 * Math.sin(s * 2.2);
  rig.rotation.set(
    Math.atan(height(s + 0.5) - height(s - 0.5)) +
      motion * (car.pitch * 0.55 - car.impact * 0.026),
    -angle(s) - car.yaw,
    motion * car.roll * 0.5,
    "YXZ",
  );
  look = T.MathUtils.damp(look, paused ? 0 : target, 6, dt);
  pitch = T.MathUtils.damp(pitch, paused ? 0 : aim, 6, dt);
  camera.rotation.set(
    -0.105 + pitch * (pitch < 0 ? 0.89 : 0.34),
    look * -1.58,
    0,
    "YXZ",
  );
  fog.color
    .set(0x101828)
    .lerp(dayFog, light)
    .lerp(goldFog, 0.6 * dusk)
    .lerp(mistFog, mist);
  fog.density = 0.01 + 0.002 * (1 - light) + 0.002 * water + 0.025 * mist;
  const tunnel = s % 640 > 448 && s % 640 < 576;
  const targetEnv = light > 0.55 ? envDay : dusk > 0.35 ? envDusk : envNight;
  if (scene.environment !== targetEnv) scene.environment = targetEnv;
  const q = +$("quality").value;
  const useShadows = !tunnel && light > 0.25 && q >= 0.85;
  sun.castShadow = useShadows;
  if (useShadows) {
    sun.position.set(rig.position.x - 22, rig.position.y + 34, rig.position.z - 16);
    sun.target.position.copy(rig.position);
  }
  scene.environmentIntensity = q < 0.8 ? 0.25 : tunnel ? 0.25 : 0.48 + 0.48 * light;
  renderer.toneMappingExposure = tunnel ? 1.15 : 1.02 + 0.1 * light - 0.08 * mist;
  sun.intensity = tunnel
    ? 0.03
    : (0.07 + 2.3 * light) * (1 - 0.76 * mist) * (1 - 0.42 * water);
  hemi.intensity = tunnel ? 0.52 : 0.44 + 1.18 * light;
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
    tunnel ? 0.62 : Math.max(mist, 1 - light),
    high,
    fogLights,
    resetGeometry,
    Math.max(mist, water * 0.7, tunnel ? 0.4 : 0),
    volOn,
  );
  resetGeometry = false;
  const hand = keys.has("Space") && !paused;
  cabin(dt, car.gear, car.shiftTime, hand);
  arms(car.steer, $("hands").checked, car.shiftTime, hand, gas, brake);
  panorama(rig.position, light, dusk, mist);
  dash(
    v * 3.6,
    car.rpm,
    car.gear,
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
  );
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
    tunnel,
  );
  renderer.render(scene, camera);
  rain(dt, water, wiper, v * 3.6, car.steer, tunnel);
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
  $("hud").hidden = $("tips").hidden = !hud;
  if (!document.body.dataset.ready) document.body.dataset.ready = "1";
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
