// What each upgrade grows on the body. Level 1 shows the first piece, level 2 the second, and so on.
import * as THREE from 'three';
import { toon } from './paint.js';
import { tuft } from './head.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The scene in which each upgrade grows. yaw: where the camera swings, measured from the front of whoever changes (one entry a level).
// bits: the shape (0 petal, 2 streak, 3 drop), how they travel, and their colours. lop: only on one side, so do not mirror the view.
export const SCENES = {
  edge: { yaw: [[2.5, 1.9]], pitch: 0.24, bits: [2, 'out', '#ffd06a', '#ff9a4a', '#ffffff'] },
  gullet: { yaw: [[0.65, -0.25]], pitch: 0.02, dist: 0.5, bits: [3, 'in', '#c99af0', '#8e4a9a', '#fff6e2'] },
  taste: { yaw: [[2.35, 1.7], [-2.35, -1.7]], lop: true, bits: [0, 'round', '#ff9ac0', '#e8649c', '#ffe0ec'] },
  gale: { yaw: [[0.55, -0.4]], pitch: 0.2, bits: [2, 'round', '#c8ffd9', '#7fe0c8', '#ffffff'] },
  third: { yaw: [[0.4, 0.15]], pitch: 0.1, dist: 0.62, bits: [3, 'up', '#5545b0', '#2b1f52', '#8b6cc4'] },
  wild: { yaw: [[2.6, 1.8]], pitch: 0.2, bits: [0, 'up', '#ff5a2a', '#ffb04a', '#ffe08a'] },
  river: { yaw: [[0.6, -0.4]], pitch: 0.24, dist: 0.62, bits: [3, 'round', '#7fe0e8', '#2272cc', '#d8fbff'] },
  feet: { yaw: [[0.5, -0.45]], bits: [0, 'up', '#d4f25e', '#86a81a', '#ffb0a8'] },
  vigour: { yaw: [[0.85, 0.2], [-0.85, -0.2]], lop: true, pitch: 0.2, bits: [3, 'in', '#ff6a5a', '#a81f35', '#d4f25e'] },
  thirst: { yaw: [[-0.85, -0.25], [0.85, 0.25]], lop: true, bits: [3, 'in', '#ffdc8a', '#7fe0e8', '#a86a2a'] },
  shelter: { yaw: [[0.6, -0.4]], pitch: 0.12, bits: [3, 'round', '#ffffff', '#dcffe2', '#7fd8d0'] },
  rain: { yaw: [[0.55, -0.2]], pitch: 0.02, dist: 0.72, lift: 0.4, bits: [3, 'down', '#7fe0e8', '#c8fbff', '#7088b0'] },
  shell: { yaw: [[0.6, -0.4]], dist: 0.62, bits: [0, 'round', '#fffbe6', '#ffe8b0', '#d8402f'] },
};
// One of its bits as it gathers, or a spray of them at the burst
export function accent(flourish, id, p, tall, burst) {
  const [kind, way, ...colours] = SCENES[id].bits, R = Math.random;
  for (let i = 0; i < (burst ? 18 : 1); i++) {
    const a = burst ? i * 0.349 + R() * 0.2 : R() * 6.283, s = Math.sin(a), c = Math.cos(a), push = burst ? 2.4 : 0, y = p.y + (0.15 + R() * 0.8) * tall, colour = colours[Math.floor(R() * 3)], size = kind === 2 ? 0.3 : 0.06 + R() * 0.05;
    const go = (r, h, out, side, up, o) => flourish.put(kind, p.x + s * r, h, p.z + c * r, s * out + c * side, up, c * out - s * side, colour, size, burst ? 0.9 : 0.5, o);
    if (way === 'round') go(1, y, push, burst ? 5 : 4, 0.5, { drag: 0.8 });
    else if (way === 'up') go(0.3 + R() * 0.5, p.y + 0.1, push * 0.6, 0, 2.5 + R() * 2.5, { drag: 0.6 });
    else if (way === 'down') go(R() * 0.8, p.y + 2.5, push * 0.4, 0, -1.5, { g: 5, drag: 0 });
    else if (burst) go(0.4, y, 5 + R() * 3, 0, 1.5 + R() * 2, { g: 3, drag: 1.5 });
    else go(1.7, y, -3.4, 0, 0, { drag: 0 });
  }
}

