// Sky with painted hills and clouds, ground, grass, stones and drifting pollen.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { glsl, shared, toon, groundHeight, depthAt, setLand, NEAR_TILE, MAX_SHADOWS } from './paint.js';
import { makeNature } from './nature.js';
import { seeded } from './rand.js';
import { makeRain, makeWater, waterPaint } from './terraces.js';
import { lite } from './touch.js';
import { GroundSheet } from './ground.js';

/* ------------------------------------------------------------------ sky */

// The colours of each sky: high, towards the sun, at the sun, along the horizon; clouds in shade, lit and glowing; then three rows of hills, dark and light
const SKIES = [
  { high: '0.45, 0.77, 0.98', near: '0.84, 0.88, 0.99', sun: '1.0, 0.985, 0.94', low: '0.93, 0.97, 1.0', wisp: '1.0, 1.0, 1.0', cloud: ['0.70, 0.80, 0.97', '1.0, 0.99, 0.95', '1.0, 0.92, 0.80'], glow: '1.0, 0.93, 0.75', hills: [['0.58, 0.79, 0.90', '0.83, 0.93, 0.94'], ['0.42, 0.73, 0.78', '0.72, 0.90, 0.86'], ['0.10, 0.43, 0.50', '0.50, 0.79, 0.71']] },
  { high: '0.40, 0.40, 0.64', near: '0.74, 0.56, 0.70', sun: '1.0, 0.80, 0.60', low: '0.97, 0.74, 0.68', wisp: '0.98, 0.80, 0.80', cloud: ['0.38, 0.32, 0.54', '0.93, 0.66, 0.68', '1.0, 0.74, 0.52'], glow: '1.0, 0.70, 0.42', hills: [['0.52, 0.45, 0.66', '0.88, 0.66, 0.68'], ['0.33, 0.38, 0.58', '0.66, 0.58, 0.66'], ['0.09, 0.28, 0.38', '0.30, 0.50, 0.52']] },
];

// On a phone the sky is painted once, all the way round, and then only looked at. It is painted again, a strip at a time, as the rain comes and goes
class SkyPicture {
  constructor(mat, land) {
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: shared, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: mat.fragmentShader.replace('varying vec3 vD;', 'varying vec2 vAt;').replace('vec3 d = normalize(vD);', 'float turn_ = vAt.x * 6.2831853, up_ = vAt.y * 1.1 - 0.1; vec3 d = vec3(sin(turn_) * sqrt(1.0 - up_ * up_), up_, cos(turn_) * sqrt(1.0 - up_ * up_));') }));
    this.to = new THREE.WebGLRenderTarget(land ? 2048 : 4096, land ? 768 : 1024, { depthBuffer: false, wrapS: THREE.RepeatWrapping }); this.rain = -1; this.strip = -1;
    this.paint = new THREE.ShaderMaterial({ uniforms: { tSky: { value: this.to.texture } }, side: THREE.BackSide, depthWrite: false, vertexShader: mat.vertexShader,
      fragmentShader: 'varying vec3 vD; uniform sampler2D tSky; void main() { vec3 d = normalize(vD); gl_FragColor = textureLod(tSky, vec2(atan(d.x, d.z) / 6.2831853, (d.y + 0.1) / 1.1), 0.0); }' });
  }
  ready(r) {
    const first = this.rain < 0, N = 24, t = this.to; if (this.strip < 0) { if (Math.abs(this.rain - shared.uRain.value) < 0.04) return; this.rain = shared.uRain.value; this.strip = 0; }
    const auto = r.autoClear; r.autoClear = false; r.setRenderTarget(t);
    t.scissorTest = !first; if (!first) { t.scissor.set((this.strip * t.width) / N, 0, t.width / N, t.height); r.setRenderTarget(t); }
    this.quad.render(r); r.autoClear = auto; r.setRenderTarget(null); t.scissorTest = false; if (first || ++this.strip >= N) this.strip = -1;
  }
  dispose() { this.to.dispose(); this.quad.material.dispose(); this.quad.dispose(); }
}

