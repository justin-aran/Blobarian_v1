// The spirits: masked robes that rise from the grass. Also their orbs, and paint-dab bursts.
import * as THREE from 'three';
import { few, lite } from './touch.js';
import { weld } from './weld.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { footing, shared, terrainHeight, toon } from './paint.js';
import { FLAVOURS } from './moves.js';
import { bellShape } from './terraces.js';
import { tuft } from './head.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { clamp, damp, lerp } = THREE.MathUtils;
const angleTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// weight: how hard to throw about. poise: how much it takes before it is broken open.
// keep: how far it circles. pause: time between its attacks.
export const KINDS = {
  wisp: { title: 'Wisp', flavour: 'shadow', hp: 8, poise: 0, weight: 0, speed: 3.4, size: 1, radius: 0.4, keep: 3.3, pause: 0.9, attacks: ['claw'], robe: ['#33265a', '#8b6cc4'], mask: ['#cdbfd0', '#fff6e2'], mark: '#c9402f' },
  caster: { far: true, title: 'Ember seer', flavour: 'ember', hp: 7, poise: 0, weight: 0, speed: 2.8, size: 1.1, radius: 0.42, keep: 7.5, pause: 1.6, attacks: ['orb'], robe: ['#17505c', '#5fc0ae'], mask: ['#b9cfd0', '#f2fff0'], mark: '#1f6f78' },
  warden: { title: 'Umbrella warden', flavour: 'stone', hp: 15, poise: 7, weight: 0.5, speed: 2.7, size: 1.25, radius: 0.5, keep: 3.0, pause: 1.1, attacks: ['shove'], robe: ['#24405a', '#7fa8c4'], mask: ['#d8c9b0', '#fff6dc'], mark: '#24405a' },
  brute: { title: 'Red ogre', flavour: 'stone', hp: 34, poise: 13, weight: 1, speed: 2.1, size: 1.65, radius: 0.75, keep: 3.6, pause: 0.9, attacks: ['hook', 'slam'], robe: ['#4a1f3c', '#b0506a'], mask: ['#b8322f', '#ff8a5a'], mark: '#ffe2a8' },
  dancer: { title: 'Fan dancer', flavour: 'shadow', hp: 38, poise: 12, weight: 0.6, speed: 4.4, size: 1.3, radius: 0.45, keep: 4.2, pause: 0.6, attacks: ['step1'], robe: ['#7a1f3a', '#ff8f8a'], mask: ['#e0b04a', '#fff3c4'], mark: '#c9203f' },
  stalker: { title: 'Reed stalker', flavour: 'tide', hp: 9, poise: 0, weight: 0, speed: 3.9, size: 1.06, radius: 0.4, keep: 3.5, pause: 0.95, attacks: ['claw'], robe: ['#1c6654', '#86d6a4'], mask: ['#aebf8c', '#f4ffd2'], mark: '#17584a' },
  carrier: { title: 'Bell carrier', flavour: 'stone', hp: 17, poise: 8, weight: 0.5, speed: 2.5, size: 1.32, radius: 0.5, keep: 4.6, pause: 1.3, attacks: ['toll', 'shove'], robe: ['#5a3480', '#c49ae0'], mask: ['#cfa35e', '#ffeab0'], mark: '#5a2a6a' },
  lily: { far: true, title: 'Lily thrower', flavour: 'tide', hp: 8, poise: 0, weight: 0, speed: 2.8, size: 1.08, radius: 0.42, keep: 7, pause: 1.8, attacks: ['lob'], robe: ['#7a2c5a', '#ff9dbb'], mask: ['#e0b8c4', '#fff4ee'], mark: '#c93a6a' },
  eater: { boss: true, title: 'The Bell-Eater', flavour: 'tide', hp: 330, poise: 40, weight: 4, speed: 4.2, size: 2.5, radius: 1.5, keep: 5.5, pause: 0.6, attacks: ['snap1', 'flop', 'spout', 'surge'], robe: ['#2b5f8c', '#a4d6ea'], mask: ['#c9b48a', '#fff0c0'], mark: '#c9302f' },
  boss: { boss: true, title: 'The Old Hunger', flavour: 'shadow', hp: 370, poise: 34, weight: 4, speed: 2.4, size: 2.9, radius: 1.35, keep: 5, pause: 0.45, attacks: ['rake1', 'crush', 'fan', 'wave'], robe: ['#1e1838', '#5d4a96'], mask: ['#d8c39a', '#fff3c4'], mark: '#c9302f' },
};

// Things carried
const fanShape = (r0, r1) => new THREE.RingGeometry(r0, r1, 18, 1, Math.PI + 0.35, Math.PI - 0.7);
const gear = {
  fan: fanShape(0.03, 0.46), fanEdge: mergeGeometries([fanShape(0.44, 0.56), ...[-1.2, -0.6, 0, 0.6, 1.2].map((k) => new THREE.PlaneGeometry(0.016, 0.46).translate(0, -0.23, 0.004).rotateZ(k)), ...[-1.2, -0.6, 0, 0.6, 1.2].map((k) => new THREE.PlaneGeometry(0.016, 0.46).translate(0, -0.23, -0.004).rotateZ(k))]),
  umbrella: new THREE.ConeGeometry(0.78, 0.36, 12, 1, true).rotateX(Math.PI / 2), umbrellaRim: mergeGeometries([new THREE.TorusGeometry(0.77, 0.022, 6, 12).translate(0, 0, -0.18), ...[0, 2, 4, 6, 8, 10].map((k) => new THREE.ConeGeometry(0.788, 0.364, 1, 1, true, (k * Math.PI) / 6, Math.PI / 6).rotateX(Math.PI / 2).translate(0, 0, 0.006))]),
  bell: bellShape(0.42), pole: new THREE.CylinderGeometry(0.018, 0.018, 0.8, 6).rotateX(Math.PI / 2).translate(0, 0, -0.2),
};

/* --------------------------------------------------------------- shapes */

