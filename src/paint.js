// Shared "paint": the palette, the light, and the GLSL every surface uses.
// Colours are authored and blended directly in display space, like a painting,
// so there is no tone mapping or colour conversion anywhere.
import * as THREE from 'three';
import { lite } from './touch.js';

THREE.ColorManagement.enabled = false;

export const MAX_SHADOWS = 8;
export const MAX_MARKS = 6;
export const STANDS = [-15, -39, -63, -87, -111]; // where the gates stand along the path
export const NEAR_TILE = 44; // metres covered by the near grass and the cut map

export const sunDir = new THREE.Vector3(0.95, 0.5, -0.32).normalize();

// Phones look the dabs up in a small picture; computers work them out
const DABS = new Uint8Array(lite ? 65536 : 0);
const dabs = () => {
  const N = 256, d = DABS; let s = 7; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s >>> 24; }
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
};
// The same dabs, looked up from here, for things that are one value for the whole picture
const dab = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const at = (a, b) => DABS[(b & 255) * 256 + (a & 255)] / 255;
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
};
// How far a pool of sunlight reaches the hero. Must match sunPool in GLSL below
export function poolAt(x, z) {
  const t = shared.uTime.value, u = (x + t * 0.22) * 0.085 + 2, v = (z + t * 0.08) * 0.14 + 2, n = dab(u, v) * 0.55 + dab(u * 2.13 + 7.1, v * 2.13 + 7.1) * 0.29 + dab(u * 4.41 + 3.7, v * 4.41 + 3.7) * 0.16 + (dab(x * 1.9, z * 1.9) - 0.5) * 0.09;
  return ss(0.495, 0.53, n);
}
// Phones: a painting of the ground from above, kept up to date a strip at a time (ground.js), so that grass and ground need not each work out the light. This many metres across, good to REACH from the middle
export const SHEET = 80, REACH = 35;
export const noiseGlsl = lite ? `uniform highp sampler2D uNoise;
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return textureLod(uNoise, (mod(i, 256.0) + f + 0.5) / 256.0, 0.0).x; }` : `float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;

// Uniform objects shared by reference between all materials.
export const shared = {
  uTime: { value: 0 },
  ...(lite ? { uNoise: { value: dabs() }, uSheet: { value: null }, uSheetAt: { value: new THREE.Vector2() }, uPool: { value: 1 } } : {}),
  uSun: { value: sunDir },
  uHero: { value: new THREE.Vector3() },
  uShadowMap: { value: null },
  uShadowMatrix: { value: new THREE.Matrix4() },
  uLand: { value: 0 }, uWater: { value: -50 }, uRain: { value: 0 }, uTide: { value: 0 }, // which land, how high the water stands, how hard it rains, 0 low to 1 high water
  uTerrain: { value: null }, // level 2's ground height and flooded fields, worked out once (see bake)
  uWaves: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, // rings running over the water: x, z, radius, strength
  // Danger circles painted into the grass: x, z, radius, how full (0 to 1)
  uMarks: { value: Array.from({ length: MAX_MARKS }, () => new THREE.Vector4()) },
  uWard: { value: new THREE.Vector4() }, // the traveller's circle: x, z, radius, strength
  // x, z, shadow length, shadow radius
  uShadows: { value: Array.from({ length: MAX_SHADOWS }, () => new THREE.Vector4(0, 0, 0, 0)) },
};

// Water levels in the drowned land: a film over the rice, and right over the path
export const LOW = -0.22, HIGH = 0.3;
let land = 0;
export function setLand(level) {
  land = shared.uLand.value = level.land; sunDir.set(...level.sun).normalize();
  if (land) shared.uTerrain.value ??= bake();
  shared.uWater.value = land ? LOW : -50; shared.uTide.value = 0; shared.uRain.value = level.sky[0][3]; shared.uWaves.value.forEach((w) => w.set(0, 0, 0, 0));
}

// The footpath's centre line. Must match pathX in GLSL.
export const pathX = (z) => (land ? 0.9 + 4.4 * Math.sin(z * 0.05 + 0.5) + 1.3 * Math.sin(z * 0.115) - 2.1 : 0.9 + 5 * Math.sin(z * 0.055) + 1.5 * Math.sin(z * 0.13));

const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, fract = (v) => v - Math.floor(v);
// Rice fields cut in steps: low paddies with banks between them, dry mounds, and terraces climbing on both sides.
let paddy = 0; // set by terraces(): 1 on the flooded part of a field
function terraces(x, z) {
  const d = x - pathX(z), a = Math.abs(d), c = Math.floor(d / 8), eu = 4 - Math.abs(fract(d / 8) - 0.5) * 8, ev = 5 - Math.abs(fract(z / 10 + c * 0.37) - 0.5) * 10;
  const bank = Math.max(0.9 * ss(1.1, 0.35, Math.min(eu, ev)), ss(2.5, 1.3, a));
  const k = Math.min(4, Math.max(0, Math.round((-12.2 - z) / 24))), mz = -12.2 - 24 * k, dx = x - pathX(mz), dz = z - mz;
  const isle = Math.max(1.05 * ss(7.5, 4.4, Math.hypot(dx, dz)), 0.95 * ss(0.62, 0.88, Math.sin(x * 0.36 + 1.3) * Math.sin(z * 0.31 + 0.4)));
  const q = (a + 2.2 * Math.sin(z * 0.09 + (d > 0 ? 2 : 0)) + 1.2 * Math.sin(z * 0.23) - 21) / 8, n = Math.floor(q), up = q <= 0 ? 0 : n > 8 ? 9 : n + ss(0, 0.2, q - n);
  paddy = (1 - ss(0.05, 0.3, Math.max(bank, isle))) * (q <= 0 || n > 8 ? 1 : ss(0.19, 0.23, q - n) * ss(1, 0.93, q - n));
  return -0.3 + Math.max(0.3 * bank, isle) + up * (d > 0 ? 0.75 : 1.15);
}
// The land is asked for several times per pixel, so near the path it is looked up in a picture instead of worked out
const BAKE = { x: -48, z: -150, w: 96, d: 180, step: 8 };
function bake() {
  const { x, z, w, d, step } = BAKE, W = w * step, H = d * step, data = new Uint16Array(W * H * 2), half = THREE.DataUtils.toHalfFloat;
  for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++) { data[i++] = half(terraces(x + (k + 0.5) / step, z + (j + 0.5) / step)); data[i++] = half(paddy); }
  const t = new THREE.DataTexture(data, W, H, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const meadow = (x, z) => 0.9 * Math.sin(x * 0.045 + 1) * Math.cos(z * 0.038) + 0.32 * Math.sin(x * 0.11 + z * 0.07);
// The bare ground. Must match terrainHeight in GLSL below.
export const groundHeight = (x, z) => (land ? terraces(x, z) : meadow(x, z));
// The surface: ground, or the water over it. Paint and splashes go here
export const terrainHeight = (x, z) => (land ? Math.max(terraces(x, z), shared.uWater.value + 0.02) : meadow(x, z));
// Where feet rest. In deep water people float, sunk to the waist
export const footing = (x, z) => (land ? Math.max(terraces(x, z), shared.uWater.value - 0.26) : meadow(x, z));
// How deep the water stands here. Over DEEP it puts out fire and carries waves
export const DEEP = 0.13;
export const depthAt = (x, z) => (land ? shared.uWater.value - terraces(x, z) : -1);

export const glsl = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSun;
  uniform vec3 uHero;
  uniform vec4 uShadows[${MAX_SHADOWS}];
  uniform float uLand, uWater, uRain, uTide;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  ${noiseGlsl}
  float fbm(vec2 p) {
    return noise(p) * 0.55 + noise(p * 2.13 + 7.1) * 0.29 + noise(p * 4.41 + 3.7) * 0.16;
  }
  float pathX(float z) {
    if (uLand > 0.5) return 0.9 + 4.4 * sin(z * 0.05 + 0.5) + 1.3 * sin(z * 0.115) - 2.1;
    return 0.9 + 5.0 * sin(z * 0.055) + 1.5 * sin(z * 0.13);
  }
  // paddy: 1 on the flat, flooded part of a field, 0 on anything dry
  uniform highp sampler2D uTerrain;
  float terraces(vec2 p, out float paddy) {
    vec2 at = (p - vec2(${BAKE.x}.0, ${BAKE.z}.0)) / vec2(${BAKE.w}.0, ${BAKE.d}.0);
    if (at.x > 0.002 && at.y > 0.002 && at.x < 0.998 && at.y < 0.998) { vec2 g = textureLod(uTerrain, at, 0.0).xy; paddy = g.y; return g.x; }
    float d = p.x - pathX(p.y), a = abs(d), c = floor(d / 8.0), eu = 4.0 - abs(fract(d / 8.0) - 0.5) * 8.0, ev = 5.0 - abs(fract(p.y / 10.0 + c * 0.37) - 0.5) * 10.0;
    float bank = max(0.9 * smoothstep(1.1, 0.35, min(eu, ev)), smoothstep(2.5, 1.3, a));
    float k = clamp(floor((-12.2 - p.y) / 24.0 + 0.5), 0.0, 4.0), mz = -12.2 - 24.0 * k;
    float isle = max(1.05 * smoothstep(7.5, 4.4, length(vec2(p.x - pathX(mz), p.y - mz))), 0.95 * smoothstep(0.62, 0.88, sin(p.x * 0.36 + 1.3) * sin(p.y * 0.31 + 0.4)));
    float q = (a + 2.2 * sin(p.y * 0.09 + (d > 0.0 ? 2.0 : 0.0)) + 1.2 * sin(p.y * 0.23) - 21.0) / 8.0, n = floor(q), up = q <= 0.0 ? 0.0 : n > 8.0 ? 9.0 : n + smoothstep(0.0, 0.2, q - n);
    paddy = (1.0 - smoothstep(0.05, 0.3, max(bank, isle))) * (q <= 0.0 || n > 8.0 ? 1.0 : smoothstep(0.19, 0.23, q - n) * smoothstep(1.0, 0.93, q - n));
    return -0.3 + max(0.3 * bank, isle) + up * (d > 0.0 ? 0.75 : 1.15);
  }
  float terrainHeight(vec2 p) {
    if (uLand > 0.5) { float dry; return terraces(p, dry); }
    return 0.9 * sin(p.x * 0.045 + 1.0) * cos(p.y * 0.038) + 0.32 * sin(p.x * 0.11 + p.y * 0.07);
  }

  float pathEdge(vec2 p) { return smoothstep(1.35, 0.7, abs(p.x - pathX(p.y)) + (noise(p * 1.7) - 0.5) * 0.7); }

  // 1 in the light, 0 in a character's shadow
  uniform ${lite ? 'highp ' : ''}sampler2D uShadowMap; uniform mat4 uShadowMatrix;
  float charShadow(vec3 w) {
    vec3 s = (uShadowMatrix * vec4(w, 1.0)).xyz * 0.5 + 0.5;
    if (any(lessThan(s.xy, vec2(0.01))) || any(greaterThan(s.xy, vec2(0.99))) || s.z > 1.0) return 1.0;
    float l = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 o = (vec2(float(i / 2), mod(float(i), 2.0)) - 0.5) * 0.0011;
      l += step(s.z - 0.0009, texture2D(uShadowMap, s.xy + o).x);
    }
    return l * 0.25;
  }
  ${lite ? `float charShadowAt(vec3 w) { // one look, for the corners of blades
    vec3 s = (uShadowMatrix * vec4(w, 1.0)).xyz * 0.5 + 0.5; vec2 in_ = abs(s.xy - 0.5);
    return max(in_.x, in_.y) > 0.49 || s.z > 1.0 ? 1.0 : step(s.z - 0.0009, textureLod(uShadowMap, s.xy, 0.0).x);
  }` : ''}

  // Tree shadows: a capsule stretched away from the sun, broken up by gaps in the leaves
  // 1 where something stands between the camera and the player, so it can open up
  float inTheWay(vec3 w, float radius) {
    vec3 ray = uHero + vec3(0.0, 0.9, 0.0) - cameraPosition, rel = w - cameraPosition;
    float t = dot(rel, ray) / dot(ray, ray);
    return smoothstep(radius, radius * 0.72, length(rel - ray * clamp(t, 0.0, 1.0))) * step(t, 0.88);
  }
  float castShadow(vec2 p) {
    vec2 away = -normalize(uSun.xz);
    float s = 1.0;
    for (int i = 0; i < ${MAX_SHADOWS}; i++) {
      vec4 b = uShadows[i];
      if (b.w <= 0.0) continue;
      vec2 d = p - b.xy;
      float t = clamp(dot(d, away), 0.0, b.z);
      float gap = length(d - away * t);
      if (gap > b.w * 1.8) continue;
      s *= smoothstep(b.w * 0.8, b.w * 1.1, gap + (noise(p * 1.6) - 0.45) * b.w * 0.9);
    }
    return s;
  }
  // Large drifting pools of sunlight with a dry-brush edge.
  float sunPool(vec2 p) {
    vec2 q = p + vec2(uTime * 0.22, uTime * 0.08);
    float n = fbm(q * vec2(0.085, 0.14) + 2.0) + (noise(p * 1.9) - 0.5) * 0.09;
    return smoothstep(0.495, 0.53, n);
  }
  uniform vec4 uMarks[${MAX_MARKS}]; uniform vec4 uWard;
  vec3 groundMarks(vec3 col, vec2 p) {
    float rough = (noise(p * 5.0) - 0.5) * 0.09;
    for (int i = 0; i < ${MAX_MARKS}; i++) {
      vec4 m = uMarks[i];
      if (m.z <= 0.0) continue;
      float d = length(p - m.xy) / m.z + rough;
      if (d < 1.0) col = mix(col, mix(vec3(0.85, 0.16, 0.20), vec3(1.0, 0.48, 0.30), step(0.84, d)), step(0.84, d) * 0.9 + step(d, 0.84) * (0.22 + 0.5 * step(d, m.w)));
    }
    float w = abs(length(p - uWard.xy) + rough * 2.0 - uWard.z);
    return mix(col, vec3(1.0, 0.92, 0.55), smoothstep(0.2, 0.1, w) * uWard.w);
  }
  ${lite ? `// On a phone. x: light through the trees and clouds, y: tone of the grass, z: path, w: tufts
  uniform sampler2D uSheet; uniform vec2 uSheetAt; uniform float uPool;
  bool onSheet(vec2 p) { vec2 d = abs(p - uSheetAt); return max(d.x, d.y) < ${REACH}.0; }
  vec4 sheet(vec2 p) { return onSheet(p) ? textureLod(uSheet, p / ${SHEET}.0, 0.0) : vec4(sunPool(p), fbm(p * vec2(0.5, 0.7)), pathEdge(p), noise(p * 0.23 + 5.0)); }
  float lightOn(float x, vec2 p, float y) { return x * charShadowAt(vec3(p.x, max(y, uWater) + 0.12, p.y)); }
  float pathMask(vec2 p) { return onSheet(p) ? textureLod(uSheet, p / ${SHEET}.0, 0.0).z : pathEdge(p); }
  float sunMask(vec2 p) { return lightOn(onSheet(p) ? textureLod(uSheet, p / ${SHEET}.0, 0.0).x : sunPool(p), p, terrainHeight(p)); }` : `float pathMask(vec2 p) { return pathEdge(p); }
  float sunMask(vec2 p) { return sunPool(p) * castShadow(p) * charShadow(vec3(p.x, max(terrainHeight(p), uWater) + 0.12, p.y)); }`}
`;