function makeSky(land) {
  const C = SKIES[land];
  const mat = new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.BackSide, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vD;
      void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vD;
      ${glsl}
      void hill(inout vec3 col, vec2 c, float e, float base, float amp, float freq, float seed, vec3 dark, vec3 light, float side) {
        float h = base + amp * (noise(c * freq + seed) - 0.35);
        h += (noise(c * 260.0 + seed) - 0.5) * 0.0045 + (noise(c * 90.0 + seed) - 0.5) * 0.004; // tree line
        float in_ = smoothstep(0.0012, -0.0012, e - h);
        // Vertical dry-brush drags break up the lit area.
        float drag = noise(vec2(dot(c, vec2(420.0, 331.0)), e * 60.0)) + noise(c * 34.0 + e * 40.0) - 1.0;
        float l = smoothstep(0.60, 0.70, side + drag * 0.085 + (e - h) * 0.9 + noise(c * 6.0 + seed) * 0.22 - 0.06);
        vec3 k = mix(dark, light, l);
        // Canopy: small stacked dabs
        vec2 cell = vec2(dot(c, vec2(300.0, 234.0)), e * 420.0);
        k *= 0.978 + 0.04 * smoothstep(0.42, 0.5, noise(cell + noise(cell * 0.6) * 2.0));
        k = mix(k, light * 1.06, smoothstep(0.06, 0.0, e) * 0.35);
        col = mix(col, k, in_);
      }
      // Two wrapped charts, cross-faded, so the clouds have no seam
      float heap(vec2 c, float e, float w) {
        vec2 o = vec2(uTime * 0.004, -e * 7.0), k = vec2(3.1, 1.0);
        vec2 a = vec2(atan(c.x, -c.y), 1.0) * k + o, b = vec2(atan(-c.x, c.y) + 9.0, 1.0) * k + o;
        vec2 q = w < 0.5 ? a : b;
        float n = fbm(q);
        if (w > 0.0 && w < 1.0) n = mix(fbm(a), fbm(b), w);
        return n + (noise(q * 7.0) - 0.5) * 0.10 + (noise(q * 19.0) - 0.5) * 0.05;
      }
      void main() {
        vec3 d = normalize(vD);
        vec2 c = normalize(d.xz);
        float e = d.y;
        float side = dot(c, normalize(uSun.xz)) * 0.5 + 0.5;
        float wash = (fbm(vec2(dot(c, vec2(3.0, 2.0)), e * 4.0)) - 0.5) * 0.12;
        float s = smoothstep(0.42, 1.0, side + wash);
        vec3 col = mix(vec3(${C.high}), vec3(${C.near}), smoothstep(0.0, 0.55, s));
        col = mix(col, vec3(${C.sun}), smoothstep(0.45, 1.0, s));
        col = mix(col, vec3(${C.low}), smoothstep(0.32, 0.0, e) * 0.45);
        // Two broad, barely-there clouds of dry pigment.
        float cl = fbm(c * 3.2 + vec2(uTime * 0.004, e * 5.0));
        col = mix(col, vec3(${C.wisp}), smoothstep(0.55, 0.68, cl) * smoothstep(0.05, 0.2, e) * smoothstep(0.75, 0.3, e) * 0.22);
        // Heaped clouds: hard dry-brush tops lit from the sun's side, cool undersides
        float chart = smoothstep(-0.12, 0.12, c.y);
        float band = smoothstep(0.10, 0.24, e) * smoothstep(0.66, 0.36, e);
        float n = heap(c, e, chart);
        float over = heap(normalize(c + normalize(uSun.xz) * 0.05), e + 0.045, chart);
        float puff = smoothstep(0.53, 0.55, n * mix(0.7, 1.0, band)) * band;
        vec3 cloud = mix(vec3(${C.cloud[0]}), vec3(${C.cloud[1]}), smoothstep(-0.03, 0.04, n - over));
        cloud = mix(cloud, vec3(${C.cloud[2]}), smoothstep(0.58, 0.55, n) * s * 0.6);
        col = mix(col, cloud, puff * ${land ? 'mix(0.35, 0.92, smoothstep(0.0, 0.5, uRain))' : '0.92'});
        float moon = 0.0;
        ${land ? `float clear_ = 1.0 - smoothstep(0.08, 0.6, uRain); // the moon and stars come out as the rain goes
        vec3 md = normalize(vec3(-0.34, 0.40, -1.0)); float m = distance(d, md), dab = noise(d.xy * 40.0);
        moon = smoothstep(0.108, 0.104, m) * clear_; col = mix(col, vec3(0.86, 0.90, 1.0), exp(-m * 5.5) * 0.6 * clear_);
        col = mix(col, mix(vec3(0.90, 0.88, 0.82), vec3(1.0, 0.98, 0.90), step(0.42, dab)), moon);
        vec2 sc = vec2(atan(d.x, -d.z) * 34.0, e * 40.0), si = floor(sc); float star = step(0.90, hash(si)) * smoothstep(0.13, 0.05, length(fract(sc) - 0.5 - (vec2(hash(si + 3.0), hash(si + 7.0)) - 0.5) * 0.6)) * smoothstep(0.12, 0.3, e) * clear_ * (1.0 - puff);
        col = mix(col, vec3(1.0, 0.97, 0.88), star); moon = max(moon, star * 0.8);` : ''}
        float sun = max(dot(d, uSun), 0.0);
        col += vec3(${C.glow}) * pow(sun, 24.0) * 0.35;
        hill(col, c, e, 0.118, 0.12, 1.25, 41.0, vec3(${C.hills[0][0]}), vec3(${C.hills[0][1]}), side);
        hill(col, c, e, 0.082, 0.09, 1.7, 4.0, vec3(${C.hills[1][0]}), vec3(${C.hills[1][1]}), side);
        hill(col, c, e, 0.036, 0.07, 2.3, 19.0, vec3(${C.hills[2][0]}), vec3(${C.hills[2][1]}), side);
        gl_FragColor = vec4(col, 1.0 - moon * 0.85);
      }
    `,
  });
  const sky = lite ? new SkyPicture(mat, land) : null;
  const m = new THREE.Mesh(new THREE.SphereGeometry(50, ...(lite ? [16, 10] : [48, 24])), sky?.paint ?? mat); m.picture = sky;
  m.frustumCulled = false;
  m.renderOrder = 10; // last of the solid things, so only the sky that shows is painted
  return m;
}

/* ---------------------------------------------------------------- grass */

// One palette for blades and ground so distant blades melt into the ground.
const grassColour = /* glsl */ `
  ${lite ? `vec3 grassTone(float patch_, float t, float lit) {
    float tone = floor(patch_ * 5.0) / 4.0 - 0.45;` : `vec3 grassColour(vec2 p, float t, float lit) {
    float tone = floor(fbm(p * vec2(0.5, 0.7)) * 5.0) / 4.0 - 0.45; // flat patches of pigment`}
    vec3 dark = mix(vec3(0.055, 0.21, 0.15), vec3(0.17, 0.46, 0.24), t);
    vec3 light = mix(vec3(0.19, 0.50, 0.19), vec3(0.79, 0.94, 0.33), smoothstep(0.0, 0.8, t));
    if (uLand > 0.5) { dark = mix(vec3(0.05, 0.20, 0.23), vec3(0.13, 0.40, 0.36), t); light = mix(vec3(0.17, 0.44, 0.32), vec3(0.76, 0.86, 0.42), smoothstep(0.0, 0.85, t)); }
    vec3 col = mix(dark, light, lit);
    return col * (1.0 + tone * mix(0.42, 0.17, lit));
  }
