// Finishing: brush-like smoothing, soft distance, shafts of sun, glow from bright paint, light spill, canvas grain.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { noiseGlsl, shared, sunDir } from './paint.js';
import { MASK } from './burst.js';
import { lite } from './touch.js';

const vert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const RAYS = lite ? 12 : 26;
// The same four neighbouring patches of nine, but the places they share are looked at only once
const ROW = [-2, -1, 0, 1, 2], at = (i, j) => `k${i + 2}${j + 2}`, nine = (f, a, b) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => f(at(a * i, b * j)))).join(' + ');
const STROKES = `vec3 strokes(vec2 px) {
          ${ROW.flatMap((i) => ROW.map((j) => `vec3 ${at(i, j)} = texture2D(tMap, vUv + px * vec2(${i}.0, ${j}.0)).rgb, ${at(i, j)}_ = ${at(i, j)} * ${at(i, j)};`)).join(' ')}
          vec3 sum = vec3(0.0), m, s; float total = 0.0, w;
          ${[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => `m = (${nine((k) => k, a, b)}) / 9.0; s = abs((${nine((k) => k + '_', a, b)}) / 9.0 - m * m); w = 1.0 / (0.00002 + pow(s.r + s.g + s.b, 2.0)); sum += m * w; total += w;`).join('\n          ')}
          return sum / total;
        }`;

