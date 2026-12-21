import * as T from "three";
export function sky(scene: T.Scene) {
  const uniforms = {
    daylight: { value: paint(1) },
    darkness: { value: paint(3) },
    light: { value: 0 },
    haze: { value: 0 },
    sunset: { value: 0 },
    wetNight: { value: 0 },
  };
  const dome = new T.Mesh(
    new T.CylinderGeometry(330, 330, 518, 160, 1, true),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D daylight,darkness;
      uniform float light,haze,sunset,wetNight;
      varying vec2 vUv;
      void main(){
        vec3 sky=mix(texture2D(darkness,vUv).rgb,texture2D(daylight,vUv).rgb,light);
        float glow=exp(-8.*abs(vUv.y-.55))*sunset;
        sky=sky*vec3(1.,1.-.28*sunset,1.-.46*sunset)+glow*vec3(.42,.085,.008);
        // Rain clouds veil stars and moon above the ridges, but leave valley
        // windows and the far terrain below the skyline legible.
        float az=vUv.x*6.2831853;
        float aboveRidge=smoothstep(.50,.68,vUv.y);
        float band=.54+.22*sin(az*3.+vUv.y*9.)+.12*sin(az*7.-vUv.y*17.);
        vec3 cloud=mix(vec3(.008,.013,.023),vec3(.026,.033,.046),band);
        sky=mix(sky,cloud,wetNight*aboveRidge*.90);
        gl_FragColor=vec4(mix(sky,vec3(.57,.60,.62),haze),1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  dome.renderOrder = 10;
  scene.add(dome);
  return (p: T.Vector3, light: number, dusk: number, mist: number, wetNight = 0) => {
    dome.position.copy(p);
    uniforms.light.value = light;
    uniforms.haze.value = mist * 0.86;
    uniforms.sunset.value = dusk;
    uniforms.wetNight.value = wetNight;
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
    g.addColorStop(0, night ? "#030715" : w === 2 ? "#535b91" : "#4b7fb2");
    g.addColorStop(1, night ? "#2b3750" : w === 2 ? "#ffc68f" : "#dce8ec");
    c.fillStyle = g;
    c.fillRect(0, 0, 4096, 1024);
    if (night) {
      // Crisp faint starfield and soft summer moon disc above the mountain ridges.
      for (let i = 0; i < 650; i++) {
        const sx = random() * 4096,
          sy = 40 + random() ** 1.25 * 340,
          mag = random();
        c.fillStyle = mag > 0.85 ? "#fff3dc" : mag > 0.5 ? "#dbe8ff" : "#a9bfd8";
        c.globalAlpha = 0.25 + mag * 0.65;
        const r = mag > 0.9 ? 1.8 : 1.0 + mag * 0.6;
        c.fillRect(sx, sy, r, r);
      }
      c.globalAlpha = 1;
      const mx = 2780,
        my = 240;
      const mg = c.createRadialGradient(mx, my, 4, mx, my, 120);
      mg.addColorStop(0, "rgba(255,248,225,0.92)");
      mg.addColorStop(0.14, "rgba(235,240,255,0.52)");
      mg.addColorStop(0.45, "rgba(155,178,220,0.12)");
      mg.addColorStop(1, "rgba(100,130,180,0)");
      c.fillStyle = mg;
      c.fillRect(mx - 120, my - 120, 240, 240);
    }
    // Layered drifting cirrus and cumulus bands.
    for (let i = 0; i < 95; i++) {
      const cx = random() * 4096,
        cy = 140 + random() * 270,
        cw = 110 + random() * 340,
        ch = 12 + random() * 34;
      const cg = c.createRadialGradient(cx, cy, ch * 0.2, cx, cy, cw * 0.55);
      if (night) {
        cg.addColorStop(0, "rgba(56,70,98,0.18)");
        cg.addColorStop(1, "rgba(24,34,54,0)");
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
    for (let j = 0; j < 4; j++) {
      c.fillStyle = (
        night
          ? ["#222d42", "#192338", "#131d2c", "#0a1420"]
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
        if (j === 2 && night && random() < 0.48) {
          c.fillStyle = random() < 0.7 ? "#fbb771" : "#fff5cb";
          c.fillRect(
            x,
            Math.max(522, y) + random() * 37,
            1 + random() * 1.6,
            1.4,
          );
          c.fillStyle = "#131d2c";
        }
      }
    }
    // Fine variations in foliage and small roofs at the foot of the ridges.
    for (let i = 0; i < 28000; i++) {
      const x = random() * 4096,
        y = 563 + random() ** 1.6 * 118 + 11 * Math.sin(x * 0.028);
      const lit = night && random() < 0.24;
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
