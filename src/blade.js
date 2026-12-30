// How the swordsman fights. Each move is worked out as where the hilt is, where the blade points and
// where the feet stand; the joints are then solved to reach that, so the steel really follows its cut.
import * as THREE from 'three';
import { terrainHeight } from './paint.js';
import { swingAt } from './motion.js';

const { clamp, lerp, damp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const U = Math.PI / 2, X = V(1, 0, 0), Y = V(0, 1, 0), ARM = [0.27, 0.31], LEG = [0.44, 0.44];

/* --------------------------------------------------------------- the sword */

// A long, slightly curved blade hanging along -Y, sharp towards +X. `sharp` gives only the bright edge.
export function bladeShape(length = 1.02, sharp = false) {
  const pos = [], idx = [], n = 16;
  for (let i = 0; i <= n; i++) {
    const k = i / n, w = 0.031 * (1 - 0.22 * k) * (k > 0.86 ? Math.sqrt(Math.max(0, 1 - ((k - 0.86) / 0.14) ** 2)) : 1), x = 0.03 * Math.sin(k * 2) - 0.085 * k * k, y = -length * k, d = 0.0085 * (1 - 0.6 * k);
    const ring = sharp ? [[x + w * 1.12, 0], [x + w * 0.62, d * 0.75], [x + w * 0.62, -d * 0.75]] : [[x + w, 0], [x + w * 0.1, d], [x - w, 0], [x + w * 0.1, -d]];
    for (const [a, b] of ring) pos.push(a, y, b);
    const m = ring.length; if (i) for (let j = 0; j < m; j++) { const a = (i - 1) * m + j, b = (i - 1) * m + ((j + 1) % m); idx.push(a, b, a + m, b, b + m, a + m); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
}

/* --------------------------------------------------------------- its trail */

const SAMPLES = 24, SUB = 4, ROWS = SAMPLES * SUB;
// A ribbon of ink left by the real edge of the blade. It is widest where the blade was fastest, so every cut tapers to a crescent.
export class Trail {
  constructor(root, tip) {
    Object.assign(this, { base: root, tip, s: Array.from({ length: SAMPLES }, () => ({ a: V(), b: V(), t: 9, w: 0, u: 0 })), n: 0, on: false, life: 0.24, long: 0.25, fresh: true, u: 0 });
    const g = (this.geo = new THREE.BufferGeometry()), idx = [];
    g.setAttribute('position', (this.p = new THREE.BufferAttribute(new Float32Array(ROWS * 6), 3).setUsage(THREE.DynamicDrawUsage)));
    g.setAttribute('aK', (this.k = new THREE.BufferAttribute(new Float32Array(ROWS * 6), 3).setUsage(THREE.DynamicDrawUsage)));
    for (let i = 0; i < ROWS - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { uEdge: { value: new THREE.Color('#5fa8ea') }, uDeep: { value: new THREE.Color('#1d2c66') }, uCore: { value: new THREE.Color('#f6fdff') } },
      vertexShader: 'attribute vec3 aK; varying vec3 vK; void main() { vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vK; uniform vec3 uEdge, uDeep, uCore;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float age = vK.x, v = vK.y, b = noise(vec2(vK.z * 2.2, v * 15.0)) * 0.7 + noise(vec2(vK.z * 7.0, v * 34.0)) * 0.3;
          if (b < age * 1.5 - 0.42 - v * 0.12) discard;      // dries out from its tail
          if (b > v * 2.4 + 0.34 - age * 0.5) discard;        // dry bristles on the inside
          vec3 c = mix(uDeep, uEdge, smoothstep(0.10, 0.34, v + (b - 0.5) * 0.4));
          c = mix(c, uCore, smoothstep(0.60, 0.72, v + (b - 0.5) * 0.4 - age * 0.3));
          c = mix(c, uDeep, step(0.955, v));                  // one dark line along the lip
          gl_FragColor = vec4(c, 0.78); }`,
    }));
    this.mesh.frustumCulled = false;
  }
  tint(edge = '#5fa8ea', deep = '#1d2c66', core = '#f6fdff') { const u = this.mesh.material.uniforms; u.uEdge.value.set(edge); u.uDeep.value.set(deep); u.uCore.value.set(core); }
  update(dt) {
    const { s, p, k } = this;
    if (this.fresh) { this.n = 0; this.fresh = false; }
    for (let i = 0; i < this.n; i++) s[i].t += dt;
    while (this.n && s[this.n - 1].t > this.life) this.n--;
    const a = this.base.getWorldPosition(va), b = this.tip.getWorldPosition(vb); b.addScaledVector(vc.subVectors(b, a).normalize(), this.long);
    if (this.on) {
      const last = s[0], gone = this.n ? last.b.distanceTo(b) : 9;
      if (this.n && gone > 2.6) this.n = 0; // carried off by a dash: begin again
      if (!this.n || gone > 0.05) {
        const o = s.pop(); s.unshift(o); this.n = Math.min(this.n + 1, SAMPLES); if (this.n > 1) this.u += gone; else this.u = Math.random() * 40;
        o.a.copy(a); o.b.copy(b); o.t = 0; o.u = this.u; o.w = this.n > 1 ? smoothstep(gone / Math.max(dt, 0.004), 7, 24) : 0;
        if (this.n === 2) s[1].w = o.w * 0.3;
      }
    }
    const rows = this.n > 2 ? (this.n - 1) * SUB : 0; this.geo.setDrawRange(0, Math.max(0, rows - 1) * 6);
    for (let r = 0; r < rows; r++) {
      const i = Math.floor(r / SUB), f = (r % SUB) / SUB, s0 = s[Math.max(0, i - 1)], s1 = s[i], s2 = s[i + 1], s3 = s[Math.min(this.n - 1, i + 2)], age = lerp(s1.t, s2.t, f) / this.life, w = lerp(s1.w, s2.w, f) * 0.78 * Math.sqrt(Math.max(0, 1 - age));
      curve(va, s0.a, s1.a, s2.a, s3.a, f); curve(vb, s0.b, s1.b, s2.b, s3.b, f); va.lerp(vb, 1 - w);
      p.setXYZ(r * 2, va.x, va.y, va.z); p.setXYZ(r * 2 + 1, vb.x, vb.y, vb.z); const u = lerp(s1.u, s2.u, f); k.setXYZ(r * 2, age, 0, u); k.setXYZ(r * 2 + 1, age, 1, u);
    }
    if (rows) p.needsUpdate = k.needsUpdate = true;
  }
}
const va = V(), vb = V(), vc = V();
function curve(o, a, b, c, d, t) { const t2 = t * t, t3 = t2 * t, w0 = (-t3 + 2 * t2 - t) / 2, w1 = (3 * t3 - 5 * t2 + 2) / 2, w2 = (-3 * t3 + 4 * t2 + t) / 2, w3 = (t3 - t2) / 2; return o.set(a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3, a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3, a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3); }

/* ------------------------------------------------------------------- poses */

// Hands are measured from between the shoulders, feet from the point he stands on. +X is his left.
const NUM = ['two', 'left', 'yaw', 'hip', 'pitch', 'side', 'drop', 'x', 'z', 'up'];
class Pose {
  constructor(o = {}) {
    this.hand = V(-0.3, -0.4, 0.1); this.dir = V(0, 0, 1); this.edge = V(0, -1, 0); this.off = V(0.3, -0.3, 0.2); this.feet = [V(-0.18, 0, -0.2), V(0.16, 0, 0.2)]; // a foot's y is its turn-out
    for (const k of NUM) this[k] = 0; this.left = 1;
    for (const k in o) if (k === 'feet') o.feet.forEach((f, i) => this.feet[i].set(...f)); else if (Array.isArray(o[k])) this[k].set(...o[k]); else this[k] = o[k];
    this.dir.normalize();
  }
  copy(p) { for (const k of NUM) this[k] = p[k]; this.hand.copy(p.hand); this.dir.copy(p.dir); this.edge.copy(p.edge); this.off.copy(p.off); this.feet[0].copy(p.feet[0]); this.feet[1].copy(p.feet[1]); return this; }
  mix(p, w) { for (const k of NUM) this[k] = lerp(this[k], p[k], w); this.hand.lerp(p.hand, w); turnTo(this.dir, p.dir, w); this.edge.lerp(p.edge, w); this.off.lerp(p.off, w); this.feet[0].lerp(p.feet[0], w); this.feet[1].lerp(p.feet[1], w); return this; }
}
const tq = Q(), tq2 = Q();
function turnTo(a, b, w) { tq.setFromUnitVectors(a, b); a.applyQuaternion(tq2.identity().slerp(tq, w)).normalize(); }

const LOW = new Pose({ hand: [-0.36, -0.4, 0.03], dir: [-0.62, -0.34, -0.7], edge: [-0.3, -1, 0.2], off: [0.2, -0.16, 0.42], yaw: -0.3, hip: -0.32, pitch: 0.14, drop: 0.13, z: 0.02, feet: [[-0.21, -0.75, -0.3], [0.13, 0.1, 0.32]] });
const MID = new Pose({ hand: [0.0, -0.36, 0.33], dir: [0.16, 0.62, 0.77], edge: [0, -0.7, 0.6], two: 1, yaw: 0.1, hip: 0.16, pitch: 0.1, drop: 0.12, z: 0.02, feet: [[-0.12, -0.1, 0.3], [0.2, 0.7, -0.3]] });
const RUN = new Pose({ hand: [-0.36, -0.4, -0.14], dir: [-0.5, -0.12, -0.86], edge: [0, -1, 0], left: 0, yaw: -0.12 });
const DASH = new Pose({ hand: [-0.36, -0.26, -0.24], dir: [-0.42, 0.02, -0.9], edge: [0, -1, 0], off: [0.3, -0.24, -0.34], yaw: -0.25, hip: -0.25, pitch: 0.75, drop: 0.3, z: 0.1, feet: [[-0.1, 0, 0.42], [0.12, 0.3, -0.62]] });
const PLANT = new Pose({ hand: [0.0, -0.4, 0.34], dir: [0, -1, 0.06], edge: [0, 0, 1], two: 1, pitch: 0.52, drop: 0.44, z: 0.02, feet: [[-0.17, -0.3, -0.36], [0.17, 0.25, 0.36]] });

// Poses that are not blows: taking the sword from his back, the stillness after the crossing, putting it away
export const FORMS = {
  draw: { t: 0.62, hits: [0.3], a: [2, -1], roll: U, pose: 'draw' },
  still: { t: 1.3, hits: [0.14], a: [1.6, -1.7], roll: -0.2, pose: 'still' },
  sheathe: { t: 0.7, hits: [0.3], a: [0, 1], roll: 0, pose: 'sheathe' },
};
const KIND = { needle: 'lunge', rise: 'rise', drum: 'leap', quake: 'plant', star: 'dive', slip: 'low', answer: 'answer', h1: 'chop', a3: 'wheel', l3: 'cross' };
export function kindOf(m) { return m.pose ?? m.form ?? (m.id === 'a3' ? 'wheel' : m.spin ? 'spin' : m.flip ? 'tumble' : KIND[m.as ?? m.id] ?? 'cut'); }
const HEAVY = { lunge: 1, leap: 1, plant: 1, dive: 1, chop: 1, answer: 1 };

const plane = (o, a, r) => o.set(Math.sin(a) * Math.cos(r), Math.sin(a) * Math.sin(r), Math.cos(a));
const along = (o, a, r, s) => o.set(Math.cos(a) * Math.cos(r) * s, Math.cos(a) * Math.sin(r) * s, -Math.sin(a) * s);
const step3 = (o, a, b, k) => o.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));

export class Swordplay {
  constructor(person) {
    Object.assign(this, { o: person, P: new Pose(), C: new Pose(), T: new Pose(), m: null, t: 0, w: 0, armed: 0, ready: 0, out: false, dashT: 0, whirlT: 9, flipT: 9, side: 0, hold: 0, landT: -1, loose: false, again: false, ends: 1 });
    this.feet = [0, 1].map(() => ({ w: V(), from: V(), l: V(), t: 1, T: 0.1, wait: 0, high: 0.1, yaw: 0, tip: 0 })); this.legs = 0; this.fresh = true; this.lastYaw = 0; this.whip = 0; this.was = V(); this.gap = V(); this.high = 0.93; this.glide = false; this.due = 0; this.gapT = 0; this.gapFor = 0;
  }
  cut(m) {
    const o = this.o, h = m.hits[0] ?? 0.12, kind = (this.kind = kindOf(m)); this.m = m; this.t = 0; this.out = true; this.again = false; this.landT = -1; this.dashT = 0; this.due = Math.min(0.12, h * 0.9);
    this.s = Math.sign(m.a[1] - m.a[0]) || 1; this.whirlT = m.spin && kind !== 'wheel' ? 0 : 9; this.flipT = m.flip || kind === 'wheel' ? 0 : 9; this.turns = m.hits.length > 1 ? 2 : 1;
    this.whirlFor = Math.min(0.5, m.t * 0.86); this.flipFor = kind === 'wheel' ? 0.42 : 0.36;
    if (!['sheathe', 'draw'].includes(kind)) this.stride(h, this.s);
    const tr = o.trail; tr.life = m.end || kind === 'answer' ? 0.34 : 0.22; tr.long = m.end ? 0.5 : kind === 'chop' || kind === 'answer' ? 0.4 : 0.26;
  }
  // Both feet are sent on: the leading one lands with the blow, the other follows it in
  stride(h, s) { const lead = s > 0 ? 0 : 1; this.feet.forEach((f, i) => { f.from.copy(f.w); f.t = 0; f.wait = i === lead ? 0 : h * 0.4; f.T = i === lead ? Math.max(0.07, h * 0.95) : Math.max(0.08, h * 0.9); f.high = i === lead ? 0.13 : 0.06; }); }
  slip() { this.m = null; this.dashT = 0.24; this.o.slashT = -1; }
  get heavy() { return !!this.m && HEAVY[this.kind] === 1; }

  // Fills C with the pose of the current move at time t
  shape(t) {
    const { C, m, kind } = this, air = this.o.air > 0.4; let h = m.hits[0] ?? 0.12, s = this.s, roll = m.roll, [a0, a1] = m.a;
    if (m.cross) { const turn = (h + m.hits[1]) / 2; if (t > turn) { if (!this.again) { this.again = true; this.o.blend.mark((m.hits[1] - turn) * 0.9); this.stride(m.hits[1] - turn, -s); } t -= turn; h = m.hits[1] - turn; s = -s; [a0, a1] = [a1, a0]; roll = -roll; } }
    const eP = swingAt(t + 0.18 * h, h), eC = swingAt(t + 0.08 * h, h), eH = swingAt(t, h), eB = swingAt(t - 0.12 * h, h); // hips lead, then chest, arm and at last the blade
    const wind = smoothstep(t, 0, h * 0.42) * (1 - smoothstep(t, h * 0.5, h)), hit = smoothstep(t, h * 0.6, h * 1.1), late = smoothstep(t, h * 1.2, m.t);
    this.ends = s;
    C.left = 1; C.two = 0; C.up = 0; C.side = 0; C.x = 0; C.z = lerp(-0.07, 0.13, eP); C.pitch = 0.08 + 0.16 * hit; C.drop = 0.08 + 0.1 * wind + 0.1 * hit;
    if (s > 0) { C.feet[0].set(-0.1, -0.05, 0.42); C.feet[1].set(0.2, 0.7, -0.36); } else { C.feet[0].set(-0.2, -0.7, -0.36); C.feet[1].set(0.1, 0.05, 0.42); }

    // A cut in a tilted plane: the hilt runs a shorter arc than the blade, which trails and then whips past it
    const sweep = (R = 0.5, low = -1.9, high = 1.3) => {
      const ah = lerp(clamp(a0, low, high), clamp(a1, low, high), eH), ab = lerp(a0, a1, eB);
      plane(C.dir, ab, roll); along(C.edge, ab, roll, s); plane(C.hand, ah, roll).multiplyScalar(R - 0.05 * Math.abs(ah)); C.hand.x -= 0.05; C.hand.y -= 0.12; C.hand.z += 0.05;
      C.yaw = lerp(-0.6, 0.55, eC) * s; C.hip = lerp(-0.5, 0.42, eP) * s; C.side = -roll * 0.3 * lerp(-0.6, 1, eC) * s;
      if (s > 0) step3(C.off, [0.12, -0.12, 0.46], [0.5, -0.12, -0.28], eC); else { C.two = 1 - smoothstep(t, h * 0.35, h * 0.85); step3(C.off, [0.1, -0.2, 0.4], [0.56, 0.02, -0.1], eC); }
    };
    // An upright cut from overhead, both hands on the hilt
    const fall = (from, to, lean) => {
      const ah = lerp(1.22, -0.62, eH), ab = lerp(from, to, eB); plane(C.dir, ab, roll); along(C.edge, ab, roll, -1); plane(C.hand, ah, U).multiplyScalar(lerp(0.52, 0.46, eH)); C.hand.x = -0.03; C.hand.z += 0.04;
      C.two = 1; C.pitch = lerp(-0.26, lean, eC); C.yaw = lerp(-0.18, 0.1, eC); C.hip = lerp(-0.3, 0.12, eP); C.feet[0].set(-0.14, -0.05, 0.48); C.feet[1].set(0.2, 0.7, -0.42);
    };

    if (kind === 'cut') sweep();
    else if (kind === 'cross') { sweep(0.5, -1.5, 1.2); C.two = 1; C.drop += 0.05; C.pitch += 0.06; }
    else if (kind === 'low') { // slides under the guard, almost sitting on the ground
      sweep(0.52); C.drop = 0.36 + 0.04 * hit; C.pitch = 0.44; C.z = 0.12; C.feet[0].set(-0.14, -0.1, 0.62); C.feet[1].set(0.2, 0.9, -0.62);
    } else if (kind === 'answer') { // two wide strokes, ending with the blade held out behind him
      sweep(0.54); C.drop = 0.24 + 0.1 * hit; C.pitch = 0.22; C.yaw *= 1.25; for (const f of C.feet) f.z *= 1.4;
    } else if (kind === 'chop') { fall(a0, a1 - 0.25, 0.55); C.drop = 0.04 + 0.26 * hit; C.z = lerp(-0.12, 0.2, eP); }
    else if (kind === 'leap') { // leaves the ground, hangs with the sword behind his head, comes down on one knee
      fall(a0 + 0.25, a1 - 0.35, 0.72); C.up = 0.55 * Math.sin(Math.PI * clamp(t / (h * 1.02), 0, 1)) ** 1.4; C.pitch = lerp(-0.42, 0.62, eC); C.drop = 0.42 * hit * (1 - late * 0.4); C.z = lerp(-0.08, 0.16, eP);
      if (hit < 0.6) { C.feet[0].set(-0.12, 0, -0.34); C.feet[1].set(0.12, 0, 0.16); } else { C.feet[0].set(-0.17, -0.3, -0.38); C.feet[1].set(0.17, 0.2, 0.42); }
    } else if (kind === 'plant') { // hilt high and point down, then driven into the earth
      const k = eH; C.copy(PLANT); step3(C.hand, [0, 0.36, 0.3], [0, -0.42, 0.34], k); C.dir.set(0, -1, lerp(0.42, 0.05, k)).normalize(); C.pitch = lerp(-0.3, 0.5, eC); C.drop = lerp(-0.02, 0.45, clamp(eP, 0, 1)); C.up = 0.08 * wind;
    } else if (kind === 'dive') {
      const k = smoothstep(t, 0, 0.16); C.copy(PLANT); step3(C.hand, [0, 0.4, 0.22], [0, -0.34, 0.3], k); C.dir.set(0, lerp(0.7, -1, k), lerp(-0.7, 0.3, k)).normalize(); C.pitch = lerp(-0.4, 0.5, k); C.drop = 0; C.hip = 0;
      if (this.landT >= 0) C.copy(PLANT).drop -= 0.05 * Math.sin(Math.min(1, this.landT / 0.2) * Math.PI);
    } else if (kind === 'rise') { // from a crouch with the point in the grass, up through everything
      const ah = lerp(-1.15, 1.25, eH), ab = lerp(-2.1, a1, eB); plane(C.dir, ab, U - 0.16); along(C.edge, ab, U - 0.16, 1); plane(C.hand, ah, U).multiplyScalar(0.5); C.hand.x = -0.2 + 0.1 * eH; C.hand.z += 0.05;
      C.two = 1 - smoothstep(t, h, h * 1.8); step3(C.off, [0.2, -0.3, 0.3], [0.52, -0.2, -0.22], eC); C.pitch = lerp(0.5, -0.3, eC); C.yaw = lerp(-0.7, 0.32, eC); C.hip = lerp(-0.45, 0.2, eP); C.drop = lerp(0.36, 0, clamp(eP, 0, 1));
    } else if (kind === 'lunge' || kind === 'poke') { // everything behind the point
      const k = clamp(eH, 0, 1), deep = kind === 'lunge' ? 1 : 0.6; step3(C.hand, [-0.3, 0.02, -0.16], [-0.1, -0.02, 0.58], k); C.dir.set(lerp(0.16, 0.03, k), lerp(-0.02, 0, k), 1).normalize(); C.edge.set(0, -1, 0); step3(C.off, [0.14, -0.02, 0.48], [0.46, 0.02, -0.4], k);
      C.yaw = lerp(-0.85, 0.5, clamp(eC, 0, 1)) * (0.6 + 0.4 * deep); C.hip = lerp(-0.65, 0.35, clamp(eP, 0, 1)); C.pitch = lerp(0.12, 0.34 * deep, k); C.drop = lerp(0.2, 0.36 * deep, k); C.z = lerp(-0.16, 0.16, k); C.feet[0].set(-0.07, 0, lerp(0.2, 0.74, k) * (0.4 + 0.6 * deep)); C.feet[1].set(0.12, 1.1, -0.66 * (0.4 + 0.6 * deep));
    } else if (kind === 'spin') { // the arm stays long and the whole body turns it
      const heavy = m.shape === 'mallet', k = smoothstep(this.whirlT, 0, 0.09) * (1 - smoothstep(this.whirlT, this.whirlFor * 0.8, this.whirlFor + 0.05)), K = clamp(this.whirlT / this.whirlFor, 0, 1);
      a0 = clamp(a0, -2.1, 2.1); a1 = clamp(a1, -2.1, 2.1); sweep(0.5); const y = lerp(0.42, -0.1, Math.min(1, K * 1.6)) + (m.end ? 0.3 * smoothstep(K, 0.55, 1) : 0); const T = this.T; T.copy(C);
      T.dir.set(-0.94, y, -0.3 * s).normalize(); T.edge.set(0, 0, s); T.hand.set(-0.52, -0.08 + y * 0.18, -0.06 * s); T.two = heavy ? 1 : 0; if (heavy) T.hand.set(-0.3, -0.2, 0.26); T.off.set(0.55, 0.06, 0.05 * s); T.yaw = 0.2 * s; T.hip = 0; T.pitch = heavy ? 0.3 : 0.06; T.side = heavy ? 0.12 : 0.16; T.drop = heavy ? 0.3 : 0.02; T.x = T.z = 0;
      if ((this.o.held ?? null) !== null) { C.hand.set(-0.42, 0.02, 0.06); C.dir.set(-0.84, 0.46, -0.28).normalize(); C.edge.set(0, 0, 1); C.off.set(0.1, 0.0, 0.48); C.two = 0; C.drop = 0.26; C.pitch = 0.2; for (const f of C.feet) f.z *= 1.35; } // coiled, before the turn
      C.mix(T, k);
    } else if (kind === 'wheel') { // over backwards, the blade drawing the circle
      const k = smoothstep(t, 0, 0.07) * (1 - smoothstep(t, 0.36, m.t)); C.copy(MID); C.two = 0; const T = this.T; T.copy(C); T.hand.set(-0.16, 0.1, 0.52); T.dir.set(-0.05, 0.3, 0.95).normalize(); T.edge.set(0, 1, -0.3); T.off.set(0.5, 0.1, -0.1); T.pitch = -0.36; T.yaw = T.hip = 0; T.drop = 0; C.mix(T, k);
    } else if (kind === 'tumble') { // thrown over himself with the sword held long
      const K = clamp(this.flipT / this.flipFor, 0, 1), k = 1 - smoothstep(K, 0.62, 1); fall(1.5, -0.5, 0.5); C.hand.set(-0.03, lerp(-0.2, 0.44, k), lerp(0.44, 0.24, k)); C.dir.set(0, lerp(-0.3, 1, k), lerp(0.95, 0.35, k)).normalize(); C.edge.set(0, lerp(-1, -0.3, k), lerp(-0.3, 1, k)); C.pitch = lerp(0.35, 0.5, k); C.drop = 0.26 * (1 - k);
    } else if (kind === 'draw') {
      const a = smoothstep(t, 0, 0.16), b = smoothstep(t, 0.2, 0.4), T = this.T; C.copy(LOW); C.hand.set(-0.2, 0.2, -0.16); C.dir.set(0.66, -0.74, -0.1).normalize(); C.edge.set(0, -0.5, 1); C.pitch = 0.2; C.yaw = 0.3; C.hip = 0.1; C.off.set(0.18, -0.3, 0.36);
      T.copy(LOW); T.hand.set(-0.1, 0.5, 0.16); T.dir.set(-0.3, 0.9, -0.3).normalize(); T.pitch = -0.14; T.yaw = -0.1; T.off.set(0.42, -0.2, 0.2); C.mix(T, smoothstep(t, 0.14, 0.27));
      T.copy(LOW); T.hand.set(-0.5, -0.14, 0.12); T.dir.set(-0.9, -0.3, 0.3).normalize(); T.pitch = 0.12; C.mix(T, b); this.entry = a;
    } else if (kind === 'sheathe') { // the point finds the scabbard behind his shoulder
      C.copy(LOW); C.hand.set(-0.5, 0.16, 0.08); C.dir.set(-0.45, 0.85, -0.3).normalize(); C.pitch = 0; C.yaw = C.hip = 0; C.left = 0; const T = this.T; T.copy(C); T.hand.set(-0.42, 0.3, -0.12); T.dir.set(0.3, 0.6, -0.75).normalize(); T.yaw = 0.12; C.mix(T, smoothstep(t, 0.14, 0.34)); T.hand.set(-0.35, 0.24, -0.17); T.dir.set(0.66, -0.74, -0.14).normalize(); C.mix(T, smoothstep(t, 0.32, 0.56));
    } else if (kind === 'still') { // one long breath, blade held away, before the cuts open
      sweep(0.55); C.drop = 0.42; C.pitch = 0.42; C.two = 0; C.feet[0].set(-0.2, -0.6, -0.5); C.feet[1].set(0.14, 0.1, 0.46); C.off.set(0.1, -0.44, 0.34); C.z = 0.02;
    }
    if ((this.o.held ?? null) !== null) C.up = 0; // gathering a blow, he stands firm
    this.loose = air || kind === 'dive' && this.landT < 0 || this.whirlT < this.whirlFor || this.flipT < this.flipFor || C.up > 0.05;
    return C;
  }

  // Body, arms and blade. Runs before the pose blend; stand() places the feet after it.
  pose(dt, { fight, walk, run, down, breath }) {
    const o = this.o, P = this.P;
    this.whirlT += dt; this.flipT += dt; this.dashT = Math.max(0, this.dashT - dt);
    if (!this.m && fight && !this.out && down < 0.1) this.start(FORMS.draw);
    if (!this.m && !fight && this.out && o.sinceSlash > 2) this.start(FORMS.sheathe);
    let w = 0; const m = this.m;
    if (m) {
      const h = m.hits[0] ?? 0.12, held = o.held ?? null; this.t = held === null ? this.t + dt : h * 0.5 * held; o.slashT = this.t;
      if (held !== null) this.whirlT = this.flipT = 9; else if (m.spin && this.whirlT > 8 && this.kind === 'spin') this.whirlT = 0;
      if (m.plunge && this.landT < 0 && this.t > 0.15 && o.low) { this.landT = 0; o.blend.mark(0.06); this.due = 0.06; this.fresh = true; }
      if (this.landT >= 0) this.landT += dt;
      const D = m.plunge ? (this.landT >= 0 ? this.t - this.landT + 0.46 : 3) : m.t; this.shape(this.t);
      w = 1 - smoothstep(this.t, D * (this.kind === 'still' ? 0.85 : 0.66), D * 1.04);
      if (this.kind === 'sheathe') { w = smoothstep(this.t, 0, 0.12); if (this.t > 0.56) this.out = false; } // home, and the hands let go
      if (this.t >= D) { if (this.kind === 'sheathe') this.out = false; this.m = null; o.slashT = -1; }
    }
    this.w = w; const form = m && (this.kind === 'sheathe' || this.kind === 'draw');
    this.armed = damp(this.armed, this.out && down < 0.1 ? 1 : 0, 14, dt); this.side = damp(this.side, this.ends > 0 && o.sinceSlash < 1.7 ? 1 : 0, 7, dt);
    const move = Math.max(walk, o.air); this.ready = this.armed * (1 - move);
    P.copy(LOW).mix(MID, this.side); P.hand.y += breath * 0.012; P.off.y += breath * 0.014; P.drop += breath * 0.006;
    if (move > 0.001) P.mix(RUN, move);
    if (this.dashT > 0 || (this.dashed ?? 0) > 0.01) { this.dashed = damp(this.dashed ?? 0, this.dashT > 0 ? 1 : 0, this.dashT > 0 ? 40 : 14, dt); P.mix(DASH, this.dashed); }
    if (w > 0) P.mix(this.C, w);
    if (this.armed < 0.004) { this.legs = 0; o.trail.on = false; this.fists(0); return; }

    const body = Math.max(this.ready, w * (form ? 0.5 : 1), this.dashed ?? 0) * this.armed, { hips, chest, arms } = o, r = hips.rotation, c = chest.rotation;
    r.set(lerp(r.x, P.pitch * 0.4, body), lerp(r.y, P.hip, body), lerp(r.z, P.side * 0.4, body)); c.set(lerp(c.x, P.pitch * 0.6 + breath * 0.012, body), lerp(c.y, P.yaw, body), lerp(c.z, P.side * 0.6, body));
    this.body = body;

    // Arms are solved from the turned chest
    const cq = q1.multiplyQuaternions(hips.quaternion, chest.quaternion), right = arms[0], left = arms[1], tall = clamp(P.hand.y * 2, 0, 1);
    s0.set(0, 0.405, 0).applyQuaternion(cq); sr.set(-0.195, 0.405, 0).applyQuaternion(cq).sub(s0); sl.copy(sr).negate();
    pole.set(lerp(-0.7, -1, tall), lerp(-1, -0.1, tall), lerp(-0.4, 0.3, tall)); palm.copy(P.hand);
    limb(cq, sr, palm, pole, ARM, -1, right.shoulder, right.elbow, this.armed);
    edge.copy(P.edge).addScaledVector(P.dir, -P.edge.dot(P.dir)); if (edge.lengthSq() < 1e-4) edge.set(1, 0, 0.1).addScaledVector(P.dir, -P.dir.x); edge.normalize();
    q2.copy(cq).multiply(right.shoulder.quaternion).multiply(right.elbow.quaternion).invert(); up.copy(P.dir).negate(); nrm.crossVectors(edge, up);
    q3.setFromRotationMatrix(m1.makeBasis(edge, up, nrm)); o.drawn.quaternion.multiplyQuaternions(q2, q3);
    const lw = this.armed * Math.max(P.two, P.left);
    if (lw > 0.01) { off.copy(P.off).lerp(v1.copy(palm).addScaledVector(P.dir, -0.14), P.two); pole.set(lerp(0.7, 1, tall), lerp(-1, -0.1, tall), lerp(-0.5, 0.2, tall)); limb(cq, sl, off, pole, ARM, -1, left.shoulder, left.elbow, lw); }
    this.fists(this.armed, P.two * this.armed);

    // Eyes stay on the fight while the body turns under them
    const hr = o.head.rotation, spin = this.whirlT < this.whirlFor || this.flipT < this.flipFor; if (!spin) hr.y = damp(hr.y, clamp(-(P.yaw + P.hip) * 0.85, -1.15, 1.15) * body, 22, dt);
    hr.x = damp(hr.x, clamp(-P.pitch * 0.7, -0.5, 0.35) * body + (this.kind === 'still' && w > 0.5 ? 0.4 : 0), 14, dt);

    // Coat and hair are left behind by a quick turn
    const yaw = P.yaw + P.hip + this.turned, v = clamp((yaw - this.lastYaw) / Math.max(dt, 0.004), -26, 26); this.lastYaw = yaw; this.whip = damp(this.whip, v, 12, dt);
    o.tail.uniforms.uFlare.value += Math.min(0.75, Math.abs(this.whip) * 0.045) + P.drop * 0.5; if (o.knot) { o.knot.rotation.z -= clamp(this.whip * 0.06, -1, 1); o.knot.rotation.x += Math.min(0.7, Math.abs(this.whip) * 0.03) + P.up * 0.4; }
    o.trail.on = !!m && (o.held ?? null) === null && !['sheathe', 'poke', 'lunge'].includes(this.kind) && !(this.kind === 'dive' && this.landT > 0.05) && this.t > (this.kind === 'draw' ? 0.16 : (m.hits[0] ?? 0.1) * 0.45) && this.t < (m.hits.at(-1) ?? 0.1) + 0.13 + (m.plunge ? 9 : 0);
  }
  start(m) { this.o.move = m; this.o.slashT = 0; this.o.blend?.mark(0.12); const t = this.o.sinceSlash; this.cut(m); this.o.sinceSlash = t; }
  // Fingers close round the hilt
  fists(a, b = 0) { this.o.arms.forEach((arm, n) => { const k = n ? b : a; arm.fingers.forEach((f) => { f.scale.y = 1 - 0.62 * k; f.position.y = -0.06 + 0.022 * k; f.position.x = arm.s * -0.012 * k; }); }); }

  get turned() { const k = clamp(this.whirlT / (this.whirlFor || 0.5), 0, 1); return k < 1 ? Math.PI * 2 * this.turns * this.s * k * k * (3 - 2 * k) : 0; }
  // Turning head over heels, about the middle of his body
  tumble() {
    const k = clamp(this.flipT / (this.flipFor || 0.4), 0, 1); if (k >= 1) return; const back = this.kind === 'wheel', f = Math.PI * 2 * (back ? -2 : 1) * k * k * (3 - 2 * k), z = -0.95 * Math.sin(f), { root, heading } = this.o;
    root.rotation.x = f; root.position.y += 0.95 * (1 - Math.cos(f)) + (back ? 0 : 0.42 * Math.sin(k * Math.PI)); root.position.x += Math.sin(heading) * z; root.position.z += Math.cos(heading) * z;
  }

  // Hips settle over the feet, and each foot stays where it was put until it is time to step
  stand(dt, walk, down) {
    const o = this.o, { hips, legs } = o, { P, w, feet } = this, form = this.m && (this.kind === 'sheathe' || this.kind === 'draw'), at = o.root.position;
    const want = this.armed * Math.max(form ? 0 : w, this.ready, this.dashed ?? 0) * (1 - down); this.legs = want;
    hips.position.x = lerp(0, P.x, this.body ?? 0); hips.position.z = lerp(0, P.z, this.body ?? 0);
    if (want < 0.01) { this.fresh = true; for (const l of legs) { l.foot.quaternion.identity(); l.foot.position.set(0, -0.45, 0.06); } this.high += clamp(hips.position.y - this.high, -2.7 * dt, 2.7 * dt); hips.position.y = this.high; this.was.copy(hips.position); this.glide = false; this.due = this.gapFor = 0; return; }
    hips.position.y -= P.drop * want; const rise = P.up * w;
    if (this.due) { this.gap.subVectors(this.was, hips.position).setY(0); this.gapFor = this.due; this.gapT = this.due = 0; } else this.gapT += dt; // like the joints, the body slides into a new move
    if (this.gapT < this.gapFor) hips.position.addScaledVector(this.gap, 1 - smoothstep(this.gapT, 0, this.gapFor));
    const sn = Math.sin(o.heading), cs = Math.cos(o.heading), loose = (this.m && this.loose && w > 0.25) || o.air > 0.5 || (this.dashed ?? 0) > 0.5, spin = this.m && this.whirlT < this.whirlFor;
    const glide = (this.glide = !!this.m && !loose && (this.kind === 'lunge' || this.kind === 'low') && this.o.held == null && this.t < this.m.t * 0.85 && (this.t < this.m.hits[0] || o.rush > 1)); // a long lunge skims the ground on both feet
    let top = 9;
    feet.forEach((f, i) => {
      const goal = P.feet[i], out = i ? 1 : -1;
      if (loose) { // in the air, or turning on one toe
        const y = this.high + rise, l = v1; f.tip = damp(f.tip, 0.8, 20, dt);
        if ((this.dashed ?? 0) > 0.5) l.set(goal.x, i ? 0.12 : 0.05, goal.z);
        else if (spin && this.m.shape === 'mallet') l.set(goal.x * 1.5, 0.05, goal.z * 0.5);
        else if (spin && o.air < 0.4) l.set(i ? 0.02 : -0.16, i ? 0.05 : 0.46, i ? 0 : -0.02);
        else if (this.flipT < this.flipFor) l.set(out * 0.11, y - (i ? 0.5 : 0.62), i ? 0.3 : 0.02);
        else if (this.kind === 'dive') l.set(out * 0.12, y - (i ? 0.42 : 0.6), i ? 0.18 : -0.5);
        else if (this.kind === 'leap') l.set(out * 0.12, y - (i ? 0.56 : 0.5), i ? 0.28 : -0.42);
        else if (this.kind === 'plant') l.set(out * 0.15, P.up * 0.8, i ? 0.1 : -0.1);
        else { const lead = (this.ends > 0) === !i; l.set(out * 0.12, y - (lead ? 0.5 : 0.78), lead ? 0.32 : -0.36); } // one knee drawn up, the other leg trailing
        if (this.fresh) f.l.copy(l); else f.l.set(damp(f.l.x, l.x, 24, dt), damp(f.l.y, l.y, 24, dt), damp(f.l.z, l.z, 24, dt));
        f.yaw = damp(f.yaw, out * 0.2, 20, dt); f.free = true;
      } else {
        const gx = at.x + goal.x * cs + goal.z * sn, gz = at.z - goal.x * sn + goal.z * cs;
        if (this.fresh) { f.w.set(gx, 0, gz); f.t = 1; f.lift = 0; } else if (f.free) { f.w.set(at.x + f.l.x * cs + f.l.z * sn, 0, at.z - f.l.x * sn + f.l.z * cs); f.from.copy(f.w); f.t = 0; f.T = 0.07; f.wait = 0; f.high = 0; }
        f.free = false; f.lift = 0; const gap = Math.hypot(gx - f.w.x, gz - f.w.z), other = feet[1 - i];
        if (f.t >= 1 && (gap > 0.55 || (gap > 0.2 && other.t >= 1))) { f.t = 0; f.T = gap > 0.55 ? 0.09 : 0.16; f.wait = 0; f.high = 0.08; f.from.copy(f.w); }
        if (glide) { f.w.set(gx, 0, gz); f.t = 1; f.lift = 0; }
        if (f.t < 1) {
          if (f.wait > 0 && gap < 0.9) f.wait -= dt; else f.t = Math.min(1, f.t + dt / f.T);
          const k = f.t * f.t * (3 - 2 * f.t); f.w.set(lerp(f.from.x, gx, k), 0, lerp(f.from.z, gz, k)); f.lift = Math.sin(f.t * Math.PI) * f.high;
        }
        const dx = f.w.x - at.x, dz = f.w.z - at.z; f.l.set(dx * cs - dz * sn, terrainHeight(f.w.x, f.w.z) - at.y + f.lift, dx * sn + dz * cs);
        f.yaw = damp(f.yaw, goal.y, 16, dt); f.tip = damp(f.tip, f.lift * 5, 30, dt);
        const hx = f.l.x - hips.position.x - out * 0.095, hz = f.l.z - hips.position.z; top = Math.min(top, f.l.y + 0.05 + Math.sqrt(Math.max(0.1, 0.752 - hx * hx - hz * hz)));
      }
    });
    const goalY = lerp(hips.position.y, Math.min(hips.position.y, Math.max(top, 0.42)), want); // never stand taller than the legs reach
    const most = (this.landT >= 0 ? 5 : 2.7) * dt; this.high += clamp((goalY - this.high) * (1 - Math.exp(-30 * dt)), -most, most); hips.position.y = this.high + rise;
    if (!loose) feet.forEach((f, i) => { // still on the way down: the feet spread only as far as they can reach
      const ox = hips.position.x + (i ? 0.095 : -0.095), dx = f.l.x - ox, dz = f.l.z - hips.position.z, d = Math.hypot(dx, dz), far = Math.sqrt(Math.max(0.01, 0.76 - (hips.position.y - f.l.y - 0.05) ** 2));
      if (d > far) { f.l.x = ox + (dx / d) * far; f.l.z = hips.position.z + (dz / d) * far; if (f.t >= 1) f.w.set(at.x + f.l.x * cs + f.l.z * sn, 0, at.z - f.l.x * sn + f.l.z * cs); }
    });
    this.fresh = false; this.was.copy(hips.position);
    feet.forEach((f, i) => {
      const { hip, knee, foot } = legs[i], out = i ? 1 : -1, turn = f.yaw * 0.6;
      v2.set(out * 0.095, 0, 0).applyQuaternion(hips.quaternion).add(hips.position); v1.set(f.l.x, f.l.y + 0.05, f.l.z); pole.set(Math.sin(turn) + out * 0.12, 0.1, Math.cos(turn));
      limb(hips.quaternion, v2, v1, pole, LEG, 1, hip, knee, want);
      q2.copy(hips.quaternion).multiply(hip.quaternion).multiply(knee.quaternion).invert(); q3.setFromAxisAngle(Y, f.yaw).multiply(q4.setFromAxisAngle(X, f.tip)); q2.multiply(q3); foot.quaternion.identity().slerp(q2, want);
      foot.position.set(0, 0, 0.06).applyQuaternion(foot.quaternion); foot.position.y -= 0.44;
    });
  }
}
const q1 = Q(), q2 = Q(), q3 = Q(), q4 = Q(), q5 = Q(), q6 = Q(), m1 = new THREE.Matrix4(), v1 = V(), v2 = V(), s0 = V(), sr = V(), sl = V(), pole = V(), palm = V(), off = V(), edge = V(), up = V(), nrm = V();
const d1 = V(), d2 = V(), d3 = V(), e1 = V(), e2 = V(), e3 = V();
// Bends a two-part limb so its end reaches `to`, with the joint pushed towards `pole`. bend: 1 folds back (knee), -1 folds forward (elbow).
// `to` is moved to the nearest point the limb can really reach.
function limb(parent, from, to, pole, [a, b], bend, upper, lower, w) {
  d1.subVectors(to, from); const len = clamp(d1.length(), Math.abs(a - b) + 0.09, (a + b) * 0.995); d1.normalize(); to.copy(from).addScaledVector(d1, len);
  const f = Math.acos(clamp((len * len - a * a - b * b) / (2 * a * b), -1, 1)); e1.set(0, -a - b * Math.cos(f), -bend * b * Math.sin(f)).normalize(); e2.set(0, -e1.z, e1.y).multiplyScalar(-bend); e3.crossVectors(e1, e2);
  d2.copy(pole).addScaledVector(d1, -pole.dot(d1)); if (d2.lengthSq() < 1e-4) d2.set(0.3, 0.2, 1).addScaledVector(d1, -d1.dot(d2)); d2.normalize(); d3.crossVectors(d1, d2);
  q5.setFromRotationMatrix(m1.makeBasis(d1, d2, d3)); q6.setFromRotationMatrix(m1.makeBasis(e1, e2, e3)).invert(); q5.multiply(q6); q6.copy(parent).invert().multiply(q5);
  upper.quaternion.slerp(q6, w); lower.quaternion.slerp(q6.setFromAxisAngle(X, bend * f), w);
}
