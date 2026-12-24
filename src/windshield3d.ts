/** High-resolution procedural GPU curved windshield shader with crisp rain droplets,
 *  elongated gravity/airflow rivulets, streetlamp/headlight bokeh catch, amber dash
 *  reflection, green-smoke JDM top sunstrip, and exact synchronized wiper sweep clearing.
 *  Zero CPU texture uploads per frame.
 */
import * as T from "three";
import { lipMounts, paneUV, type Sweep } from "./pane-contact";

export function createWindshield3D(rig: T.Group) {
  const W_SEG = 32;
  const H_SEG = 16;
  const X_MIN = -1.36;
  const X_MAX = 0.66;
  const X_MID = -0.35;

  const geo = new T.PlaneGeometry(1, 1, W_SEG, H_SEG);
  const pos = geo.attributes.position as T.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5;
    const v = pos.getY(i) + 0.5;
    const x = X_MIN + (X_MAX - X_MIN) * u;
    const xn = (x - X_MID) / 0.95;
    const wrap = -0.072 * xn * xn;
    const y = -0.322 + v * 0.72 + 0.016 * (1 - xn * xn);
    const z = -1.142 + v * 0.44 + wrap;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();

  // Compute exact pivot UV & sweep radii for both RHD wiper arcs (driver right, passenger left)
  const pivots = lipMounts.map((m) => {
    const p = paneUV(m.x, m.y);
    // Estimate UV inner/outer blade reach from arm/length at mid-stroke
    const uScale = 1 / (X_MAX - X_MIN);
    const vScale = 1 / 0.72;
    return {
      uv: new T.Vector2(p.x, p.y),
      rIn: m.arm * 0.5 * (uScale + vScale) * 0.92,
      rOut: (m.arm + m.length) * 0.5 * (uScale + vScale) * 0.98,
    };
  });

  const uniforms = {
    uFixture: { value: new T.Vector3() },
    uRain: { value: 0 },
    uNight: { value: 0 },
    uSpeed: { value: 0 },
    uSteer: { value: 0 },
    uLampLevel: { value: 0 },
    uLampColor: { value: new T.Color(0xffaa58) },
    uDashBright: { value: 1 },
    uTime: { value: 0 },
    uWetAge0: { value: 1.0 },
    uWetAge1: { value: 1.0 },
    uWiperSweep: { value: 0.0 },
    uPiv0: { value: pivots[0].uv },
    uPiv1: { value: pivots[1].uv },
    uRad0: { value: new T.Vector2(pivots[0].rIn, pivots[0].rOut) },
    uRad1: { value: new T.Vector2(pivots[1].rIn, pivots[1].rOut) },
    uAspect: { value: (X_MAX - X_MIN) / 0.72 },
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
      uniform vec3 uFixture;
      uniform float uRain;
      uniform float uNight;
      uniform float uSpeed;
      uniform float uSteer;
      uniform float uLampLevel;
      uniform vec3 uLampColor;
      uniform float uDashBright;
      uniform float uTime;
      uniform float uWetAge0;
      uniform float uWetAge1;
      uniform float uWiperSweep;
      uniform vec2 uPiv0;
      uniform vec2 uPiv1;
      uniform vec2 uRad0;
      uniform vec2 uRad1;
      uniform float uAspect;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      // Layer of static micro-droplets with realistic domed normals
      vec3 microLayer(vec2 uv, float scale, float density) {
        vec2 st = uv * scale;
        vec2 id = floor(st);
        vec2 gv = fract(st) - 0.5;
        float h = hash21(id);
        if (h > density) return vec3(0.0);
        float h2 = hash21(id + 17.3);
        vec2 offs = vec2(h - 0.5 * density, h2 - 0.5) * 0.55;
        vec2 d = gv - offs;
        // Slightly teardrop-elongated vertically
        d.y *= 0.88;
        float r = 0.14 + 0.17 * fract(h * 19.7);
        float dist = length(d);
        if (dist > r) return vec3(0.0);
        float dome = sqrt(max(0.0, 1.0 - (dist / r) * (dist / r)));
        vec2 n = (d / r) * smoothstep(r, r * 0.15, dist);
        return vec3(n, dome);
      }

      // Sliding rain rivulets pushed down by gravity and slightly sideways by airflow/steer
      vec3 rivuletLayer(vec2 uv, float t, float scaleX, float scaleY, float shear) {
        vec2 p = vec2(uv.x * scaleX + shear * uv.y, uv.y * scaleY);
        float colId = floor(p.x);
        float h = hash21(vec2(colId, 91.7));
        float speed = 0.22 + 0.35 * h;
        p.y += t * speed + h * 11.3;
        float cellY = floor(p.y);
        float seed = hash21(vec2(colId, cellY));
        vec2 f = fract(p) - 0.5;

        // Meandering horizontal wobble as drop rolls across glass
        float wobble = 0.24 * sin(uv.y * (18.0 + 14.0 * seed) + seed * 6.2831);
        vec2 d = f - vec2(wobble, 0.22 * sin(t * 1.4 + seed * 20.0));
        float dropMask = smoothstep(0.24, 0.03, length(d * vec2(1.0, 0.58)));

        // Faint wet tail directly behind the rolling bead
        float trailDist = abs(f.x - wobble);
        float trail = smoothstep(0.085, 0.0, trailDist)
          * smoothstep(-0.48, 0.08, f.y)
          * smoothstep(0.45, 0.05, f.y) * 0.35;
        float isDrop = step(0.48, seed);
        float m = (dropMask + trail) * isDrop;
        vec2 n = (d * vec2(3.8, 2.2)) * dropMask * isDrop;
        return vec3(n, clamp(m, 0.0, 1.0));
      }

      // Soft fan arc cleared by a single RHD wiper blade
      float wiperArc(vec2 uv, vec2 piv, vec2 rad, float sweepPos) {
        vec2 d = uv - piv;
        d.x *= uAspect;
        float r = length(d);
        float ang = atan(d.y, -d.x); // 0 = parked left, ~pi/2 = vertical, ~pi = swept right
        float inR = smoothstep(rad.x * 0.85, rad.x * 1.05, r) * (1.0 - smoothstep(rad.y * 0.96, rad.y * 1.08, r));
        // Sweeps roughly from 0.03 rad (parked horizontal left) to 1.40 rad (~80 deg arc)
        float inA = smoothstep(-0.02, 0.05, ang) * (1.0 - smoothstep(1.36, 1.48, ang));
        return inR * inA;
      }

      void main() {
        vec3 V = normalize(vViewPos);
        vec3 N = normalize(vNormalV);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.4);

        // Top 2004 JDM green-smoke glass sunstrip band
        float stripMask = smoothstep(0.74, 0.96, vUv.y);
        vec3 stripCol = mix(vec3(0.04, 0.11, 0.09), vec3(0.015, 0.025, 0.03), uNight);
        float stripAlpha = stripMask * mix(0.16, 0.28, uNight);

        // Soft amber dashboard reflection along lower curved glass at night
        float dx = (vUv.x - 0.64) * 2.1;
        float dy = (vUv.y - 0.13) * 4.4;
        float dashRef = exp(-(dx * dx + dy * dy)) * uNight * uDashBright * (0.042 + 0.035 * uRain);
        vec3 dashCol = vec3(1.0, 0.44, 0.12) * dashRef;

        // Subtle dry Fresnel reflection so glass always reads physically present
        vec3 glassTint = mix(vec3(0.62, 0.72, 0.70), vec3(0.10, 0.13, 0.18), uNight);
        float dryAlpha = stripAlpha + dashRef * 0.65 + fresnel * 0.055;
        vec3 dryCol = stripCol + dashCol + glassTint * fresnel * 0.16;

        if (uRain <= 0.005) {
          gl_FragColor = vec4(dryCol, clamp(dryAlpha, 0.0, 0.36));
          return;
        }

        // Exact wiper-cleared arcs (keep crisp wet corner contrast just like 01_windshield_night.jpg!)
        float arc0 = wiperArc(vUv, uPiv0, uRad0, uWiperSweep);
        float arc1 = wiperArc(vUv, uPiv1, uRad1, uWiperSweep);
        float cleared = max(arc0 * (1.0 - uWetAge0), arc1 * (1.0 - uWetAge1));
        float wetMask = clamp(1.0 - cleared * 0.90, 0.08, 1.0);

        vec2 aspectUv = vec2(vUv.x * uAspect, vUv.y);
        float shear = clamp(-uSteer * 0.35, -0.45, 0.45);
        float flowT = uTime * (0.6 + min(uSpeed, 140.0) * 0.012);

        // Multi-scale crisp droplets: dense fine mist beads + medium round drops + delicate rolling rivulets
        vec3 d1 = microLayer(aspectUv, 108.0, clamp(0.48 + uRain * 0.44, 0.0, 0.92));
        vec3 d2 = microLayer(aspectUv + vec2(0.37, 0.61), 58.0, clamp(0.34 + uRain * 0.46, 0.0, 0.86));
        vec3 d3 = microLayer(aspectUv + vec2(0.73, 0.19), 34.0, clamp(0.14 + uRain * 0.26, 0.0, 0.48));
        vec3 riv = rivuletLayer(aspectUv, flowT, 22.0, 6.8, shear);

        float dropMass = clamp((d1.z * 0.55 + d2.z * 0.85 + d3.z * 1.05 + riv.z * 0.95) * uRain * wetMask, 0.0, 1.0);
        vec2 dn = (d1.xy * 0.45 + d2.xy * 0.85 + d3.xy * 1.15 + riv.xy * 0.95) * uRain * wetMask;
        float rim = clamp(length(dn) * 1.35, 0.0, 1.0);

        // Specular catch from nearby sodium/mercury streetlamps + sky dome bounce
        vec3 dNorm = normalize(vec3(dn.x * 2.4, dn.y * 2.4, 1.0));
        vec3 L = normalize((viewMatrix * vec4(uFixture, 1.0)).xyz + vViewPos);
        vec3 H = normalize(L + V);
        float lampSpec = pow(max(dot(dNorm, H), 0.0), 28.0) * smoothstep(0.06, 0.35, dropMass);
        // Overhead sky / headlight scatter catching the upper convex lens of each droplet
        vec3 skyH = normalize(vec3(0.15, 0.72, 0.68) + V);
        float skySpec = pow(max(dot(dNorm, skyH), 0.0), 18.0) * smoothstep(0.08, 0.42, dropMass);
        float edgeGlow = rim * smoothstep(0.08, 0.40, dropMass);

        // Subtle moisture film outside wiper arc + slight streak along arc edge
        float residualFilm = (1.0 - wetMask) * 0.08 * uRain + wetMask * 0.09 * uRain;
        vec3 dropHighlight =
          mix(vec3(0.84, 0.90, 0.96), vec3(0.92, 0.96, 1.0), 0.4) * skySpec * mix(0.45, 0.32, uNight)
          + uLampColor * (lampSpec * (0.45 + 1.55 * uLampLevel) + edgeGlow * uLampLevel * 0.42);
        // Darkened outer bead edge gives true refracting glass-droplet silhouette against bright night lights
        vec3 beadBody = mix(vec3(0.18, 0.22, 0.26), vec3(0.68, 0.76, 0.82), skySpec * 0.8) * edgeGlow * 0.34;
        vec3 col = dryCol + beadBody + dropHighlight + glassTint * residualFilm * 0.42;

        float alpha = clamp(
          dryAlpha
          + residualFilm * 0.35
          + edgeGlow * (0.28 + 0.16 * uLampLevel)
          + lampSpec * (0.28 + 0.48 * uLampLevel)
          + skySpec * mix(0.24, 0.28, uNight)
          + dropMass * 0.10,
          0.0,
          0.74
        );
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.renderOrder = 2;
  rig.add(mesh);

  let wetAge0 = 1.0;
  let wetAge1 = 1.0;

  return (
    dt: number,
    rain: number,
    speedKmh: number,
    steer: number,
    night: boolean,
    lampLevel: number,
    lampColor: number,
    dashBright: number,
    wiperState: { sweep: number; prevSweep: number; moving: boolean; strokes: Sweep[] },
    sheltered = false,
    fixture = new T.Vector3(),
  ) => {
    const safeDt = Math.min(dt, 0.1);
    const activeRain = sheltered ? 0 : rain;
    uniforms.uFixture.value.copy(fixture);
    uniforms.uRain.value = activeRain;
    uniforms.uNight.value = night ? 1 : 0;
    uniforms.uSpeed.value = speedKmh;
    uniforms.uSteer.value = steer;
    uniforms.uLampLevel.value = lampLevel;
    uniforms.uLampColor.value.setHex(lampColor);
    uniforms.uDashBright.value = dashBright;
    uniforms.uTime.value += safeDt;
    uniforms.uWiperSweep.value = wiperState.sweep;

    // When wipers actively sweep, clear their arc immediately; then gradually re-accumulate rain
    if (wiperState.moving && wiperState.sweep > 0.08) {
      wetAge0 = 0.04;
      wetAge1 = 0.04;
    } else if (activeRain > 0.02) {
      const rewet = safeDt * (0.28 + activeRain * 0.55);
      wetAge0 = Math.min(1.0, wetAge0 + rewet);
      wetAge1 = Math.min(1.0, wetAge1 + rewet);
    } else {
      wetAge0 = Math.max(0.0, wetAge0 - safeDt * 0.5);
      wetAge1 = Math.max(0.0, wetAge1 - safeDt * 0.5);
    }
    uniforms.uWetAge0.value = wetAge0;
    uniforms.uWetAge1.value = wetAge1;
  };
}