`, hazeColour = /* glsl */ `
  vec3 haze(vec3 col, float dist, vec2 dir) {
    float side = dot(normalize(dir), normalize(uSun.xz)) * 0.5 + 0.5;
    vec3 h = mix(vec3(0.38, 0.72, 0.55), vec3(0.86, 0.97, 0.62), side);
    if (uLand > 0.5) h = mix(vec3(0.46, 0.46, 0.66), vec3(0.94, 0.68, 0.62), side);
    return mix(col, h, smoothstep(22.0, 130.0, dist) * 0.72);
  }
`;

// near: a finer patch round the hero, for land with edges. The wide one then leaves a hole for it
function makeGround(land, near) {
  const geo = (near ? new THREE.PlaneGeometry(64, 64, 128, 128) : land ? new THREE.PlaneGeometry(260, 260, ...(lite ? [130, 130] : [180, 180])) : new THREE.PlaneGeometry(320, 320, ...(lite ? [80, 80] : [160, 160]))).rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uMiddle: { value: new THREE.Vector2() } },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      ${glsl}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y = terrainHeight(w.xz);
        vW = w.xyz; ${land && !near ? 'w.y -= 0.06;' : ''}
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vW; ${land ? 'uniform vec2 uMiddle;' : ''}
      ${glsl}
      ${grassColour}${hazeColour}
      ${land ? waterPaint : ''}
      void main() {
        ${land && !near ? 'vec2 in_ = abs(vW.xz - uMiddle); if (max(in_.x, in_.y) < 31.0) discard;' : ''}
        vec2 rel = vW.xz - cameraPosition.xz;
        float dist = length(rel);
        float t = 0.18 + noise(vW.xz * vec2(7.0, 3.0)) * 0.22 + smoothstep(12.0, 60.0, dist) * 0.45;
        ${lite ? `vec4 on_ = sheet(vW.xz); float sun_ = on_.x * charShadow(vec3(vW.x, max(vW.y, uWater) + 0.12, vW.z));
        vec3 col = grassTone(on_.y, t, sun_);` : `float sun_ = sunMask(vW.xz);
        vec3 col = grassColour(vW.xz, t, sun_);`}
        ${land ? `// Wet banks, flooded steps and a path of flat stones
        float paddy, y = terraces(vW.xz, paddy), e_ = 0.3, dry; vec2 slope = vec2(terraces(vW.xz + vec2(e_, 0.0), dry), terraces(vW.xz + vec2(0.0, e_), dry)) - y; float steep = length(slope) / e_;
        float dab_ = noise(vW.xz * vec2(3.0, 5.0) + y * 6.0), face = dot(-slope, normalize(uSun.xz)) / e_;
        vec3 mud = mix(vec3(0.17, 0.17, 0.25), vec3(0.55, 0.38, 0.36), clamp(sun_ * (0.35 + face * 0.6) + (dab_ - 0.5) * 0.3, 0.0, 1.0));
        col = mix(col, mud, smoothstep(0.32, 0.62, steep + (dab_ - 0.5) * 0.35) * 0.85); col = mix(col, mud * 0.8, smoothstep(0.10, 0.0, y - uWater) * 0.7);
        if (y > uWater + 0.1) col = mix(col, waterColour(vW.xz, y, 0.4), smoothstep(0.45, 0.6, paddy));
        else col = mix(col, vec3(0.10, 0.20, 0.25), step(0.5, paddy));
        float u_ = vW.x - pathX(vW.z), row = vW.z / 1.05, id_ = floor(row), wide = 0.62 + 0.22 * hash(vec2(id_, 4.0)), stone = length(vec2((u_ - (hash(vec2(id_, 1.0)) - 0.5) * 0.55) / wide, (fract(row) - 0.5) / 0.43)) + (noise(vW.xz * 4.0) - 0.5) * 0.3;
        col = mix(col, mix(vec3(0.20, 0.19, 0.27), vec3(0.62, 0.46, 0.42), sun_ * (0.7 + 0.3 * dab_)), smoothstep(1.5, 1.0, abs(u_) + (dab_ - 0.5) * 0.5) * smoothstep(0.5, 0.3, steep));
        col = mix(col, mix(vec3(0.34, 0.36, 0.50), vec3(0.98, 0.84, 0.74), sun_) * (0.86 + 0.2 * step(0.5, dab_) - 0.22 * smoothstep(0.8, 0.98, stone)), step(stone, 1.0));` : ''}
        // Trodden earth: flat ochre dabs with a few pale pebbles
        float path = ${land ? '0.0' : lite ? 'on_.z' : 'pathMask(vW.xz)'};
        if (path > 0.0) {
          float lit = sun_, dab = floor(fbm(vW.xz * vec2(2.6, 1.7)) * 6.0) / 6.0;
          vec3 earth = mix(vec3(0.36, 0.30, 0.34), vec3(0.98, 0.83, 0.57), lit) * (0.80 + 0.42 * dab);
          vec2 g = vW.xz * 5.0, id = floor(g);
          float peb = length(fract(g) - 0.5 - (vec2(hash(id), hash(id + 9.0)) - 0.5) * 0.5) - 0.24 * hash(id + 3.0);
          earth = mix(earth, mix(vec3(0.50, 0.50, 0.58), vec3(1.0, 0.96, 0.84), lit), step(peb, 0.0) * step(0.62, hash(id + 5.0)));
          col = mix(col, earth, smoothstep(0.25, 0.6, path));
        }
        gl_FragColor = vec4(haze(groundMarks(col, vW.xz), dist, rel), 1.0);
      }
    `,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

