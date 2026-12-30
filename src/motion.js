// How things move: blending between poses, the speed curve of a swing, and camera shots.
import * as THREE from 'three';
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const NONE = new THREE.Quaternion(), q = new THREE.Quaternion();

// Carries the old pose over into the new one. Call before() ahead of posing and after() behind it;
// mark() says a new pose is about to begin, and the difference melts away instead of jumping.
export class Blend {
  constructor(nodes) { this.n = nodes.map((o) => ({ o, raw: o.rotation.clone(), shown: o.quaternion.clone(), off: new THREE.Quaternion() })); this.t = this.T = 0; this.due = 0; }
  mark(time = 0.1) { this.due = time; }
  before() { for (const n of this.n) n.o.rotation.copy(n.raw); }
  after(dt) {
    const start = this.due > 0;
    if (start) { this.T = this.due; this.t = 0; this.due = 0; } else this.t += dt;
    const k = this.T ? clamp(this.t / this.T, 0, 1) : 1, w = 1 - k * k * (3 - 2 * k);
    for (const n of this.n) {
      n.raw.copy(n.o.rotation);
      if (start) n.off.copy(n.shown).multiply(q.copy(n.o.quaternion).invert());
      if (w > 0) n.o.quaternion.premultiply(q.copy(NONE).slerp(n.off, w));
      n.shown.copy(n.o.quaternion);
    }
  }
}

// Where a swing is at time t when its blow lands at h: draws back slowly, snaps through, drifts on.
export function swingAt(t, h) {
  const back = h * 0.5, through = h * 1.2;
  if (t < back) { const k = t / back; return -0.16 * k * (2 - k); }
  if (t < through) { const k = (t - back) / (through - back); return lerp(-0.16, 1, k * k * (3 - 2 * k)); }
  return 1 + 0.1 * (1 - Math.exp(-(t - through) * 9));
}

// Camera shots. yaw swings around the player (from, to); pitch and dist are where to go; lift looks higher; fov widens.
// Your own aim (view.yaw) is never touched, so the controls stay the same through a shot.
export const SHOTS = {
  cross: { hold: 0.22, yaw: [0.2, 0.34], dist: 0.84 },
  moon: { hold: 0.55, w: 9, yaw: [-0.14, 0.2], pitch: 0.12, dist: 0.82, lift: 0.15, big: true },
  needle: { hold: 0.42, w: 10, yaw: [0.18, 0.28], pitch: 0.1, dist: 0.74, fov: 6, big: true },
  rise: { hold: 0.6, yaw: [0.4, 0.55], pitch: 0.0, dist: 0.78, lift: 0.9 },
  air: { hold: 0.45, yaw: [0.6, 0.8], pitch: 0.04, dist: 0.72, lift: 0.35 },
  dive: { hold: 0.5, w: 9, yaw: [0.2, 0.12], pitch: 0.5, dist: 0.92 },
  crater: { hold: 0.42, w: 9, yaw: [-0.16, -0.26], pitch: 0.1, dist: 0.74, lift: 0.1, fov: 3, big: true },
  heave: { hold: 0.3, yaw: [0.2, 0.12], pitch: 0.42, dist: 0.9 },
  drum: { hold: 0.34, w: 9, yaw: [0.2, 0.14], pitch: 0.4, dist: 0.88 },
  bell: { hold: 0.7, w: 8, yaw: [0.06, 0.22], pitch: 0.5, dist: 1.05, big: true },
  answer: { hold: 0.42, yaw: [-0.75, -0.5], pitch: 0.08, dist: 0.6, big: true },
  gulp: { hold: 0.36, yaw: [0.3, 0.38], pitch: 0.12, dist: 0.5, fov: -4 },
  slip: { hold: 0.3, yaw: [-0.4, -0.3], pitch: 0.1, dist: 0.7 },
  broken: { hold: 0.34, yaw: [0.25, 0.4], pitch: 0.05, dist: 0.72, lift: 0.2 },
  last: { hold: 1.0, yaw: [0.2, 0.42], pitch: 0.07, dist: 0.62, lift: 0.2, big: true, sure: true },
  reveal: { hold: 0.9, w: 5, yaw: [-0.1, 0.06], pitch: 0.13, dist: 0.95, lift: 0.3, big: true, sure: true },
};
// How the view watches each finishing move being gathered. yaw is from the slime's own front
export const GATHER = {
  l4: { yaw: [0.85, 0.3], pitch: 0.1, dist: 0.46, lift: 0.05, fov: -3 },        // swings round it, as the blow will
  needle: { yaw: [2.75, 2.95], pitch: 0.05, dist: 0.5, lift: 0.1, fov: 8 },     // over its shoulder, down the line
  drum: { yaw: [0.5, 0.35], pitch: -0.02, dist: 0.5, lift: 0.12, fov: 4 },      // from the ground, looking up at it
  quake: { yaw: [0.2, 0.9], pitch: 0.95, dist: 0.7, lift: 0, fov: 0 },          // from straight above
  star: { yaw: [-0.7, -0.3], pitch: -0.05, dist: 0.6, lift: 0.1, fov: 6 },      // from below, against the sky
};
const INK = [[0.9, 0.04, 0.7], [-0.7, 0.62, 0.85], [0.35, 0.02, 0.5], [-1.2, 0.95, 1.05], [1.4, 0.1, 0.6], [-0.4, 0.4, 0.75], [0.8, 0.06, 0.95]];

