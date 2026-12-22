import { atmosphereUniforms,valleyGlsl } from "./valley-light";
import * as T from "three";
export function sky(scene: T.Scene, air:ReturnType<typeof atmosphereUniforms>) {
  const uniforms = {
    ...air,
    daylight: { value: paint(1) },
    darkness: { value: paint(3) },
    light: { value: 0 },
    haze: { value: 0 },
    sunset: { value: 0 },
  };
  const dome = new T.Mesh(
    new T.CylinderGeometry(330, 330, 518, 160, 1, true),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec2 vUv;varying vec3 vMikageWorld;
      void main(){vUv=uv;vMikageWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: valleyGlsl+`uniform sampler2D daylight,darkness;
      uniform float light,haze,sunset;
      varying vec2 vUv;
      void main(){
        vec3 sky=mix(texture2D(darkness,vUv).rgb,texture2D(daylight,vUv).rgb,light);
        float glow=exp(-8.*abs(vUv.y-.55))*sunset;
        sky=sky*vec3(1.,1.-.28*sunset,1.-.46*sunset)+glow*vec3(.42,.085,.008);
        sky=mix(sky,vec3(.57,.60,.62),haze);
        gl_FragColor=vec4(mix(sky,valleyTransfer(sky,vMikageWorld),uValleyNight),1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  dome.renderOrder = 10;
  scene.add(dome);
  return (p: T.Vector3, light: number, dusk: number, mist: number) => {
    dome.position.copy(p);
    uniforms.light.value = light;
    uniforms.haze.value = mist * 0.86;
    uniforms.sunset.value = dusk;
  };
  function paint(w: number) {
    const canvas = document.createElement("canvas");
    canvas.width = 4096;
    canvas.height = 1024;
    const c = canvas.getContext("2d")!,
      texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    const night = w === 0 || w === 3;
    let seed = 111;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const g = c.createLinearGradient(0, 0, 0, 540);
    g.addColorStop(0, night ? "#101620" : w === 2 ? "#535b91" : "#4b7fb2");
    g.addColorStop(1, night ? "#36434e" : w === 2 ? "#ffc68f" : "#dce8ec");
    c.fillStyle = g;
    c.fillRect(0, 0, 4096, 1024);
    if (night) {
      // Crisp faint starfield and restrained moon disc above the mountain ridges.
      for (let i = 0; i < 520; i++) {
        const sx = random() * 4096,
          sy = 40 + random() ** 1.3 * 330,
          mag = random();
        c.fillStyle = mag > 0.85 ? "#fff0d6" : mag > 0.5 ? "#cdd8eb" : "#899ab0";
        c.globalAlpha = 0.16 + mag * 0.48;
        const r = mag > 0.92 ? 1.6 : 0.9 + mag * 0.5;
        c.fillRect(sx, sy, r, r);
      }
      c.globalAlpha = 1;
      const mx = 2780,
        my = 235;
      const mg = c.createRadialGradient(mx, my, 3, mx, my, 92);
      mg.addColorStop(0, "rgba(255,246,220,0.82)");
      mg.addColorStop(0.16, "rgba(218,224,240,0.34)");
      mg.addColorStop(0.45, "rgba(110,126,155,0.07)");
      mg.addColorStop(1, "rgba(60,75,100,0)");
      c.fillStyle = mg;
      c.fillRect(mx - 92, my - 92, 184, 184);
    }
    // Layered drifting cirrus and cumulus bands.
    for (let i = 0; i < 95; i++) {
      const cx = random() * 4096,
        cy = 140 + random() * 270,
        cw = 110 + random() * 340,
        ch = 12 + random() * 34;
      const cg = c.createRadialGradient(cx, cy, ch * 0.2, cx, cy, cw * 0.55);
      if (night) {
        cg.addColorStop(0, "rgba(20,25,35,0.22)");
        cg.addColorStop(1, "rgba(8,10,14,0)");
      } else {
        cg.addColorStop(0, "rgba(255,252,246,0.34)");
        cg.addColorStop(1, "rgba(235,244,250,0)");
      }
      c.save();
      c.translate(cx, cy);
      c.scale(1, ch / cw);
      c.fillStyle = cg;
      c.beginPath();
      c.arc(0, 0, cw * 0.55, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    if(night){
      // Sky vault only, below the ridge horizon drawing pass. Background light
      // from the valley follows a broad low angular sector, not global exposure.
      for(const [cx,cy,rx,ry] of [[640,426,635,173],[2900,443,530,153]]){
        c.save();c.translate(cx,cy);c.scale(rx,ry);const air=c.createRadialGradient(0,0,.04,0,0,1);
        air.addColorStop(0,"rgba(46,54,63,.66)");air.addColorStop(.47,"rgba(37,47,63,.46)");air.addColorStop(1,"rgba(24,36,48,0)");
        c.fillStyle=air;c.fillRect(-1,-1,2,2);c.restore();
      }
    }
    for (let j = 0; j < 4; j++) {
      c.fillStyle = (
        night
          ? ["#263540", "#202e39", "#192630", "#121b23"]
          : ["#9eafbb", "#849daa", "#647f8b", "#415e65"]
      )[j];
      for (let x = 0; x < 4096; x++) {
        const a = (x * Math.PI) / 2048;
        const y =
          420 +
          39 * j +
          25 * Math.sin(a * 8 + j * 4) +
          13 * Math.cos(a * 17 + j) +
          6 * Math.sin(a * 39 + j) +
          3 * Math.sin(a * 121) +
          random() * 5;
        c.fillRect(x, y, 1, 650);
        if (j === 2 && night && random() < 0.014) {
          c.fillStyle = random() < 0.72 ? "#f4a85d" : "#fff0be";
          c.fillRect(
            x,
            Math.max(522, y) + random() * 37,
            1 + random() * 1.4,
            1.3,
          );
          c.fillStyle = "#192630";
        }
      }
    }
    // Fine variations in foliage and small roofs at the foot of the ridges.
    for (let i = 0; i < 28000; i++) {
      const x = random() * 4096,
        y = 563 + random() ** 1.6 * 118 + 11 * Math.sin(x * 0.028);
      const lit = night && random() < 0.0025;
      c.fillStyle = lit
        ? random() > 0.5
          ? "#ffdca7"
          : "#ffb862"
        : night
          ? "#101b29"
          : "#809294";
      c.globalAlpha = lit ? 0.85 : random() * 0.46;
      c.fillRect(x, y, lit ? 1.6 : 2 + random() * 8, 1 + random() * 3);
    }
    c.globalAlpha = 1;
    texture.needsUpdate = true;
    return texture;
  }
}
