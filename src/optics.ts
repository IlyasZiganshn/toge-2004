/** GPU optical lens & cinematic halation post-processing (original GLSL). */
import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

const OpticalLensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAberration: { value: 0.0018 },
    uVignette: { value: 0.36 },
    uGrain: { value: 0.022 },
    uDistort: { value: 0.032 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uAberration;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uDistort;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec2 barrel(vec2 uv, float k) {
      vec2 c = uv * 2.0 - 1.0;
      float r2 = dot(c, c);
      c *= (1.0 + k * r2) / (1.0 + 2.0 * abs(k));
      return c * 0.498 + 0.5;
    }

    void main() {
      vec2 uv = barrel(vUv, uDistort);

      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      vec2 shift = centered * uAberration * (1.0 + r2 * 4.5);

      float cr = texture2D(tDiffuse, clamp(uv + shift, 0.0, 1.0)).r;
      float cg = texture2D(tDiffuse, uv).g;
      float cb = texture2D(tDiffuse, clamp(uv - shift, 0.0, 1.0)).b;
      vec3 col = vec3(cr, cg, cb);

      // Smooth tight horizontal glass streak only on extreme night highlights (no discrete dots).
      float flareAmt = clamp(uVignette - 0.24, 0.0, 0.2) * 0.16;
      if (flareAmt > 0.002) {
        vec3 streak = vec3(0.0);
        for (int i = -6; i <= 6; i++) {
          if (i == 0) continue;
          float off = float(i) * 0.0024;
          vec3 sCol = texture2D(tDiffuse, clamp(uv + vec2(off, 0.0), 0.0, 1.0)).rgb;
          float sLum = max(0.0, dot(sCol, vec3(0.2126, 0.7152, 0.0722)) - 1.15);
          float w = 1.0 - abs(float(i)) / 7.0;
          // Diffraction scatters a fraction of entering energy, not radiance squared.
          float lum=max(.0001,dot(sCol,vec3(.2126,.7152,.0722)));
          streak+=sCol/lum*(sLum/(1.+sLum/3.5))*w;
        }
        col += streak * vec3(1.0, 0.94, 0.86) * flareAmt * 0.55;
      }

      // Subtle sin-free analog grain (zero banding or diagonal moire).
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float frameSeed = mod(floor(uTime * 24.0), 127.0) * 17.31;
      float n = hash12(gl_FragCoord.xy + vec2(frameSeed, frameSeed * 1.37)) - 0.5;
      col += n * uGrain * (1.1 - luma * 0.65);

      // Gentle optical vignette preserving crisp center road clarity.
      float vig = 1.0 - smoothstep(0.32, 0.98, length(centered * vec2(1.18, 1.05))) * uVignette;
      col *= vig;

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export function createOptics(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
) {
  const size = renderer.getSize(new T.Vector2());
  const pr0 = renderer.getPixelRatio();
  const stats = { calls: 0, tris: 0 };
  renderer.info.autoReset = false;

  const composer = new EffectComposer(renderer);
  const scenePass = new RenderPass(scene, camera);
  composer.addPass(scenePass);
  // Capture scene draw calls / tris before bloom & lens passes run.
  composer.addPass({
    enabled: true,
    needsSwap: false,
    clear: false,
    renderToScreen: false,
    setSize() {},
    render() {
      stats.calls = renderer.info.render.calls;
      stats.tris = renderer.info.render.triangles;
    },
    dispose() {},
  } as unknown as RenderPass);
  const bloom = new UnrealBloomPass(
    new T.Vector2(
      Math.max(1, Math.round(size.x * pr0 * 0.5)),
      Math.max(1, Math.round(size.y * pr0 * 0.5)),
    ),
    0.26,
    0.45,
    0.92,
  );
  // A near-field specular glint keeps its HDR scene core. Only the energy
  // admitted into the broad bloom pyramid has a finite optical shoulder.
  bloom.materialHighPassFilter.fragmentShader=bloom.materialHighPassFilter.fragmentShader.replace("gl_FragColor = mix( outputColor, texel, alpha );",
   "float excess=max(0.0,v-luminosityThreshold); float shoulder=excess/(1.+excess/3.0); vec3 scatter=texel.rgb*(shoulder/max(.0001,v)); gl_FragColor=vec4(scatter*alpha,alpha);");
  composer.addPass(bloom);
  const lens = new ShaderPass(OpticalLensShader);
  composer.addPass(lens);
  composer.addPass(new OutputPass());

  return {
    stats,
    resize(w: number, h: number, pr = 1) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      bloom.setSize(Math.max(1, Math.round(w * pr * 0.5)), Math.max(1, Math.round(h * pr * 0.5)));
    },
    render(
      enabled: boolean,
      time: number,
      night: boolean,
      speedKmh: number,
    ) {
      // Reset by main before mirror/road passes so whole-frame submission work is visible.
      if (!enabled) {
        renderer.render(scene, camera);
        stats.calls = renderer.info.render.calls;
        stats.tris = renderer.info.render.triangles;
        return;
      }
      const speedRatio = Math.min(1, speedKmh / 140);
      bloom.strength = night ? 0.22 : 0.09;
      bloom.threshold = night ? 0.96 : 1.08;
      lens.uniforms.uTime.value = time;
      lens.uniforms.uAberration.value = 0.0012 + speedRatio * 0.0020;
      lens.uniforms.uVignette.value = night ? 0.38 : 0.22;
      lens.uniforms.uGrain.value = night ? 0.013 : 0.006;
      lens.uniforms.uDistort.value = 0.022 + speedRatio * 0.016;
      composer.render();
    },
  };
}
