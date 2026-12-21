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
let seed = Math.abs(Number(url.get("seed") || prefs.seed || 2004)) % 1000000;
let weather = prefs.weather ?? 0,
  radio = prefs.radio ?? true,
  wiper = weather === 0 ? 1 : 0,
  high = false;
$("seed").value = String(seed);
$("fov").value = prefs.fov || 64;
$("quality").value = prefs.quality || 1;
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
const fog = new T.FogExp2(0x122035, 0.012);
scene.fog = fog;
scene.background = fog.color;
const { point, angle, height } = route(seed),
  track = road(scene, point),
  env = world(scene, point),
  dash = cockpit(rig, scene, renderer),
  rain = glass(document.querySelector("#glass")!);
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
const key = "drive" + seed,
  save = await get(key).catch(() => null);
if (save) {
  Object.assign(car, save.car);
  ghost.restore(save.trace || []);
  mode = save.mode;
  time = save.time;
}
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
  $("radio").textContent = "FM 78.0   /   " + (radio ? "ON" : "OFF");
  localStorage.toge = JSON.stringify({
    weather,
    radio,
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
  wet = wiper;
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
    void set(key, { car, mode, time, trace: ghost.snapshot() }).catch(() => {});
  lastSave = performance.now();
}
function menu() {
  paused = true;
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
  main.hidden = true;
  tip = performance.now() + 6800;
}
$("resume").onclick = go;
document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach(
  (b) =>
    (b.onclick = () => {
      ghost.reset();
      splitUntil = 0;
      mode = b.dataset.mode!;
      car = new Vehicle();
      time = mode === "sprint" ? -3 : 0;
      if (mode !== "sprint")
        car.s = Math.max(0, Math.min(10000, Number(url.get("s")) || 0));
      go();
    }),
);
const keys = new Set<string>();
onkeydown = (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "Escape") {
    if (!paused) menu();
    else if (mode) go();
    return;
  }
  if (paused) return;
  if (e.code === "KeyL") high = !high;
  if (e.code === "KeyV") wiper = (wiper + 1) % 3;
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
  const night = weather === 0 || weather === 3,
    water = weather === 0;
  wet = T.MathUtils.damp(wet, +water, 0.2, dt);
  const pad = navigator.getGamepads()[0],
    down = (a: string, b: string) => +(keys.has(a) || keys.has(b));
  let gas = Math.max(down("KeyW", "ArrowUp"), pad?.buttons[7]?.value || 0),
    brake = Math.max(down("KeyS", "ArrowDown"), pad?.buttons[6]?.value || 0),
    axis = pad?.axes[0] || 0,
    right =
      Math.abs(axis) > 0.12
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
          right,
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
        mode = "";
        void set(key, null);
        menu();
        $("record").textContent =
          "FINISH " + time.toFixed(2) + " S   /   " + $("record").textContent;
        break;
      }
    }
    if (now - lastSave > 3000) persist();
    $("tips").style.opacity = now < tip ? "1" : "0";
  }
  let { s, x, v } = car;
  if (oncoming(s, x, paused ? 0 : dt, night)) {
    car.v *= 0.18;
    car.hits++;
  }
  track(s, wet);
  env(s, night);
  rig.position.copy(point(s, x + 0.31));
  rig.position.y += 1.19 + 0.003 * Math.sin(s * 2.2);
  rig.rotation.set(
    Math.atan(height(s + 0.5) - height(s - 0.5)) + car.pitch * 0.55,
    -angle(s) - car.yaw,
    car.roll * 0.5,
    "YXZ",
  );
  look = T.MathUtils.damp(look, paused ? 0 : target, 6, dt);
  camera.rotation.set(-0.105, look * -1.3, 0, "YXZ");
  fog.color.set([0x142035, 0xa8cbe5, 0xe8a27d, 0x101828, 0xc8ced0][weather]);
  fog.density = weather === 4 ? 0.035 : night ? 0.014 : 0.01;
  const tunnel = s % 640 > 448 && s % 640 < 576;
  sun.intensity = tunnel ? 0.03 : night ? 0.07 : weather === 4 ? 0.45 : 2.15;
  hemi.intensity = tunnel ? 0.58 : night ? 0.48 : 1.85;
  sun.color.set(weather === 2 ? 0xff8844 : 0xffefd7);
  beams.forEach((l) => {
    l.intensity = night || tunnel ? (high ? 1850 : 870) : 0;
    l.target.position.set(l.position.x * 2, -(high ? 1.05 : 1.65), -24);
  });
  panorama(rig.position, weather);
  dash(
    v * 3.6,
    car.rpm,
    car.gear,
    car.steer,
    night,
    radio,
    $("weather").textContent!.slice(0, 5),
  );
  sound?.update(car.rpm, v * 3.6, gas, water, radio, paused);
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
  if (!paused && now < splitUntil) $("hud").textContent += "    " + split;
  document.body.dataset.ready = "1";
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