export const hex = (h) => new THREE.Color(h);

export const toonVert = /* glsl */ `
  varying vec3 vN; varying vec3 vW; varying vec3 vL; ${lite ? 'varying float vSunny;' : ''}
  uniform float uFlare, uPlantSway, uCloth;
  #ifdef SOUL
    uniform vec4 uMaw, uAt; uniform vec3 uOver; // uOver: the top of the way there. the mouth, and how far along the swallowing is; the body's foot, and how tall it is
  #endif
  #ifdef WELD
    attribute vec2 aPart; uniform vec4 uPieces[PIECES * 3], uPots[PAINTS * 5]; flat varying vec4 vPot0, vPot1, vPot2, vPot3, vPot4;
  #endif
  ${glsl}
  void main() {
    vL = position; ${lite ? 'vSunny = 0.25 + 0.75 * uPool;' : ''}
    mat4 place = modelMatrix;
    #ifdef USE_INSTANCING
      place = modelMatrix * instanceMatrix;
    #endif
    #ifdef WELD
      int at_ = int(aPart.x + 0.5) * 3, pot_ = int(aPart.y + 0.5) * 5; place = transpose(mat4(uPieces[at_], uPieces[at_ + 1], uPieces[at_ + 2], vec4(0.0, 0.0, 0.0, 1.0)));
      vPot0 = uPots[pot_]; vPot1 = uPots[pot_ + 1]; vPot2 = uPots[pot_ + 2]; vPot3 = uPots[pot_ + 3]; vPot4 = uPots[pot_ + 4];
    #endif
    vec3 p = position, n = normal;
    p.xz *= 1.0 + uFlare * clamp(-position.y * 2.5, 0.0, 1.0);
    if (uCloth > 0.0) { // hanging cloth: ripples grow towards the free edge
      vec2 at = place[3].xz;
      float gust = 0.4 + noise(at * 0.11 - vec2(uTime * 0.75, uTime * 0.3)) * 1.1, d = -position.y;
      float ph = d * 3.4 - uTime * 4.2 + position.x * 2.2 + at.x * 3.0;
      float amp = min(d, 1.6) * 0.17 * gust;
      p.z += sin(ph) * amp + d * 0.10 * gust;
      p.x += (0.12 * d * gust + sin(ph * 0.7) * amp * 0.5);
      n = normalize(vec3(-cos(ph) * amp * 2.2, cos(ph) * amp * 3.4, 1.0));
    }
    vec4 w = place * vec4(p, 1.0);
    w.x += uPlantSway * sin(uTime * 1.3 + w.y * 0.7 + w.z) * 0.06;
    #ifdef SOUL
      if (uMaw.w > 0.0) { // drawn out like a noodle, head first: up over the slime, then down into its mouth, thinner as it goes
        float late = 1.0 - clamp((w.y - uAt.y) / uAt.w, 0.0, 1.0), k = clamp(uMaw.w * 1.75 - 0.75 * late, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
        vec3 line = vec3(uAt.x, w.y, uAt.z), thick = w.xyz - line, over = uOver; float ph = k * 9.0 - uTime * 14.0, far = length(uMaw.xyz - uAt.xyz);
        vec3 side = normalize(vec3(uMaw.z - uAt.z, 0.0, uAt.x - uMaw.x) + vec3(1e-4));
        w.xyz = mix(mix(line, over, k), mix(over, uMaw.xyz, k), k) + thick * (1.0 - 0.84 * smoothstep(0.0, 0.85, k)) + side * sin(ph) * sin(k * 3.1416) * 0.07 * min(far, 4.0);
      }
    #endif
    vW = w.xyz;
    vN = normalize(mat3(place) * n);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const toonFrag = /* glsl */ `
  varying vec3 vN; varying vec3 vW; varying vec3 vL; ${lite ? 'varying float vSunny;' : ''}
  uniform float uWeave, uDissolve, uOpens; uniform vec3 uHem, uHemShade, uHemLit;
  #ifdef WELD // many pieces at once (weld.js): each brings its own paint along
    flat varying vec4 vPot0, vPot1, vPot2, vPot3, vPot4;
    #define uShade vPot0.xyz
    #define uTexture vPot0.w
    #define uLit vPot1.xyz
    #define uAlwaysLit vPot1.w
    #define uGlow vPot2.xyz
    #define uFold vPot2.w
    #define uSoul vPot3.xyz
    #define uEmit vPot3.w
    #define uSoulPale vPot4.xyz
    #define uHemless step(3.0, vPot4.w)
    #define uFlash (vPot4.w - 4.0 * step(3.0, vPot4.w))
  #else
    uniform vec3 uShade, uLit, uGlow; uniform float uTexture, uAlwaysLit, uFold, uEmit, uFlash;
  #endif
  #ifdef SOUL
    #ifndef WELD
      uniform vec3 uSoul, uSoulPale; uniform float uHemless;
    #endif
    uniform vec4 uAt; uniform float uGhost;
  #endif
  #ifdef FACE
    uniform sampler2D uFace, uEyes; uniform vec3 uFaceSize, uIris, uInk; uniform vec2 uGaze; uniform float uFrame;
  #endif
  ${glsl}
  void main() {
    if (uOpens > 0.0 && inTheWay(vW, 1.15) > 0.35 + 0.4 * noise(vW.xy * 7.0 + vW.z * 5.0)) discard;
    vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 v = normalize(cameraPosition - vW);
    float brush = fbm(vL.xy * 15.0 + vL.z * 11.0);
    float fres = 1.0 - max(dot(n, v), 0.0);
    float round_ = atan(vL.x, vL.z);

    // Folds: long soft creases that also push the light's edge about
    float crease = noise(vec2(round_ * 3.6 + vL.y * 1.7, vL.y * 2.6 + 3.0));
    float fold = smoothstep(0.60, 0.68, crease) * uFold;

    float sunny = max(uAlwaysLit, ${lite ? 'vSunny' : '0.25 + 0.75 * sunPool(uHero.xz)'});
    float raw = dot(n, uSun);
    float ndl = raw + (brush - 0.5) * 0.2 + (crease - 0.5) * 0.34 * uFold;
    float sunlit = charShadow(vW + n * 0.02 + (brush - 0.5) * 0.014);
    float edge = smoothstep(0.26, 0.31, ndl);
    float lit = edge * sunlit * sunny;
    // Saturated band where light turns to shade, on form edges and faintly on cast edges
    float glow = max(smoothstep(0.08, 0.29, ndl) * (1.0 - edge) * sunlit, edge * sunlit * (1.0 - sunlit) * 3.0) * sunny;

    vec3 paint = uShade, bright = uLit;
    if (uHem.y > 0.0) { // woven border: two bands and a row of small diamonds
      float h = (vL.y - uHem.x) / uHem.y;
      float a = fract(round_ * uHem.z) - 0.5;
      float band = step(0.0, h) * step(h, 0.14) + step(0.86, h) * step(h, 1.0) + step(abs(a) * 1.3 + abs(h - 0.5), 0.27);
      paint = mix(paint, uHemShade, min(band, 1.0)); bright = mix(bright, uHemLit, min(band, 1.0));
    }
    if (uWeave > 0.0) {
      float k = step(0.5, fract(round_ * 14.0)) * 0.5 + step(0.5, fract(length(vL.xz) * 42.0 + vL.y * 20.0)) * 0.5;
      paint *= 0.86 + 0.2 * k; bright *= 0.95 + 0.06 * k;
    }

    // Shade side: flat tones, dry pigment, cool light from the sky and green from the grass
    float upper = step(0.05 + (brush - 0.5) * 0.3, dot(n, vec3(-0.35, 0.75, 0.3)));
    #ifdef FACE
      upper = 0.5; // faces stay one clean tone
    #endif
    vec3 shade = paint * mix(0.86, 1.14, upper) + vec3(0.0, 0.025, 0.07) * upper;
    #ifndef FACE
      shade += vec3(0.03, 0.09, 0.02) * smoothstep(0.1, 0.9, -n.y);
    #endif
    shade *= 1.0 + (brush - 0.5) * uTexture;
    shade *= 1.0 - 0.24 * fold;
    bright *= 1.0 - 0.10 * fold + (brush - 0.5) * uTexture * 0.14;
    #ifdef FACE
      if (vL.z > 0.0) {
        vec2 uv = vL.xy / uFaceSize.xy * 0.5 + 0.5;
        vec2 at = vec2((clamp(uv.x, 0.004, 0.996) + uFrame) * 0.2, uv.y);
        vec3 f = texture2D(uFace, at).rgb;
        float white = smoothstep(0.35, 0.65, texture2D(uEyes, at).r);
        for (int i = 0; i < 2; i++) {
          vec2 d = uv - vec2(i == 0 ? 0.312 : 0.688, 0.486) - uGaze;
          float r = length(d), in_ = white * smoothstep(0.068, 0.063, r);
          vec3 eye = mix(uIris * 1.5, uIris * 0.55, smoothstep(-0.04, 0.045, d.y));
          eye = mix(eye, uInk, max(smoothstep(0.034, 0.030, r), smoothstep(0.055, 0.064, r) * 0.7));
          eye = mix(eye, vec3(1.0, 0.99, 0.94), max(smoothstep(0.018, 0.015, length(d - vec2(0.021, 0.026))), 0.8 * smoothstep(0.010, 0.007, length(d + vec2(0.022, 0.024)))));
          f = mix(f, eye, in_);
        }
        f = mix(f, f * vec3(0.80, 0.78, 0.88), white * smoothstep(0.50, 0.545, uv.y) * 0.7); // lid's shadow
        shade *= f / uShade;
        vec3 keep = f / uShade; // how the drawing differs from bare skin
        bright = mix(bright * clamp(keep, 0.0, 1.2), f * 1.05, white);
      }
    #endif
    vec3 col = mix(shade, bright, lit);
    col = mix(col, uGlow * (0.6 + 0.5 * dot(paint, vec3(0.34)) + 0.25), glow * 0.55);
    // Hot edge where light wraps the silhouette
    float rim = smoothstep(0.60, 0.76, fres + (brush - 0.5) * 0.2) * smoothstep(-0.35, 0.2, raw);
    col = mix(col, vec3(1.0, 0.93, 0.74), rim * 0.85 * sunny * (0.35 + 0.65 * sunlit));
    // Spirits come and go by burning away. Alpha carries how much light a surface gives off.
    float ember = 0.0; vec3 burn = vec3(1.0, 0.55, 0.28);
    #ifdef SOUL
      float tall = clamp((vW.y - uAt.y) / uAt.w, 0.0, 1.0);
      if (uGhost > 0.0) { // beaten: a line of light climbs it, and what it leaves behind is spirit
        float up_ = uGhost * 1.3 - tall - (brush - 0.5) * 0.22, g = uGhost >= 1.0 ? 1.0 : smoothstep(0.0, 0.05, up_);
        float flow = noise(vec2(round_ * 2.2, vL.y * 3.4 - uTime * 0.7)), wave = noise(vec2(round_ * 3.0 + 7.0, vL.y * 5.0 + uTime * 1.1));
        if (uHemless > 0.0 && wave < (1.0 - vL.y / 0.62) * 0.95 * g) discard; // its hem comes and goes like smoke
        vec3 soul = mix(uSoul, uSoulPale, clamp(0.04 + 0.2 * edge + 0.8 * smoothstep(0.45, 0.72, fres) + 0.26 * smoothstep(0.55, 0.6, flow), 0.0, 1.0)); soul *= 1.0 - 0.28 * (1.0 - edge) * (1.0 - fres);
        col = mix(col, soul, g); ember = g * (0.16 + 0.4 * smoothstep(0.42, 0.75, fres)); burn = mix(burn, uSoulPale, g);
        if (uGhost < 1.0) { float line = smoothstep(-0.02, 0.02, up_) * smoothstep(0.17, 0.05, up_); col = mix(col, mix(uSoulPale, vec3(1.0), 0.5), line); ember = max(ember, line * 0.85); }
      }
    #endif
    if (uDissolve > 0.0) {
      float k = fbm(vL.xy * 6.0 + vL.z * 5.0);
      #ifdef SOUL
        k = mix(k, tall, 0.45); // from the feet up
      #endif
      k = k * 1.15 - uDissolve;
      if (k < 0.0) discard;
      float hot = smoothstep(0.13, 0.03, k); ember = max(ember, hot);
      col = mix(col, burn, hot);
    }
    col = mix(col, vec3(1.0, 0.95, 0.82), uFlash);
    gl_FragColor = vec4(col, 1.0 - clamp(uEmit + ember + uFlash * 0.6, 0.0, 1.0));
  }