// Phones grow fewer, wider blades: less than half the work, and still a meadow
const THIN = lite ? 0.27 : 1, WIDE = lite ? 1.75 : 1;
function bladeGeometry(segments) {
  const pos = [], idx = [];
  for (let i = 0; i < segments; i++) {
    const y = i / segments;
    pos.push(-1, y, 0, 1, y, 0);
    if (i < segments - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  pos.push(0, 1, 0);
  const l = (segments - 1) * 2;
  idx.push(l, l + 1, l + 2);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

function makeGrass({ count, tile, segments, near, seed, width, cut }) {
  const rand = seeded(seed);
  const geo = bladeGeometry(segments);
  const off = new Float32Array(count * 2), rnd = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    off[i * 2] = rand() * tile;
    off[i * 2 + 1] = rand() * tile;
    for (let k = 0; k < 4; k++) rnd[i * 4 + k] = rand();
  }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 2));
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
  geo.instanceCount = count;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uCut: { value: cut } },
    defines: { TILE: tile.toFixed(1), RICE: near ? '0.46' : '0.9', WIDTH: width.toFixed(3), ...(near ? { NEAR: 1 } : {}) },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aOff; attribute vec4 aRnd;
      uniform sampler2D uCut;
      varying vec3 vCol;
      ${glsl}
      ${grassColour}${hazeColour}
      void main() {
        // The patch wraps around the player, so the field never ends.
        vec2 p = aOff + floor((uHero.xz - aOff) / TILE + 0.5) * TILE;
        // Skip anything behind the camera before doing the expensive part.
        vec2 rel = p - cameraPosition.xz, ahead = -vec2(viewMatrix[0][2], viewMatrix[2][2]);
        if (dot(rel, normalize(ahead)) < -0.6 && abs(viewMatrix[1][2]) < 0.8) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); return; }
        float rice = 0.0;
        if (uLand > 0.5) { // rice stands in rows in the flooded fields, with open water left between
          float paddy; terraces(p, paddy); vec2 cell = floor(p / RICE) * RICE + RICE * 0.5; float open; terraces(cell, open);
          if (paddy > 0.05) { if (min(paddy, open) < 0.9 || noise(cell * 0.085 + 11.0) < 0.47) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); return; } p = cell + (aRnd.xw - 0.5) * RICE * 0.3; rice = 1.0; }
        }
        rel = p - cameraPosition.xz;
        float dist = length(p - uHero.xz);
        float t = position.y;

        ${lite ? 'vec4 on_ = sheet(p); float high = terrainHeight(p);' : ''}
        float tuft = smoothstep(0.42, 0.72, ${lite ? 'on_.w' : 'noise(p * 0.23 + 5.0)'});
        float strand = step(0.96, aRnd.z);
        float h = mix(0.17, 0.40, aRnd.x) * (0.7 + tuft * 1.5);
        float w = WIDTH * mix(0.65, 1.25, aRnd.y);
        h = mix(h, mix(0.7, 1.25, aRnd.x), strand);
        w = mix(w, 0.0065, strand);
        if (rice > 0.5) { h = mix(0.42, 0.68, aRnd.x); w = WIDTH * 0.8; strand = 0.0; }
        #ifdef NEAR
          h *= smoothstep(21.5, 15.0, dist + aRnd.w * 3.0);
          float cut = texture2D(uCut, p / TILE).r;
          h *= mix(1.0, 0.2, cut);
        #else
          h *= smoothstep(13.0, 19.0, dist + aRnd.w * 3.0) * smoothstep(TILE * 0.5, TILE * 0.38, dist) * 1.1;
          w *= mix(1.0, 3.0, strand);
        #endif
        h *= 1.0 - smoothstep(0.15, 0.62, ${lite ? 'on_.z' : 'pathMask(p)'});
        h *= mix(0.42, 1.0, smoothstep(0.7, 2.1, dist));
        // Some strands carry a heavy seed head
        float seed_ = strand * step(0.45, aRnd.y) * smoothstep(0.62, 0.78, t) * smoothstep(1.0, 0.92, t);
        w *= 1.0 + seed_ * 3.2;
        // Keep blades out of the lens.
        h *= smoothstep(0.6, 3.6, length(vec3(p.x, ${lite ? 'high' : 'terrainHeight(p)'} + 0.4, p.y) - cameraPosition));

        if (h < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); return; }

        float a = aRnd.w * 6.2831;
        vec2 dir = vec2(cos(a), sin(a));
        vec2 right = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0]));
        vec2 side = normalize(right + dir * 0.55);

        float gust = noise(p * 0.11 - vec2(uTime * 0.75, uTime * 0.3));
        float flutter = sin(uTime * 2.6 + aRnd.x * 6.28 + p.x) * 0.06;
        vec2 lean = dir * mix(0.3, 0.85, strand) + vec2(0.55, 0.22) * (gust * 0.85 - 0.15 + flutter);

        vec2 away = p - uHero.xz;
        float press = smoothstep(0.75, 0.12, length(away)) * step(abs(uHero.y - ${lite ? 'high' : 'terrainHeight(p)'}), 0.5);
        lean += normalize(away + 0.001) * press * 1.5;

        float drop = dot(lean, lean) * 0.32 + press * 0.3;
        vec3 pos = vec3(p.x, ${lite ? 'high' : 'terrainHeight(p)'} - 0.02, p.y);
        pos.xz += side * position.x * w * (1.0 - t * 0.55) * step(0.01, h) + lean * h * t * t;
        pos.y += h * t * max(1.0 - drop * t, 0.15);

        float lit = ${lite ? 'lightOn(on_.x, p, high)' : 'sunMask(p)'};
        vCol = ${lite ? 'grassTone(on_.y' : 'grassColour(p'}, clamp(t * (0.8 + aRnd.y * 0.4), 0.0, 1.0), lit);
        if (rice > 0.5) vCol = mix(vCol, mix(vec3(0.16, 0.46, 0.42), vec3(0.74, 0.90, 0.40), lit), 0.45 + 0.4 * t);
        vCol = mix(vCol, mix(vec3(0.42, 0.72, 0.28), vec3(0.90, 1.0, 0.45), lit), strand * t * 0.75);
        vCol = mix(vCol, mix(vec3(0.62, 0.55, 0.42), vec3(1.0, 0.90, 0.60), lit), seed_ * 0.9);
        vCol = haze(groundMarks(vCol, p), length(rel), rel);
        gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vCol;
      void main() { gl_FragColor = vec4(vCol, 1.0); }
    `,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

/* --------------------------------------------------------------- cutting */

function makeCutMap() {
  const N = 256;
  const data = new Uint8Array(N * N);
  const tex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  let active = false, wait = 0;
  return {
    tex,
    stamp(x, z, radius) {
      const s = N / NEAR_TILE, r = Math.ceil(radius * s), cx = Math.floor(x * s), cz = Math.floor(z * s);
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.hypot(i, j) > radius * s) continue;
        data[(((cz + j) % N + N) % N) * N + (((cx + i) % N + N) % N)] = 255;
      }
      tex.needsUpdate = active = true;
    },
    // Grass grows back over about twenty seconds.
    update(dt) {
      if (!active || (wait += dt) < 0.2) return;
      const step = Math.max(1, Math.round(wait * 12.5));
      wait = 0;
      active = false;
      for (let i = 0; i < data.length; i++) if (data[i]) { data[i] = Math.max(0, data[i] - step); active = true; }
      tex.needsUpdate = true;
    },
  };
}

/* -------------------------------------------------------------- stones */

function displaced(geo, amount, rand) {
  const g = mergeVertices(geo.deleteAttribute('uv') && geo.deleteAttribute('normal') ? geo : geo, 1e-3);
  const p = g.attributes.position, v = new THREE.Vector3();
  const s = rand() * 50;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + amount * (Math.sin(v.x * 3.1 + s) * Math.cos(v.y * 2.7 + s) + 0.5 * Math.sin(v.z * 5.3 + s * 2));
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

function makeProps() {
  const rand = seeded(77);
  const group = new THREE.Group(), blockers = [];
  const stone = toon({ shade: '#4d6470', lit: '#f7ecc9', glow: '#d98a63', texture: 0.5, alwaysLit: 1 });
  for (const [x, z, s] of [[4.6, -5.5, 0.55], [5.4, -5.0, 0.3], [-6, 5, 0.6], [12, 9, 0.8], [-15, -4, 0.7], [-1.5, -17, 0.9], [22, -9, 1.0]]) {
    const m = new THREE.Mesh(displaced(new THREE.IcosahedronGeometry(1, 2), 0.16, rand), stone);
    m.scale.set(s * 1.25, s * 0.85, s);
    m.rotation.y = rand() * 6;
    m.position.set(x, groundHeight(x, z) + s * 0.3, z);
    group.add(m);
    blockers.push({ x, z, r: s * 1.1 });
  }
  return { group, blockers };
}

/* ---------------------------------------------------- pollen and clippings */

function makePollen() {
  const N = 260, rand = seeded(5), p = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) p[i] = rand();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { ...shared, uScale: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      varying float vA; uniform float uScale;
      ${glsl}
      void main() {
        vec3 b = position * vec3(26.0, 5.0, 26.0) + vec3(uTime * 0.5, sin(uTime * 0.4 + position.x * 40.0) * 0.4, uTime * 0.2);
        b.xz += floor((uHero.xz - b.xz) / 26.0 + 0.5) * 26.0;
        b.y += terrainHeight(b.xz) + 0.2;
        vec4 v = viewMatrix * vec4(b, 1.0);
        vA = smoothstep(1.0, 3.0, -v.z) * (0.45 + 0.45 * sin(uTime * 1.2 + position.z * 60.0));
        gl_PointSize = uScale * (0.018 + 0.02 * position.y) / max(-v.z, 0.1);
        gl_Position = projectionMatrix * v;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(1.0, 0.98, 0.78, smoothstep(0.5, 0.25, d) * vA);
      }
    `,
  }));
  m.frustumCulled = false;
  return m;
}