const shapes = {};
function shape(kind) {
  if (shapes[kind]) return shapes[kind];
  if (kind === 'eater') return (shapes[kind] = fish(shape('boss')));
  const turn = (pts, depth = 1, seg = 26) => {
    const g = new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(few(26)), few(seg));
    return g.scale(1, 1, depth);
  };
  const wide = kind === 'carrier' ? 1.2 : kind === 'brute' ? 1.3 : kind === 'boss' ? 1.15 : 1;
  const robe = turn([[0.03, 1.2], [0.15 * wide, 1.13], [0.22 * wide, 0.95], [0.21 * wide, 0.72], [0.29 * wide, 0.4], [0.4 * wide, 0.08]], 0.86, 36);
  const p = robe.attributes.position;
  for (let i = 0; i < p.count; i++) { // torn hem
    const y = p.getY(i), k = clamp((0.5 - y) / 0.42, 0, 1), a = Math.atan2(p.getX(i), p.getZ(i));
    p.setY(i, y + k * (0.13 * Math.sin(a * 7) + 0.07 * Math.sin(a * 13 + 1)));
    const f = 1 + k * 0.09 * Math.sin(a * 9);
    p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f);
  }
  robe.computeVertexNormals();
  const hood = new THREE.SphereGeometry(0.205, few(24), few(18)).scale(1, 1.18, 1.05).translate(0, 1.33, -0.03);
  const c = V(0, 1.3, 0);
  const tails = [tuft([V(0, 1.5, -0.02), V(0, 1.66, -0.14), V(0, 1.64, -0.32), V(0.03, 1.5, -0.46)], 0.085, 0.8, c)];
  if (kind === 'boss') for (const s of [-1, 1]) tails.push(tuft([V(s * 0.14, 1.2, -0.12), V(s * 0.3, 1.1, -0.3), V(s * 0.34, 0.75, -0.5), V(s * 0.42, 0.35, -0.75)], 0.09, 0.5, c));
  const body = mergeGeometries([robe, hood, ...tails].map((g) => { g.deleteAttribute('uv'); return g; }));

  const mask = new THREE.SphereGeometry(1, 30, 22), m = mask.attributes.position;
  for (let i = 0; i < m.count; i++) {
    let x = m.getX(i), y = m.getY(i), z = m.getZ(i);
    x *= 1 - 0.3 * Math.max(-y, 0) ** 1.5;
    if (z > 0) z += 0.5 * Math.exp(-((x / 0.14) ** 2) - ((y + 0.12) / 0.32) ** 2) + 0.18 * Math.exp(-(((y - 0.42) / 0.12) ** 2)) * (1 - x * x);
    m.setXYZ(i, x * 0.158 * wide, y * 0.205, z * 0.075);
  }
  mask.computeVertexNormals();

  const bit = (x, y, rx, ry, tilt, z = 0.068) => new THREE.SphereGeometry(1, few(12), few(8)).scale(rx, ry, 0.017).rotateZ(tilt).translate(x * wide, y, z);
  const eyes = mergeGeometries([-1, 1].map((s) => bit(s * 0.063, 0.022, 0.034, 0.0135, s * 0.36, 0.064)));
  const paintBits = [-1, 1].map((s) => bit(s * 0.066, 0.078, 0.046, 0.0125, s * 0.5, 0.062));
  paintBits.push(bit(0, 0.14, 0.012, 0.036, 0, 0.055), bit(0, -0.112, 0.045, 0.009, 0, 0.066));
  for (const s of [-1, 1]) paintBits.push(bit(s * 0.09, -0.055, 0.009, 0.042, s * 0.2, 0.052));
  const marks = mergeGeometries(paintBits);

  // Two cracks across the mask, shown once it is half beaten
  const crack = mergeGeometries([[[0.05, 0.19], [0.02, 0.12], [0.06, 0.07], [0.025, 0.0], [0.07, -0.06]], [[0.06, 0.07], [0.12, 0.05]], [[-0.13, 0.0], [-0.08, -0.05], [-0.1, -0.1]]].flatMap((line) => line.slice(1).map(([x, y], i) => { const [a, b] = line[i], w = Math.hypot(x - a, y - b); return bit((x + a) / 2, (y + b) / 2, w / 2 + 0.004, 0.0065, Math.atan2(y - b, x - a), 0.058 + 0.016 * (1 - Math.abs(x + a) * 4)); })));

  const horns = [];
  const o = V(0, 0, -0.2);
  if (kind === 'brute') for (const s of [-1, 1]) horns.push(tuft([V(s * 0.1, 0.13, 0.02), V(s * 0.22, 0.2, 0.03), V(s * 0.3, 0.32, 0.05), V(s * 0.27, 0.46, 0.1)], 0.045, 0.9, o));
  if (kind === 'dancer') for (const s of [-1, 1]) for (const k of [0, 1]) horns.push(tuft([V(s * 0.08, 0.14, -0.02), V(s * (0.22 + k * 0.08), 0.24 - k * 0.1, -0.03), V(s * (0.36 + k * 0.1), 0.22 - k * 0.16, 0)], 0.026, 0.5, o));
  if (kind === 'caster') for (const s of [-1, 0, 1]) horns.push(tuft([V(s * 0.05, 0.16, 0), V(s * 0.1, 0.32, -0.02), V(s * 0.15, 0.48 + (s ? 0 : 0.1), 0.01)], 0.024, 0.8, o));
  if (kind === 'stalker') for (const [x, h, b] of [[-0.07, 0.62, -0.1], [0.02, 0.78, -0.04], [0.1, 0.55, 0.06]]) { horns.push(tuft([V(x, 0.12, -0.06), V(x * 1.2, h * 0.5, -0.1 + b * 0.3), V(x * 1.8, h, b)], 0.016, 0.9, o)); horns.push(new THREE.CapsuleGeometry(0.032, 0.13, 3, 8).rotateZ(-x).translate(x * 1.75, h - 0.03, b * 0.95)); }
  if (kind === 'lily') { horns.push(new THREE.CylinderGeometry(0.36, 0.3, 0.035, 18, 1, false, 0.3, 5.7).rotateX(-0.2).translate(0, 0.21, -0.08)); for (let i = 0; i < 6; i++) horns.push(tuft([V(0, 0.22, -0.08), V(Math.sin(i * 1.047) * 0.07, 0.3, -0.08 + Math.cos(i * 1.047) * 0.07), V(Math.sin(i * 1.047) * 0.09, 0.42, -0.08 + Math.cos(i * 1.047) * 0.09)], 0.03, 0.6, o)); }
  if (kind === 'carrier') { for (const s of [-1, 1]) horns.push(tuft([V(s * 0.06, 0.16, 0), V(s * 0.2, 0.22, 0), V(s * 0.26, 0.34, 0.02)], 0.03, 0.8, o)); horns.push(new THREE.TorusGeometry(0.09, 0.022, 6, 14).translate(0, 0.28, 0)); }
  if (kind === 'boss') for (const s of [-1, 1]) {
    horns.push(tuft([V(s * 0.08, 0.15, 0), V(s * 0.2, 0.3, -0.03), V(s * 0.22, 0.5, 0), V(s * 0.36, 0.68, 0.04)], 0.032, 0.9, o));
    horns.push(tuft([V(s * 0.2, 0.31, -0.02), V(s * 0.32, 0.36, 0), V(s * 0.42, 0.48, 0.04)], 0.022, 0.9, o));
    horns.push(tuft([V(s * 0.21, 0.46, 0), V(s * 0.13, 0.58, 0.02), V(s * 0.12, 0.7, 0.05)], 0.018, 0.9, o));
  }

  const sleeve = turn([[0.02, 0.06], [0.075, 0.02], [0.085, -0.16], [0.13, -0.42]], 0.8, 16);
  const claws = [-1, 0, 1].map((k) => tuft([V(k * 0.035, -0.36, 0), V(k * 0.06, -0.48, 0.03), V(k * 0.05, -0.58, 0.09)], 0.019, 0.9, V(0, -0.4, -0.2)));
  sleeve.deleteAttribute('uv');
  return (shapes[kind] = { body, mask, eyes, marks, crack, horns: horns.length ? mergeGeometries(horns.map((g) => { g.deleteAttribute('uv'); return g; })) : null, arm: sleeve, claws: mergeGeometries(claws) });
}

