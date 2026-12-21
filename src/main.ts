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
  "峠群馬高崎温泉前橋榛名湖渋川山注意",
);
const prefs = JSON.parse(localStorage.toge || "{}");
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
})) {
  $(name).value = prefs[name] ?? String(initial);
  $(name).oninput = () => settings();
}
let hud = prefs.hud ?? true;
const renderer = new T.WebGLRenderer({ canvas: $("game"), antialias: true });
const scene = new T.Scene(),
  rig = new T.Group(),
  camera = new T.PerspectiveCamera(64, 1, 0.015, 530);
scene.add(rig);
rig.add(camera);
const panorama = sky(scene);
const hemi = new T.HemisphereLight(0xb6d7ff, 0x73645c),
  sun = new T.DirectionalLight(0xffe5c5);
sun.position.set(-25, 32, -14);
scene.add(hemi, sun);
const beams = [-0.64, 0.64].map((x) => {
  let l = new T.SpotLight(0xffedce, 600, 95, 0.48, 0.68, 1.55);
  l.position.set(x, -0.55, -1.7);
  rig.add(l, l.target);
  return l;
});
const dayFog = new T.Color(0x637f88),
  goldFog = new T.Color(0xad8980),
  mistFog = new T.Color(0xc8ced0),
  amberSun = new T.Color(0xff8844);
const fog = new T.FogExp2(0x122035, 0.012);
scene.fog = fog;
scene.background = fog.color;
const { point, angle, height } = route(seed),
  track = road(scene, point),
  env = world(scene, point),
  dash = cockpit(rig, scene, renderer),
  rain = glass(document.querySelector("#glass")!, camera);
const oncoming = traffic(scene, point, angle),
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
    qaAngle: { value: angle },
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
let tripId = save?.tripId || (crypto.randomUUID?.() ?? String(Date.now())),
  start = save?.start || 0;
function logTrip(finished = false) {
  if (mode)
    record({
      id: tripId,
      mode,
      seed,
      meters: Math.min(mode === "sprint" ? 2000 : Infinity, car.s - start),
      seconds: time,
      hits: car.hits,
      weather,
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
$("trips").onclick = () => void journal($("rows"), false, seed);
$("ranking").onclick = () => void journal($("rows"), true, seed);
function closePanel() {
  for (const id of ["log", "stereo", "panel"]) $(id).hidden = true;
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
  $("weather").textContent = [
    "23:47   /   Ночной дождь",
    "12:30   /   Ясный день",
    "18:45   /   Закат",
    "23:47   /   Ясная ночь",
    "06:05   /   Туман",
  ][weather];
  deck.sync(paused, radio);
  $("radio").textContent = deck.source + "   /   " + (radio ? "ON" : "OFF");
  localStorage.toge = JSON.stringify({
    weather,
    radio,
    hud,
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
      tripId,
      start,
      wet,
      high,
      wiper,
      manualWiper,
      trace: ghost.snapshot(),
    }).catch(() => {});
  lastSave = performance.now();
}
function menu() {
  paused = true;
  deck.sync(true, radio);
  logTrip();
  main.hidden = false;
  $("resume").hidden = !mode;
  $("record").textContent = localStorage[key]
    ? "BEST   /   " + localStorage[key] + " S"
    : "";
  document
    .querySelector<HTMLButtonElement>("nav button:not([hidden])")
    ?.focus();
  $("tips").style.opacity = "0";
  persist();
}
menu();
function go() {
  sound ??= new Sound();
  paused = false;
  deck.sync(false, radio);
  main.hidden = true;
  tip = performance.now() + 6800;
}
$("resume").onclick = go;
document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach(
  (b) =>
    (b.onclick = () => {
      ghost.reset();
      splitUntil = 0;
      high = false;
      mode = b.dataset.mode!;
      manualWiper = false;
      wet = +(weather === 0);
      car = new Vehicle();
      time = mode === "sprint" ? -3 : 0;
      if (mode !== "sprint")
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
  if (e.code === "KeyI" && mode !== "sprint") car.toggleEngine();
  if (e.code === "KeyH") {
    hud = !hud;
    settings();
  }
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
let look = 0,
  target = 0;
onmousemove = (e) => {
  target =
    !paused && e.buttons
      ? T.MathUtils.clamp((e.clientX / innerWidth - 0.5) * 2, -1, 1)
      : 0;
};
onmouseup = () => (target = 0);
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
  } = climate(weather, time, seed, mode === "endless");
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
      if (mode === "sprint" && Math.floor(car.s / 500) > Math.floor(s / 500)) {
        split =
          Math.floor(car.s / 500) * 500 + " M   /   " + time.toFixed(2) + " S";
        splitUntil = now + 4000;
      }
      if (mode === "sprint") ghost.sample(time, car.s, car.x, car.yaw);
      if (mode === "sprint" && car.s >= 2000) {
        if (time < +(localStorage[key] || Infinity)) ghost.finish();
        ghost.reset();
        splitUntil = 0;
        localStorage[key] = Math.min(
          time,
          +(localStorage[key] || Infinity),
        ).toFixed(2);
        logTrip(true);
        mode = "";
        void set(key, null);
        menu();
        $("record").textContent =
          "FINISH " + time.toFixed(2) + " S   /   " + $("record").textContent;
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
  if (oncoming(s, x, paused ? 0 : dt, night)) {
    car.v *= 0.18;
    car.hits++;
    car.impact = 1;
  }
  track(s, wet);
  env(s, night);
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
  camera.rotation.set(-0.105, look * -1.3, 0, "YXZ");
  fog.color
    .set(0x101828)
    .lerp(dayFog, light)
    .lerp(goldFog, 0.6 * dusk)
    .lerp(mistFog, mist);
  fog.density = 0.01 + 0.002 * (1 - light) + 0.002 * water + 0.025 * mist;
  const tunnel = s % 640 > 448 && s % 640 < 576;
  sun.intensity = tunnel
    ? 0.03
    : (0.07 + 2.08 * light) * (1 - 0.78 * mist) * (1 - 0.45 * water);
  hemi.intensity = tunnel ? 0.58 : 0.48 + 1.37 * light;
  sun.color.set(0xffefd7).lerp(amberSun, dusk);
  beams.forEach((l) => {
    l.intensity =
      (tunnel ? 1 : Math.max(mist, 1 - light)) * (high ? 1550 : 685);
    l.target.position.set(l.position.x * 2, -(high ? 1.05 : 1.65), -24);
  });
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
  );
  renderer.render(scene, camera);
  rain(dt, water, wiper, v * 3.6, car.steer);
  $("hud").textContent = paused
    ? ""
    : (s / 1000).toFixed(2) +
      " KM   " +
      (mode === "sprint"
        ? time < 0
          ? Math.ceil(-time)
          : time.toFixed(2) + " S"
        : "") +
      (high ? "   HIGH" : "") +
      (car.auto ? "" : "   MT");
  if (!paused && !car.engine)
    $("hud").textContent += "   I - запустить двигатель";
  else if (!paused && car.rail && v < 1)
    $("hud").textContent +=
      car.rail === 1
        ? "   A + W - отъехать влево"
        : "   D + W - отъехать вправо";
  else if (!paused && mode !== "sprint" && v < 0.35)
    $("hud").textContent += "   I - заглушить двигатель";
  if (!paused && now < splitUntil) $("hud").textContent += "    " + split;
  $("hud").hidden = $("tips").hidden = !hud;
  if (!document.body.dataset.ready) document.body.dataset.ready = "1";
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