function makeClippings() {
  const N = 90;
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.016, 0.14),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), N);
  mesh.frustumCulled = false;
  const tint = ['#d6f556', '#8fd04a', '#3f8f45'].map((c) => new THREE.Color(c));
  const bits = Array.from({ length: N }, (_, i) => {
    mesh.setColorAt(i, tint[i % 3]);
    return { life: 0, p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), r: new THREE.Euler() };
  });
  const o = new THREE.Object3D();
  let next = 0;
  return {
    mesh,
    burst(x, y, z, dx, dz) {
      for (let i = 0; i < 38; i++) {
        const b = bits[next = (next + 1) % N], a = Math.random() * 6.28, r = Math.random() * 1.1;
        b.life = 1.1 + Math.random() * 0.5;
        b.p.set(x + Math.cos(a) * r, y + 0.2 + Math.random() * 0.4, z + Math.sin(a) * r);
        b.v.set(dx * 2 + (Math.random() - 0.5) * 3, 1.6 + Math.random() * 2.4, dz * 2 + (Math.random() - 0.5) * 3);
        b.r.set(a, a * 2, a * 3);
      }
    },
    update(dt) {
      bits.forEach((b, i) => {
        if (b.life > 0) {
          b.life -= dt;
          b.v.y -= 6 * dt; b.v.multiplyScalar(Math.exp(-1.6 * dt));
          b.p.addScaledVector(b.v, dt);
          b.r.x += dt * 7; b.r.z += dt * 5;
        }
        o.position.copy(b.p); o.rotation.copy(b.r);
        o.scale.setScalar(b.life > 0 ? Math.min(1, b.life * 3) : 0);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ------------------------------------------------------------------ all */

export function makeWorld(scene, level) {
  setLand(level);
  const land = level.land, group = new THREE.Group(), cut = makeCutMap(), grounds = land ? [makeGround(land, false), makeGround(land, true)] : [makeGround(land, false)];
  const props = land ? { group: new THREE.Group(), blockers: [] } : makeProps(), nature = makeNature(level), pollen = makePollen(), clippings = makeClippings(), water = land ? makeWater(hazeColour) : null;
  const sky = makeSky(land), grass = [];
  group.add(sky, ...grounds, props.group, nature.group, pollen, clippings.mesh);
  if (land) group.add(water, makeRain());
  grass.push(makeGrass({ count: Math.round((land ? 60000 : 95000) * THIN), tile: NEAR_TILE, segments: lite ? 2 : land ? 5 : 7, near: true, seed: 1, width: 0.021 * WIDE, cut: cut.tex }));
  grass.push(makeGrass({ count: Math.round((land ? 52000 : 80000) * THIN), tile: 130, segments: lite ? 1 : 3, near: false, seed: 2, width: 0.075 * WIDE, cut: cut.tex }));
  const sheet = lite ? new GroundSheet() : null; if (lite) { grass.forEach((g) => { g.renderOrder = 2; }); grounds.forEach((g) => { g.renderOrder = 5; }); if (water) water.renderOrder = 6; } // grass first: ground that it hides is then never painted
  group.add(...grass); const full = grass.map((g) => g.geometry.instanceCount); scene.add(group);

  return {
    ready(r) { sky.picture?.ready(r); sheet?.ready(r); }, mow(k) { grass.forEach((g, i) => { g.geometry.instanceCount = Math.round(full[i] * k); }); }, // how much of the grass stands
    level, group, blockers: [...props.blockers, ...nature.blockers],
    pollen, lamps: nature.lamps, bell: nature.bell, splash: null,
    cutGrass(x, z, dx, dz) {
      cut.stamp(x, z, 1.25);
      if (depthAt(x, z) > 0.05) this.splash?.(x, z); else clippings.burst(x, groundHeight(x, z), z, dx, dz);
    },
    update(dt) {
      const h = shared.uHero.value;
      for (const g of grounds) { g.position.set(Math.round(h.x / 2) * 2, 0, Math.round(h.z / 2) * 2); g.material.uniforms.uMiddle.value.set(g.position.x, g.position.z); }
      if (water) { water.position.set(h.x, 0, h.z); water.renderOrder = (lite ? 5 : 0) + (shared.uTide.value > 0.5 ? -1 : 1); } // whichever hides the other is drawn first
      nature.move?.(dt);
      cut.update(dt);
      clippings.update(dt);
      // The closest trees get shadows.
      const slots = shared.uShadows.value;
      let i = 0;
      nature.casters.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.z) - Math.hypot(b.x - h.x, b.y - h.z));
      for (const c of nature.casters) { if (i >= MAX_SHADOWS) break; slots[i++].copy(c); }
      while (i < MAX_SHADOWS) slots[i++].set(0, 0, 0, 0);
    },
    // Takes all of it away again and gives the memory back
    dispose() {
      scene.remove(group); cut.tex.dispose(); sky.picture?.dispose(); sheet?.dispose();
      group.traverse((o) => { if (!o.isMesh && !o.isPoints) return; o.geometry.dispose(); o.material.dispose(); o.dispose?.(); });
    },
  };
}