export class Traits {
  // soft moves with the jelly, aura follows either shape, cloak is the traveller
  constructor(soft, aura, cloak) {
    this.t = 0; this.pieces = [];
    const paint = (shade, lit, glow, emit = 0) => toon({ shade, lit, glow, texture: 0.3, side: THREE.DoubleSide, alwaysLit: 1, emit });
    const piece = (id, level, parent, at, parts) => {
      const g = new THREE.Group(); g.position.copy(at);
      for (const [geo, m] of parts) { const o = new THREE.Mesh(geo, m); o.layers.enable(1); g.add(o); }
      g.scale.setScalar(0); g.visible = false; parent.add(g); const p = { id, level, g, x: 0, v: 0, home: at.clone() }; p.size = { feet: 1.2, gullet: 1.35, taste: 1.35, wild: 1.3, thirst: 1.35, rain: 1.4 }[id] ?? 1; this.pieces.push(p); return p;
    };
    const amber = paint('#c25a16', '#ffdc5a', '#ffa83a', 0.3), pearl = paint('#8fc8c4', '#ffffff', '#dcffe2', 0.35), bone = paint('#cdbfd0', '#fff6e2', '#ff8a5a', 0.2), rose = paint('#c9465f', '#ffb0a8', '#ff7a7a'), mint = paint('#2f8f7a', '#c8ffd9', '#7fe0c8', 0.15),
      dusk = paint('#2b1f52', '#8b6cc4', '#5a3fa8', 0.2), fire = paint('#e8341a', '#ffb23e', '#ff8a3a', 1), water = paint('#2f8fb0', '#c8fbff', '#7fe0e8', 0.45), berry = paint('#a81f35', '#ff6a5a', '#ff8a6a', 0.1), leaf = paint('#2f7d47', '#d4f25e', '#8fd04a'), gourd = paint('#a86a2a', '#ffdc8a', '#f0a04a'), paper = paint('#e0cfa8', '#fffbe6', '#ffe8b0', 0.4), puff = paint('#7f9cc8', '#f4fbff', '#c8dcf0', 0.3), red = paint('#c9302f', '#d8402f', '#c9302f');
    const ball = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz).translate(x, y, z);