export class Finish {
  constructor(renderer) {
    this.renderer = renderer;
    const opts = { type: THREE.UnsignedByteType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: opts.type, samples: lite ? 0 : 4 });
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.a = new THREE.WebGLRenderTarget(4, 4, opts);
    this.b = new THREE.WebGLRenderTarget(4, 4, opts);
    this.blur = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tMap: { value: null }, uStep: { value: new THREE.Vector2() } }, vertexShader: vert, depthTest: false, depthWrite: false,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uStep;
        void main() {
          vec4 c = texture2D(tMap, vUv) * 0.227;
          c += (texture2D(tMap, vUv + uStep * 1.385) + texture2D(tMap, vUv - uStep * 1.385)) * 0.316;
          c += (texture2D(tMap, vUv + uStep * 3.231) + texture2D(tMap, vUv - uStep * 3.231)) * 0.0703;
          gl_FragColor = c;
        }
      `,
    }));
    this.rays = new THREE.WebGLRenderTarget(4, 4, opts);
    this.shafts = new FullScreenQuad(new THREE.ShaderMaterial({ // sky brightness dragged away from the sun
      uniforms: { tDepth: { value: this.main.depthTexture }, uSunAt: { value: new THREE.Vector3() } }, vertexShader: vert, depthTest: false, depthWrite: false,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D tDepth; uniform vec3 uSunAt;
        void main() {
          vec2 d = (uSunAt.xy - vUv) / ${RAYS}.0 * 0.85, p = vUv + d * fract(sin(dot(vUv, vec2(12.99, 78.23)) * 431.0) * 437.5);
          float s = 0.0, w = 1.0, n = 0.0;
          for (int i = 0; i < ${RAYS}; i++) { s += step(0.99999, texture2D(tDepth, clamp(p, 0.001, 0.999)).x) * w; n += w; p += d; w *= ${lite ? '0.915' : '0.96'}; }
          gl_FragColor = vec4(vec3(s / n * uSunAt.z), 1.0);
        }
      `,
    }));
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: {
        uNoise: shared.uNoise,
        tMap: { value: this.main.texture }, tDepth: { value: this.main.depthTexture }, tSoft: { value: this.a.texture }, tRays: { value: this.rays.texture }, uPaint: { value: 1 }, uFine: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uGloom: { value: new THREE.Vector3(0, 1, 0) }, uMist: { value: new THREE.Vector3() }, uLift: { value: new THREE.Vector3() }, uDark: { value: 0 }, uHurt: { value: 0 }, uInk: { value: 0 }, uImpact: { value: 0 }, uLines: { value: 0 }, uSeed: { value: 0 }, uBurst: { value: 0 }, uBurstAt: { value: 5 }, uBurstCol: { value: new THREE.Color('#e8643a') },
        uStage: { value: 0 }, uShape: { value: 0 }, uWax: { value: 0 }, uCut: { value: 0 }, uSlant: { value: 0 }, uMidst: { value: new THREE.Vector2(0.5, 0.5) }, uRim: { value: new THREE.Color() },
        uSize: { value: new THREE.Vector2() }, uSunAt: { value: new THREE.Vector3() }, uNear: { value: 0.1 }, uFar: { value: 1 }, uFocus: { value: 6 },
      },
      vertexShader: vert, depthTest: false, depthWrite: false, transparent: true,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D tMap, tDepth, tSoft, tRays; uniform float uPaint, uFine, uDark, uHurt, uInk, uImpact, uLines, uSeed, uBurst, uBurstAt; uniform vec3 uBurstCol, uTint, uLift, uGloom, uMist; uniform vec2 uSize; uniform vec3 uSunAt; uniform float uNear, uFar, uFocus;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        ${noiseGlsl}
        ${MASK}
        // Kuwahara filter: each pixel takes the calmest of four neighbouring patches,
        // which gathers detail into flat, hard-edged strokes.
        ${lite ? '' : STROKES}
        ${lite ? `vec3 strokes(vec2 px) {
          vec3 sum = vec3(0.0); float total = 0.0;
          for (int q = 0; q < 4; q++) {
            vec2 dir = vec2(q < 2 ? -1.0 : 1.0, q % 2 == 0 ? -1.0 : 1.0) * px;
            vec3 m = vec3(0.0), s = vec3(0.0);
            for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) { vec3 c = texture2D(tMap, vUv + dir * (0.5 + 1.25 * vec2(float(i), float(j)))).rgb; m += c; s += c * c; } m *= 0.25; s = abs(s * 0.25 - m * m);
            float w = 1.0 / (0.00002 + pow(s.r + s.g + s.b, 2.0));
            sum += m * w; total += w;
          }
          return sum / total;
        }` : ''}
        void main() {
          vec3 on = vec3(1.0, 0.0, 0.0); // a finishing move's stage opens over the world: each is worked out only where it shows
          if (uStage != 0.0) { on = stage(vUv, uSize.x / uSize.y, noise(vUv * vec2(16.0, 9.0) * 0.9 + 4.0) * 0.7 + noise(vUv * vec2(16.0, 9.0) * 3.1) * 0.3); if (uStage > 0.0 ? on.x < 0.003 : on.x > 0.997) discard; }
          float z = texture2D(tDepth, vUv).x;
          float dist = uNear * uFar / (uFar - z * (uFar - uNear));
          vec3 sharp = texture2D(tMap, vUv).rgb, soft = texture2D(tSoft, vUv).rgb;
          if (uPaint > 0.0) sharp = mix(sharp, strokes(uSize.y / 900.0 * mix(0.8, 1.6, smoothstep(uFocus + 1.0, uFocus + 25.0, dist)) / uSize), uPaint);
          float off = smoothstep(uFocus + 14.0, uFocus + 70.0, dist) * 0.55 * step(z, 0.99999);
          vec3 col = mix(sharp, soft, off);
          // Bright paint bleeds a little warmth into its surroundings.
          float lum = dot(soft, vec3(0.3, 0.6, 0.1));
          col = 1.0 - (1.0 - col) * (1.0 - soft * vec3(1.0, 0.9, 0.68) * smoothstep(0.6, 1.0, lum) * 0.17);
          // Light spilling in from the sun's side of the frame.
          vec2 d = (vUv - uSunAt.xy) * vec2(uSize.x / uSize.y, 1.0);
          float spill = exp(-dot(d, d) * 1.5) * uSunAt.z * (1.0 - max(uStage, 0.0));
          col = 1.0 - (1.0 - col) * (1.0 - vec3(1.0, 0.88, 0.62) * spill * 0.24);
          float ray = smoothstep(0.12, 0.75, texture2D(tRays, vUv).r) * (1.0 - max(uStage, 0.0));
          col = 1.0 - (1.0 - col) * (1.0 - vec3(1.0, 0.90, 0.62) * ray * 0.20 * (1.0 - uDark)); // no sun shafts at night
          // Time of day: tint everything except what gives off its own light
          float own = 1.0 - texture2D(tMap, vUv).a, halo = 1.0 - texture2D(tSoft, vUv).a;
          vec3 lamp = col, grey = vec3(dot(col, vec3(0.3, 0.59, 0.11)));
          col = mix(col, grey, uDark * 0.35) * uTint + uLift;
          col = mix(col, lamp, clamp(own, 0.0, 1.0) * uDark);
          col = 1.0 - (1.0 - col) * (1.0 - vec3(1.0, 0.62, 0.28) * smoothstep(0.0, 0.6, halo) * (0.25 + 0.6 * uDark));
          float corner = length((vUv - 0.5) * vec2(1.0, 0.85));
          col *= 1.0 - smoothstep(0.35, 0.8, corner) * 0.45 * uDark;
          if (uHurt > 0.0) col = mix(col, vec3(0.80, 0.12, 0.16), smoothstep(0.32, 0.75, corner + (noise(vUv * 9.0) - 0.5) * 0.12) * uHurt);
          vec3 paper = vec3(0.97, 0.93, 0.82), sumi = vec3(0.10, 0.08, 0.16);
          float tone = dot(lamp, vec3(0.3, 0.59, 0.11)) + (uInk + uImpact > 0.0 ? noise(vUv * uSize / 26.0) : 0.5) * 0.14 - 0.07;
          if (uInk > 0.0) { // the world turned to ink on paper, keeping only its reds and lights
            vec3 wash = mix(sumi, mix(vec3(0.42, 0.40, 0.46), paper, smoothstep(0.50, 0.56, tone)), smoothstep(0.24, 0.30, tone));
            float red = smoothstep(0.16, 0.3, lamp.r - max(lamp.g, lamp.b));
            wash = mix(wash, vec3(0.80, 0.13, 0.17), red);
            wash = mix(wash, paper, smoothstep(0.55, 0.8, own));
            float edge = smoothstep(0.0, 0.12, uInk * 1.3 - length((vUv - 0.5) * vec2(uSize.x / uSize.y, 1.0)) - (noise(vUv * 14.0) - 0.5) * 0.25);
            col = mix(col, wash, edge);
          }
          vec2 fromMid = (vUv - 0.5) * vec2(uSize.x / uSize.y, 1.0);
          if (uBurst > 0.0) { // a painted backdrop behind whoever is gathering a blow
            float a = atan(fromMid.y + 0.05, fromMid.x), l = length(fromMid);
            float ray = noise(vec2(a * 9.0, floor(uSeed * 0.5))) * 0.6 + noise(vec2(a * 31.0, l * 3.0)) * 0.4;
            vec3 back = mix(uBurstCol * 0.16 + vec3(0.03, 0.02, 0.07), uBurstCol * 0.75, smoothstep(0.46, 0.56, ray + 0.16 - l * 0.32));
            back = mix(back, mix(uBurstCol, paper, 0.65), smoothstep(0.30, 0.0, l + (noise(vUv * 11.0) - 0.5) * 0.16) * 0.9);
            float away = smoothstep(1.3, 1.9, abs(dist - uBurstAt)) * (1.0 - smoothstep(0.55, 0.85, own));
            col = mix(col, back, away * uBurst);
          }
          if (uLines > 0.0) {
            float n = noise(vec2(atan(fromMid.y, fromMid.x) * 26.0, uSeed)), l = length(fromMid);
            col = mix(col, mix(uBurstCol, paper, 0.4), smoothstep(0.66, 0.72, n + (l - 0.62) * 0.5) * smoothstep(0.34, 0.6, l) * uLines * 0.75);
          }
          if (uImpact > 0.0) { float hard = smoothstep(0.40, 0.48, tone + clamp(own, 0.0, 1.0) * 0.5); vec3 duo = mix(uBurstCol * 0.20 + vec3(0.06, 0.03, 0.11), mix(uBurstCol, vec3(1.0, 0.80, 0.52), 0.4) * 0.86, hard); col = mix(col, duo, uImpact * 0.7); } // a breath of force: two tones of the blow's own colour, never white
          if (uGloom.x > 0.0) { // an old spirit is coming: mist along the ground, and the dark closing in. x: how much, y: how wide it stands open, z: time
            float bank = noise(vec2(vUv.x * 2.4 + uGloom.z * 0.16, vUv.y * 3.2 - uGloom.z * 0.05)) * 0.62 + noise(vec2(vUv.x * 5.2 - uGloom.z * 0.22, vUv.y * 6.0)) * 0.38;
            col = mix(col, uMist, smoothstep(0.5, 0.02, vUv.y) * smoothstep(0.18, 0.75, bank) * 0.72 * uGloom.x);
            float rim = length((vUv - 0.5) / vec2(0.868, 0.924)) / uGloom.y;
            col = mix(col, vec3(0.035, 0.018, 0.07), (0.72 * smoothstep(0.38, 0.74, rim) + 0.23 * smoothstep(0.74, 1.0, rim)) * uGloom.x);
          }
          // Canvas weave and pigment grain, fixed to the page.
          vec2 px = vUv * uSize;
          float grain = (hash(floor(px * 0.8)) - 0.5) * 0.026; if (uFine > 0.5) grain += (noise(px * vec2(0.09, 0.5)) - 0.5) * 0.008 + (noise(px * vec2(0.5, 0.09)) - 0.5) * 0.008;
          col += grain * mix(1.0, 0.12, min(uDark * 1.8, 1.0)) * smoothstep(0.0, 0.45, dot(col, vec3(0.3, 0.6, 0.1)) + 0.12); // a fixed amount would swamp dark colours
          if (uStage > 0.0) { col = mix(col, uRim, on.y * 0.9); col = mix(col, uRim, on.z * 0.45); }
          gl_FragColor = vec4(col, uStage > 0.0 ? on.x : 1.0);
        }
      `,
    }));
  }
  get passes() { return [this.blur, this.shafts, this.quad].map((q) => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), q.material)); } // for getting their paints ready
  setSize(w, h, smooth = this.main.samples) { // smooth: how many looks each edge gets
    if (smooth !== this.main.samples) { this.main.samples = smooth; this.main.dispose(); }
    this.main.setSize(w, h);
    const qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
    this.a.setSize(qw, qh); this.b.setSize(qw, qh); this.rays.setSize(qw, qh);
    this.quad.material.uniforms.uSize.value.set(w, h);
  }
  render(scene, camera, focus, over = false) { // over: on top of what is already drawn
    const r = this.renderer, u = this.quad.material.uniforms, bu = this.blur.material.uniforms;
    r.setRenderTarget(this.main); r.render(scene, camera);
    let src = this.main.texture;
    for (const k of lite ? [1.5] : [1, 2]) for (const [dst, x, y] of [[this.b, k, 0], [this.a, 0, k]]) {
      bu.tMap.value = src; bu.uStep.value.set(x / this.a.width, y / this.a.height);
      r.setRenderTarget(dst); this.blur.render(r);
      src = dst.texture;
    }
    const s = sunDir.clone().multiplyScalar(100).add(camera.position);
    const front = sunDir.dot(camera.getWorldDirection(new THREE.Vector3()));
    s.project(camera);
    u.uSunAt.value.set(s.x * 0.5 + 0.5, Math.min(s.y * 0.5 + 0.5, 1.1), THREE.MathUtils.smoothstep(front, 0.05, 0.6));
    u.uNear.value = camera.near; u.uFar.value = camera.far; u.uFocus.value = focus;
    this.shafts.material.uniforms.uSunAt.value.copy(u.uSunAt.value);
    const shine = u.uSunAt.value.z > 0.004 && u.uFine.value > 0.5; if (!shine) this.shafts.material.uniforms.uSunAt.value.z = 0; if (shine || !this.dull) { r.setRenderTarget(this.rays); this.shafts.render(r); } this.dull = !shine; // no need to draw a sun that is behind you
    const echo = u.uStage.value <= 0 && this.echo?.needs() ? this.echo : null; // the last blow of a gate (lasthit.js) belongs to the world, and a finishing move's stage lies over it
    r.setRenderTarget(echo ? echo.into(r) : null); if (over) r.autoClear = false; this.quad.render(r); if (echo) echo.draw(r, scene, camera);
  }
}
