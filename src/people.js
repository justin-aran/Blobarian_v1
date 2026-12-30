// Characters built from simple painted shapes and animated in code.
// They face +Z. All sizes are in metres.
import * as THREE from 'three';
import { toon, footing } from './paint.js';
import { buildHead, FACE } from './head.js';
import { fuse } from './fuse.js';
import { weld } from './weld.js';
import { few, lite } from './touch.js';
import { Blend } from './motion.js';
import { Swordplay, Trail, bladeShape, FORMS } from './blade.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { lerp, clamp, damp } = THREE.MathUtils;
const damp3 = (v, x, y, z, k, dt) => v.set(damp(v.x, x, k, dt), damp(v.y, y, k, dt), damp(v.z, z, k, dt));

// Surface of revolution from [radius, y] pairs, smoothed, then squashed front to back.
function lathe(points, depth = 1, segments = 22) {
  const c = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  const g = new THREE.LatheGeometry(c.getPoints(points.length * (lite ? 3 : 5)), few(segments));
  g.scale(1, 1, depth);
  g.computeVertexNormals();
  return g;
}

/* ---------------------------------------------------------------- scarf */

// A ribbon hung from a point and simulated as a short rope.
export class Ribbon {
  constructor(anchor, material, { length = 0.95, width = 0.13, links = 12, wind = 1 } = {}) {
    Object.assign(this, { anchor, width, links, wind, step: length / links });
    this.p = Array.from({ length: links + 1 }, () => V(0, 0, 0));
    this.q = this.p.map((v) => v.clone());
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((links + 1) * 6), 3));
    const idx = [];
    for (let i = 0; i < links; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.frustumCulled = false;
    this.fresh = true;
  }
  update(dt, t, back) {
    const a = this.anchor.getWorldPosition(V(0, 0, 0)), { p, q, step } = this;
    if (this.fresh) { p.forEach((v, i) => q[i].copy(v.copy(a).addScaledVector(back, i * step))); this.fresh = false; }
    const h = Math.min(dt, 1 / 30);
    for (let i = 1; i < p.length; i++) {
      const v = p[i].clone().sub(q[i]).multiplyScalar(0.93);
      q[i].copy(p[i]);
      const wave = Math.sin(t * 5 - i * 0.75) * 3.2;
      p[i].add(v).add(V((5.5 + back.x * 2 + back.z * wave) * this.wind, -4.2 - (1 - this.wind) * 5 + Math.sin(t * 3.1 - i * 0.6) * 2.4 * this.wind, (2.2 + back.z * 2 - back.x * wave) * this.wind).multiplyScalar(h * h));
    }
    for (let k = 0; k < 6; k++) {
      p[0].copy(a);
      for (let i = 1; i < p.length; i++) {
        const d = p[i].clone().sub(p[i - 1]), l = d.length() || 1e-5, e = (l - step) / l;
        if (i === 1) p[i].addScaledVector(d, -e);
        else { p[i].addScaledVector(d, -e / 2); p[i - 1].addScaledVector(d, e / 2); }
      }
    }
    p[0].copy(a);
    const out = this.geo.attributes.position;
    for (let i = 0; i < p.length; i++) {
      const w = this.width * (0.5 + 0.5 * (i / this.links)) * 0.5;
      out.setXYZ(i * 2, p[i].x, p[i].y + w, p[i].z);
      out.setXYZ(i * 2 + 1, p[i].x + back.z * w * 0.4, p[i].y - w, p[i].z - back.x * w * 0.4);
    }
    out.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

/* --------------------------------------------------------------- person */

export const WANDERER = {
  skin: ['#c97a66', '#ffdcae'], coat: ['#37396a', '#b9a2d6'], trim: ['#262647', '#8f74ad'], trousers: ['#6d7189', '#ffe9ba'],
  scarf: ['#cf4330', '#ffa35c'], hair: ['#2b1a30', '#8a4450'], boots: ['#3a2430', '#b86f4a'], hem: ['#e0a04a', '#ffe08a'], wrap: ['#b8a79c', '#fff0cf'],
  face: { skin: '#c97a66', ink: '#2a1420', blush: '#dc4a3a90', lip: '#c04a48', iris: '#8a4a22', brow: 1, freckles: '#a0503f90' }, sword: true,
};
export const PILGRIM = {
  skin: ['#b56e58', '#ffd3a0'], coat: ['#80603c', '#ffe3a4'], trim: ['#4d3a30', '#d9a56a'], trousers: ['#4f6a66', '#e6f0b4'],
  scarf: ['#2f7f7c', '#a5e0b0'], hair: ['#a39db0', '#fff8e8'], boots: ['#3a2430', '#b86f4a'], hem: ['#2f6f70', '#8fd8b8'], wrap: ['#b8a79c', '#fff0cf'],
  face: { skin: '#b56e58', ink: '#33202a', blush: '#cf503f80', lip: '#a04a48', iris: '#4f6a4a', brow: -1, old: true },
  staff: true, tall: 1.1, slim: 0.92,
};

export class Person {
  constructor(scene, look) {
    this.look = look;
    const mat = (k, o = {}) => toon({ shade: look[k][0], lit: look[k][1], ...o });
    const skin = mat('skin', { texture: 0.12, glow: '#f0683c' }), coat = mat('coat', { texture: 0.45, fold: 1 }), trim = mat('trim'),
      trousers = mat('trousers', { texture: 0.4, fold: 1, glow: '#ee8a55' }), hair = mat('hair', { glow: '#5a2a3a' }),
      boots = mat('boots'), scarf = mat('scarf', { side: THREE.DoubleSide, glow: '#ff6a3a' });
    const cuff = toon({ shade: look.trim[0], lit: look.trim[0], glow: look.trim[0], texture: 0.2 }); // dark inside of a sleeve
    this.tail = mat('coat', { texture: 0.45, fold: 1, side: THREE.DoubleSide, hem: { y: -0.355, height: 0.085, count: 22, shade: look.hem[0], lit: look.hem[1] } });
    this.root = new THREE.Group();
    this.position = this.root.position;
    const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
    const joint = (parent, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };

    const hips = this.hips = joint(this.root, 0, 0.93, 0);
    // Trousers gathered at the ankle, tall boots
    this.legs = [-1, 1].map((s) => {
      const hip = joint(hips, s * 0.095, 0, 0);
      add(hip, lathe([[0.11, 0.06], [0.135, -0.12], [0.145, -0.3], [0.135, -0.46]], 1), trousers);
      const knee = joint(hip, 0, -0.44, 0);
      add(knee, lathe([[0.02, 0.1], [0.135, 0.02], [0.155, -0.12], [0.125, -0.22], [0.05, -0.25]], 1), trousers);
      add(knee, lathe([[0.062, -0.2], [0.055, -0.32], [0.062, -0.42], [0.06, -0.47], [0.001, -0.48]], 1, 14), boots);
      const foot = add(knee, new THREE.SphereGeometry(1, few(14), few(10)), boots, 0, -0.45, 0.06);
      foot.scale.set(0.058, 0.045, 0.125);
      return { hip, knee, foot };
    });

    const chest = this.chest = joint(hips, 0, 0.02, 0);
    const DEPTH = 0.68, prof = [[0.158, 0], [0.185, 0.14], [0.225, 0.3], [0.215, 0.41], [0.13, 0.48], [0.055, 0.51]];
    add(chest, lathe(prof, DEPTH), coat);
    add(chest, lathe([[0.16, 0.03], [0.185, -0.08], [0.225, -0.22], [0.262, -0.36]], 0.8, 28), this.tail);
    add(chest, lathe([[0.15, -0.045], [0.178, -0.035], [0.178, 0.045], [0.15, 0.055]], 0.76), trim);
    // Crossed collar laid over the chest surface
    const radiusAt = (y) => { let i = 0; while (i < prof.length - 2 && prof[i + 1][1] < y) i++; const [a, b] = [prof[i], prof[i + 1]]; return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])); };
    for (const s of [1, -1]) {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const k = i / 10, y = lerp(0.47, s > 0 ? 0.06 : 0.3, k), x = lerp(s * 0.07, -s * (s > 0 ? 0.1 : 0), k), r = radiusAt(y);
        pts.push(V(x, y, DEPTH * Math.sqrt(Math.max(r * r - x * x, 0)) + (s > 0 ? 0.012 : 0.004)));
      }
      const strip = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), few(24), 0.019, few(6));
      add(chest, strip, trim);
    }

    // Arms: full sleeve, bare wrist, mitten hand with a thumb
    this.arms = [-1, 1].map((s) => {
      const shoulder = joint(chest, s * 0.195, 0.405, 0);
      add(shoulder, lathe([[0.001, 0.07], [0.055, 0.055], [0.078, 0], [0.085, -0.14], [0.092, -0.29]], 0.95, 16), coat);
      const elbow = joint(shoulder, 0, -0.27, 0);
      add(elbow, lathe([[0.03, 0.08], [0.09, 0.02], [0.116, -0.08], [0.142, -0.18]], 0.9, 16), coat);
      add(elbow, lathe([[0.12, -0.135], [0.14, -0.14], [0.15, -0.188], [0.12, -0.186]], 0.9, 16), trim);
      add(elbow, new THREE.CircleGeometry(0.138, 20).rotateX(Math.PI / 2), cuff, 0, -0.165, 0);
      add(elbow, lathe([[0.034, -0.1], [0.028, -0.25]], 1, 10), skin);
      const hand = joint(elbow, 0, -0.28, 0);
      add(hand, new THREE.SphereGeometry(1, few(12), few(10)), skin).scale.set(0.028, 0.052, 0.042);
      const thumb = add(hand, new THREE.CapsuleGeometry(0.0115, 0.04, lite ? 2 : 4, few(8)), skin, -s * 0.012, 0.004, 0.042);
      thumb.rotation.x = -0.6;
      const fingers = [];
      for (let i = 0; i < 4; i++) { const f = add(hand, new THREE.CapsuleGeometry(0.0115, 0.05 - Math.abs(i - 1.4) * 0.008, lite ? 2 : 4, few(8)), skin, 0, -0.06, 0.028 - i * 0.019); f.rotation.x = 0.1 - i * 0.07; fingers.push(f); }
      return { shoulder, elbow, hand, s, fingers };
    });

    add(chest, lathe([[0.056, 0.47], [0.046, 0.55], [0.052, 0.66]], 1, 16), skin);
    const head = this.head = joint(chest, 0, 0.742, 0.016);
    Object.assign(this, buildHead(head, look, { skin, hair, tie: scarf }));
    this.dress({ add, joint, chest, hips, mat, scarf, trim, boots, coat });

    const wrap = add(chest, new THREE.TorusGeometry(0.082, 0.036, few(10), few(24)), scarf, 0, 0.512, 0.008);
    wrap.rotation.x = Math.PI / 2 - 0.16; wrap.scale.set(1.12, 1, 1.25);
    const knot = joint(chest, 0.05, 0.5, -0.1);
    const flat = toon({ shade: look.scarf[0], lit: look.scarf[1], glow: '#ff6a3a', side: THREE.DoubleSide, texture: 0 });
    const sash = joint(hips, -0.13, 0.03, 0.1);
    this.ribbons = [new Ribbon(knot, flat, { length: look.staff ? 0.5 : 1.05 }), new Ribbon(knot, flat, { length: look.staff ? 0.35 : 0.72, width: 0.1 }),
      new Ribbon(sash, flat, { length: 0.42, width: 0.06, links: 8, wind: 0.35 }), new Ribbon(sash, flat, { length: 0.33, width: 0.05, links: 8, wind: 0.3 })];
    this.ribbons.forEach((r) => scene.add(r.mesh));

    if (look.sword) {
      const steel = toon({ shade: '#8fa9b8', lit: '#fffdf0', texture: 0, alwaysLit: 1 });
      const back = joint(chest, 0, 0.22, -0.185);
      back.rotation.z = 0.72;
      add(back, new THREE.BoxGeometry(0.05, 1.0, 0.028), boots, 0, -0.17, 0);
      for (const y of [0.28, -0.6]) add(back, new THREE.BoxGeometry(0.05, 0.07, 0.034), scarf, 0, y, 0);
      this.sheathed = joint(back, 0, 0.35, 0);
      const gold = mat('hem', { texture: 0.2 }), handle = (g) => {
        add(g, new THREE.TorusGeometry(0.05, 0.0115, 6, 18, 4.1).rotateX(Math.PI / 2).rotateY(-0.5).scale(1.25, 1, 0.8), gold); // a guard like a young moon
        add(g, new THREE.CylinderGeometry(0.03, 0.022, 0.03, 10), trim);
        add(g, new THREE.CylinderGeometry(0.0165, 0.0145, 0.28, 8), scarf, 0, 0.14, 0);
        add(g, new THREE.SphereGeometry(0.021, 10, 8), gold, 0, 0.285, 0);
      };
      handle(this.sheathed);
      this.drawn = joint(this.arms[0].hand, 0, -0.03, 0.01);
      this.drawn.rotation.x = -0.5;
      const grip = joint(this.drawn, 0, -0.1, 0);
      handle(grip);
      add(grip, bladeShape(), steel); add(grip, bladeShape(1.02, true), toon({ shade: '#bfe6ff', lit: '#ffffff', glow: '#ffffff', texture: 0, alwaysLit: 1, emit: 0.6 }));
      this.drawn.visible = false;
      this.pommel = joint(grip, 0, 0.29, 0); this.tassel = new Ribbon(this.pommel, flat, { length: 0.36, width: 0.05, links: 7, wind: 0.5 }); this.ribbons.push(this.tassel); scene.add(this.tassel.mesh);
      this.trail = new Trail(joint(grip, 0, -0.3, 0), joint(grip, -0.04, -1.0, 0)); this.sword = new Swordplay(this);
    }
    if (look.staff) {
      const wood = toon({ shade: '#4a3440', lit: '#f2c08a' });
      this.staff = add(this.root, lathe([[0.001, 1.85], [0.022, 1.8], [0.016, 1.2], [0.018, 0.4], [0.012, 0]], 1, 9), wood, 0.4, 0, 0.24);
    }

    if (lite) fuse(this.root, [this.staff, this.hang, this.beard, look.sword ? [...this.legs.map((l) => l.foot), ...this.arms.flatMap((a) => a.fingers)] : null]);
    this.root.traverse((o) => o.layers.enable(1)); // casts shadows
    this.ribbons.forEach((r) => r.mesh.layers.enable(1));
    if (lite) { const all = this.gather(); weld(this.root); this.paints = [...new Set(all)]; }
    this.root.scale.set((look.tall ?? 1) * (look.slim ?? 1), look.tall ?? 1, (look.tall ?? 1) * (look.slim ?? 1));
    scene.add(this.root);
    if (this.trail) { this.ribbons.push(this.trail); scene.add(this.trail.mesh); } // comes and goes with the ribbons, but casts no shadow

    this.phase = 0; this.speed = 0; this.lean = 0; this.air = 0; this.slashT = -1; this.slashSide = 1;
    this.sinceSlash = 9; this.blinkIn = 2; this.gaze = 0; this.heading = 0; this.squash = 0;
  }

  // Everything worn or carried
  dress({ add, joint, chest, hips, mat, scarf, trim, boots, coat }) {
    const { look, legs, arms } = this, wrap = mat('wrap', { texture: 0.4 }), gold = mat('hem', { texture: 0.2 });
    const ring = (p, r, y, m, t = 0.009, depth = 1) => { const o = add(p, new THREE.TorusGeometry(r, t, lite ? 4 : 6, few(20)).rotateX(Math.PI / 2), m, 0, y, 0); o.scale.z = depth; o.rotation.set(Math.sin(y * 90) * 0.12, 0, Math.cos(y * 70) * 0.12); return o; };
    for (const { elbow } of arms) for (const y of [-0.2, -0.214, -0.228, -0.242]) ring(elbow, 0.031, y, wrap, 0.0085);
    for (const { knee } of legs) { for (const y of [-0.262, -0.284, -0.306, -0.328, -0.35, -0.372]) ring(knee, 0.056, y, wrap, 0.0155); ring(knee, 0.064, -0.42, trim, 0.012); }
    // Rope belt over the sash, with a knot
    ring(chest, 0.183, 0.005, gold, 0.011, 0.78).rotation.set(0, 0, 0);
    add(chest, new THREE.SphereGeometry(0.027, 10, 8), gold, -0.12, 0.005, 0.115);
    if (look.sword) {
      // Gourd and tassel at the hip
      const hang = this.hang = joint(hips, 0.185, 0, 0.05);
      add(hang, new THREE.CylinderGeometry(0.004, 0.004, 0.08, 5), gold, 0, -0.03, 0);
      add(hang, lathe([[0.001, -0.06], [0.014, -0.07], [0.03, -0.095], [0.022, -0.122], [0.045, -0.165], [0.034, -0.205], [0.001, -0.213]], 1, 16), mat('boots', { glow: '#ff8a4a' })).scale.setScalar(1.15);
      // Lacquered plates over the left shoulder
      const s = arms[1].shoulder;
      for (let i = 0; i < 3; i++) {
        const plate = toon({ shade: ['#a93a35', '#8f2f35', '#742a35'][i], lit: ['#ff9f6a', '#f58a5c', '#e57a55'][i], texture: 0.25, side: THREE.DoubleSide, hem: { y: -0.052, height: 0.022, count: 0, shade: look.hem[0], lit: look.hem[1] } });
        const g = new THREE.LatheGeometry([[0.03, 0.045], [0.085, 0.03], [0.108, -0.005], [0.116, -0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 20, -0.9, 3.9);
        const o = add(s, g, plate, 0.006 + i * 0.004, 0.045 - i * 0.052, 0); o.scale.setScalar(0.9 + i * 0.045); o.rotation.z = 0.2;
      }
      // Strap that carries the sword
      const pts = []; for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push(V(lerp(0.15, -0.165, k), lerp(0.445, 0.07, k), 0.052 + 0.115 * Math.sin(Math.PI * (0.18 + k * 0.66)))); }
      add(chest, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), few(28), 0.013, few(6)), boots);
    } else {
      // Short travelling cape, beads, and a wooden pack with a rolled mat
      const cape = mat('trousers', { fold: 1, texture: 0.5, side: THREE.DoubleSide, hem: { y: 0.235, height: 0.075, count: 24, shade: look.hem[0], lit: look.hem[1] } });
      add(chest, lathe([[0.075, 0.53], [0.17, 0.485], [0.262, 0.41], [0.3, 0.32], [0.325, 0.225]], 0.78, 34), cape);
      for (let i = 0; i < 17; i++) { const a = (i / 16 - 0.5) * 3.0; add(chest, new THREE.SphereGeometry(i === 8 ? 0.024 : 0.0165, few(10), few(8)), i === 8 ? scarf : boots, Math.sin(a) * 0.115, 0.5 - Math.cos(a) * 0.17, 0.13 + Math.cos(a) * 0.115); }
      const pack = joint(chest, 0, 0.2, -0.3), wood = toon({ shade: '#6a4334', lit: '#ffc488', texture: 0.6 });
      add(pack, new THREE.BoxGeometry(0.34, 0.44, 0.19), wood);
      for (const y of [-0.2, 0, 0.2]) add(pack, new THREE.BoxGeometry(0.355, 0.022, 0.205), trim, 0, y, 0);
      add(pack, new THREE.CylinderGeometry(0.075, 0.075, 0.46, 16).rotateZ(Math.PI / 2), mat('wrap', { texture: 0.6 }), 0, 0.295, 0);
      for (const x of [-0.15, 0.15]) add(pack, new THREE.TorusGeometry(0.077, 0.01, 6, 18).rotateY(Math.PI / 2), scarf, x, 0.295, 0);
      const bell = add(pack, lathe([[0.001, 0.03], [0.022, 0.02], [0.028, -0.015], [0.034, -0.03]], 1, 12), gold, 0.2, 0.02, 0.05);
      this.hang = bell;
    }
  }

  cut(m) { this.move = m; this.slashT = 0; this.sinceSlash = 0; this.blend?.mark(Math.min(0.12, (m.hits[0] ?? 0.12) * 0.9)); this.sword?.cut(m); }

  enter() { this.slashT = -1; this.sinceSlash = 0; this.speed = 0; this.sword.start(FORMS.draw); }
  still() { this.sinceSlash = 0; this.sword.start(FORMS.still); }

  // speed in m/s, turn in rad/s, air = height above ground, lookAt = optional world point
  update(dt, t, { speed = 0, turn = 0, air = 0, vy = 0, lookAt = null, happy = false, wave = 0, down = 0, pray = 0, reach = 0, shout = false, fight = false } = {}) {
    const { hips, chest, head, legs, arms } = this;
    this.blend ??= new Blend([hips, chest, ...arms.flatMap((a) => [a.shoulder, a.elbow]), ...(this.drawn ? [this.drawn] : legs.flatMap((l) => [l.hip, l.knee]))]);
    this.blend.before();
    this.speed = damp(this.speed, this.sword?.m ? Math.min(speed, 1) : speed, 12, dt); this.low = air < 0.1; this.rush = speed; // the rush of a lunge is not a run
    this.lean = damp(this.lean, clamp(turn * 0.05, -0.22, 0.22), 8, dt);
    this.air = damp(this.air, air > 0.06 ? 1 : 0, 16, dt);
    const walk = clamp(this.speed / 2, 0, 1), run = clamp((this.speed - 2.4) / 3, 0, 1), ground = 1 - this.air;
    this.phase += dt * (this.speed > 0.05 ? lerp(3.2, 2.0, run) * this.speed + 0.8 : 0);
    const ph = this.phase, breath = Math.sin(t * 1.7 + (this.look.staff ? 2 : 0));

    const stride = lerp(0.52, 0.95, run) * walk;
    legs.forEach(({ hip, knee }, i) => {
      const a = ph + i * Math.PI, sw = Math.sin(a), lift = Math.max(0, Math.cos(a));
      const fly = i ? -0.75 : 0.25;
      hip.rotation.x = lerp(-sw * stride - 0.06 * walk, fly, this.air);
      hip.rotation.z = (i ? 1 : -1) * lerp(0.075, 0.02, walk);
      hip.rotation.y = (i ? 1 : -1) * lerp(0.28, 0, walk);
      knee.rotation.x = lerp(0.05 + (lift * lerp(0.75, 1.5, run) + 0.12) * walk, i ? 1.2 : 0.8, this.air);
    });
    this.squash = damp(this.squash, 0, 9, dt);
    const bob = Math.abs(Math.cos(ph)) * lerp(0.03, 0.075, run) * walk * ground;
    hips.position.y = 0.945 - 0.05 * walk + bob + breath * 0.004 - this.squash * 0.2 - (1 - walk) * 0.012;
    hips.rotation.set(0.06 * walk + 0.2 * run, Math.sin(ph) * 0.1 * walk, this.lean + (1 - walk) * 0.03);
    chest.rotation.set(breath * 0.014 + 0.05 * run, -Math.sin(ph) * 0.2 * walk, -(1 - walk) * 0.05);
    this.tail.uniforms.uFlare.value = 0.1 * walk + 0.3 * run + 0.35 * this.air + Math.sin(ph * 2) * 0.05 * walk;

    // Arms: relaxed stance, swinging walk, tight run
    arms.forEach(({ shoulder, elbow, s }, i) => {
      const sw = Math.sin(ph + i * Math.PI);
      const rest = this.look.staff ? (i ? [-0.75, 0.3, -1.05] : [0.05, 0.16, -0.25]) : [0.08, 0.2, -0.28];
      damp3(shoulder.rotation, lerp(rest[0] + breath * 0.02, sw * lerp(0.5, 1.0, run) + 0.08, walk) - this.air * 0.5, 0,
        s * (lerp(rest[1], lerp(0.13, 0.24, run), walk) + this.air * 0.7), 22, dt);
      elbow.rotation.x = damp(elbow.rotation.x, lerp(rest[2], lerp(-0.4, -1.5, run), walk), 22, dt);
    });

    this.wave = damp(this.wave ?? 0, wave, 5, dt);
    if (this.wave > 0.01) {
      const a = arms[0];
      a.shoulder.rotation.z = lerp(a.shoulder.rotation.z, -2.45 + Math.sin(t * 7) * 0.12, this.wave);
      a.shoulder.rotation.x = lerp(a.shoulder.rotation.x, 0.1, this.wave);
      a.elbow.rotation.z = Math.sin(t * 7) * 0.42 * this.wave;
      a.elbow.rotation.x = lerp(a.elbow.rotation.x, -0.25, this.wave);
    }
    this.reach = damp(this.reach ?? 0, reach, 8, dt);
    if (this.reach > 0.01) { const a = arms[0], k = this.reach; a.shoulder.rotation.x = lerp(a.shoulder.rotation.x, -1.85 + Math.sin(ph) * 0.12, k); a.shoulder.rotation.z = lerp(a.shoulder.rotation.z, 0.05, k); a.elbow.rotation.x = lerp(a.elbow.rotation.x, -0.12, k); chest.rotation.x += 0.12 * k; chest.rotation.y += 0.25 * k; }
    if (this.hang) this.hang.rotation.set(Math.sin(ph * 2) * 0.35 * walk + 0.4 * run + Math.sin(t * 2.1) * 0.04, 0, Math.sin(ph) * 0.2 * walk);
    if (this.beard) this.beard.rotation.set(0.03 * Math.sin(t * 1.9), 0, 0.05 * Math.sin(t * 1.4) + 0.03);

    this.down = damp(this.down ?? 0, down, 9, dt);
    if (this.down > 0.01) { // on one knee, head low
      const k = this.down;
      hips.position.y -= 0.43 * k; chest.rotation.x += 0.42 * k;
      legs.forEach(({ hip, knee }, i) => { hip.rotation.x = lerp(hip.rotation.x, i ? -1.55 : 0.1, k); knee.rotation.x = lerp(knee.rotation.x, i ? 1.55 : 1.6, k); });
      for (const a of arms) a.shoulder.rotation.x = lerp(a.shoulder.rotation.x, -0.75, k * 0.3);
    }
    this.pray = damp(this.pray ?? 0, pray, 5, dt);
    if (this.pray > 0.01) {
      const a = arms[0], k = this.pray;
      a.shoulder.rotation.x = lerp(a.shoulder.rotation.x, -0.85, k); a.shoulder.rotation.z = lerp(a.shoulder.rotation.z, 0.22, k);
      a.elbow.rotation.x = lerp(a.elbow.rotation.x, -1.75, k);
    }
    this.flash = damp(this.flash ?? 0, 0, 9, dt);
    this.paints ??= [...new Set(this.gather())];
    for (const m of this.paints) m.uniforms.uFlash.value = this.flash;

    // Head follows a point of interest, within reason
    let gx = 0, gy = 0;
    if (lookAt) {
      const d = lookAt.clone().sub(this.position);
      const a = Math.atan2(Math.sin(Math.atan2(d.x, d.z) - this.heading), Math.cos(Math.atan2(d.x, d.z) - this.heading));
      if (Math.abs(a) < 2) { gx = clamp(a, -0.85, 0.85); gy = clamp(-(d.y - 1.5) / Math.max(d.length(), 1), -0.3, 0.4); }
    }
    head.rotation.y = damp(head.rotation.y, gx - chest.rotation.y * 0.8 + Math.sin(t * 0.5) * 0.06, 6, dt);
    head.rotation.x = damp(head.rotation.x, gy + 0.35 * this.down + 0.22 * this.pray - 0.16 * run - chest.rotation.x * 0.5 + breath * 0.012, 6, dt);
    head.rotation.z = -this.lean * 0.7 + Math.sin(t * 0.37) * 0.025;
    if (this.knot) this.knot.rotation.set(0.12 * walk + 0.75 * run + Math.sin(ph * 2) * 0.12 * walk + Math.sin(t * 1.9) * 0.05, 0, Math.sin(ph) * 0.14 * walk);

    this.blinkIn = this.slashT >= 0 ? 1 : this.blinkIn - dt; // eyes stay open through a cut
    const busy = this.slashT >= 0 || run > 0.5;
    this.face.uniforms.uFrame.value = shout ? FACE.SHOUT : this.sword?.heavy && this.held == null && this.slashT > (this.move.hits[0] ?? 0) * 0.5 && this.slashT < (this.move.hits[0] ?? 0.4) + 0.16 ? FACE.SHOUT : this.blinkIn < 0 || pray > 0.5 || down > 0.5 ? FACE.SHUT : busy ? FACE.FOCUS : happy ? FACE.HAPPY : FACE.OPEN;
    // Eyes lead the head, and dart a little on their own
    if ((this.dartIn = (this.dartIn ?? 0) - dt) < 0) { this.dartIn = 0.5 + Math.random() * 1.8; this.dart = [(Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.016]; }
    const gaze = this.face.uniforms.uGaze.value;
    gaze.x = damp(gaze.x, clamp((gx - head.rotation.y) * 0.07, -0.032, 0.032) + this.dart[0], 26, dt);
    gaze.y = damp(gaze.y, clamp((head.rotation.x - gy) * 0.05, -0.02, 0.02) + this.dart[1], 26, dt);
    if (this.blinkIn < -0.11) this.blinkIn = 1.6 + Math.random() * 3.5;

    this.sinceSlash += dt; const sw = this.sword;
    if (sw) { sw.pose(dt, { fight, walk, run, down: this.down, breath }); this.drawn.visible = sw.out; this.sheathed.visible = !sw.out; }
    this.blend.after(dt);
    sw?.stand(dt, walk, this.down);
    this.root.rotation.set(0, this.heading + (sw?.turned ?? 0), 0, 'YXZ'); sw?.tumble(); this.tip?.();
    this.root.updateMatrixWorld(true);
    if (this.staff) { // the staff stands wherever the hand is
      const h = this.root.worldToLocal(arms[1].hand.getWorldPosition(V(0, 0, 0)));
      this.staff.position.set(h.x + 0.01, 0, h.z + 0.03);
    }
    const back = V(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    if (this.tassel) this.tassel.mesh.visible = sw.out;
    this.ribbons.forEach((r, i) => r.update(dt, t + i * 0.7, back));
  }

  gather() { const l = []; this.root.traverse((o) => { if (o.material?.uniforms?.uFlash) l.push(o.material); }); return l; }

  standOn(x, z) { this.position.set(x, footing(x, z), z); return this; }
}
