// Fight effects painted as single brush strokes, plus shades, spikes and blasts.
import * as THREE from 'three';
import { toon, terrainHeight } from './paint.js';

const { clamp, lerp } = THREE.MathUtils;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();

const vert = /* glsl */ `
  varying vec2 vUv; varying float vFar; uniform float uMode, uArc, uFlip, uK, uGrow, uBevel; uniform vec2 uR;
  void main() {
    vUv = uv; float taper = pow(max(sin(3.14159 * uv.x), 0.0), 0.75); vec3 p;
    if (uMode < 0.5) {              // sweep round a centre
      float full = step(6.2, uArc);
      float a = (uv.x - 0.5) * uArc * uFlip, r = mix(uR.y - (uR.y - uR.x) * mix(taper, 1.0, full), uR.y, uv.y) * (1.0 + uGrow * (1.0 - pow(1.0 - uK, 3.0)));
      p = vec3(sin(a) * r, (uR.y - r) * uBevel, cos(a) * r);
    } else if (uMode > 1.5) p = vec3((uv - 0.5) * uR * (1.0 + uGrow * (1.0 - pow(1.0 - uK, 4.0))), 0.0); // moon or splash, whole
    else p = vec3((uv.x - 0.5) * uR.x * uFlip, (uv.y - 0.5) * uR.y * taper * (1.0 - uK * uK), 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); vFar = gl_Position.w;
  }
`;
const frag = /* glsl */ `
  varying vec2 vUv; varying float vFar; uniform float uMode, uK, uSeed, uDraw, uMatt; uniform vec3 uEdge, uCore;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  void splash(vec2 p) {                                    // a burst of ink: ragged heart, long fingers, loose drops
    float r = length(p); vec2 d = p / max(r, 1e-3); float n = noise(d * 2.6 + uSeed), f = noise(d * 7.0 + uSeed * 1.7), out_ = 0.24 + 0.72 * n * n + 0.34 * f * f;
    vec2 g = p * 6.0 + uSeed, c = floor(g), o = vec2(hash(c), hash(c + 7.3)) * 0.5 + 0.25; float drop = step(length(fract(g) - o), 0.24 * hash(c + 3.1)) * step(r, 0.98) * step(0.35, r);
    float on = max(step(r, out_ * min(1.0, uK / uDraw + 0.15)), drop * step(r, uK / uDraw)), dry = noise(p * 9.0 + uSeed);
    if (on < 0.5 || dry < (uK - 0.25) * 1.5 || (r < out_ * 0.45 && dry > 0.42)) discard;
    gl_FragColor = vec4(mix(uCore, uEdge, smoothstep(0.30, 0.36, r / max(out_, 0.01) + (dry - 0.5) * 0.7 - 0.12)), 0.85);
  }
  void moon(vec2 p) {                                      // a crescent, brushed round from tip to tip
    float r = length(p), a = atan(p.y, -p.x), k = a / 6.2832 + 0.5, hole = length(p - vec2(0.27, 0.0)) - 0.80, n = noise(vec2(a * 3.0 + uSeed, r * 22.0)) * 0.7 + noise(p * 14.0 + uSeed) * 0.3;
    if (r > 0.97 || hole + (n - 0.5) * 0.10 < 0.0 || k > uK / uDraw || n < (uK - 0.4) * 1.75) discard;
    gl_FragColor = vec4(mix(uCore, uEdge, max(step(0.925, r), smoothstep(0.13, 0.04, hole + (n - 0.5) * 0.14))), 0.7);
  }
  void main() {
    if (uMode > 2.5) { splash(vUv * 2.0 - 1.0); return; }
    if (uMode > 1.5) { moon(vUv * 2.0 - 1.0); return; }
    if (vUv.x > uK / uDraw) discard;                       // drawn from one end to the other
    float bristle = noise(vec2(vUv.x * 5.0 + uSeed, vUv.y * 24.0 + uSeed)) * 0.7 + noise(vec2(vUv.x * 17.0, vUv.y * 9.0 + uSeed)) * 0.3;
    float age = clamp((uK - uDraw) / (1.0 - uDraw), 0.0, 1.0);
    float close = smoothstep(5.0, 2.2, vFar);              // right in front of the view it is thin and coloured, or it would fill the picture with white
    if (bristle < max(age * 1.55 - vUv.x * 0.5, close * 0.56)) discard;       // then dries out from where it began
    float v = uMode < 0.5 ? vUv.y : 1.0 - abs(vUv.y - 0.5) * 2.0;
    if (uMode < 0.5 && bristle > v * 2.1 + 0.28) discard;  // ragged inner edge
    vec3 c = mix(uEdge, uCore, smoothstep(0.42, 0.62, v + (bristle - 0.5) * 0.5));
    gl_FragColor = vec4(mix(c, uEdge, close * 0.75), uMatt);
  }
`;