`;

const NO_HEM = { y: 0, height: 0, count: 0, shade: '#000000', lit: '#000000' };

export function toon({ shade, lit, glow = '#e8603a', texture = 0.35, sway = 0, alwaysLit = 0, fold = 0, hem = NO_HEM, weave = 0, cloth = 0, emit = 0, opens = 0, soul = false, face = null, side = THREE.FrontSide }) {
  const uniforms = {
    ...shared,
    uShade: { value: hex(shade) }, uLit: { value: hex(lit) }, uGlow: { value: hex(glow) },
    uTexture: { value: texture }, uPlantSway: { value: sway }, uFlare: { value: 0 }, uAlwaysLit: { value: alwaysLit },
    uFold: { value: fold }, uWeave: { value: weave }, uCloth: { value: cloth }, uFlash: { value: 0 }, uDissolve: { value: 0 }, uEmit: { value: emit }, uOpens: { value: opens },
    uHem: { value: new THREE.Vector3(hem.y, hem.height, hem.count / (Math.PI * 2)) }, uHemShade: { value: hex(hem.shade) }, uHemLit: { value: hex(hem.lit) },
  };
  const defines = {};
  if (soul) { defines.SOUL = 1; Object.assign(uniforms, { uMaw: { value: new THREE.Vector4(0, 0, 0, 0) }, uOver: { value: new THREE.Vector3() }, uAt: { value: new THREE.Vector4(0, 0, 0, 1) }, uSoul: { value: hex('#8b6cc4') }, uSoulPale: { value: hex('#ffffff') }, uGhost: { value: 0 }, uHemless: { value: 0 } }); }
  if (face) {
    defines.FACE = 1;
    Object.assign(uniforms, {
      uFace: { value: face.face }, uEyes: { value: face.eyes }, uFaceSize: { value: face.size },
      uIris: { value: hex(face.iris) }, uInk: { value: hex(face.ink) }, uGaze: { value: new THREE.Vector2() }, uFrame: { value: 0 },
    });
  }
  return new THREE.ShaderMaterial({ uniforms, defines, vertexShader: toonVert, fragmentShader: toonFrag, side });
}
