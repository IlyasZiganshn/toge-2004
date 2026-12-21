import * as T from "three";
export function sky(scene: T.Scene) {
  const uniforms = {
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
      vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D daylight,darkness;
      uniform float light,haze,sunset;
      varying vec2 vUv;
      void main(){
        vec3 sky=mix(texture2D(darkness,vUv).rgb,texture2D(daylight,vUv).rgb,light);
        float glow=exp(-8.*abs(vUv.y-.55))*sunset;
        sky=sky*vec3(1.,1.-.28*sunset,1.-.46*sunset)+glow*vec3(.42,.085,.008);
        gl_FragColor=vec4(mix(sky,vec3(.57,.60,.62),haze),1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  dome.renderOrder = -10;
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
    g.addColorStop(0, night ? "#030715" : w === 2 ? "#535b91" : "#5485b4");
    g.addColorStop(1, night ? "#354058" : w === 2 ? "#ffc68f" : "#e2edf0");
    c.fillStyle = g;
    c.fillRect(0, 0, 4096, 1024);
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