export class Strokes {
  constructor(scene) {
    this.scene = scene;
    const g = new THREE.PlaneGeometry(1, 1, 48, 1);
    this.pool = Array.from({ length: 64 }, () => {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide,
        uniforms: { uMode: { value: 0 }, uR: { value: new THREE.Vector2(1, 2) }, uArc: { value: 3 }, uFlip: { value: 1 }, uK: { value: 0 }, uGrow: { value: 0 }, uSeed: { value: 0 }, uDraw: { value: 0.3 }, uMatt: { value: 0.12 }, uBevel: { value: 0 }, uEdge: { value: new THREE.Color() }, uCore: { value: new THREE.Color() } },
      }));
      m.frustumCulled = false; m.visible = false; scene.add(m);
      return { m, u: m.material.uniforms, life: 0, max: 1, bill: false, roll: 0 };
    });
    this.next = 0;

    // Shades: dark doubles that repeat a blow
    const shade = () => toon({ shade: '#1d1440', lit: '#6b52a8', glow: '#b79cff', texture: 0.5, alwaysLit: 1, emit: 0.35 });
    const drop = new THREE.SphereGeometry(0.56, 28, 20).scale(1, 0.85, 1).translate(0, 0.45, 0);
    this.shades = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(drop, shade()); m.visible = false; scene.add(m); return { m, t: 9 }; });
    // Spikes
    const rock = toon({ shade: '#5a4034', lit: '#ffe2b0', glow: '#d98a63', texture: 0.6, alwaysLit: 1 });
    const cone = new THREE.ConeGeometry(0.34, 1.9, 5).translate(0, 0.75, 0);
    this.spikes = Array.from({ length: 27 }, () => { const m = new THREE.Mesh(cone, rock); m.visible = false; m.layers.enable(1); scene.add(m); return { m, t: 9, wait: 0, size: 1 }; });
    // Blasts
    const ball = new THREE.IcosahedronGeometry(1, 4);
    this.blasts = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(ball, toon({ shade: '#ff6a2a', lit: '#fff0a8', glow: '#ffd060', texture: 0.8, alwaysLit: 1, emit: 1 })); m.material.side = THREE.BackSide; m.visible = false; scene.add(m); return { m, t: 9, r: 1 }; }); // only its far side is drawn, so a blast never hides who stands in it
  }

  put(o) {
    const s = this.pool[(this.next = (this.next + 1) % this.pool.length)], u = s.u;
    s.max = s.life = o.life ?? 0.3; s.bill = !!o.bill; s.roll = o.roll ?? 0; s.wait = o.wait ?? 0;
    u.uMode.value = o.mode ?? (o.bill || o.straight ? 1 : 0); u.uR.value.set(o.r0, o.r1); u.uArc.value = o.arc ?? 3; u.uFlip.value = o.flip ?? 1; u.uGrow.value = o.grow ?? 0;
    u.uSeed.value = Math.random() * 50; u.uDraw.value = o.draw ?? 0.3; u.uMatt.value = o.matt ?? 0.12; u.uBevel.value = o.bevel ?? 0; u.uEdge.value.set(o.edge ?? '#ff9a5a'); u.uCore.value.set(o.core ?? '#fffbe8'); u.uK.value = 0;
    s.m.position.copy(o.at); s.m.scale.setScalar(1);
    if (!o.bill) s.m.quaternion.setFromAxisAngle(Y, o.heading ?? 0).multiply(q1.setFromAxisAngle(Z, o.roll ?? 0)).multiply(q2.setFromAxisAngle(X, o.pitch ?? 0));
    s.m.visible = true;
    return s;
  }
  sweep(at, heading, m, reach, i, colours, size = 1) {
    const cross = m.cross && i % 2 === 1, flip = Math.sign(m.a[1] - m.a[0]) * (cross ? -1 : 1), arc = Math.min(6.1, Math.abs(m.a[1] - m.a[0]) + 0.5);
    this.put({ at, heading: heading + (m.spin ? i * 2.4 : 0), roll: cross ? -m.roll : m.roll + (m.spin ? i * 0.35 : 0), flip, arc, r0: reach * 0.42, r1: reach * (m.end ? 1.12 : 1), life: m.end ? 0.42 : 0.28, draw: 0.28, ...colours, size });
  }
  // The swordsman's cut: a thin moonlit crescent with a dark ink line outside it and hairs of ink that overshoot
  crescent(at, heading, m, reach, i, { edge, core, deep = '#1d2c66' }) {
    const cross = m.cross && i % 2 === 1, way = Math.sign(m.a[1] - m.a[0]) || 1, flip = way * (cross ? -1 : 1), end = m.end || m.breaks, arc = Math.min(m.spin ? 5.6 : 3.5, Math.abs(m.a[1] - m.a[0]) + 0.3);
    const b = { at, matt: 0.7, bevel: 0.5, // sloped like a hat brim, so it never vanishes edge on
      heading: heading + (m.spin ? i * 2.4 * way : way * flip * 0.1), roll: cross ? -m.roll : m.roll + (m.spin ? (i % 2 ? -0.32 : 0.12) : 0), flip, arc };
    this.put({ ...b, r0: reach * 0.94, r1: reach * 1.045, life: end ? 0.46 : 0.3, draw: 0.2, edge: deep, core: deep, pitch: 0.012 });
    this.put({ ...b, r0: reach * (end ? 0.66 : 0.75), r1: reach * 0.99, life: end ? 0.4 : 0.26, draw: 0.22, edge, core });
    for (const [r, w, l, t] of end ? [[1.2, 0.035, 0.75, 0.03], [0.6, 0.05, 0.9, 0.02], [1.32, 0.02, 0.5, 0.05]] : [[1.16, 0.03, 0.6, 0.02]]) this.put({ ...b, arc: arc * l, roll: b.roll + (Math.random() - 0.5) * 0.12, r0: reach * (r - w), r1: reach * r, life: 0.3, draw: 0.3, wait: t, edge, core: '#ffffff' });
  }
  splash(at, size, { edge = '#1d2c66', core = '#a9dcff', flat = false, life = 0.42, wait = 0 } = {}) { this.put({ at: flat ? at.clone().setY(at.y + 0.2) : at, mode: 3, bill: !flat, pitch: flat ? -Math.PI / 2 : 0, heading: Math.random() * 6, roll: flat ? 0 : Math.random() * 6, r0: size, r1: size, grow: 0.18, life, draw: 0.16, edge, core, wait }); }
  moon(at, size, roll, { edge = '#3f6fc4', core = '#f6fdff', life = 0.55, wait = 0 } = {}) { this.put({ at, mode: 2, bill: true, roll, r0: size, r1: size, grow: 0.12, life, draw: 0.3, edge, core, wait }); }
  ring(at, r, { edge = '#ff9a5a', core = '#fffbe8', life = 0.45, wait = 0, matt } = {}) { this.put({ matt, at: at.clone().setY(at.y + 0.18), r0: r * 0.3, r1: r * 0.45, arc: 6.283, grow: 1.35, life, edge, core, draw: 0.12, wait, heading: Math.random() * 6 }); }
  slash(at, length, width, roll, o = {}) { this.put({ at, bill: true, r0: length, r1: width, roll, life: 0.24, draw: 0.22, ...o }); }
  spark(at, size = 1, edge = '#ff9a5a', core = '#ffffff') {
    const r = Math.random() * 3;
    for (let i = 0; i < 3; i++) this.slash(at, size * (i ? 1.3 : 2.4), size * (i ? 0.16 : 0.24), r + i * 1.05, { life: 0.16, draw: 0.05, edge, core });
  }
  glint(at, gold) { // the tell before a blow
    const c = gold ? { edge: '#ffc53a', core: '#fffbe0' } : { edge: '#ff1f38', core: '#ff8a7a' };
    this.slash(at, 2.5, 0.2, 0, { life: 0.36, draw: 0.05, ...c }); this.slash(at, 1.7, 0.2, Math.PI / 2, { life: 0.36, draw: 0.05, ...c });
    if (!gold) this.slash(at, 1.5, 0.16, Math.PI / 4, { life: 0.36, draw: 0.05, ...c });
  }
  shade(at, heading) { const s = this.shades.reduce((a, b) => (a.t > b.t ? a : b)); s.t = 0; s.m.position.copy(at); s.m.rotation.y = heading; s.m.visible = true; s.m.material.uniforms.uDissolve.value = 0; }
  spike(x, z, wait, size) { const s = this.spikes.reduce((a, b) => (a.t > b.t ? a : b)); s.t = 0; s.wait = wait; s.size = size; s.m.position.set(x, terrainHeight(x, z), z); s.m.rotation.set((Math.random() - 0.5) * 0.7, Math.random() * 6, (Math.random() - 0.5) * 0.7); }
  blast(at, r) { const s = this.blasts.reduce((a, b) => (a.t > b.t ? a : b)); s.t = 0; s.r = r; s.m.position.copy(at); s.m.visible = true; }

  update(dt, camera) {
    for (const s of this.pool) {
      if (!s.m.visible) continue;
      if (s.wait > 0) { s.wait -= dt; s.u.uK.value = 0; continue; }
      s.life -= dt;
      if (s.life <= 0) { s.m.visible = false; continue; }
      s.u.uK.value = 1 - s.life / s.max;
      if (s.bill) s.m.quaternion.copy(camera.quaternion).multiply(q1.setFromAxisAngle(Z, s.roll));
    }
    for (const s of this.shades) if (s.t < 0.5) { s.t += dt; const k = clamp(s.t / 0.5, 0, 1); s.m.material.uniforms.uDissolve.value = k; s.m.scale.set(1 + k * 0.4, 1 - k * 0.3, 1 + k * 0.4); if (k >= 1) s.m.visible = false; }
    for (const s of this.spikes) if (s.t < 1.2) {
      if ((s.wait -= dt) > 0) continue;
      s.t += dt; s.m.visible = s.t < 1.2;
      s.m.scale.set(s.size, s.size * (s.t < 0.09 ? s.t / 0.09 : lerp(1, 0.01, clamp((s.t - 0.75) / 0.4, 0, 1) ** 2)), s.size);
    }
    for (const s of this.blasts) if (s.t < 0.5) { s.t += dt; const k = clamp(s.t / 0.5, 0, 1); s.m.scale.setScalar(s.r * (1 - (1 - k) ** 4)); s.m.rotation.y = k; s.m.material.uniforms.uDissolve.value = 0.05 + k * 1.1; if (k >= 1) s.m.visible = false; }
  }
}
