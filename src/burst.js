// Finishing moves as little painted scenes. While one plays, whoever fights is drawn on a stage of their own:
// a painted place with a sky and a floor, which opens over the world like a brush stroke and is cut open again by the blow.
// Nothing of the world is on the stage, so no wall, tree, bank or water can ever get in the way.
// Everything here runs on real time and is a smooth function of it, so it looks the same at any frame rate.
import * as THREE from 'three';
import { lite } from './touch.js';
import { toon } from './paint.js';
import { BLOW, END, HUSH, SCENES, ease, hill, ring } from './scenes.js';

const { clamp, lerp } = THREE.MathUtils, LAYER = 3, TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// deep: what stands behind the slime. mid: shapes. light: the brightest paint, still a colour. warm: small sparks
const OWN = {
  l4: ['#1d2358', '#3f64a8', '#e8b765', '#ffd890'], needle: ['#33265c', '#b8567c', '#ffb384', '#ffe2a0'], drum: ['#2a1a4e', '#7a4a9c', '#e0a452', '#ffe07a'],
  quake: ['#2a2430', '#8a5436', '#d99a4e', '#9fd08a'], star: ['#1a1a52', '#6b4aa6', '#e88fa6', '#ffe08a'], cine: ['#141d4c', '#3a5ca0', '#a9c6e8', '#ffdc96'],
};
const TASTE = { shadow: ['#1c1346', '#6a49b0', '#bd9be6', '#ff9ec4'], ember: ['#34102c', '#a83436', '#f09a48', '#ffd76a'], tide: ['#08285a', '#1f78b4', '#86d2e4', '#ffe3a0'], stone: ['#33203a', '#a8643a', '#f0b866', '#a9d878'] };
const KINDS = { l4: 0, needle: 1, drum: 2, quake: 3, star: 4, cine: 5 };

// Finishing moves that land without a stage still draw back, spring and settle
const STRIKE = {
  l4: { up: 0.8, wide: 1.2, lean: 0.1 }, needle: { up: 0.8, wide: 0.82, long: 1.6, back: -0.2 }, drum: { up: 1.2, wide: 0.9, lean: 0.2 },
  quake: { up: 1.22, wide: 0.92, lean: 0.1, flare: 0.1 }, star: { y: 0.1, up: 1.42, wide: 0.8, lean: 0.12, flare: -0.2 },
};
const SETTLE = { l4: 0.16, needle: 0.14, drum: -0.62, quake: -0.7, star: -0.55 }; // how it springs once the blow has landed. Pounding ones flatten first
const HOP = { l4: 0.22, needle: 0, drum: 0.5, quake: 0.62, star: 0 };
const PARTS = ['y', 'up', 'wide', 'long', 'lean', 'roll', 'back', 'side', 'flare', 'tail', 'size', 'tip'], REST = { y: 0, up: 1, wide: 1, long: 1, lean: 0, roll: 0, back: 0, side: 0, flare: 0, tail: 0, size: 1, tip: 0 };
const mix = (a, b, k) => { const o = {}; for (const n of PARTS) o[n] = lerp(a[n] ?? REST[n], b[n] ?? REST[n], k); return o; };