export class Shots {
  constructor() { this.on = true; this.side = 1; this.clear(); }
  clear() { this.shot = null; this.t = 0; this.last = ''; this.since = 9; for (const k of ['yaw', 'pitch', 'dist', 'lift', 'fov']) this[k] = { x: k === 'dist' ? 1 : 0, v: 0 }; }
  // danger: someone else is about to hit you, so stay close to the normal view
  play(id, danger = false) {
    const s = SHOTS[id]; if (!s || (!this.on && id !== 'reveal') || (!this.on)) return;
    if (this.shot?.sure && this.t < this.shot.hold && !s.sure) return;
    const again = this.last === id && this.since < 2.5;
    if (again || Math.random() < 0.5) this.side *= -1;
    this.shot = s; this.t = 0; this.last = id; this.since = 0; this.power = (danger && !s.sure ? 0.3 : 1) * (again ? 0.65 : 1);
  }
  // In the ink world each cut is a cut of the camera too
  ink(n) { if (!this.on) return; const [yaw, pitch, dist] = INK[n % INK.length]; this.shot = { hold: 0.6, yaw: [yaw, yaw * 0.9], pitch, dist, lift: 0.2, sure: true }; this.t = 0; this.power = 1; this.side = 1; this.jump = true; }
  cut(shot) { if (!this.on) return; this.show(shot); this.jump = true; }
  show(shot) { if (!this.on) return; this.shot = { sure: true, ...shot }; this.t = 0; this.side = 1; this.power = 1; this.last = ''; }
  update(dt, pitchNow) {
    this.t += dt; this.since += dt;
    const s = this.shot && this.t < this.shot.hold ? this.shot : null, p = this.power ?? 1;
    const goal = s ? { yaw: lerp(s.yaw[0], s.yaw[1], smoothstep(this.t, 0, s.hold)) * this.side * p, pitch: s.pitch === undefined ? 0 : (s.pitch - pitchNow) * p, dist: 1 + (s.dist - 1) * p, lift: (s.lift ?? 0) * p, fov: (s.fov ?? 0) * p } : { yaw: 0, pitch: 0, dist: 1, lift: 0, fov: 0 };
    if (s) this.easy = !!s.soft; const w = this.easy ? 3.2 : s ? s.w ?? 13 : 5.5; // quick to arrive, slow to leave (soft ones drift both ways), and never a corner in the path
    for (let n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n; n > 0; n--) for (const k in goal) { const c = this[k]; c.v += ((goal[k] - c.x) * w * w - 2 * w * c.v) * h; c.x += c.v * h; }
    if (this.jump) { this.jump = false; for (const k in goal) { this[k].x = goal[k]; this[k].v = 0; } }
  }
}
