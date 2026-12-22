/** Real 3D curved GPU windshield shader with dynamic water film, droplet normals, Fresnel & wiper sync. */
import * as T from "three";

export function createWindshield3D(rig: T.Group) {
  // Oversized past both A-pillars and header so no glass seam is ever visible from the driver seat.
  const W_SEG = 28;
  const H_SEG = 14;
  const X_MIN = -1.36;
  const X_MAX = 0.66;
  const X_MID = -0.35;

  const geo = new T.PlaneGeometry(1, 1, W_SEG, H_SEG);
  const pos = geo.attributes.position as T.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5; // 0..1 left to right
    const v = pos.getY(i) + 0.5; // 0..1 bottom (cowl) to top (header)
    const x = X_MIN + (X_MAX - X_MIN) * u;
    const xn = (x - X_MID) / 0.95;
    const wrap = -0.072 * xn * xn; // authentic cylindrical automotive wrap curvature
    const y = -0.322 + v * 0.72 + 0.016 * (1 - xn * xn);
    const z = -1.142 + v * 0.44 + wrap;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();

  // Dynamic GPU water texture (R = water mass, G/B = droplet normal xy, A = residual wiper film).
  const TW = 160;
  const TH = 80;
  const mass = new Float32Array(TW * TH);
  const film = new Float32Array(TW * TH);
  const texData = new Uint8Array(TW * TH * 4);
  const waterTex = new T.DataTexture(texData, TW, TH, T.RGBAFormat);
  waterTex.minFilter = T.LinearFilter;
  waterTex.magFilter = T.LinearFilter;
  waterTex.wrapS = T.ClampToEdgeWrapping;
  waterTex.wrapT = T.ClampToEdgeWrapping;

  const uniforms = {
    uWater: { value: waterTex },
    uRain: { value: 0 },
    uNight: { value: 0 },
    uLampLevel: { value: 0 },
    uLampColor: { value: new T.Color(0xffaa58) },
    uDashBright: { value: 1 },
    uTime: { value: 0 },
  };

  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uWater;
      uniform float uRain;
      uniform float uNight;
      uniform float uLampLevel;
      uniform vec3 uLampColor;
      uniform float uDashBright;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;

      void main() {
        vec3 V = normalize(vViewPos);
        vec3 N = normalize(vNormalV);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.6);

        vec4 w = texture2D(uWater, vUv);
        float mass = w.r;
        vec2 dn = (w.gb - 0.5) * 2.0;
        float film = w.a;

        // Top 2004 JDM green-smoke windshield sunstrip band (built seamlessly into 3D glass).
        float stripMask = smoothstep(0.68, 0.94, vUv.y);
        vec3 stripCol = mix(vec3(0.05, 0.12, 0.10), vec3(0.02, 0.03, 0.035), uNight);
        float stripAlpha = stripMask * mix(0.18, 0.28, uNight);

        // Soft elliptical amber dashboard reflection along lower glass edge at night.
        float dx = (vUv.x - 0.64) * 2.2;
        float dy = (vUv.y - 0.12) * 4.5;
        float dashRef = exp(-(dx * dx + dy * dy)) * uNight * uDashBright * (0.04 + 0.025 * uRain);
        vec3 dashCol = vec3(1.0, 0.42, 0.12) * dashRef;

        // Crisp droplet normal specular catch from passing sodium/mercury streetlights & sky.
        vec3 dNorm = normalize(vec3(dn.x * 3.6, dn.y * 3.6, 1.0));
        vec3 L = normalize(vec3(-0.25 + 0.25 * uLampLevel, 0.58, 0.72));
        vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
        float spec = pow(max(dot(dNorm, H), 0.0), 26.0) * smoothstep(0.14, 0.55, mass);
        float rim = length(dn) * smoothstep(0.09, 0.42, mass);

        // Ambient sheen: extremely subtle when dry, noticeable under streetlights when wet.
        vec3 glassTint = mix(vec3(0.55, 0.68, 0.66), vec3(0.08, 0.10, 0.13), uNight);
        vec3 wetCol = glassTint * (fresnel * 0.18 + film * 0.12 + rim * 0.15);
        vec3 lightSpark = uLampColor * (spec * (0.24 + 0.95 * uLampLevel) + rim * uLampLevel * 0.24);

        vec3 col = stripCol + dashCol + wetCol + lightSpark;
        float alpha = clamp(
          stripAlpha +
          dashRef * 0.7 +
          fresnel * mix(0.04, 0.12, uRain) +
          film * 0.075 +
          rim * (0.11 + 0.14 * uLampLevel) +
          spec * (0.18 + 0.36 * uLampLevel),
          0.0,
          0.46
        );
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = 2;
  rig.add(mesh);

  // Match wipers3d.ts pivot positions normalized into windshield UV space.
  const toUV = (wx: number, wy: number): [number, number] => [
    (wx - X_MIN) / (X_MAX - X_MIN),
    (wy + 0.322) / 0.72,
  ];
  const pivotsUV = [toUV(0.28, -0.326), toUV(-0.24, -0.322)];

  let seed = 1337;
  const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  // Pre-seed subtle micro-texture droplets.
  for (let i = 0; i < TW * TH; i++) {
    mass[i] = 0;
    film[i] = 0;
  }

  let acc = 0;
  return (
    dt: number,
    rain: number,
    speedKmh: number,
    steer: number,
    night: boolean,
    lampLevel: number,
    lampColor: number,
    dashBright: number,
    wiperState: { sweep: number; prevSweep: number; moving: boolean },
    sheltered = false,
  ) => {
    const safeDt = Math.min(dt, 0.1);
    uniforms.uRain.value = sheltered ? 0 : rain;
    uniforms.uNight.value = night ? 1 : 0;
    uniforms.uLampLevel.value = lampLevel;
    uniforms.uLampColor.value.setHex(lampColor);
    uniforms.uDashBright.value = dashBright;
    uniforms.uTime.value += safeDt;

    // Step water simulation at ~15 Hz to keep GPU uploads lightweight.
    acc += safeDt;
    if (acc < 0.065) return;
    const stepDt = Math.min(acc, 0.1);
    acc = 0;

    // 1. Rain accumulation & evaporation.
    const addRate = sheltered ? 0 : rain * (0.35 + speedKmh * 0.004);
    if (addRate > 0.001) {
      const drops = Math.round(28 + rain * 68);
      for (let k = 0; k < drops; k++) {
        const ix = Math.floor(rng() * TW);
        const iy = Math.floor(rng() * TH);
        const idx = iy * TW + ix;
        mass[idx] = Math.min(1, mass[idx] + 0.24 + rng() * 0.42 * rain);
      }
    }

    // 2. Mild gravity/wind downward streak advection & drying.
    const evap = rain > 0.05 && !sheltered ? 0.025 : 0.38;
    const flowShift = speedKmh > 25 ? 0.08 : 0.04;
    for (let y = 0; y < TH; y++) {
      for (let x = 0; x < TW; x++) {
        const i = y * TW + x;
        let m = mass[i] * Math.max(0, 1 - evap * stepDt);
        // Advect heavy drops gently downward (or slightly sideways with steer).
        if (m > 0.42 && y > 0) {
          const sx = Math.max(0, Math.min(TW - 1, x + (steer > 0.15 ? -1 : steer < -0.15 ? 1 : 0)));
          const below = (y - 1) * TW + sx;
          const transfer = m * flowShift;
          mass[below] = Math.min(1, mass[below] + transfer);
          m -= transfer * 0.7;
        }
        mass[i] = m;
        film[i] = Math.max(0, film[i] - stepDt * 0.16);
      }
    }

    // 3. Synchronize wiper clearing directly with real 3D wiper sweep angles!
    if (wiperState.moving) {
      const a0 = Math.min(wiperState.prevSweep, wiperState.sweep) - 0.08;
      const a1 = Math.max(wiperState.prevSweep, wiperState.sweep) + 0.08;
      for (const [pu, pv] of pivotsUV) {
        for (let y = 0; y < TH; y++) {
          const v = y / (TH - 1);
          const dy = (v - pv) * 0.61;
          for (let x = 0; x < TW; x++) {
            const u = x / (TW - 1);
            const dx = (pu - u) * (X_MAX - X_MIN);
            const r = Math.hypot(dx, dy);
            if (r < 0.08 || r > 0.86) continue;
            const ang = Math.atan2(dy, dx);
            if (ang >= a0 && ang <= a1) {
              const idx = y * TW + x;
              if (mass[idx] > 0.02) {
                film[idx] = Math.min(1, film[idx] + mass[idx] * 0.55);
              }
              mass[idx] *= 0.08;
            }
          }
        }
      }
    }

    // 4. Compute surface normal gradients into RGBA DataTexture.
    for (let y = 0; y < TH; y++) {
      const ym = Math.max(0, y - 1);
      const yp = Math.min(TH - 1, y + 1);
      for (let x = 0; x < TW; x++) {
        const xm = Math.max(0, x - 1);
        const xp = Math.min(TW - 1, x + 1);
        const i = y * TW + x;
        const gx = mass[y * TW + xp] - mass[y * TW + xm];
        const gy = mass[yp * TW + x] - mass[ym * TW + x];
        const o = i * 4;
        texData[o] = Math.min(255, Math.max(0, Math.round(mass[i] * 255)));
        texData[o + 1] = Math.min(255, Math.max(0, Math.round((gx * 0.5 + 0.5) * 255)));
        texData[o + 2] = Math.min(255, Math.max(0, Math.round((gy * 0.5 + 0.5) * 255)));
        texData[o + 3] = Math.min(255, Math.max(0, Math.round(film[i] * 255)));
      }
    }
    waterTex.needsUpdate = true;
  };
}
