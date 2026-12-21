import * as T from "three";
export function sky(scene: T.Scene) {
  const canvas = document.createElement("canvas");
  canvas.width = 4096;
  canvas.height = 1024;
  const c = canvas.getContext("2d")!,
    texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const dome = new T.Mesh(
    new T.CylinderGeometry(330, 330, 518, 160, 1, true),
    new T.MeshBasicMaterial({
      map: texture,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  dome.renderOrder = -10;
  scene.add(dome);
  let last = -1;
  return (p: T.Vector3, w: number) => {
    dome.position.copy(p);
    if (w === last) return;
    last = w;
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
    if (w === 4) {
      c.fillStyle = "#c8ced0dc";
      c.fillRect(0, 0, 4096, 1024);
    }
    texture.needsUpdate = true;
  };
}