    [[0, 0.72, -0.34, -0.7, 0], [-0.26, 0.56, -0.38, -0.8, 0.5], [0.26, 0.56, -0.38, -0.8, -0.5]].forEach(([x, y, z, rx, rz], i) => { // Dense body: amber crystals
      const c = (h, w, a) => new THREE.OctahedronGeometry(1).scale(w, h, w).translate(0, h * 0.6, 0).rotateZ(a).toNonIndexed();
      piece('edge', i + 1, soft, V(x, y, z), [[c(0.4, 0.125, 0), amber], [c(0.26, 0.09, 0.6), amber], [c(0.24, 0.09, -0.65), amber]]).g.rotation.set(rx, 0, rz);
    });
    [[0.13, 0.12, 0.033], [0.25, 0.2, 0.05]].forEach(([x, h, r], i) => piece('gullet', i + 1, soft, V(0, 0.24, 0.5 - i * 0.05), [-1, 1].map((s) => [tuft([V(s * x, 0, 0), V(s * (x + 0.02), h * 0.6, 0.05), V(s * (x + 0.01), h, 0.03)], r, 1, V(0, 0, -1)), bone]))); // tusks
    [1, -1].forEach((s, i) => piece('taste', i + 1, soft, V(s * 0.1 * i, 0.3, -0.37), [[tuft([V(0, 0, 0), V(s * 0.1, 0.02, -0.28), V(s * 0.3, 0.16, -0.42), V(s * 0.36, 0.36, -0.34), V(s * 0.22, 0.42, -0.26)], 0.085, 1, V(0, 0, 0)), rose]])); // a curling tail
    piece('gale', 1, soft, V(0, 0.46, -0.05), [-1, 1].flatMap((s) => [0, 1, 2].map((k) => [tuft([V(s * 0.44, 0, 0), V(s * (0.66 + k * 0.03), 0.16 - k * 0.13, -0.08), V(s * (0.9 - k * 0.06), 0.24 - k * 0.2, -0.2)], 0.1 - k * 0.015, 0.25, V(0, -1, 0)), mint]))); // fins that catch the wind
    this.ghost = piece('third', 1, aura, V(0, 0.9, 0), [[ball(0.17, 0, 0, 0, 1, 0.9, 1), dusk], [tuft([V(0, 0, -0.1), V(0, 0.06, -0.24), V(0, 0.18, -0.34)], 0.08, 1, V(0, -1, 0)), dusk], [ball(0.03, -0.06, 0.02, 0.15), bone], [ball(0.03, 0.06, 0.02, 0.15), bone]]); // a small shade that follows
    [0, 1].forEach((n) => { const p = piece('wild', n + 1, soft, V(0, 0.62, -0.2), [-1, 0, 1].map((k) => [tuft([V(k * 0.18, 0, 0), V(k * (0.27 + n * 0.1), 0.2 + n * 0.08, -0.12), V(k * 0.2, 0.36 + n * 0.16 - Math.abs(k) * 0.08, -0.2)], 0.1, 0.8, V(0, 0, -1)), fire])); (this.flames ??= []).push(p); }); // a mane of flame
    this.rings = [0, 1].map((n) => piece('river', n + 1, aura, V(0, 0.2 + n * 0.32, 0), [[new THREE.TorusGeometry(0.82 + n * 0.08, 0.035, 8, 48).rotateX(Math.PI / 2), water], ...[0, 2, 4].map((a) => [ball(0.065, Math.sin(a + n) * (0.82 + n * 0.08), 0.02, Math.cos(a + n) * (0.82 + n * 0.08)), water])])); // water circling
    [0, 1].forEach((n) => piece('feet', n + 1, soft, V(0, 0.68, -0.02), [-1, 1].flatMap((s) => { const h = 0.42 + n * 0.16, x = 0.27 + n * 0.12; return [[tuft([V(s * x, 0, 0), V(s * (x + 0.08), h * 0.5, 0), V(s * (x + 0.2), h, -0.06)], 0.085, 0.45, V(0, 0, -1)), leaf], [tuft([V(s * (x + 0.02), 0.08, 0.035), V(s * (x + 0.08), h * 0.5, 0.04), V(s * (x + 0.16), h * 0.85, -0.02)], 0.04, 0.4, V(0, 0, -1)), rose]]; }))); // springy ears
    [1, -1].forEach((s, i) => piece('vigour', i + 1, soft, V(s * 0.17, 0.98, 0.04), [[ball(0.095, 0, 0, 0), berry], [ball(0.075, s * 0.12, -0.07, 0.03), berry], [tuft([V(-s * 0.12, 0.06, 0), V(-s * 0.02, 0.12, 0), V(s * 0.05, 0.07, 0)], 0.015, 1, V(0, 0, -1)), leaf]])); // berries on the sprout
    [-1, 1].forEach((s, i) => piece('thirst', i + 1, soft, V(s * 0.62, 0.42, 0.12), [[ball(0.12, 0, -0.04, 0), gourd], [ball(0.075, 0, 0.1, 0), gourd], [ball(0.025, 0, 0.19, 0), red], [new THREE.TorusGeometry(0.055, 0.016, 6, 16).rotateX(Math.PI / 2).translate(0, 0.045, 0), red]])); // a gourd to drink from
    [0, 1].forEach((n) => piece('shelter', n + 1, soft, V(0, 0.2 + n * 0.4, 0), Array.from({ length: 12 - n * 3 }, (_, i) => { const a = (i / (12 - n * 3)) * 6.283, r = n ? 0.51 : 0.625; return [ball(0.062, Math.sin(a) * r, 0, Math.cos(a) * r), pearl]; }))); // strings of pearls
    this.clouds = [0, 1].map((n) => piece('rain', n + 1, cloak, V(n ? -0.5 : 0.35, 2.35 + n * 0.12, -0.1), [[ball(0.17), puff], [ball(0.13, 0.17, -0.03), puff], [ball(0.12, -0.17, -0.04), puff], ...[-0.14, 0, 0.14].map((x, i) => [ball(0.022, x, -0.24 - (i % 2) * 0.08, 0, 0.8, 1.9, 0.8), water])])); // a little cloud over him
    this.charms = [0, 1].map((n) => piece('shell', n + 1, cloak, V(0, 1.25 - n * 0.4, 0), [0, 1, 2].flatMap((k) => { const a = k * 2.094 + n; return [[new THREE.PlaneGeometry(0.19, 0.44).translate(0, 0, 0.72).rotateY(a), paper], [new THREE.PlaneGeometry(0.075, 0.26).translate(0, 0, 0.727).rotateY(a), red]]; }))); // paper charms round the traveller
  }
  set(taken) { for (const p of this.pieces) { const was = p.on; p.on = (taken[p.id] || 0) >= p.level; if (p.on && was === false) p.v = 11; } } // springs out past its full size first
  // Bring the shade round to where the camera is
  call(yaw) { this.from = yaw - this.t * 1.1; }
  update(dt) {
    this.t += dt; const t = this.t;
    for (const p of this.pieces) { // grows with a wobble
      const goal = p.on ? 1 : 0; if (!goal && p.x < 0.01) { p.g.visible = false; p.x = p.v = 0; continue; }
      p.v += ((goal - p.x) * 120 - p.v * 9) * Math.min(dt, 0.033); p.x = Math.max(0, p.x + p.v * Math.min(dt, 0.033)); p.g.visible = true; p.g.scale.setScalar(p.x * p.size);
    }
    { const a = t * 1.1 + (this.from ?? 0); this.ghost.g.position.set(Math.sin(a) * 0.95, 0.95 + Math.sin(t * 2.3) * 0.12, Math.cos(a) * 0.95); this.ghost.g.rotation.y = a + Math.PI / 2; }
    this.flames.forEach((p, i) => { p.g.scale.y = p.x * p.size * (1 + 0.16 * Math.sin(t * 11 + i * 2)); p.g.rotation.z = Math.sin(t * 7 + i) * 0.07; });
    this.rings.forEach((p, i) => { p.g.rotation.set(Math.sin(t * 1.3 + i) * 0.13, t * (i ? -1.6 : 1.9), Math.cos(t * 1.1 + i) * 0.13); });
    this.clouds.forEach((p, i) => { p.g.position.y = p.home.y + Math.sin(t * 1.9 + i * 2) * 0.05; });
    this.charms.forEach((p, i) => { p.g.rotation.y = t * (i ? -0.6 : 0.7); p.g.position.y = p.home.y + Math.sin(t * 1.6 + i) * 0.06; });
  }
}