// The Bell-Eater: a whiskered fish as long as a boat, with the bell's light showing through its sides. It faces +z
function fish(old) {
  const bare = (g) => { g.deleteAttribute('uv'); return g; }, c = V(0, 0.5, 0), prof = [[0.015, -1.3], [0.09, -1.12], [0.2, -0.75], [0.36, -0.3], [0.46, 0.12], [0.47, 0.42], [0.38, 0.68], [0.2, 0.84], [0.01, 0.9]];
  const body = new THREE.LatheGeometry(new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(34), 30).rotateX(Math.PI / 2).scale(1.12, 0.86, 1).translate(0, 0.5, 0), fins = [];
  for (const [y1, y2] of [[0.95, 1.25], [0.16, -0.05], [0.7, 0.72]]) fins.push(tuft([V(0, 0.5, -1.1), V(0, (0.5 + y1) / 2, -1.35), V(0, y1, -1.6), V(0, y2, -1.95)], 0.11, 0.35, c));
  for (const [z, h] of [[0.2, 0.42], [-0.02, 0.36], [-0.25, 0.28], [-0.48, 0.2]]) fins.push(tuft([V(0, 0.84 + z * 0.1, z), V(0, 0.95 + h * 0.5, z - 0.14), V(0, 0.9 + h, z - 0.36)], 0.09, 0.4, c));
  const whisk = []; for (const s of [-1, 1]) { whisk.push(tuft([V(s * 0.12, -0.08, 0.02), V(s * 0.28, -0.02, 0.1), V(s * 0.42, -0.14, 0.06), V(s * 0.5, -0.02, -0.05)], 0.016, 0.9, V(0, 0, -0.2))); whisk.push(tuft([V(s * 0.09, -0.13, 0.03), V(s * 0.2, -0.2, 0.12), V(s * 0.27, -0.32, 0.12), V(s * 0.36, -0.3, 0.02)], 0.013, 0.9, V(0, 0, -0.2))); whisk.push(tuft([V(s * 0.08, 0.16, 0), V(s * 0.18, 0.27, -0.03), V(s * 0.2, 0.4, -0.12)], 0.026, 0.8, V(0, 0, -0.2))); }
  const lights = []; for (const s of [-1, 1]) for (const [z, y, r] of [[0.34, 0.42, 0.085], [0.1, 0.36, 0.11], [-0.16, 0.40, 0.09], [-0.4, 0.45, 0.065]]) lights.push(new THREE.SphereGeometry(1, 12, 8).scale(0.03, r, r * 1.15).rotateZ(s * -0.35).translate(s * (z > 0 ? 0.495 : 0.47 + z * 0.33), y, z));
  const fin = bare(new THREE.SphereGeometry(1, 16, 10).scale(0.06, 0.3, 0.17).translate(0, -0.24, 0)), rays = [-1, 0, 1].map((k) => bare(new THREE.CylinderGeometry(0.012, 0.006, 0.4, 5).rotateX(k * 0.3).translate(0.05, -0.3, k * -0.06)));
  return { ...old, body: mergeGeometries([body, ...fins].map(bare)), horns: mergeGeometries(whisk.map(bare)), arm: fin, claws: mergeGeometries(rays), glow: mergeGeometries(lights.map(bare)) };
}

/* --------------------------------------------------------------- spirit */

// Gold blows can be eaten. Red ones cannot: get out of the way.
const A = {
  claw: { gold: true, tell: 0.6, range: 2.5, reach: 1.9, lunge: 7, dmg: 9, rest: 0.9 },
  orb: { gold: true, tell: 0.85, range: 11, orbs: [0], dmg: 10, rest: 1.6 },
  shove: { gold: true, tell: 0.65, range: 2.6, reach: 2.1, lunge: 8, dmg: 12, rest: 1.1 },
  hook: { gold: true, tell: 0.75, range: 3.0, reach: 2.8, lunge: 5, dmg: 14, rest: 1.1 },
  slam: { gold: false, tell: 1.0, range: 3.0, area: 2.7, ahead: 1.6, dmg: 15, rest: 1.4 },
  step1: { gold: true, tell: 0.5, range: 3.4, reach: 2.3, lunge: 9, dmg: 10, rest: 0, then: 'step2' },
  step2: { gold: true, tell: 0.42, range: 9, reach: 2.4, lunge: 8, dmg: 10, rest: 0, then: 'whirl' },
  whirl: { gold: false, tell: 0.7, range: 9, area: 2.9, ahead: 0, dmg: 14, rest: 1.5, spin: true },
  rake1: { gold: true, tell: 0.8, range: 5.2, reach: 4.6, lunge: 7, dmg: 13, rest: 0, then: 'rake2' },
  rake2: { gold: true, tell: 0.5, range: 12, reach: 4.6, lunge: 7, dmg: 13, rest: 1.2 },
  crush: { gold: false, tell: 1.1, range: 5.2, area: 4.2, ahead: 2.2, dmg: 14, rest: 1.3 },
  fan: { gold: true, tell: 0.9, range: 14, orbs: [-0.7, -0.35, 0, 0.35, 0.7], dmg: 11, rest: 1.2 },
  wave: { gold: false, tell: 1.0, range: 14, ringwave: true, dmg: 14, rest: 1.6 },
};
// Tricks they do together, and the old spirit's last resort
Object.assign(A, {
  toss: { gold: true, tell: 0.95, range: 9, toss: true, dmg: 12, rest: 1.2, flavour: 'shadow' },
  gobble: { gold: false, tell: 2.6, range: 3.6, reach: 3.4, gobble: true, dmg: 8, rest: 1.8, chase: 9 },
});
// The drowned road
Object.assign(A, {
  pounce: { gold: true, tell: 0.66, range: 3.8, reach: 2.2, lunge: 7, dmg: 11, rest: 1.2, chase: 5 },
  toll: { gold: false, tell: 2.8, range: 14, toll: true, dmg: 0, rest: 1.6 },
  lob: { gold: true, tell: 0.9, range: 11, lob: true, dmg: 11, rest: 1.6, flavour: 'tide' },
  snap1: { gold: true, tell: 0.8, range: 5.4, reach: 4.2, lunge: 7, dmg: 13, rest: 0, then: 'snap2' },
  snap2: { gold: true, tell: 0.55, range: 12, reach: 4.2, lunge: 7, dmg: 13, rest: 1.3 },
  flop: { gold: false, tell: 1.05, range: 5.6, area: 3.9, ahead: 2.4, dmg: 14, rest: 1.4 },
  spout: { gold: true, tell: 0.9, range: 15, orbs: [-0.6, -0.3, 0, 0.3, 0.6], water: true, dmg: 11, rest: 1.4 },
  surge: { gold: false, tell: 1.0, range: 13, rush: 19, dmg: 14, rest: 1.7 },
});
for (const k in A) A[k].id = k;

