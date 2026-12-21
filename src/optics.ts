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
      // Overscan keeps curved corners from drawing a thick black frame.
      c *= (1.0 + k * r2) / (1.0 + 2.0 * k);
      return c * 0.5 + 0.5;
    }

    void main() {
      vec2 uv = barrel(vUv, uDistort);
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      vec2 shift = centered * uAberration * (1.0 + r2 * 4.5);

      float cr = texture2D(tDiffuse, clamp(uv + shift, 0.0, 1.0)).r;
      float cg = texture2D(tDiffuse, uv).g;
      float cb = texture2D(tDiffuse, clamp(uv - shift, 0.0, 1.0)).b;
      vec3 col = vec3(cr, cg, cb);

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
  // Bound the bloom input, not the rendered scene. Tiny reflective surfaces
  // can reach high HDR values, but should not erase a whole lane after blur.
  const bright = bloom.materialHighPassFilter;
  bright.uniforms.bloomInputLimit = { value: 2.65 };
  bright.uniforms.smoothWidth.value = 0.16;
  bright.fragmentShader = bright.fragmentShader
    .replace("uniform float smoothWidth;", "uniform float smoothWidth; uniform float bloomInputLimit;")
    .replace("gl_FragColor = mix( outputColor, texel, alpha );",
      "texel.rgb *= min(1.0, bloomInputLimit / max(v, 0.001)); gl_FragColor = mix( outputColor, texel, alpha );");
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
      wetNight = 0,
    ) {
      renderer.info.reset();
      if (!enabled) {
        renderer.render(scene, camera);
        stats.calls = renderer.info.render.calls;
        stats.tris = renderer.info.render.triangles;
        return;
      }
      const speedRatio = Math.min(1, speedKmh / 140);
      bloom.strength = night ? 0.23 - 0.07 * wetNight : 0.12;
      bloom.threshold = night ? 1.05 + 0.10 * wetNight : 1.04;
      bloom.radius = night ? 0.34 - 0.03 * wetNight : 0.45;
      bright.uniforms.bloomInputLimit.value = night ? 3.25 - 0.60 * wetNight : 22;
      lens.uniforms.uTime.value = time;
      lens.uniforms.uAberration.value = 0.0012 + speedRatio * 0.0020;
      lens.uniforms.uVignette.value = night ? 0.38 : 0.22;
      lens.uniforms.uGrain.value = night ? 0.008 : 0.006;
      lens.uniforms.uDistort.value = 0.022 + speedRatio * 0.016;
      composer.render();
    },
  };
}