const NOISE = /* glsl */ `
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

const backVert = /* glsl */ `
  varying vec3 vDir;
  void main() { vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); vDir = transpose(mat3(viewMatrix)) * (v.xyz / v.w); gl_Position = vec4(position.xy, 0.99999, 1.0); }`;
// Each place is a paint of its own: one paint that knew them all took a graphics card longer to prepare than everything else in the game together
const PLACES = 7, backFrag = /* glsl */ `
  varying vec3 vDir;
  const float uKind = float(KIND); uniform float uT, uK, uR, uHigh, uMan, uQuiet, uRun, uFast; uniform vec3 uDeep, uMid, uLight, uWarm, uFwd, uAim, uFoot, uAt; uniform vec4 uBeat;
  ${NOISE}
  const float PI = 3.14159265;
  float fbm(vec2 p) { return noise(p) * 0.6 + noise(p * 2.3 + 7.1) * 0.28 + noise(p * 5.1 + 3.7) * 0.12; }
  float soft(float e, float d) { return smoothstep(e, -e, d); }
  // a heap of cloud with a scalloped top. returns how far inside we are
  float heap(vec2 p, float base, float size, float seed) {
    float x = p.x * size + seed, n = noise(vec2(x * 0.5, seed));
    return base + n * 0.30 + (abs(sin(x * 2.3 + n * 3.0)) * 0.30 + abs(sin(x * 5.3 + seed)) * 0.13) / size - p.y;
  }
  float ringAt(float r, float at, float w) { return smoothstep(w, w * 0.25, abs(r - at)); }
  void main() {
    vec3 side = normalize(cross(uFwd, vec3(0.0, 1.0, 0.0))); float ahead = max(dot(vDir, uFwd), 0.05);
    vec2 p = vec2(dot(vDir, side), vDir.y) / ahead;                       // the sky, as a flat picture: 0,0 is straight ahead on the horizon
    float below = uFoot.y - cameraPosition.y, t = vDir.y < -1e-4 ? below / vDir.y : 1e4; bool floor_ = vDir.y < -1e-4 && t < 9000.0;
    vec3 g3 = cameraPosition + vDir * t - uFoot; vec2 g = vec2(dot(g3, side), dot(g3, uFwd)); float far = length(vDir.xz) * t, r = length(g), ang = atan(g.y, g.x);
    float n = fbm(p * 5.0 + 3.0), big = fbm(p * 1.7 + 11.0), glow = 0.0; vec3 col = uDeep;
    float haze = floor_ ? smoothstep(6.0, 34.0, far) : 1.0;

    #if KIND == 0
    {                                                     // FULL MOON: a still lake and a moon that fills
      vec2 q = p; bool lake = p.y < 0.0; if (lake) { float w = noise(vec2(g.x * 0.8, g.y * 2.2 - uT * 0.9)) - 0.5; q = vec2(p.x + w * 0.05 * (1.0 + 6.0 * -p.y), -p.y); }
      vec2 c = vec2(0.0, 0.19 + 0.02 * uK); float R = 0.25, l = length(q - c), rough = (fbm(q * 14.0) - 0.5) * 0.009;
      col = mix(uDeep, uMid * 0.8, smoothstep(0.62, -0.05, q.y + (n - 0.5) * 0.3));
      col = mix(col, mix(uMid, uLight, 0.35), exp(-max(l - R, 0.0) * 7.0) * 0.55 * (0.35 + 0.65 * uK));                           // its halo
      vec2 s = q * 26.0, i = floor(s); float star = step(0.93, hash(i)) * soft(0.09, length(fract(s) - 0.5) - 0.09); col = mix(col, uLight, star * 0.7 * step(R + 0.03, l));
      float disc = soft(0.004, l - R + rough), wax = mix(0.35, 2.25, smoothstep(0.0, 0.85, uK)) * R, lit = disc * smoothstep(-0.012, 0.012, length(q - c - vec2(-wax, 0.02)) - R * 1.02 + rough);
      float sea = smoothstep(0.50, 0.62, fbm(q * 8.0 + 4.0)) * 0.30 + smoothstep(0.04, 0.0, abs(l - R * 0.93)) * 0.08;
      col = mix(col, mix(uDeep, uMid, 0.55), disc); vec3 moon = mix(uLight, uWarm, smoothstep(R, 0.0, l) * 0.55); col = mix(col, mix(moon, mix(uMid, uLight, 0.45), sea), lit); glow = lit * 0.22;
      for (int k = 0; k < 2; k++) { float f = float(k), y = 0.10 - f * 0.055, band = smoothstep(0.04, 0.0, abs(q.y - y - 0.02 * sin(q.x * 5.0 + f * 2.0))) , cl = smoothstep(0.50, 0.58, fbm(vec2(q.x * 3.0 + uT * (0.10 + f * 0.08) + f * 5.0, q.y * 20.0)) * 0.6 + band * 0.34); vec3 cc = mix(uDeep, uMid, 0.55 + f * 0.25); col = mix(col, cc, cl * band); glow *= 1.0 - cl * band; }
      if (lake) { col = mix(col, uDeep, 0.35 + 0.2 * smoothstep(0.0, 0.5, -p.y)); float w = noise(vec2(g.x * 1.1, g.y * 5.0 - uT)); col = mix(col, mix(uMid, uLight, 0.4), step(0.80, w) * 0.4 * haze);
        for (int k = 0; k < 3; k++) { float age = uT - uBeat[k]; if (uBeat[k] >= 0.0 && age > 0.0) col = mix(col, mix(uMid, uLight, 0.7), (ringAt(r, age * 3.2 + 0.4, 0.10) + ringAt(r, age * 2.1 + 0.2, 0.06)) * exp(-age * 2.4)); } glow *= 0.4; }
      else col = mix(col, uDeep * 0.8, smoothstep(0.012, 0.0, p.y - 0.02 - 0.035 * noise(vec2(p.x * 9.0, 1.0)) - 0.02 * noise(vec2(p.x * 40.0, 2.0))) * step(0.0, p.y));  // the far shore
    }
    #elif KIND == 1
    {                                              // NEEDLE: a painted scroll of hills and reeds, pulled past from the side
      float haste = clamp(uFast, 0.0, 1.0); vec2 c = vec2(0.30, 0.17); float l = length(p - c);
      col = mix(mix(uMid, uLight, 0.62), mix(uDeep, uMid, 0.75), smoothstep(0.0, 0.46, p.y + (n - 0.5) * 0.12)); col = mix(col, mix(uLight, uWarm, 0.45), exp(-max(l - 0.12, 0.0) * 5.5) * 0.7); col = mix(col, mix(uLight, uWarm, 0.75), soft(0.004, l - 0.12 + (n - 0.5) * 0.008)); glow = soft(0.004, l - 0.12) * 0.2;
      float band = smoothstep(0.55, 0.62, fbm(vec2(p.x * 1.3 + uRun * 0.01, p.y * 16.0))) * smoothstep(0.03, 0.12, p.y); col = mix(col, mix(uMid, uLight, 0.42), band * 0.55); glow *= 1.0 - band;
      for (int k = 0; k < 3; k++) { float f = float(k), x = p.x * (2.2 + f * 1.1) + uRun * (0.03 + 0.045 * f) + f * 7.3, h = 0.135 - f * 0.045 + 0.075 * (noise(vec2(x, f)) - 0.35) + 0.018 * noise(vec2(x * 5.0, f + 3.0)); vec3 cc = mix(mix(uMid, uLight, 0.34 - 0.18 * f), uDeep, 0.22 + 0.26 * f); cc = mix(cc, mix(uMid, uLight, 0.5), smoothstep(0.018, 0.0, h - p.y) * 0.45); col = mix(col, cc, soft(0.004, p.y - h)); glow *= 1.0 - soft(0.004, p.y - h); }
      float x = p.x * 26.0 + uRun * 0.9, i = floor(x), rh = 0.05 + 0.05 * hash(vec2(i, 5.0)), reed = soft(0.10, abs(fract(x + p.y * 2.0 * haste) - 0.5) - 0.10 * (1.0 - p.y / rh)) * step(p.y, rh); col = mix(col, uDeep * 0.8, reed * (1.0 - 0.5 * haste));
      if (floor_) { vec2 q = vec2(g.x * mix(0.8, 0.10, haste), g.y * mix(1.4, 3.4, haste)); float w = fbm(q + 3.0); col = mix(mix(uDeep, uMid, 0.42), mix(uMid, uLight, 0.28), smoothstep(0.42, 0.62, w)); col = mix(col, uDeep, smoothstep(0.64, 0.74, fbm(q * 1.7 + 9.0)) * 0.5); col = mix(col, mix(uMid, uLight, 0.6), smoothstep(0.72, 0.76, noise(q * vec2(1.4, 3.0) + 5.0)) * 0.45); col = mix(col, mix(uDeep, uMid, 0.6), smoothstep(8.0, 30.0, far)); }
      float dash_ = noise(vec2(p.x * 1.1 + uRun * 0.55, p.y * 46.0)); col = mix(col, mix(uLight, uWarm, 0.2), smoothstep(0.80, 0.84, dash_) * haste * 0.6);
    }
    #elif KIND == 2
    {                                              // THUNDER DRUM: a drum as wide as a yard, under a storm
      col = mix(mix(uMid, uLight, 0.30), uDeep, smoothstep(-0.02, 0.55, p.y + (n - 0.5) * 0.25));
      float hit = 0.0; for (int k = 0; k < 3; k++) if (uBeat[k] >= 0.0) hit = max(hit, step(uBeat[k], uT) * exp(-max(uT - uBeat[k], 0.0) * 5.0)); hit *= 1.0 - 0.6 * uQuiet;
      for (int k = 0; k < 4; k++) { float f = float(k), way = mod(f, 2.0) < 0.5 ? 1.0 : -1.0, h = heap(vec2(p.x * way + uT * 0.05 * (f + 1.0) + f * 0.7, p.y), 0.26 - f * 0.12, 2.2 + f * 0.7, f * 3.7 + 1.0), in_ = soft(0.008, -h);
        vec3 body = mix(mix(uDeep, uMid, 0.75 - f * 0.17), uDeep * 0.8, smoothstep(0.02, 0.32, h + (n - 0.5) * 0.2)); body = mix(body, mix(uMid, uLight, 0.45), smoothstep(0.045, 0.0, h) * (0.55 - 0.1 * f)); body = mix(body, mix(uMid, uLight, 0.6), hit * 0.28 * smoothstep(0.4, 0.0, h)); col = mix(col, body, in_);
        if (k == 1) for (int b = 0; b < 3; b++) if (uBeat[b] >= 0.0) { float age = uT - uBeat[b], x0 = b == 0 ? -0.36 : b == 1 ? 0.38 : -0.14, jag = (noise(vec2(p.y * 9.0, float(b) * 7.0)) - 0.5) * 0.17 + (noise(vec2(p.y * 34.0, float(b) * 3.0)) - 0.5) * 0.045, d = abs(p.x - x0 - jag - (0.4 - p.y) * 0.12), run = step(0.55 - age * 7.0, p.y) * smoothstep(-0.02, 0.05, p.y), on = step(0.0, age) * exp(-age * 2.6);
          float fork = abs(p.x - x0 - jag - (0.4 - p.y) * 0.12 - max(0.26 - p.y, 0.0) * 0.8 * (b == 1 ? 1.0 : -1.0)); fork = p.y < 0.26 ? fork : 1.0; float bolt = soft(0.004, min(d, fork + 0.005) - 0.015 * on); col = mix(col, mix(uLight, uWarm, 0.7), bolt * run * smoothstep(0.02, 0.2, on)); col = mix(col, mix(uMid, uLight, 0.5), exp(-d * 9.0) * smoothstep(0.55 - age * 7.0, 0.85 - age * 7.0, p.y) * smoothstep(0.02, 0.24, p.y) * on * 0.6); glow = max(glow, bolt * run * on * 0.4); } }
      if (floor_) { float wave = 0.0; for (int k = 0; k < 3; k++) if (uBeat[k] >= 0.0) { float age = uT - uBeat[k]; if (age > 0.0) wave += (ringAt(r, 0.3 + age * 6.5, 0.22) + 0.6 * ringAt(r, 0.2 + age * 4.2, 0.15)) * exp(-age * 3.4); }
        const float R = 3.5; float grain = fbm(g * vec2(1.4, 1.4) + 5.0); vec3 skin = mix(mix(uMid, uLight, 0.62), mix(uMid, uLight, 0.36), smoothstep(0.35, 0.65, grain)); skin = mix(skin, mix(uDeep, uMid, 0.6), smoothstep(1.2, R, r) * 0.45);
        float curl = sin(ang * 3.0 + r * 2.4 - 0.6), mark = soft(0.06, abs(r - 1.55) - 0.62) * smoothstep(0.25, 0.42, curl); skin = mix(skin, mix(uDeep, uMid, 0.55), mark * 0.85); skin = mix(skin, mix(uLight, uWarm, 0.5), min(wave, 1.0) * 0.8);
        vec3 rim = mix(uDeep, uMid, 0.45 + 0.25 * grain); vec2 st = vec2(fract(ang / TAU_ * 36.0) - 0.5, (r - R - 0.24) * 3.0); rim = mix(rim, mix(uLight, uWarm, 0.3), soft(0.05, length(st) - 0.26)); vec3 out_ = mix(uDeep * 0.75, mix(uDeep, uMid, 0.45), smoothstep(0.5, 0.62, fbm(vec2(g.x * 0.25 + uT * 0.1, g.y * 0.5)))); 
        float cloud = heap(p, -0.045, 3.4, 21.0); vec3 fl = r < R ? skin : r < R + 0.48 ? rim : out_; col = mix(fl, col, r < R + 0.48 ? 0.0 : smoothstep(9.0, 24.0, far)); }
    }
    #elif KIND == 3
    {                                              // EARTH BELL: a bronze bell swings over ringing earth
      vec2 top = vec2(0.0, 0.50); float sway = -0.10 * sin(uK * TAU_ * 1.42) * smoothstep(0.0, 0.25, uK) * (1.0 - smoothstep(0.85, 1.0, uK) * 0.5), cs = cos(sway), sn = sin(sway); vec2 b = mat2(cs, sn, -sn, cs) * (p - top) / 0.86;
      float l = length(p - vec2(0.0, 0.20)), pulse = l * 11.0 - uT * 3.4 - max(uR, 0.0) * 9.0, bandy = abs(fract(pulse + (n - 0.5) * 0.35) - 0.5) * 2.0;
      col = mix(mix(uDeep, uMid, 0.22), mix(uMid, uLight, 0.62), exp(-l * 4.2)); col = mix(col, mix(uMid, uLight, 0.30), smoothstep(0.34, 0.66, bandy) * smoothstep(0.95, 0.15, l) * 0.42); col = mix(col, mix(uMid, uLight, 0.5), smoothstep(0.90, 0.97, bandy) * smoothstep(0.8, 0.2, l) * (0.15 + 0.5 * uK));
      float y = -b.y, prof = y < 0.02 ? 0.0 : 0.150 * smoothstep(0.02, 0.11, y) + 0.030 * smoothstep(0.08, 0.36, y) + 0.055 * pow(smoothstep(0.30, 0.47, y), 2.0), in_ = soft(0.004, max(abs(b.x) - prof, y - 0.47)), u1 = b.x / max(prof, 0.01);
      float strap = soft(0.004, max(abs(b.x) - 0.012, max(y - 0.05, -y - 0.9))) + soft(0.004, abs(length(b - vec2(0.0, 0.012)) - 0.030) - 0.010); col = mix(col, mix(uDeep, uMid, 0.55), min(strap, 1.0));
      vec3 bronze = mix(mix(uDeep, uMid, 0.85), mix(uMid, uLight, 0.65), smoothstep(-0.25, -0.62, u1 + (n - 0.5) * 0.35)); bronze = mix(bronze, uDeep, smoothstep(0.35, 0.95, u1 + (n - 0.5) * 0.3) * 0.62); bronze = mix(bronze, mix(uLight, uWarm, 0.35), smoothstep(0.05, 0.0, abs(u1 + 0.66)) * 0.7);
      float line = soft(0.0025, min(min(abs(y - 0.135), abs(y - 0.262)), min(abs(y - 0.278), abs(y - 0.415))) - 0.0045); bronze = mix(bronze, uDeep, line * 0.7);
      vec2 st = vec2(fract(asin(clamp(u1, -1.0, 1.0)) * 3.2) - 0.5, fract((y - 0.145) / 0.037) - 0.5); if (y > 0.145 && y < 0.256) bronze = mix(bronze, mix(uLight, uWarm, 0.2), soft(0.08, length(st) - 0.24) * 0.8); 
      float seal = length(vec2(b.x, y - 0.345)) ; bronze = mix(bronze, mix(uMid, uLight, 0.75), soft(0.003, abs(seal - 0.034) - 0.005) + soft(0.003, seal - 0.013)); col = mix(col, bronze, in_); col = mix(col, uDeep * 0.6, soft(0.004, abs(length(vec2(b.x / 0.24, (y - 0.47) / 0.020)) - 0.4) - 0.4) * step(0.462, y) * step(y, 0.482));
      for (int k = 0; k < 2; k++) { float f = float(k), h = 0.085 - f * 0.05 + 0.05 * sin(p.x * (4.0 + f * 3.0) + f * 2.0) + 0.012 * noise(vec2(p.x * 24.0, f)) - p.y; col = mix(col, mix(mix(uDeep, uMid, 0.55 - f * 0.25), uWarm * 0.6, 0.22) + smoothstep(0.012, 0.0, h) * uMid * 0.35, soft(0.004, -h)); }
      if (floor_) { float wave = 0.0; for (int k = 0; k < 3; k++) if (uBeat[k] >= 0.0) { float age = uT - uBeat[k]; if (age > 0.0) wave += ringAt(r, 0.3 + age * 5.0, 0.3) * exp(-age * 2.6); }
        float q = r * 1.05 + (fbm(g * 0.9) - 0.5) * 0.7, i = floor(q), f = fract(q); vec3 a = mix(uDeep, uMid, 0.35 + 0.4 * hash(vec2(i, 3.0))); a = mix(a, mix(uMid, uLight, 0.55), smoothstep(0.14, 0.05, f) * 0.75); a = mix(a, uDeep, smoothstep(0.80, 1.0, f) * 0.6); a = mix(a, uDeep * 0.9, step(0.76, noise(g * vec2(3.0, 9.0))) * 0.4); a = mix(a, mix(uDeep, uWarm, 0.55), smoothstep(0.54, 0.62, fbm(g * 0.7 + 9.0)) * 0.75); a = mix(a, mix(uLight, uWarm, 0.3), min(wave, 1.0) * 0.6); col = mix(a, mix(mix(uDeep, uMid, 0.4), uWarm * 0.6, 0.15), smoothstep(6.0, 26.0, far)); }
    }
    #elif KIND == 4
    {                                              // FALLING STAR: high over the clouds, with every star streaming past
      float fall = uT * 0.12 + uK * uK * 0.55 + max(uR, 0.0) * 3.2, long_ = 0.05 + 0.55 * uK * uK + max(uR, 0.0);
      col = mix(mix(uDeep, uMid, 0.55), uDeep * 0.75, smoothstep(-0.1, 0.55, p.y + (n - 0.5) * 0.2)); col = mix(col, mix(uMid, uLight, 0.5), smoothstep(0.20, -0.22, p.y) * 0.6); float milk = p.y - 0.18 - p.x * 0.55, way = smoothstep(0.24, 0.0, abs(milk) + (big - 0.5) * 0.3); col = mix(col, mix(uMid, uLight, 0.22), way * 0.6); col = mix(col, uDeep, smoothstep(0.55, 0.66, fbm(p * 6.0 + 20.0)) * way * 0.5);
      for (int k = 0; k < 3; k++) { float f = float(k), den = 16.0 + f * 11.0, x = p.x * den + f * 3.3, i = floor(x), h = hash(vec2(i, f + 2.0)), y = p.y * (0.55 + 0.22 * f) - fall * (0.6 + 0.4 * f) + h * 7.0, j = floor(y * 1.6), v = fract(y * 1.6), sz = 0.10 + 0.25 * hash(vec2(i, j)); float tail = smoothstep(long_, 0.0, v - 0.04) * smoothstep(0.0, 0.03, v); col = mix(col, mix(uLight, uWarm, h), step(0.45, hash(vec2(i + 7.0, j))) * soft(0.10, abs(fract(x) - 0.5) - sz * 0.35 * tail) * tail * (0.45 + 0.18 * f)); }
      vec2 d = p - uAt.xy; float a = atan(d.x, d.y), l = length(d);        // the star it is turning into, and the tail that streams up from it
      float w = 0.045 + max(d.y, 0.0) * 0.50, ts = d.x - d.y * 0.42, tail = smoothstep(w, w * 0.35, abs(ts) + (noise(vec2(ts * 34.0, d.y * 2.0 - uT * 6.0)) - 0.5) * 0.10) * smoothstep(-0.02, 0.05, d.y) * smoothstep(0.75 * uK + 0.02, 0.1, d.y) * smoothstep(0.45, 0.95, uK); col = mix(col, mix(uMid, uLight, 0.55), tail * 0.8); col = mix(col, mix(uLight, uWarm, 0.6), smoothstep(0.42, 0.1, abs(ts) / w) * tail * 0.75);
      float tn = uT * 0.35 - 0.2, sec = abs(fract((a + tn) / 1.2566371) - 0.5) * 1.2566371, R = 0.05 + 0.20 * smoothstep(0.05, 0.75, uK); vec2 v = l * vec2(sin(0.62831853 - sec), cos(0.62831853 - sec));   // five points, each half folded onto the next
      float e = dot(v - vec2(0.0, R), normalize(vec2(0.95, 0.42))), show = smoothstep(0.05, 0.25, uK) * (1.0 - smoothstep(0.0, 0.25, uR)); vec3 gold = mix(uLight, uWarm, 0.7); e += (n - 0.5) * 0.008;
      col = mix(col, mix(uMid, uLight, 0.45), exp(-max(e, 0.0) * 9.0) * 0.6 * show); float body = soft(0.004, e) * show; col = mix(col, gold, body); col = mix(col, mix(uMid, uLight, 0.55), soft(0.006, e + 0.030) * show); col = mix(col, mix(uDeep, uMid, 0.75), soft(0.02, e + 0.085) * show); glow = body * soft(0.01, -e - 0.03) * 0.25;
      for (int k = 0; k < 3; k++) { float f = float(k), h = heap(vec2(p.x + uT * 0.04 * (f - 1.0) + f, p.y + 0.05 - max(uR, 0.0) * 1.1), -0.36 - f * 0.10, 2.6 + f * 0.6, f * 5.1 + 2.0); vec3 c = mix(mix(uMid, uLight, 0.34 - f * 0.10), mix(uDeep, uMid, 0.55 - 0.15 * f), smoothstep(0.0, 0.16, h + (n - 0.5) * 0.1)); col = mix(col, c, soft(0.006, -h)); }
    }
    #elif KIND == 6
    {                                              // FALLING STAR, over the edge: fields far below, seen down through layers of cloud
      vec2 e = g * 0.16; float field = fbm(e * 1.3 + 2.0); vec2 plot = floor(vec2(e.x + 0.25 * noise(e * 2.0), e.y * 0.8) * 2.2); vec3 land = mix(mix(uDeep, uMid, 0.55), mix(uMid, uLight, 0.36), hash(plot)); land = mix(land, mix(uDeep, uMid, 0.35), smoothstep(0.55, 0.62, field)); float road = abs(g.x - sin(g.y * 0.22) * 2.2 + 5.0); land = mix(land, mix(uMid, uLight, 0.75), soft(0.12, road - 0.5) * 0.8);
      float tuft = noise(g * vec2(2.2, 5.0)); land = mix(land, uDeep, smoothstep(0.66, 0.78, tuft) * 0.35 * smoothstep(24.0, 6.0, t)); float aim = r + (n - 0.5) * 0.25; land = mix(land, mix(uLight, uWarm, 0.5), (soft(0.05, abs(aim - 3.3) - 0.10) + 0.8 * soft(0.05, abs(aim - 2.1) - 0.07)) * smoothstep(0.35, 0.7, uK)); land = mix(land, mix(uDeep, uMid, 0.75), smoothstep(12.0, 70.0, t) * 0.55); col = floor_ ? land : mix(uDeep, uMid, 0.7);
      for (int k = 0; k < 4; k++) { float f = float(k), high = 5.5 + f * 8.0, s = (uFoot.y + high - cameraPosition.y) / min(vDir.y, -0.02); if (s < 0.4 || cameraPosition.y < uFoot.y + high) continue; vec3 c3 = cameraPosition + vDir * s - uFoot; vec2 q = c3.xz * 0.30 + f * 13.7; float puff = fbm(q) + 0.10 * noise(q * 5.0), hole = smoothstep(0.7, 3.6, length(c3.xz)), on = soft(0.035, 0.53 - puff * (0.55 + 0.55 * hole)) * smoothstep(0.6, 3.0, s); vec3 cl = mix(mix(uMid, uLight, 0.62), mix(uLight, uWarm, 0.18), smoothstep(0.50, 0.72, puff)); col = mix(col, cl, on * 0.86); }
      vec3 o = normalize(vec3(vDir.x, 0.0, vDir.z)); float an = atan(vDir.z, vDir.x), rad = length(vDir.xz) / max(-vDir.y, 0.05), line = noise(vec2(an * 34.0, rad * 1.3 - uT * 7.0)); col = mix(col, mix(uMid, uLight, 0.75), smoothstep(0.76, 0.82, line) * smoothstep(0.22, 0.7, rad) * uFast * 0.6);
    }
    #else
    {                                                               // MOONLIT CROSSING: silver grass under a low moon
      vec2 c = vec2(-0.20, 0.20); float R = 0.20, l = length(p - c), rough = (n - 0.5) * 0.012, disc = soft(0.004, l - R + rough);
      col = mix(uDeep, uMid * 0.95, smoothstep(0.5, -0.04, p.y + (big - 0.5) * 0.35)); col = mix(col, mix(uMid, uLight, 0.5), exp(-max(l - R, 0.0) * 6.0) * 0.6); vec2 s = p * 24.0; col = mix(col, uLight, step(0.94, hash(floor(s))) * soft(0.09, length(fract(s) - 0.5) - 0.08) * 0.7 * step(R + 0.04, l));
      col = mix(col, mix(mix(uLight, uWarm, 0.75), mix(uMid, uLight, 0.7), smoothstep(0.50, 0.62, fbm(p * 9.0)) * 0.5), disc); glow = disc * 0.2;
      float cl = smoothstep(0.52, 0.60, fbm(vec2(p.x * 2.4 + uT * 0.06, p.y * 15.0 + 3.0))) * smoothstep(0.09, 0.0, abs(p.y - 0.17 + 0.06 * sin(p.x * 3.0))); col = mix(col, mix(uDeep, uMid, 0.8), cl * 0.85); glow *= 1.0 - cl;
      for (int k = 0; k < 3; k++) { float f = float(k), x = p.x * (130.0 - f * 34.0) + f * 9.0 + sin(uT * 1.7 + p.x * 5.0 + f) * (1.0 + p.y * 22.0) * 0.9, i = floor(x), h = (0.030 + 0.045 * hash(vec2(i, f)) * (1.0 + f * 0.7)) * (1.0 - 0.75 * abs(fract(x) - 0.5) * 2.0) - f * 0.012 + 0.012; col = mix(col, mix(mix(uDeep, uMid, 0.75 - f * 0.25), uLight, smoothstep(0.02, 0.0, h - p.y) * 0.45), soft(0.003, p.y - h)); }
      if (floor_) { float wind = noise(vec2(g.x * 0.35 - uT * 1.1, g.y * 0.22)), tuft = noise(vec2(g.x * 6.0 + wind * 2.0, g.y * 1.5)); col = mix(mix(uDeep, uMid, 0.42), mix(uMid, uLight, 0.32), smoothstep(0.48, 0.66, tuft * 0.55 + wind * 0.5)); col = mix(col, uDeep, smoothstep(0.62, 0.72, noise(vec2(g.x * 7.0, g.y * 1.3 + 9.0))) * 0.45); col = mix(col, mix(uDeep, uMid, 0.5), smoothstep(10.0, 40.0, far) * 0.6); }
    }
    #endif
    if (uKind < 3.5 || uKind > 4.5 && uKind < 5.5) if (floor_) col = mix(col, uDeep * 0.55, smoothstep(0.62, 0.30, r / (1.0 + uHigh * 0.5)) * 0.62 / (1.0 + uHigh * 1.2)); // where it stands
    vec2 at = p - uAt.xy; col = mix(col, uDeep * 0.8, smoothstep(0.17, 0.05, length(at * vec2(1.0, 0.92)) + (n - 0.5) * 0.05) * (uKind < 0.5 ? 0.26 : uKind < 4.5 ? 0.5 : 0.0) * uAt.z);              // a darker wash close behind, so the body always reads
    gl_FragColor = vec4(min(col, vec3(0.94, 0.90, 0.80)), 1.0 - glow);
  }`.replaceAll('TAU_', '6.2831853');

// The shape the stage opens and closes in. `size` is how far the opening must grow before it reaches a point
export const MASK = /* glsl */ `
  uniform float uStage, uShape, uWax, uCut, uSlant; uniform vec2 uMidst; uniform vec3 uRim;
  float reach(vec2 p, float n) {
    float l = length(p), a = atan(p.x, p.y);
    if (uShape < 0.5) { float s = fract((a + uSlant) / 6.2831853); return min(s, (1.0 - s) * 2.4) * 0.95 + l * 0.12 + (n - 0.5) * 0.06; }                          // round, from tip to tip
    if (uShape < 1.5) { float c = cos(uSlant), s = sin(uSlant); vec2 q = mat2(c, s, -s, c) * p; return abs(q.x) * 1.15 + q.y * q.y * 0.22 + (n - 0.5) * 0.05; } // a slit
    if (uShape < 2.5) return l * (0.86 + 0.24 * abs(fract(a * 1.7507) - 0.5) * 2.0) + (n - 0.5) * 0.08;                                      // a cracked ring
    if (uShape < 3.5) return l * 0.86 + 0.15 * smoothstep(0.35, 0.65, abs(fract(l * 3.2) - 0.5) * 2.0) + (n - 0.5) * 0.04;                   // ring after ring
    if (uShape < 4.5) return l * (0.92 - 0.26 * cos(a * 5.0)) + (n - 0.5) * 0.05;                                                          // a star
    float c = cos(uSlant), s = sin(uSlant); return abs(p.x * c + p.y * s) + (n - 0.5) * 0.07;                                              // one long cut
  }
  // x: how much of the stage is here. y: the bright edge of the blow. z: the wet edge as it is painted in
  vec3 stage(vec2 uv, float aspect, float n) {
    vec2 p = (uv - uMidst) * vec2(aspect, 1.0); float from = uShape < 0.5 || uShape > 4.5 ? length(p * vec2(0.92, 1.0)) : uShape < 1.5 ? uv.x * aspect : uShape < 2.5 ? length(p) * (0.94 + 0.12 * sin(length(p) * 22.0)) : uShape < 3.5 ? uv.y * 1.2 : (1.0 - uv.y) * 1.2; // each opens its own way: out from the slime, from the side, in rings, from the ground, from the sky
    float in_ = uWax - (from + (n - 0.5) * 0.16), out_ = uCut - reach(p, n), on = smoothstep(0.0, 0.012, in_) * (uCut > 0.0 ? smoothstep(0.012, 0.0, out_) : 1.0);
    return vec3(on, uCut > 0.0 ? smoothstep(uShape < 0.5 ? -0.028 / (0.6 + length(p)) : uShape > 4.5 ? -0.045 : -0.075, -0.010, out_) : 0.0, smoothstep(0.07, 0.0, in_));
  }`;

// A small thing drawn in paint for the funny part: stars that circle a giddy head, and a drop of sweat
function props(scene) {
  const gold = toon({ shade: '#e8922c', lit: '#fff0a0', glow: '#ffd060', texture: 0.2, alwaysLit: 1, emit: 0.7 }), wet = toon({ shade: '#4aa6d8', lit: '#e4fbff', glow: '#a5e6ff', texture: 0.1, alwaysLit: 1, emit: 0.4 });
  const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, r = i % 2 ? 0.055 : 0.125; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  const star = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }), bead = new THREE.LatheGeometry([[0.001, 0.15], [0.022, 0.09], [0.055, 0.02], [0.062, -0.025], [0.04, -0.07], [0.001, -0.085]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
  return [star, star, star, bead].map((g, i) => { const m = new THREE.Mesh(g, i < 3 ? gold : wet); m.visible = false; m.layers.enable(LAYER); scene.add(m); return m; });
}

export class Theatre {
  constructor(game) {
    this.game = game; const c = () => ({ value: new THREE.Color() }), v = () => ({ value: new THREE.Vector3() }), f = () => ({ value: 0 });
    const u = (this.u = { uT: f(), uK: f(), uR: f(), uHigh: f(), uMan: f(), uQuiet: f(), uRun: f(), uFast: f(), uDeep: c(), uMid: c(), uLight: c(), uWarm: c(), uFwd: v(), uAim: v(), uFoot: v(), uAt: v(), uBeat: { value: new THREE.Vector4(-1, -1, -1, -1) } });
    this.places = Array.from({ length: PLACES }, (_, i) => new THREE.ShaderMaterial({ defines: { KIND: i }, uniforms: u, vertexShader: backVert, fragmentShader: backFrag, depthTest: false, depthWrite: false }));
    this.back = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), this.places[0]);
    if (lite) {
      this.low = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.easel = new THREE.Mesh(this.back.geometry, this.places[0]); this.easel.frustumCulled = false; this.easel.layers.set(LAYER);
      this.print = new THREE.ShaderMaterial({ uniforms: { tLow: { value: this.low.texture }, uOne: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.99999, 1.0); }', fragmentShader: 'uniform sampler2D tLow; uniform vec2 uOne; void main() { gl_FragColor = texture2D(tLow, gl_FragCoord.xy * uOne); }', depthTest: false, depthWrite: false }); this.places.push(this.print);
    }
    this.back.frustumCulled = false; this.back.renderOrder = -1000; this.back.visible = false; this.back.layers.set(LAYER); game.scene.add(this.back);
    this.lens = new THREE.PerspectiveCamera(36, 1, 0.1, 400); this.props = props(game.scene);
    this.on = null; this.act = null; this.seen = []; this.eye = null; this.mid = new THREE.Vector3(); this.spot = new THREE.Vector3(); this.from = new THREE.Vector3();
    const { slime, person } = game.hero; slime.pose = (dt) => this.pose(slime, dt); person.tip = () => this.tip(person);
  }
  // From the first frame until you may move again. Nobody can act or be hurt meanwhile
  get locked() { return !!this.on && !this.on.free; }
  // Time still to go before the scene lets the blow fall, counted so that it lands on BLOW
  get gather() { const o = this.on; return BLOW - (o.m.plunge ? 0.27 : o.m.hits[0]); }
  // The view effects should turn towards
  get view() { const o = this.on; return o?.whole && o.cut < 0 ? this.lens : this.game.camera; }

  // m: the move. go: lets the blow fall
  start(m, flavours, go) { const id = m.as ?? m.id, g = this.game; this.begin(id, flavours, g.hero.human); this.on.m = m; this.on.go = go; this.troupe(); this.cast(); return BLOW + 0.1; }
  // The swordsman's entrance: he and everyone he will cut are on the stage together, where they really stand
  cross(foes) {
    const g = this.game, h = g.hero; if (g.charge) { g.charge = null; h.hold(null); } this.begin('cine', [], true); this.on.foes = foes;
    this.mid.copy(h.position); for (const s of foes) this.mid.add(s.position); this.mid.divideScalar(foes.length + 1); this.mid.y = Math.min(h.position.y, ...foes.map((s) => s.position.y)); // he may be changing in the air
    let wide = 3.4; for (const s of foes) wide = Math.max(wide, s.position.distanceTo(this.mid) + 1.2); this.on.wide = wide; this.eye = h.position.clone(); g.burstAt = g.clock; this.cast(); this.aim(0);
  }
  begin(id, flavours, human) {
    const g = this.game; this.stop(); const S = SCENES[id];
    this.on = { id, S, t: 0, now: 0, cut: -1, cutFor: S.wipe, human, base: g.hero.position.y, cam: g.look?.yaw ?? 0, still: !g.shots.on, beat: 0, wide: 4, bits: 0 }; this.act = { id, stage: true };
    this.dress(id, flavours, human); this.u.uBeat.value.set(-1, -1, -1, -1); g.shots.clear();
  }
  // Up to four real foes take their marks. Only the picture of them is moved: in the world they stay where they are
  troupe() {
    const g = this.game, p = g.hero.position, o = this.on; o.marks = g.spirits.filter((s) => s.solid && s.position.distanceTo(p) < 12).sort((a, b) => a.position.distanceTo(p) - b.position.distanceTo(p)).slice(0, o.S.foes.length); o.foes = o.marks;
  }
  // Which side of his foe he stops on: left and right in turn, but always where nobody stands between him and the view
  stand(s, n, r) {
    this.aim(Math.min(this.on.now, 1.49)); const cam = this.lens, yaw = this.on.cam, base = yaw, c = cam.position, like = n % 2 ? -1 : 1; let best = base, top = -1e9;
    for (let i = 0; i < 12; i++) {
      const a = base + (i / 12) * TAU, dx = s.position.x + Math.sin(a) * r - c.x, dz = s.position.z + Math.cos(a) * r - c.z, L = Math.hypot(dx, dz) || 1; let gap = 1.3;
      for (const o of this.on?.foes ?? []) { const x = o.position.x - c.x, z = o.position.z - c.z, near = (x * dx + z * dz) / L; if (near > 0 && near < L + 0.1) gap = Math.min(gap, Math.abs(x * dz - z * dx) / L - o.def.radius * 0.6); }
      const v = this.spot.set(c.x + dx, s.position.y + 0.6, c.z + dz).project(cam), out = v.z > 1 ? 9 : Math.max(0, Math.abs(v.x) - 0.6) * 12 + Math.max(0, -0.75 - v.y) * 12; // never off the edge of the picture
      const score = gap - out + 0.25 * like * Math.sin(a - base) - 0.1 * Math.max(0, Math.cos(a - base)) + (n === -1 ? 0.8 * Math.cos(a - base) : 0); if (score > top) { top = score; best = a; }
    }
    return best;
  }
  dress(id, flavours, man) {
    const own = OWN[id], last = TASTE[flavours.at(-1)], first = TASTE[flavours[0]], u = this.u, k = new THREE.Color();
    ['uDeep', 'uMid', 'uLight', 'uWarm'].forEach((n, i) => { const c = u[n].value.set(own[i]); if (man && id !== 'cine') c.lerp(k.set(OWN.cine[i]), last ? 0.3 : 0.5); if (last) c.lerp(k.set((i === 3 && flavours.length > 1 ? first : last)[i === 3 && flavours.length > 1 ? 2 : i]), i ? 0.8 : 0.66); });
    this.back.material = this.places[KINDS[id]]; u.uMan.value = man ? 1 : 0; u.uQuiet.value = this.game.flashes ? 0 : 1;
  }
  // Who and what stands on the stage. Asked again each time, because clothes and growths change
  cast() {
    const g = this.game, h = g.hero, on = (o) => o?.traverse?.((q) => q.layers.enable(LAYER));
    on(h.slime.root); on(h.person.root); on(h.aura); h.person.ribbons.forEach((r) => on(r.mesh)); this.extras?.forEach(on);
    for (const k of ['pool', 'shades', 'blasts']) g.strokes[k].forEach((s) => on(s.m)); on(g.flourish.mesh); on(g.bursts.mesh);
    this.on?.foes?.forEach((s) => { if (!this.seen.includes(s)) { this.seen.push(s); on(s.root); } });
  }
  // The blow lands: it cuts the stage open and the world shows through
  open() {
    const o = this.on; if (o && o.cut < 0) { o.cut = 0; this.u2().uSlant.value = o.id === 'l4' ? 2.4 : o.id === 'needle' ? 1.5708 : o.id === 'cine' ? 0.9 : 0; } if (this.act && !this.act.stage && this.act.hit < 0) this.act.hit = 0;
  }
  // Something else needs the screen: get out of the way quickly, but never in one frame
  leave() { const g = this.game; if (g.charge) { g.charge = null; g.hero.hold(null); } g.hero.slime.staged = false; if (this.on) { g.sound.score.stop(); this.on.cutFor = Math.min(this.on.cutFor, 0.2); this.on.free = true; this.open(); } this.eye = null; }
  // Everything back at once: the end of the scene, a new game, or back to the title
  stop() {
    const h = this.game.hero, s = h.slime; if (this.on) { this.game.sound.score.stop(this.on.t >= END ? 0.12 : 0.05); s.show = null; s.paint.uniforms.uCalm.value = 0; s.staged = false; } this.on = null; this.eye = null; this.act = null; this.back.visible = false; this.props.forEach((m) => { m.visible = false; });
    this.seen.forEach((q) => q.root.traverse((k) => k.layers.disable(LAYER))); this.seen = []; h.twist = 0; h.lift = 0; s.root.scale.setScalar(1); if (this.tall) { h.person.root.scale.copy(this.tall); this.tall = null; } this.pose(s, 0);
  }
  // Moves that land without a stage
  plain(m) { if (this.on) return; const id = m.as ?? m.id; if (STRIKE[id]) this.act = { id, D: m.plunge ? 0.3 : m.hits[0] * 1.07, t: 0, hit: -1 }; }

  // Once a frame, on real time, before the game steps
  tick(raw) {
    const g = this.game, o = this.on, a = this.act; this.grip = o?.id === 'star' && !o.go && o.cut < 0 ? 24 : 8; // the view falls with it
    if (a && !a.stage) { a.t += raw; if (a.hit >= 0) a.hit += raw; else if (a.t > (a.id === 'star' ? 1.4 : a.D + 0.5)) a.hit = 0; if (a.hit > 0.55) this.act = null; }
    if (!o) return;
    o.t += raw; o.now += raw * (o.free ? 1 : this.slow(o.t)); const S = o.S, t = o.t, p = g.hero.position, cue = (n, at) => t >= at && !(o.did ??= {})[n] && (o.did[n] = true);
    if (o.cut >= 0) o.cut += raw;
    if (o.cut >= 0 && !o.free) this.finish();
    if (o.free) { if (o.cut >= o.cutFor) this.stop(); return; }
    if (g.echo?.on && o.cut >= 0) { o.free = true; g.sound.score.stop(); g.hero.slime.show = null; return; } // that was the gate's last foe: its echo begins from this blow, and has the rest of the time to itself
    if (o.id !== 'cine' && !['ward', 'walk', 'train', 'open'].includes(g.phase)) return this.leave();
    g.fight.still(); g.safe = Math.max(g.safe, 0.2); g.freeze = 0; g.slow.t = 0; g.impact = 0; g.lines = 0;
    if (cue('hush', BLOW - HUSH)) { g.sound.hush?.(HUSH); if (S.world && !o.still) g.shots.cut({ hold: END - BLOW + HUSH - 0.3, w: 5, ...S.world, yaw: this.clear(S.world.yaw) }); } // the world's own view is made ready while nobody can see it
    if (o.beat < (S.beats?.length ?? 0) && t >= S.beats[o.beat]) { this.u.uBeat.value.setComponent(o.beat++, o.now); g.sound.bounce(); }
    if (o.id === 'quake') [0.12, 0.54, 0.96].forEach((at, i) => { if (cue(`sip${i}`, at)) g.cry?.('hop', { rate: 0.95 - i * 0.12, urgent: true }); });
    if (o.id === 'star' && cue('gulp', 0.4)) g.cry?.('ouch', { rate: 1.3, urgent: true });
    if (o.id === 'needle' && cue('go', 1.17)) g.sound.dash();
    if (o.cut < 0) this.dust(o, raw); else {
      const at = (x, h, z) => [p.x + x, p.y + h, p.z + z];
      if (!o.hurt) o.hurt = g.spirits.filter((s) => !s.gone && s.flash > 0.2);
      if (S.puffs && t > S.puffs[0] && t < S.puffs[1] && (o.bits += raw) > 0.03) { o.bits = 0; const a = t * 13; g.flourish.put(0, ...at(0, 0.5, 0), Math.sin(a) * 3.5, 1.2, Math.cos(a) * 3.5, '#fff0d0', 0.11, 0.4, { drag: 2.5 }); }
      if (cue('end', { l4: 2.36, needle: 2.5, drum: 2.52, quake: 2.68, star: 2.7, cine: 2.62 }[o.id])) {
        if (o.id !== 'l4') for (let i = 0; i < (o.id === 'cine' ? 22 : 12); i++) { const a = o.id === 'cine' ? o.cam + Math.sin(i * 5) * 0.5 : i * 0.524, v = o.id === 'cine' ? 2 + (i % 5) * 0.8 : 2.4; g.flourish.put(0, ...at(0, o.id === 'cine' ? 1.6 : 0.3, 0), Math.sin(a) * v, 1.2 + (i % 3) * 0.7, Math.cos(a) * v, ['#ffb0c0', '#fff6dc', '#ffd9a0'][i % 3], 0.09, 0.9, { g: 1.6, drag: 1.4 }); }
        g.sound.bounce(); g.cry?.({ l4: 'call', needle: 'hop', drum: 'yay', quake: 'hop', star: 'yay' }[o.id] ?? 'hop', { urgent: true, rate: o.id === 'l4' ? 0.85 : 1.15 });
      }
    }
    if (o.id !== 'cine' && !o.go && o.cut < 0) { const m = o.m, b = g.fight.body; if (m.plunge) { if (t < BLOW) { p.y = Math.max(p.y, o.base + 0.6); b.grounded = false; } else { p.y = g.tide.floor(p.x, p.z); b.grounded = true; } } if (t > BLOW + 0.3) this.open(); } // a falling star lands on the beat, from however high it began
    if (o.id === 'cine' && this.eye) this.eye.lerpVectors(this.eye, this.mid, 1 - Math.exp(-5 * raw));
    if (t >= END) { g.fight.cancel(); g.safe = Math.max(g.safe, 0.5); g.streak && (g.streak.last = Math.max(g.streak.last, -99)); this.stop(); } // and you have your body back
  }
  // Foes thrown up by a blow fall only when they land. If they are the last of the gate, they fall at the blow, so its echo begins there and not after the scene
  finish() {
    const g = this.game, left = g.spirits.filter((s) => s.alive); if (g.echo.on || g.phase !== 'ward' || g.lull > 0 || g.pulse < g.road.waves[g.stage].length - 1) return;
    if (!left.length || left.some((s) => s.hp > 0 || s.keepAlive || s.def.boss)) return; left.forEach((s) => s.fall()); left.forEach((s) => g.downed(s));
  }
  // How fast painted time runs on the stage
  slow(t) { const [a, b] = this.on.S.slow; return 1 - 0.78 * ease(a - 0.12, a + 0.08, t) * (1 - ease(b + 0.16, b + 0.3, t)); }
  // How fast the world runs. It stands still until the blow, then comes back up to speed without a jolt
  pace() { const o = this.on, t = o.t; return o.cut < 0 ? 1 : 0.16 + 0.84 * ease(BLOW + 0.1, END, t); }
  // Petals and streaks. The hero's own place is where the paint is, so on a flight they stream backwards past it
  dust(o, raw) {
    if (o.still) return; const g = this.game, t = o.t, p = g.hero.position, c = '#' + this.u.uLight.value.getHexString(), w = '#' + this.u.uWarm.value.getHexString(), f = o.cam, dir = (x, y, z) => [Math.sin(f) * z + Math.cos(f) * x, y, Math.cos(f) * z - Math.sin(f) * x]; o.bits += raw * this.slow(t); if (o.bits < 0.03) return; o.bits = 0; const r = () => Math.random() - 0.5;
    const put = (k, a, v, col, size, life, how) => { const [x, y, z] = dir(...a); g.flourish.put(k, p.x + x, p.y + y, p.z + z, ...dir(...v), col, size, life, how); };
    if (o.id === 'l4' && t > 0.95) put(0, [r() * 2.4, r() * 1.6 + 0.4, r()], [0.5 + r(), 0.7, r()], Math.random() < 0.5 ? c : w, 0.07 + Math.random() * 0.06, 0.9, { drag: 0.4 });
    if (o.id === 'needle') { if (t > 0.4 && t < 1.1) put(0, [1.6 + r(), 0.4 + r(), r()], [-2.6, 0, 0], c, 0.06, 0.4, { drag: 0 }); if (t > 1.17 && t < 1.88) for (let i = 0; i < 2; i++) put(i ? 0 : 2, [0.9 - Math.random() * 1.6, 0.4 + r() * 1.3, r() * 1.4], [-11 - Math.random() * 7, r() * 0.6, 0], i ? w : c, i ? 0.08 : 0.5, 0.34, { drag: 0.5 }); }
    if (o.id === 'quake' && t < 1.4 && hill(0.0, 0.5, t) + hill(0.44, 0.92, t) + hill(0.86, 1.36, t) > 0.2) { const a = Math.random() * TAU, R = 2.6; put(Math.random() < 0.5 ? 0 : 2, [Math.sin(a) * R, 0.6 + Math.abs(Math.cos(a)) * 1.4, 1.2 + r()], [-Math.sin(a) * R * 2.4, r(), -1.6], c, 0.1, 0.4, { drag: 0 }); }
    if (o.id === 'star' && t > 0.8) put(Math.random() < 0.6 ? 2 : 0, [r() * 1.6, -0.4 - Math.random(), r() * 1.6], [r(), 9 + Math.random() * 6, r()], Math.random() < 0.5 ? c : w, 0.22, 0.4, { drag: 0.2 });
    if (o.id === 'drum' && t > 1.3) put(1, [r() * 1.8, 0.2 + r(), r() * 1.8], [r() * 2, 1.5, r() * 2], w, 0.13, 0.6, { drag: 0.6 });
  }
  // A side to watch from with no wall or pillar between you and the view
  clear(yaw) {
    const g = this.game, h = g.hero, run = this.on?.id === 'needle' ? 5.4 : 0, p = this.spot.copy(h.position), d = 6.5; p.x += Math.sin(h.heading) * run; p.z += Math.cos(h.heading) * run; const open = (a) => { const y = g.look.yaw + a, x = Math.sin(y), z = Math.cos(y); let room = 9; for (const b of g.world.blockers) { const dx = b.x - p.x, dz = b.z - p.z, k = clamp(dx * x + dz * z, 0, d); room = Math.min(room, Math.hypot(dx - x * k, dz - z * k) - b.r); } for (const s of g.spirits) if (s.alive) { const dx = s.position.x - p.x, dz = s.position.z - p.z, k = dx * x + dz * z; if (k > 0.4) room = Math.min(room, Math.hypot(dx - x * Math.min(k, d), dz - z * Math.min(k, d)) - s.def.radius); } return room; };
    let best = yaw[1], top = -99; for (const a of [yaw[1], 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2]) { const s = Math.min(open(a), 0.8) - Math.abs(a - yaw[1]) * 0.12; if (s > top + 0.01) { top = s; best = a; } } return [best + yaw[0] - yaw[1], best];
  }

  // The gathering is over
  release() { const o = this.on; if (o) o.go = null; }
  // The blow lands. The bass comes first, so that the last blow of a gate knows it has been heard
  struck(m) { const o = this.on, id = m.as ?? m.id; if (o && !o.go && o.id === id && o.cut < 0) { this.game.sound.drop?.(o.S.drop); const tr = this.game.hero.person.trail; if (tr) tr.life = 0.06; /* time is slow now, and the ribbon would hang before the view */ this.u.uBeat.value.z = o.now; this.open(); } else if (this.act && !this.act.stage && this.act.id === id && this.act.hit < 0) { this.act.hit = 0; this.game.sound.smack(); } }

  // The big strokes of a finishing move pass close to the view, so their hearts are coloured and not white
  soft(c) { return { edge: c.edge, core: '#' + new THREE.Color(c.core).lerp(new THREE.Color(c.edge), 0.42).getHexString() }; }

  // The shape of the body now, on a stage or off it. k: how much of it to use
  shape() {
    const a = this.act, o = this.on;
    if (a?.stage) { if (!o) return null; const q = { ...REST, ...o.S.body(o.t, o.human) }; if (o.cut >= 0 && this.game.tide.deep(this.game.hero.position.x, this.game.hero.position.z)) q.y += 0.45 * ease(BLOW, BLOW + 0.12, o.t) * (1 - ease(2.75, END, o.t)); /* it floats, so deep water does not hide it */ if (o.still && o.cut < 0 && (o.id === 'star' || o.id === 'drum')) { q.lean *= 0.15; q.tip *= 0.15; q.face = 0.2; } /* seen from the front, so it must not turn its face away */ const k = ease(0, 0.16, o.t) * (o.free ? 1 - ease(0, o.cutFor, o.cut) : 1 - ease(END - 0.14, END - 0.01, o.t)); return { q: o.still ? mix(REST, { ...q, size: lerp(1, q.size, 0.4) }, 0.75) : q, k, face: q.face }; }
    const at = (t) => mix({ ...REST, y: HOP[a.id] * hill(-a.D * 0.3, a.D * 1.35, t), up: 1 + 0.16 * hill(-a.D * 0.2, a.D * 1.1, t) }, STRIKE[a.id], ease(0, 1, clamp(t / a.D, 0, 1))); let q = at(a.t), k = ease(0, a.D * 0.7, a.t);
    if (a.hit >= 0) { const j = SETTLE[a.id] * Math.sin(a.hit * 21) * Math.exp(-a.hit * 7.5); q = mix(q, { up: 1 + j, wide: 1 - j * 0.55, roll: -j * 0.25 }, ease(0, a.id === 'needle' ? 0.3 : 0.24, a.hit)); k *= 1 - ease(0.36, 0.54, a.hit); }
    return { q, k };
  }
  // Which way it is turned, away from where it is heading
  turn(f, k) {
    const h = this.game.hero, o = this.on; if (f === null || f === undefined || !o) { h.twist = 0; return; }
    h.twist = wrap(o.cam + (o.cut < 0 ? 0 : this.game.shots.yaw.x) + f - h.heading) * (o.t < 1 ? ease(0, 0.2, o.t) : 1 - ease(END - 0.2, END - 0.01, o.t)) * (o.free ? 1 - ease(0, o.cutFor, o.cut) : k > 0 ? 1 : 0);
  }
  pose(s, dt) {
    const a = this.act && this.shape(), u = s.paint.uniforms, h = this.game.hero, o = this.on; if (!a) { if (this.was) { u.uFlare.value = 0; u.uPull.value.set(0, 0, 0); h.twist = 0; h.lift = 0; s.tilt.position.x = s.tilt.position.z = 0; this.was = false; } return; }
    this.was = true; const { q, k } = a, S = s.size, y = q.y * S, b = s.soft; if (this.act.stage) { this.turn(a.face, k); s.show = o.free ? null : o.S.show(o.t); u.uCalm.value = o.cut < 0 ? 1 : 0; s.root.scale.setScalar(lerp(1, q.size, k)); }
    b.scale.set(lerp(b.scale.x, q.wide * S, k), lerp(b.scale.y, q.up * S, k), lerp(b.scale.z, q.wide * q.long * S, k)); b.position.y += y * k; b.position.x = q.side * S * k; b.position.z += -q.back * S * k; b.rotation.x = lerp(b.rotation.x, q.lean, k); b.rotation.z = lerp(b.rotation.z, q.roll, k);
    s.tilt.position.set(q.side * S * k, s.tilt.position.y + y * k, -q.back * S * k);
    const was = this.last ?? q, up = clamp((q.up + q.y - was.up - was.y) / Math.max(dt, 0.004), -9, 9); s.sprout.rotation.x += clamp(up * 0.08 - (this.act.stage && q.lean > 1 ? 0.5 : 0), -0.9, 0.9) * k; s.sprout.rotation.z -= clamp((q.roll - was.roll) / Math.max(dt, 0.004) * 0.12, -0.7, 0.7) * k; this.last = q; // the leaves are left behind
    u.uFlare.value = q.flare * k; u.uGrab.value.set(0, 0.4, -0.5); u.uPull.value.set(0, 0.05, -q.tail * k); u.uWobble.value = lerp(u.uWobble.value, 0.06 + Math.min(0.5, Math.abs(up) * 0.08), k);
    if (s.move && s.wielded && (o || this.act.id === 'needle')) { const [x, z] = o ? o.S.hone ?? [1, 1] : [0.52, 1], f = o ? ease(BLOW - 0.1, BLOW + 0.12, o.t) : 0, W = s.wielded.scale, e = lerp(x, this.act.id === 'needle' ? 0.52 : 1, f); W.x *= e; W.y *= e; W.z *= lerp(z, 1, f); if (o && !o.free) W.multiplyScalar(1 - 0.96 * ease(BLOW + 0.03, BLOW + 0.16, o.t)); }
    this.high = y * k; if (!h.human) h.lift = 0;
  }
  // The swordsman has bones, so he is moved, tipped and squashed whole. Called by him once he has taken his pose
  tip(p) {
    const h = this.game.hero, a = this.act?.stage && h.human && this.shape(), r = p.root; if (!a) return; this.tall ??= r.scale.clone(); const { q, k } = a, b = this.tall, soft = this.on.cut < 0 ? 0.35 : 1, s = lerp(1, q.size, k); this.turn(a.face, k); this.high = 0;
    r.scale.set(b.x * s * (1 + (q.wide - 1) * k * soft), b.y * s * (1 + (q.up - 1) * k * soft), b.z * s * (1 + (q.wide - 1) * k * soft)); r.rotation.x += q.tip * k; r.rotation.z += q.roll * k; r.position.y += q.y * k; r.position.x += q.side * k * Math.cos(r.rotation.y); r.position.z -= q.side * k * Math.sin(r.rotation.y);
  }

  u2() { return this.game.finish.quad.material.uniforms; }
  // Sets the lens and everything on the stage for this moment. Places are counted from the hero, who stays where he is in the world
  aim(t) {
    const o = this.on, S = o.S, h = this.game.hero.position, c = this.lens, b = this.u, sn = Math.sin(o.cam), cs = Math.cos(o.cam), mid = S.mid, home = mid ? this.mid : h;
    const at = mid ? [(h.x - this.mid.x) * cs - (h.z - this.mid.z) * sn, h.y - this.mid.y, (h.x - this.mid.x) * sn + (h.z - this.mid.z) * cs] : o.still ? S.place(t, o.human).map((v, i) => (i === 1 && o.id === 'l4' ? v : 0)) : S.place(t, o.human), off = mid ? [0, 0, 0] : at;
    const v = o.still && !mid ? { p: [0.5, o.human ? 1.3 : 0.9, o.human ? 7 : 5.6], l: [0, (o.human ? 1.0 : 0.6) + at[1] * 0.45, 0], fov: 38, kind: S.kind } : S.cam(mid && o.still ? Math.min(t, 0.75) : t, o.human, at, o.wide);
    const world = (q, to) => to.set(home.x + (q[0] - off[0]) * cs + (q[2] - off[2]) * sn, home.y + q[1] - off[1], home.z - (q[0] - off[0]) * sn + (q[2] - off[2]) * cs); this.world = world;
    world(v.p, c.position); world(v.l, this.from); if (v.up) c.up.set(v.up[0] * cs + v.up[2] * sn, v.up[1], -v.up[0] * sn + v.up[2] * cs); else c.up.set(0, 1, 0); c.lookAt(this.from);
    c.aspect = this.game.camera.aspect; c.fov = (Math.atan(Math.tan((v.fov * Math.PI) / 360) * Math.max(1, 1.3 / c.aspect)) * 360) / Math.PI; c.updateProjectionMatrix(); c.updateMatrixWorld();
    if (v.up) b.uFwd.value.set(-sn, 0, -cs); else b.uFwd.value.copy(this.from).sub(c.position).setY(0).normalize(); this.back.material = this.places[v.kind ?? S.kind]; world([0, 0, 0], b.uFoot.value); this.at = at; this.flat = !v.up;
  }
  // Things that are only so in the picture: foes on their marks, flattened or cowering ones, stars and sweat. Returns how to put it all back
  dressed(stage) {
    const o = this.on, S = o.S, t = o.t, g = this.game, h = g.hero, back = [], keep = (r) => { const p = r.position.clone(), e = r.rotation.clone(), s = r.scale.clone(); back.push(() => { r.position.copy(p); r.rotation.copy(e); r.scale.copy(s); r.updateMatrixWorld(true); }); };
    if (stage && o.marks) o.marks.forEach((s, i) => {
      if (s.gone) return; const r = s.root, m = S.foes[i]; if (o.id === 'star' && t < S.cut) { const v = r.visible; r.visible = false; back.push(() => { r.visible = v; }); return; } const big = Math.min(1.5, s.def.size); keep(r); const beat = S.hops ? S.beats.reduce((a, b) => a + hill(b, b + 0.4, t), 0) : 0, fear = S.cower ? ease(0.5, 1.5, t) : 0;
      this.world([m[0] + Math.sign(m[0]) * (big - 1) * 0.8 + fear * Math.sin(t * 46 + i * 2) * 0.018, beat * 0.42, m[2]], r.position); r.rotation.set(0, o.cam + (S.looks ?? Math.atan2(-m[0], -m[2])) , 0); r.scale.set(big, big * (1 - 0.2 * fear), big); if (fear) r.rotateX(-0.2 * fear); if (o.still) r.position.y = this.u.uFoot.value.y;
      const open = s.paints.map((q) => q.uniforms.uOpens?.value); const lit = s.paints.map((q) => q.uniforms.uFlash?.value); s.paints.forEach((q) => { if (q.uniforms.uOpens) q.uniforms.uOpens.value = 0; if (q.uniforms.uFlash) q.uniforms.uFlash.value *= 0.4; }); back.push(() => s.paints.forEach((q, j) => { if (q.uniforms.uOpens) q.uniforms.uOpens.value = open[j]; if (q.uniforms.uFlash) q.uniforms.uFlash.value = lit[j]; })); r.updateMatrixWorld(true);
    });
    if (!stage && !o.free && S.paper) for (const s of o.hurt ?? []) { if (s.gone || s.def.boss) continue; const k = ease(BLOW, BLOW + 0.08, t) * (1 - ease(2.74, 2.92, t)); keep(s.root); s.root.scale.z *= lerp(1, 0.06, k); s.root.scale.x *= 1 + 0.12 * k; s.root.rotation.z += 0.3 * k * Math.sin(t * 17 + s.seed); s.root.rotation.y = lerp(s.root.rotation.y, g.look.yaw + Math.sin(t * 9 + s.seed) * 0.8, k); s.root.updateMatrixWorld(true); }
    if (!stage && !o.free) { const c = g.camera.position, x = h.position.x - c.x, z = h.position.z - c.z, L = Math.hypot(x, z) || 1; for (const { m } of g.strokes.spikes) if (m.visible) { const a = m.position.x - c.x, b = m.position.z - c.z, k = (a * x + b * z) / L; if (k < L && Math.abs(a * z - b * x) / L < 1.15) { m.visible = false; back.push(() => { m.visible = true; }); } } } // nothing sharp in front of the funny part
    const cam = stage ? this.lens : g.camera, r = h.human ? h.person.root : h.slime.root, top = r.position.y + (h.human ? 1.92 : 1.02), on = (w) => (w && !o.free ? ease(w[0], w[0] + 0.1, t) * (1 - ease(w[1] - 0.1, w[1], t)) : 0), d = on(S.dizzy), w = on(S.sweat);
    this.props.forEach((m, i) => { const k = i < 3 ? d : w; m.visible = k > 0.01; if (!m.visible) return; m.scale.setScalar(k); if (i < 3) { const a = t * 6.5 + i * 2.094; m.position.set(r.position.x + Math.cos(a) * 0.52, top + 0.12 + Math.sin(a * 2) * 0.05, r.position.z + Math.sin(a) * 0.52); m.quaternion.copy(cam.quaternion); m.rotateZ(Math.sin(a) * 0.4); } else { m.position.set(0.5 * (h.human ? 0.5 : 1), (h.human ? 1.72 : 0.72) - 0.16 * ease(S.sweat[0], S.sweat[1], t), 0).applyQuaternion(cam.quaternion).add(r.position); m.quaternion.copy(cam.quaternion); m.scale.multiplyScalar(1.5); } m.updateMatrixWorld(); });
    return () => back.reverse().forEach((f) => f());
  }
  // Draws the frame: the world, the stage, or while one opens over the other, both, each only where it shows
  render(finish, scene, camera, focus) {
    const o = this.on, u = this.u2(); u.uBurstAt.value = camera.position.distanceTo(this.game.eye); // measured now, from where the camera really is
    if (!o) { u.uStage.value = 0; finish.render(scene, camera, focus); return; }
    if (o.cut >= o.cutFor) { u.uStage.value = 0; const undo = this.dressed(false); finish.render(scene, camera, focus); undo(); return; }
    const t = Math.min(o.t, BLOW + 0.01), S = o.S, b = this.u, m = u.uMidst.value, p = this.spot, R = 0.02; let run = 0; if (o.id === 'needle' && !o.still) run = (S.place(t + R)[0] - S.place(t)[0]) / R; else if (o.id === 'star' && !o.still && t > S.cut) run = (S.place(t)[1] - S.place(t + R)[1]) / R; this.aim(t);
    b.uT.value = o.now; b.uK.value = clamp(o.t / (o.id === 'cine' ? 1.2 : BLOW - 0.35), 0, 1); b.uR.value = o.t - BLOW; b.uHigh.value = this.at[1]; b.uRun.value = this.at[0]; b.uFast.value = clamp(run / 14, 0, 1);
    p.copy(this.game.hero.position); p.y += o.human ? 1.1 : 0.45; const f = b.uFwd.value, x = p.x - this.lens.position.x, y = p.y - this.lens.position.y, z = p.z - this.lens.position.z, d = Math.max(0.2, x * f.x + z * f.z); b.uAt.value.set((x * -f.z + z * f.x) / d, y / d, this.flat ? 1 : 0);
    const whole = o.whole, A = camera.aspect; (o.cut < 0 ? p.project(camera) : p.set(0, 0, 0)); m.set(clamp(p.x * 0.5 + 0.5, 0.05, 0.95), clamp(p.y * 0.5 + 0.5, 0.1, 0.9)); u.uShape.value = KINDS[o.id];
    const far = { 1: A, 3: 1.2, 4: 1.2 }[KINDS[o.id]] ?? Math.hypot(Math.max(m.x, 1 - m.x) * A, Math.max(m.y, 1 - m.y)) * 1.06, wax = (far + 0.2) * (0.04 + ease(-0.06, 0.34, o.t)); if (o.t > 0.34) o.whole = true; u.uWax.value = whole || o.whole ? 99 : wax; // once it reaches every corner it stays there
    const c = o.cut < 0 ? 0 : clamp(o.cut / o.cutFor, 0, 1); u.uCut.value = c ? 0.02 + 1.75 * (1 - (1 - c) ** 1.8) * c ** 0.35 : 0; u.uRim.value.copy(b.uLight.value).lerp(b.uWarm.value, 0.5);
    const full = o.whole && o.cut < 0; if (!full) { u.uStage.value = -1; const undo = this.dressed(false); finish.render(scene, camera, focus); undo(); }
    const keep = [u.uTint.value.clone(), u.uLift.value.clone(), u.uDark.value, u.uHurt.value, u.uInk.value, u.uImpact.value, u.uBurst.value], lens = this.lens, clear = finish.renderer.autoClear;
    if (o.id === 'cine') u.uTint.value.set(0.86, 0.92, 1.06); else u.uTint.value.set(1, 1, 1); u.uLift.value.set(0, 0, 0); u.uDark.value = u.uHurt.value = u.uInk.value = u.uImpact.value = u.uBurst.value = 0; u.uStage.value = 1; lens.layers.set(LAYER); this.back.visible = true;
    const undo = this.dressed(true);
    if (lite) { // the places are the costliest paint in the game, and soft: at half the size nobody sees the difference
      const r = finish.renderer, W = finish.main.width, H = finish.main.height; this.low.setSize(W >> 1, H >> 1); this.easel.material = this.back.material; lens.updateMatrixWorld(); r.setRenderTarget(this.low); r.render(this.easel, lens); this.print.uniforms.uOne.value.set(1 / W, 1 / H); this.back.material = this.print;
    }
    finish.render(scene, lens, 500, !full); undo();
    this.back.visible = false; finish.renderer.autoClear = clear; u.uTint.value.copy(keep[0]); u.uLift.value.copy(keep[1]); [u.uDark.value, u.uHurt.value, u.uInk.value, u.uImpact.value, u.uBurst.value] = keep.slice(2); u.uStage.value = 0;
  }
}