const HELD = ['carried', 'thrown'], MAW = new THREE.Vector3();
export const FLIGHT = 0.6; // how long a thrown wisp is in the air
// The halo round a beaten spirit: a thin ring with three lights running round it
const haloGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), halos = {};
const halo = (f) => (halos[f] ??= new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: shared.uTime, uPale: { value: new THREE.Color(FLAVOURS[f].pale) }, uSoul: { value: new THREE.Color(FLAVOURS[f].colour) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uPale, uSoul;
    void main() { float r = length(vUv), a = fract(atan(vUv.y, vUv.x) / 2.0944 + uTime * 0.35), comet = pow(a, 3.0), wide = 0.012 + 0.055 * comet;
      if (abs(r - 0.9) > wide) discard; gl_FragColor = vec4(mix(uSoul, mix(uPale, vec3(1.0), 0.4), comet), 1.0 - (0.25 + 0.65 * comet)); }` }));

export class Spirit {
  constructor(scene, kind, x, z) {
    const k = kind, d = (this.def = KINDS[k]), s = shape(k);
    this.scene = scene; this.name = k;
    this.hp = this.max = d.hp; this.poise = d.poise; this.poiseWait = 0;
    this.body = toon({ soul: true, shade: d.robe[0], lit: d.robe[1], glow: '#ff6a4a', texture: 0.6, fold: 1, alwaysLit: 1 });
    this.bone = toon({ soul: true, shade: d.mask[0], lit: d.mask[1], glow: '#ff8a5a', texture: 0.18, alwaysLit: 1, emit: 0.35 });
    this.ink = toon({ soul: true, shade: d.mark, lit: d.mark, glow: d.mark, texture: 0.1, alwaysLit: 1 });
    this.fire = toon({ soul: true, shade: '#ff7a3a', lit: '#ffd27a', glow: '#ffb04a', texture: 0, alwaysLit: 1, emit: 1 });
    this.paints = [this.body, this.bone, this.ink, this.fire];

    this.root = new THREE.Group(); this.float = new THREE.Group(); this.root.add(this.float);
    const add = (p, g, m) => { const o = new THREE.Mesh(g, m); o.layers.enable(1); p.add(o); return o; };
    add(this.float, s.body, this.body);
    this.face = new THREE.Group(); this.face.position.set(0, 1.33, 0.13); this.float.add(this.face);
    add(this.face, s.mask, this.bone); add(this.face, s.eyes, this.fire); add(this.face, s.marks, this.ink); this.crack = add(this.face, s.crack, this.dark = toon({ soul: true, shade: '#1a0f1c', lit: '#1a0f1c', glow: '#1a0f1c', texture: 0, alwaysLit: 1 })); this.crack.visible = false; this.paints.push(this.dark);
    if (s.horns) add(this.face, s.horns, this.bone);
    this.arms = [-1, 1].map((side) => {
      const a = new THREE.Group(); a.position.set(side * (k === 'brute' ? 0.27 : 0.2), 1.06, 0);
      add(a, s.arm, this.body); add(a, s.claws, this.bone);
      if (k === 'dancer') { // a painted fan in each hand
        const f = add(a, gear.fan, this.bone); f.position.set(0, -0.5, 0.1); f.rotation.set(0.5, 0, 0);
        const e = add(a, gear.fanEdge, this.ink); e.position.copy(f.position); e.rotation.copy(f.rotation);
      }
      this.float.add(a); return a;
    });
    if (k === 'carrier') { // the bell, held out by its loop
      const b = (this.bell = new THREE.Group()); b.position.set(0, 0.98, 0.42); this.brass = toon({ soul: true, shade: '#7a5a2c', lit: '#ffd98a', glow: '#ffb04a', texture: 0.35, alwaysLit: 1 }); add(b, gear.bell, this.brass); this.paints.push(this.brass); this.float.add(b);
    }
    if (k === 'eater') { this.face.position.set(0, 0.6, 0.74); this.face.scale.setScalar(1.75); add(this.float, s.glow, this.fire); this.arms.forEach((a, i) => a.position.set(i ? 0.42 : -0.42, 0.42, 0.3)); }
    if (k === 'warden') { // an open umbrella held out in front
      const u = (this.umbrella = new THREE.Group()); u.position.set(0, 0.85, 0.55); u.rotation.x = 0.12;
      add(u, gear.umbrella, this.paper = toon({ soul: true, shade: '#8f2a35', lit: '#ff7a55', glow: '#ffb04a', texture: 0.35, side: THREE.DoubleSide, alwaysLit: 1 }));
      add(u, gear.umbrellaRim, this.bone); add(u, gear.pole, this.bone);
      this.paints.push(this.paper); this.float.add(u);
    }
    this.root.scale.setScalar(d.size);
    this.position = this.root.position.set(x, footing(x, z), z);
    this.heading = 0; this.vel = V(0, 0, 0); this.push = V(0, 0, 0); this.air = 0; this.vy = 0;
    this.state = 'rise'; this.t = 0; this.seed = Math.random() * 10; this.clock = this.seed; this.orbit = Math.random() < 0.5 ? -1 : 1;
    this.flash = 0; this.raise = 0; this.count = 0; this.gone = false; this.lean = 0; this.turn = 0; this.wait = 0.6 + Math.random() * 1.4; this.burn = 0; this.lights = 0; this.tumble = 0; this.under = 0;
    const f = FLAVOURS[d.flavour], ink = [this.ink, this.dark]; // what it looks like once beaten
    for (const m of this.paints) { const u = m.uniforms; u.uSoul.value.set(ink.includes(m) ? f.deep : m === this.body ? f.colour : f.pale); u.uSoulPale.value.set(ink.includes(m) ? f.colour : m === this.body ? f.pale : '#ffffff'); }
    this.body.uniforms.uHemless.value = 1; this.ghost = 0; this.eyes = this.face.children[1];
    this.ring = new THREE.Mesh(haloGeo, halo(d.flavour)); this.ring.position.y = k === 'eater' ? 0.5 : 0.62; this.ring.visible = false; this.root.add(this.ring);
    this.setDissolve(1); for (const m of this.paints) m.uniforms.uOpens.value = 1; if (lite) this.skin = weld(this.root, [this.umbrella]); scene.add(this.root); // opens up when it stands between the camera and you
  }
  get alive() { return !this.gone && !['die', 'daze', 'pulled'].includes(this.state); }
  get solid() { return this.alive && this.state !== 'dive' && !(this.state === 'approach' && this.under > 0.5) && this.state !== 'thrown' && (this.state !== 'rise' || this.t > 0.5); }
  get guarded() { return !!this.umbrella && !['open', 'stagger', 'strike'].includes(this.state) && this.air <= 0; }
  get busy() { return ['approach', 'windup', 'strike'].includes(this.state); }
  // Eyes close about their own middle, not the mask's
  eyeLine() { const g = this.eyes.geometry; g.computeBoundingBox(); return (g.boundingBox.min.y + g.boundingBox.max.y) / 2; }
  setDissolve(v) { for (const m of this.paints) m.uniforms.uDissolve.value = v; }
  go(state) { this.state = state; this.t = 0; if (state !== 'windup') this.mark = null; }

  // hit: { dmg, poise, dx, dz, force, launch, slam, breaks, light }. Returns what became of it.
  hurt(hit) {
    if (!this.solid) return null;
    const front = Math.sin(this.heading) * -hit.dx + Math.cos(this.heading) * -hit.dz > 0.35;
    let result = 'hit';
    if (this.guarded && front) {
      if (!hit.breaks) { this.push.set(hit.dx, 0, hit.dz).multiplyScalar(1.5); this.flash = 0.35; return 'block'; }
      this.dropUmbrella(hit); this.poise = 0;
    }
    // A move they have seen too often: step aside and answer it at once
    if (hit.read && this.state !== 'open' && this.air <= 0 && !this.def.boss && !this.keepAlive) {
      this.push.set(-hit.dz * this.orbit, 0, hit.dx * this.orbit).multiplyScalar(12); this.go('move'); this.wait = 0; this.riposte = true; return 'dodge';
    }
    // A duellist will not stand still for the same light cuts
    if (this.name === 'dancer' && hit.light && this.state !== 'open' && this.air <= 0 && ++this.lights > 2) {
      this.lights = 0; this.push.set(-hit.dz * this.orbit, 0, hit.dx * this.orbit).multiplyScalar(11); this.go('move'); this.wait = 0; return 'dodge';
    }
    const committed = this.state === 'windup' && hit.light; // light cuts no longer stop a blow once it has begun
    const weight = this.def.weight, open = this.state === 'open' || this.air > 0;
    this.hp -= hit.dmg * (open ? 1.5 : 1) * (this.name === 'eater' && !open && this.swims ? 0.7 : 1); this.flash = this.def.boss ? 0.4 : 1; this.jolt = Math.min(1, 0.45 + hit.force * 0.5) * (weight ? 0.5 : 1); this.joltAt = Math.atan2(hit.dx, hit.dz) - this.heading; if (!(this.firm > 0)) this.poise -= hit.poise; this.poiseWait = 3;
    this.push.set(hit.dx, 0, hit.dz).multiplyScalar(11 * hit.force * (committed ? 0.2 : weight === 0 ? 1 : 0.35 / weight));
    if (this.def.poise && this.poise <= 0 && this.state !== 'open') { this.poise = this.def.poise; this.go('open'); this.openFor = this.def.boss ? 2.8 : 2.2; result = 'break'; }
    else if (!this.def.poise && this.state !== 'rise' && !committed) this.go('stagger');
    if (hit.launch && !this.def.boss && (!this.def.poise || this.state === 'open')) { this.vy = hit.launch * (weight > 0 ? 0.9 : 1); this.air = Math.max(this.air, 0.05); }
    else if (hit.keep && this.air > 0) this.vy = hit.keep;
    if (hit.slam && this.air > 0) { this.vy = -18; this.slammed = true; }
    if (this.keepAlive) this.hp = Math.max(this.hp, 1);
    if (this.hp <= 0 && this.air <= 0) { this.fall(); result = 'down'; }
    return result;
  }
  // Starts an attack at once, without waiting for a turn
  lead(attack) { this.atk = A[attack]; this.cued = true; this.go('approach'); }
  // A wave finds one hiding under the water and throws it out. Returns true if it was
  flush() { if (this.solid || this.under < 0.5) return false; this.under = 0; this.expose(2); this.vy = 4.5; this.air = 0.05; return true; }
  // Left on the mud when the water goes
  strand(time) { this.go('open'); this.openFor = time; this.beached = true; }
  scare(x, z) { this.push.set(x, 0, z).multiplyScalar(6); this.fear = 0.8; this.wait += 0.45; }
  carry(by) { this.by = by; this.go('carried'); }
  hurl(who, atk) { this.from = this.position.clone(); this.high = this.air; this.to = who.position.clone(); this.at = who; this.throw_ = atk; this.air = 0; this.go('thrown'); }
  fall() { this.setDissolve(0); this.way = Math.random() < 0.5 ? -1 : 1; this.go('daze'); }
  expose(time) { if (this.umbrella) this.dropUmbrella({ dx: 0, dz: 0 }); this.go('open'); this.openFor = time; }
  dropUmbrella(hit) {
    const u = this.umbrella; if (!u) return;
    this.umbrella = null; this.scene.attach(u);
    this.debris = { u, t: 0, v: V(hit.dx * 4, 6, hit.dz * 4) };
  }

  // world: { hero, traveller, others, ask(spirit), tell(spirit, attack), strike(spirit, attack), swallowed, landed }
  update(dt, world) {
    this.t += dt; this.clock += dt;
    const d = this.def, p = this.position, t = this.t, fighting = this.busy || this.state === 'rest';
    const prey = (this.prey = fighting && this.prey ? this.prey : world.hero);
    const dx = prey.position.x - p.x, dz = prey.position.z - p.z, dist = Math.hypot(dx, dz) || 1e-4, atk = this.atk;
    let ax = 0, az = 0, raise = 0, face = true, cross = 0;

    if (this.burn > 0 && this.alive) { this.burn -= dt; this.hp -= dt * 1.3; if (this.hp <= 0) { if (this.keepAlive) this.hp = 1; else if (this.air <= 0) { this.fall(); world.downed(this); } } }
    const deep = (this.swims = !!world.deep?.(p.x, p.z)), hides = this.name === 'stalker' && deep; if (deep) this.burn = 0;
    this.firm = Math.max(0, (this.firm ?? 0) - dt);
    if ((this.poiseWait -= dt) < 0 && this.state !== 'open') this.poise = Math.min(d.poise, this.poise + dt * 3);

    switch (this.state) {
      case 'rise': this.setDissolve(clamp(1 - t / 0.7, 0, 1)); if (t > 0.75) { this.setDissolve(0); this.go('move'); } break;
      case 'dive': { // under the water: only bubbles show where
        const off = clamp((dist - 3.2) / 1.5, -1, 1); face = false; ax = ((dx / dist) * off - (dz / dist) * this.orbit * 0.8) * 1.15; az = ((dz / dist) * off + (dx / dist) * this.orbit * 0.8) * 1.15;
        if ((this.bubble = (this.bubble ?? 0) - dt) < 0) { this.bubble = 0.11; world.bubble(this); }
        if (!deep) { this.wait = 0.4; this.go('move'); } else if (t > 1.1 && (this.wait -= dt) < 0 && !this.idle && world.ask(this)) { this.atk = A.pounce; this.go('approach'); }
        break;
      }
      case 'move': { // circle, waiting for a turn
        if (hides && t > 0.5 && !this.idle) { this.wait = 0.5 + Math.random(); world.sank(this); this.go('dive'); break; }
        const seer = this.umbrella && world.others.find((o) => o.name === 'caster' && o.alive && Math.hypot(o.position.x - p.x, o.position.z - p.z) < 14);
        if (seer) { // stands in front of the seer until its umbrella is broken
          const sx = world.hero.position.x - seer.position.x, sz = world.hero.position.z - seer.position.z, l = Math.hypot(sx, sz) || 1, gx = seer.position.x + (sx / l) * 1.7 - p.x, gz = seer.position.z + (sz / l) * 1.7 - p.z, g = Math.hypot(gx, gz);
          if (g > 0.25) { ax = (gx / g) * Math.min(1.3, g); az = (gz / g) * Math.min(1.3, g); }
          if (dist < 3.4 && (this.wait -= dt) < 0 && !this.idle && world.ask(this)) { this.atk = A.shove; this.go('approach'); }
          break;
        }
        const want = d.keep + Math.sin(this.seed * 7) * 0.8, off = clamp((dist - want) / 1.5, -1, 1), side = this.orbit * (0.55 + 0.25 * Math.sin(this.clock * 0.7));
        ax = (dx / dist) * off - (dz / dist) * side; az = (dz / dist) * off + (dx / dist) * side;
        if (Math.random() < dt * 0.15) this.orbit *= -1;
        if ((this.wait -= dt) < 0 && !this.idle && world.ask(this)) { this.atk = A[world.trick(this) ?? d.attacks[this.count++ % d.attacks.length]]; this.go('approach'); }
        break;
      }
      case 'approach':
        if (this.under > 0.5 && (this.bubble -= dt) < 0) { this.bubble = 0.07; world.bubble(this); }
        if (dist > atk.range) { ax = (dx / dist) * 1.7; az = (dz / dist) * 1.7; if (t > (atk.chase ?? 3.5)) { this.wait = 0.5; this.go('move'); } }
        else this.windup(world, prey);
        break;
      case 'windup':
        raise = 1 + 0.3 * clamp((t / atk.tell - 0.6) / 0.4, 0, 1); face = t < atk.tell * 0.75;
        if (t >= atk.tell) {
          if (atk.lunge) this.push.set(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(clamp(dist - 1, 0, 2) * atk.lunge * 0.7);
          const mark = this.mark; this.go('strike'); this.mark = mark; world.strike(this, atk); this.mark = null;
        }
        break;
      case 'strike':
        raise = -0.7; face = false; if (atk.spin) this.turn += dt * 22;
        if (atk.rush && t < 0.62) { p.x += Math.sin(this.heading) * atk.rush * dt; p.z += Math.cos(this.heading) * atk.rush * dt; world.rushing(this, atk); break; }
        if (t > 0.22) { if ((atk.id === 'step2' || atk.id === 'step1') && !this.cued && world.handOver(this)) this.go('rest'); else if (atk.then && dist < 7) { this.atk = A[atk.then]; this.windup(world, prey); } else this.go('rest'); }
        break;
      case 'rest': this.cued = false; ax = -(dx / dist) * 0.35; az = -(dz / dist) * 0.35; if (t > atk.rest) { this.wait = d.pause * (0.6 + Math.random() * 0.8) * (this.def.boss && this.hp < this.max * 0.5 ? 0.3 : 1); this.go('move'); } break;
      case 'stagger': face = false; raise = -0.2; if (t > 0.42 && this.air <= 0) { this.wait = Math.min(this.wait, 0.35); this.go('move'); } break;
      case 'open': face = false; raise = -0.5; cross = 1; if (t > this.openFor && this.air <= 0) { // back on its feet, and hard to break again for a while
        this.lights = 0; this.beached = false; this.wait = 0.25; this.firm = this.def.boss ? 7 : 3; this.go('move'); if (this.def.boss) world.roar(this);
      } break;
      case 'daze': face = false; raise = -0.25; if (!this.def.boss && t > 9 && !this.keepAlive) this.go('die'); break;
      case 'carried': { // held over an ogre's head
        const o = this.by; if (!o.alive || !['approach', 'windup'].includes(o.state) || o.load !== this) { this.vy = 0; this.air = Math.max(this.air, 0.05); if (o.load === this) o.load = null; this.go('stagger'); break; }
        const k = 1 - Math.exp(-12 * dt); p.x += (o.position.x - p.x) * k; p.z += (o.position.z - p.z) * k; this.lift = damp(this.lift ?? 0, 2.2, 9, dt); raise = 1.2; cross = 1; break;
      }
      case 'thrown': {
        const k = clamp(t / FLIGHT, 0, 1); p.x = lerp(this.from.x, this.to.x, k); p.z = lerp(this.from.z, this.to.z, k); this.lift = 2.2 * (1 - k) + Math.sin(k * 3.14) * 1.4; this.tumble += dt * 13; raise = 1.4; face = false;
        if (k >= 1) { this.lift = 0; world.splat(this, this.at, this.throw_); } break;
      }
      case 'pulled': {
        face = false; raise = 1.4;
        const k = clamp(t / this.takes, 0, 1), to = this.eater.position, m = this.eater.mouth(MAW), far = Math.hypot(this.from.x - to.x, this.from.z - to.z) || 1, near = Math.max(0, 1 - 2.6 / far) * (1 - (1 - k) ** 2);
        p.x = lerp(this.from.x, to.x, near); p.z = lerp(this.from.z, to.z, near); // one that lies far off flies closer first
        this.eater.feed(); this.ring.visible = false;
        for (const q of this.paints) { const u = q.uniforms; u.uMaw.value.set(m.x, m.y, m.z, k ** 1.35); u.uOver.value.set(m.x + Math.sin(this.eater.heading) * 1.5, m.y + 1.75, m.z + Math.cos(this.eater.heading) * 1.5); } // in front of the mouth, so it is seen going in
        if (k >= 1) { world.swallowed(this); this.remove(); return; }
        break;
      }
      case 'die': { const k = clamp(t / 0.85, 0, 1); this.setDissolve(lerp(this.faded ?? 0, 1, k * k * (3 - 2 * k))); } face = false; raise = this.ghost > 0 ? 0.2 : 1.3; if (t > 0.86) { this.remove(); return; }
    }

    if (face && this.air <= 0) this.heading += angleTo(this.heading, Math.atan2(dx, dz)) * (1 - Math.exp(-(d.poise ? 5 : 8) * dt));
    if (this.alive) for (const o of world.others) { // keep out of each other's way
      if (o === this || !o.alive || HELD.includes(this.state) || HELD.includes(o.state)) continue;
      const ox = p.x - o.position.x, oz = p.z - o.position.z, gap = Math.hypot(ox, oz) || 1e-4, room = d.radius + o.def.radius + 0.5;
      if (gap < room) { ax += (ox / gap) * (room - gap) * 1.6; az += (oz / gap) * (room - gap) * 1.6; }
    }
    if (this.air > 0 || this.state === 'pulled' || HELD.includes(this.state)) ax = az = 0;
    if (this.lift > 0 && !HELD.includes(this.state)) { this.air += this.lift; this.lift = 0; } // knocked out of its grip: it falls from there
    const pull = this.mire > 0 ? d.speed * (d.boss ? 0.8 : 0.45) : d.speed; this.mire = Math.max(0, (this.mire ?? 0) - dt); this.vel.x = damp(this.vel.x, ax * pull, 7, dt); this.vel.z = damp(this.vel.z, az * pull, 7, dt);
    this.push.multiplyScalar(Math.exp(-7 * dt));
    p.x += (this.vel.x + this.push.x) * dt; p.z += (this.vel.z + this.push.z) * dt;

    // Up in the air. Those out of health hang on until they land, so a juggle is never cut short.
    if (this.air > 0) {
      this.vy -= (this.vy < 0 && this.vy > -10 ? 9 : 14) * dt; this.air += this.vy * dt; this.tumble += dt * (this.slammed ? 20 : 7);
      if (this.air <= 0) {
        this.air = 0; world.landed(this, this.slammed); this.slammed = false; this.vy = 0;
        if (this.hp <= 0 && this.alive) { this.fall(); world.downed(this); } else if (this.state !== 'open' && this.alive) this.go('stagger');
      }
    } else { this.tumble %= 6.283; if (this.tumble > 3.142) this.tumble -= 6.283; this.tumble = damp(this.tumble, 0, 14, dt); }
    if (this.name === 'eater' && this.state === 'move') { const q = world.traveller.position, qx = p.x - q.x, qz = p.z - q.z, qd = Math.hypot(qx, qz) || 1; if (qd < 7.4) { p.x += (qx / qd) * (7.4 - qd) * 3 * dt; p.z += (qz / qd) * (7.4 - qd) * 3 * dt; } } // it keeps to the water round his mound
    this.under = damp(this.under, this.state === 'dive' || (this.state === 'approach' && hides && this.atk?.id === 'pounce') ? 1 : 0, this.state === 'dive' ? 7 : 11, dt); this.draft = damp(this.draft ?? 0, this.name === 'eater' && deep ? 0.5 : 0, 4, dt);
    p.y = footing(p.x, p.z) - this.under * 1.75 * d.size - this.draft + this.air + (this.lift ?? 0);

    // Pose
    this.crack.visible = this.hp < this.max * 0.5; this.fear = Math.max(0, (this.fear ?? 0) - dt);
    const speed = Math.hypot(this.vel.x, this.vel.z), wind = this.state === 'windup', act = this.state === 'strike';
    this.flash = damp(this.flash, 0, 14, dt);
    // Beaten: it hops, turns once, softly, and light climbs it from the feet. Then it sleeps in the air until it is eaten or fades
    const down = this.state === 'daze', slow = this.def.boss ? 2.6 : 1, q = t / slow, end = down && !this.def.boss && !this.keepAlive ? clamp((t - 7) / 2, 0, 1) : 0;
    if (down) this.ghost = Math.max(this.ghost, clamp((q - 0.06) / 0.56, 0, 1)); else if (this.state === 'pulled') this.ghost = Math.min(1, this.ghost + dt * 7);
    if (down) { this.faded = damp(this.faded ?? 0, end * (0.34 + 0.08 * Math.sin(t * 9)), 12, dt); this.setDissolve(this.faded); }
    const twirl = down && q < 0.7 ? (this.way ?? 1) * 6.283 * (1 - (1 - q / 0.7) ** 3) : 0, hop = down ? Math.sin(clamp(q / 0.55, 0, 1) * 3.142) * 0.42 : 0, jelly = down ? Math.sin(q * 21) * Math.exp(-q * 6.5) * 0.26 : 0;
    if (this.ghost > 0) {
      for (const m of this.paints) { m.uniforms.uGhost.value = this.ghost; m.uniforms.uAt.value.set(p.x, p.y, p.z, d.size * (this.name === 'eater' ? 1.3 : 1.9)); }
      this.float.scale.set(1 + jelly * 0.7, 1 - jelly, 1 + jelly * 0.7); this.eyes.scale.y = lerp(1, 0.16, this.ghost); this.eyes.position.y = (this.eyeAt ??= this.eyeLine()) * (1 - this.eyes.scale.y);
      const wake = (this.wake = damp(this.wake ?? 0, this.called ? 1 : 0, 9, dt)), open = clamp((q - 0.4) / 0.35, 0, 1), o = open * (2 - open) * (1 - end * 0.6); this.ring.visible = down && o > 0.02;
      this.ring.scale.setScalar(o * (0.78 + wake * 0.16 + Math.sin(this.clock * 3) * 0.02 * (1 + wake)) * (this.name === 'eater' ? 1.5 : 1)); this.ring.rotation.set(Math.sin(this.clock * 0.9) * 0.16, this.clock * (0.5 + wake * 0.1), Math.cos(this.clock * 0.8) * 0.16);
    }
    this.sink = damp(this.sink ?? 0, this.state === 'daze' ? 1 : 0, 7, dt);
    this.body.uniforms.uFlash.value = this.flash; this.bone.uniforms.uFlash.value = this.flash;
    this.fire.uniforms.uShade.value.set(this.burn > 0 ? '#ff3a1a' : wind && !atk.gold ? '#ff1f38' : '#ff7a3a');
    this.raise = damp(this.raise, raise, raise < 0 ? 17 : 9, dt); this.spread = damp(this.spread ?? 0, atk?.spin && act ? 1.1 : 0, 16, dt); this.jolt = damp(this.jolt ?? 0, 0, 8, dt); this.cross = damp(this.cross ?? 0, cross, 9, dt);
    this.lean = damp(this.lean, clamp(speed * 0.06, 0, 0.25) + (act ? 0.5 : this.fear > 0 ? -0.5 : wind ? -0.28 : this.state === 'stagger' ? -0.45 : this.state === 'open' ? -0.3 + Math.sin(t * 9) * 0.08 : 0), 11, dt);
    if (!act) { this.turn %= 6.283; if (this.turn > 3.142) this.turn -= 6.283; this.turn = damp(this.turn, 0, 10, dt); }
    this.root.rotation.y = this.heading + this.turn + twirl;
    this.float.position.y = 0.1 + Math.sin(this.clock * 2.6) * 0.05 + (this.state === 'die' ? t * t * 1.3 : 0) + hop - (this.state === 'rise' ? Math.max(0, 0.7 - t) : 0) + (this.ghost > 0 ? this.sink * (0.06 + 0.06 * Math.sin(this.clock * 1.9)) : 0);
    const jx = Math.cos(this.joltAt ?? 0) * this.jolt * 0.55, jz = -Math.sin(this.joltAt ?? 0) * this.jolt * 0.55; // rocked back by the blow
    this.float.rotation.set(jx + this.lean + this.sink * (0.24 + 0.05 * Math.sin(this.clock * 1.1)) - this.tumble * 0.9, Math.sin(this.clock * 1.3) * 0.08, Math.sin(this.clock * 1.9) * 0.06 + (this.fear > 0 ? Math.sin(this.clock * 38) * 0.07 : 0) + this.cross * Math.sin(t * 6) * 0.16 + jz);
    if (this.name === 'eater') { const lie = this.state === 'open' || this.state === 'daze' ? 1 : 0; this.roll = damp(this.roll ?? 0, lie, 6, dt); this.float.rotation.y += Math.sin(this.clock * (speed > 1 ? 5 : 2.4)) * 0.13; this.float.rotation.z += this.roll * (0.95 + Math.sin(t * 9) * 0.12 * lie); this.float.position.y += this.roll * 0.12 - 0.1; }
    this.face.rotation.set(-this.lean * 0.7, 0, Math.sin(this.clock * 1.1 + this.seed) * 0.16 + this.cross * 0.4);
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1, dance = this.name === 'dancer' ? 0.55 : 0;
      a.rotation.set(-0.35 - this.raise * 1.7 + Math.sin(this.clock * 2 + i) * 0.1 - speed * 0.05, 0, s * (0.28 + dance + Math.max(0, this.raise) * 0.35 + this.spread));
    });
    if (this.bell) { const ring = wind && atk.toll; this.bell.rotation.x = damp(this.bell.rotation.x, ring ? Math.sin(t * 8) * 0.75 : Math.sin(this.clock * 1.7) * 0.12, 14, dt); this.bell.position.y = damp(this.bell.position.y, ring ? 1.75 : 0.98, 8, dt); this.brass.uniforms.uEmit.value = ring ? 0.35 + 0.3 * Math.sin(t * 16) : 0; }
    if (this.umbrella) { this.umbrella.position.z = damp(this.umbrella.position.z, wind ? 0.2 : act ? 1.0 : 0.55, 16, dt); this.umbrella.rotation.z += dt * (wind ? 7 : 0.8); }
    if (this.debris) this.shed(dt);
  }
  shed(dt) {
    const b = this.debris; b.t += dt; b.v.y -= 9 * dt; b.u.position.addScaledVector(b.v, dt); b.u.rotation.x += dt * 9; b.u.rotation.y += dt * 5;
    if (b.t > 1.3) { this.scene.remove(b.u); this.debris = null; }
  }
  windup(world, prey) {
    this.prey = prey; this.go('windup');
    const a = this.atk;
    if (a.gobble) this.mark = { x: prey.position.x, z: prey.position.z, r: 2.6 };
    if (a.area) { const h = Math.atan2(prey.position.x - this.position.x, prey.position.z - this.position.z); this.mark = { x: this.position.x + Math.sin(h) * a.ahead, z: this.position.z + Math.cos(h) * a.ahead, r: a.area }; }
    world.tell(this, a);
  }
  // Drawn into a mouth. Everything that is not yet spirit turns at once
  pull(eater) {
    this.lift = 0; this.eater = eater; this.from = this.position.clone(); this.air = 0; this.setDissolve(0); this.go('pulled'); this.takes = this.def.boss ? 1.4 : 0.66;
    this.root.traverse((o) => { o.layers.disable(1); o.frustumCulled = false; });
  }
  remove() {
    if (this.gone) return;
    this.gone = true; this.mark = null; this.scene.remove(this.root); if (this.debris) this.scene.remove(this.debris.u);
    this.paints.forEach((m) => m.dispose()); this.skin?.forEach((m) => m.dispose());
  }
}

/* ----------------------------------------------------------------- orbs */

const orbGeo = new THREE.IcosahedronGeometry(0.2, 3);
export class Orb {
  constructor(scene, from, aim, damage, water = false) {
    this.water = water; this.wet = 0; this.scene = scene; this.damage = damage; this.friendly = false; this.life = 5; this.gone = false;
    this.paint = water ? toon({ shade: '#2f86c4', lit: '#c4f2ff', glow: '#e8fbff', texture: 0.4, alwaysLit: 1, emit: 0.7 }) : toon({ shade: '#ff6a3a', lit: '#ffe08a', glow: '#fff0b0', texture: 0.5, alwaysLit: 1, emit: 1 });
    this.mesh = new THREE.Mesh(orbGeo, this.paint);
    this.position = this.mesh.position.copy(from);
    this.vel = V(aim.x - from.x, 0, aim.z - from.z).normalize().multiplyScalar(7.5);
    scene.add(this.mesh);
  }
  turn(dx, dz) { // struck back
    this.friendly = true; this.life = 3;
    this.vel.set(dx, 0, dz).multiplyScalar(17);
    this.paint.uniforms.uShade.value.set('#4fd0c0'); this.paint.uniforms.uLit.value.set('#e8fff0');
  }
  update(dt) {
    this.life -= dt;
    this.position.addScaledVector(this.vel, dt);
    this.position.y = damp(this.position.y, terrainHeight(this.position.x, this.position.z) + 1.0, 4, dt);
    this.mesh.rotation.x += dt * 5; this.mesh.rotation.y += dt * 7;
    this.mesh.scale.setScalar(1 + 0.16 * Math.sin(this.life * 22));
    if (this.life <= 0) this.remove();
  }
  remove() { if (this.gone) return; this.gone = true; this.scene.remove(this.mesh); this.paint.dispose(); }
}

/* --------------------------------------------------------------- bursts */

export class Bursts {
  constructor(scene) {
    const N = (this.N = 360), g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); // position, size
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); // colour, turn
    g.setAttribute('iA', this.a); g.setAttribute('iB', this.b);
    g.instanceCount = N;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 iA, iB; varying vec2 vUv; varying vec3 vC;
        void main() { vUv = position.xy; vC = iB.rgb; float c = cos(iB.w), s = sin(iB.w);
          vec4 v = viewMatrix * vec4(iA.xyz, 1.0); v.xy += mat2(c, s, -s, c) * (position.xy * vec2(1.0, 0.55)) * iA.w; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vC;
        void main() { if (length(vUv) + 0.25 * sin(atan(vUv.y, vUv.x) * 3.0) > 0.8) discard; gl_FragColor = vec4(vC, 0.45); }`,
    }));
    m.frustumCulled = false;
    scene.add((this.mesh = m));
    this.bits = Array.from({ length: N }, () => ({ life: 0, max: 1, size: 0, p: V(0, -99, 0), v: V(0, 0, 0), c: new THREE.Color(), r: 0, g: 0 }));
    this.next = 0;
  }
  spray(at, colours, count, { speed = 4, up = 2, size = 0.09, life = 0.7, gravity = 5, dx = 0, dz = 0, spread = 0.2 } = {}) {
    for (let i = 0; i < count; i++) {
      const b = this.bits[(this.next = (this.next + 1) % this.N)], a = Math.random() * 6.28, s = speed * (0.3 + Math.random() * 0.7);
      b.max = b.life = life * (0.6 + Math.random() * 0.7); b.size = size * (0.5 + Math.random()); b.g = gravity; b.r = a;
      b.p.set(at.x + (Math.random() - 0.5) * spread * 2, at.y + (Math.random() - 0.5) * spread * 2, at.z + (Math.random() - 0.5) * spread * 2);
      b.v.set(Math.cos(a) * s + dx, up * (0.4 + Math.random()), Math.sin(a) * s + dz);
      b.c.set(colours[i % colours.length]);
    }
  }
  update(dt) {
    this.bits.forEach((b, i) => {
      if (b.life > 0) { b.life -= dt; b.v.y -= b.g * dt; b.v.multiplyScalar(Math.exp(-2.2 * dt)); b.p.addScaledVector(b.v, dt); b.r += dt * 4; }
      const k = clamp(b.life / b.max, 0, 1);
      this.a.setXYZW(i, b.p.x, b.p.y, b.p.z, b.life > 0 ? b.size * lerp(0.2, 1, Math.min(1, k * 2)) : 0);
      this.b.setXYZW(i, b.c.r, b.c.g, b.c.b, b.r);
    });
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
