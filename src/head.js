// Heads: sculpted skull, drawn face with four expressions, and hair built from locks.
import * as THREE from 'three';
import { few, lite } from './touch.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from './paint.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SIZE = V(0.142, 0.17, 0.148);
export const FACE = { OPEN: 0, SHUT: 1, FOCUS: 2, HAPPY: 3, SHOUT: 4 };

/* ----------------------------------------------------------------- face */

// The irises are drawn by the shader so the eyes can look around; `eyes` marks where they may show.
function paintFace({ skin, ink, blush, lip, brow = 1, freckles, old }) {
  const S = 512, make = () => { const c = document.createElement('canvas'); c.width = S * 5; c.height = S; return c; };
  const cv = make(), ev = make(), g = cv.getContext('2d'), m = ev.getContext('2d');
  m.fillRect(0, 0, S * 5, S);
  for (let f = 0; f < 5; f++) {
    for (const c of [g, m]) { c.save(); c.translate(f * S, 0); c.beginPath(); c.rect(0, 0, S, S); c.clip(); c.lineCap = c.lineJoin = 'round'; }
    g.fillStyle = skin; g.fillRect(0, 0, S, S);
    const glow = (x, y, r, col) => { const b = g.createRadialGradient(x, y, 2, x, y, r); b.addColorStop(0, col); b.addColorStop(1, `${col.slice(0, 7)}00`); g.fillStyle = b; g.fillRect(x - r, y - r, r * 2, r * 2); };
    glow(256, 322, 62, blush); // warm nose
    for (const s of [-1, 1]) {
      const x = 256 + s * 98, y = 262, P = (dx, dy) => [x + s * dx, y + dy]; // dx points outwards
      glow(256 + s * 126, 336, 80, blush);
      glow(x, y - 10, 74, old ? '#5a2c3a66' : '#8a3a4a44'); // soft socket
      const almond = (c) => { c.beginPath(); c.moveTo(...P(-45, 14)); c.bezierCurveTo(...P(-34, -42), ...P(28, -50), ...P(50, -8)); c.bezierCurveTo(...P(40, 34), ...P(-18, 42), ...P(-45, 14)); };
      const lid = f === FACE.FOCUS ? -14 : -60; // focused eyes narrow
      if (f !== FACE.SHUT && f !== FACE.HAPPY) {
        for (const c of [g, m]) {
          c.save(); almond(c); c.clip();
          c.beginPath(); c.rect(x - 70, y + lid, 140, 120); c.clip();
          c.fillStyle = c === g ? '#fff1da' : '#fff'; c.fillRect(x - 70, y - 70, 140, 140);
          c.restore();
          c.strokeStyle = c === g ? ink : '#000';
          c.lineWidth = 12;
          c.beginPath(); c.moveTo(...P(-46, 14 + (f === 2 ? 0 : 0)));
          if (f === FACE.FOCUS) c.bezierCurveTo(...P(-30, -10), ...P(20, -22), ...P(54, -14));
          else c.bezierCurveTo(...P(-34, -42), ...P(28, -52), ...P(52, -10));
          c.lineTo(...P(66, f === FACE.FOCUS ? -26 : -24)); c.stroke();
        }
        g.globalAlpha = 0.55; g.lineWidth = 5; g.strokeStyle = ink;
        g.beginPath(); g.moveTo(...P(-14, 37)); g.quadraticCurveTo(...P(20, 36), ...P(42, 14)); g.stroke();
        if (f === FACE.OPEN) { g.globalAlpha = 0.4; g.beginPath(); g.moveTo(...P(-26, -44)); g.quadraticCurveTo(...P(14, -64), ...P(48, -34)); g.stroke(); }
        g.globalAlpha = 1;
      } else {
        const up = f === FACE.HAPPY ? -30 : 26;
        g.strokeStyle = ink; g.lineWidth = 12;
        g.beginPath(); g.moveTo(...P(-42, 10)); g.quadraticCurveTo(...P(4, up), ...P(50, 4)); g.lineTo(...P(63, -4)); g.stroke();
      }
      // Brows: one confident tapered stroke, tilted by mood
      const tilt = { 0: 4 * brow, 1: 0, 2: 26, 3: -12, 4: -20 }[f], lift = { 0: 0, 1: 4, 2: 12, 3: -14, 4: -14 }[f];
      g.fillStyle = old ? '#d9d0cc' : ink;
      const th = old ? 26 : 20;
      g.beginPath(); g.moveTo(...P(-50, -72 + tilt + lift));
      g.quadraticCurveTo(...P(8, -108 + lift), ...P(68, -70 + lift - tilt * 0.4));
      g.quadraticCurveTo(...P(8, -108 + th + lift), ...P(-46, -72 + th + tilt + lift)); g.fill();
      if (freckles) {
        g.fillStyle = freckles;
        for (const [a, b, r] of [[-26, 58, 4], [-8, 70, 5], [12, 60, 4], [30, 72, 4.5], [2, 86, 3.5], [44, 58, 3.5], [-34, 78, 3]]) { g.beginPath(); g.arc(...P(a, b), r, 0, 7); g.fill(); }
      }
      if (old) {
        g.strokeStyle = ink; g.globalAlpha = 0.35; g.lineWidth = 5;
        for (const k of [0, 14, 28]) { g.beginPath(); g.moveTo(...P(64, 6 + k)); g.lineTo(...P(88, -4 + k * 1.5)); g.stroke(); }
        g.beginPath(); g.moveTo(...P(-36, 50)); g.quadraticCurveTo(...P(4, 66), ...P(42, 42)); g.stroke();
        g.globalAlpha = 1;
      }
    }
    // Nostril hint and mouth
    g.strokeStyle = ink; g.globalAlpha = 0.5; g.lineWidth = 6;
    g.beginPath(); g.moveTo(240, 344); g.quadraticCurveTo(256, 352, 272, 344); g.stroke(); g.globalAlpha = 1;
    g.lineWidth = 9;
    if (f === FACE.SHOUT) {
      g.fillStyle = '#4a1822'; g.beginPath(); g.ellipse(256, 412, 44, 46, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#d8605a'; g.beginPath(); g.ellipse(256, 440, 27, 15, 0, 0, 7); g.fill();
    } else if (f === FACE.HAPPY) {
      g.fillStyle = '#5a1f28'; g.beginPath(); g.moveTo(204, 388); g.quadraticCurveTo(256, 402, 308, 388); g.quadraticCurveTo(256, 456, 204, 388); g.fill(); g.stroke();
      g.fillStyle = '#fff1da'; g.beginPath(); g.moveTo(216, 393); g.quadraticCurveTo(256, 404, 296, 393); g.lineTo(290, 403); g.quadraticCurveTo(256, 412, 222, 403); g.fill();
    } else if (f === FACE.FOCUS) {
      g.beginPath(); g.moveTo(222, 396); g.quadraticCurveTo(256, 388, 290, 396); g.stroke();
    } else {
      g.fillStyle = lip; g.beginPath(); g.ellipse(257, 402, 32, 10, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(212, 390); g.quadraticCurveTo(254, 406, 302, 386); g.stroke();
    }
    g.restore(); m.restore();
  }
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
  return { face: tex(cv), eyes: tex(ev) };
}

/* ---------------------------------------------------------------- skull */

function skull(old) {
  const g = new THREE.SphereGeometry(1, few(72), few(56)), p = g.attributes.position;
  const bump = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ox = x, oy = y, jaw = Math.max(-y, 0);
    x *= 1 - (old ? 0.3 : 0.38) * jaw ** 1.7;                     // narrow, pointed chin
    x *= 1 + 0.05 * Math.exp(-(((y + 0.25) / 0.22) ** 2));       // cheekbones
    if (z > 0) {
      z *= 0.93 + 0.1 * jaw;
      z -= 0.055 * (bump(ox, oy, -0.38, 0.0, 0.24, 0.2) + bump(ox, oy, 0.38, 0.0, 0.24, 0.2)); // eye sockets
      z += (old ? 0.3 : 0.2) * bump(ox, oy, 0, -0.24, old ? 0.12 : 0.1, 0.13);                  // nose tip
      z += (old ? 0.13 : 0.07) * bump(ox, oy, 0, -0.05, 0.08, 0.2);                            // bridge
      z += 0.05 * bump(ox, oy, 0, -0.86, 0.25, 0.16);                                          // chin
    } else z *= 1 - 0.28 * jaw;
    p.setXYZ(i, x * SIZE.x, y * SIZE.y, z * SIZE.z);
  }
  g.computeVertexNormals();
  return g;
}

/* ----------------------------------------------------------------- hair */

// A lock: a flattened tube that swells and then tapers to a point. `centre` is what it lies around.
export function tuft(points, width, flat = 0.45, centre = V(0, 0, 0), rings = few(12)) {
  const c = new THREE.CatmullRomCurve3(points), pos = [], idx = [], N = lite ? 5 : 7;
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, q = c.getPoint(t), tan = c.getTangent(t);
    const out = q.clone().sub(centre).normalize(), side = tan.clone().cross(out).normalize();
    out.crossVectors(side, tan).normalize();
    const r = width * (t < 0.35 ? 0.6 + 0.4 * (t / 0.35) : Math.max(0, Math.cos(((t - 0.35) / 0.65) * Math.PI / 2)) ** 0.8);
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2, cs = Math.cos(a) * r, sn = Math.sin(a) * r * flat;
      pos.push(q.x + side.x * cs + out.x * sn, q.y + side.y * cs + out.y * sn, q.z + side.z * cs + out.z * sn);
      if (i < rings) { const n = i * N, j = (k + 1) % N; idx.push(n + k, n + N + k, n + j, n + j, n + N + k, n + N + j); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Point over the scalp: `a` around the crown (0 = forehead), `d` down from the crown.
function scalp(a, d, r) {
  const x = Math.sin(a) * Math.sin(d), y = Math.cos(d), z = Math.cos(a) * Math.sin(d), t = -0.38;
  return V(x * r * SIZE.x, (y * Math.cos(t) - z * Math.sin(t)) * r * SIZE.y, (y * Math.sin(t) + z * Math.cos(t)) * r * SIZE.z);
}

function hairMass(old) {
  let seed = old ? 9 : 3;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const parts = [];
  const lock = (a, reach, swirl, width, lift, flick) => {
    const pts = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      pts.push(scalp(a + swirl * t * t, 0.12 + t * reach, 1.05 + lift * Math.sin(t * Math.PI * 0.8) + flick * t ** 3));
    }
    parts.push(tuft(pts, width, 0.42));
  };
  const reachAt = (a) => { const f = Math.cos(a); return f > 0.55 ? (old ? 1.12 : 1.4 - 0.22 * Math.max(0, Math.cos((a + 0.35) * 4))) : f > -0.2 ? 1.8 : 1.78; };
  for (let i = 0; i < 26; i++) { // under layer hugs the head
    const a = (i / 26) * Math.PI * 2;
    lock(a, reachAt(a) + (rnd() - 0.5) * 0.24, 0.16, 0.036, 0.07, 0.03);
  }
  if (!old) {
    for (const [a, r, w] of [[-0.42, 1.4, 0.04], [-0.16, 1.45, 0.044], [0.12, 1.36, 0.042], [0.36, 1.44, 0.036]]) lock(a, r, 0.2, w, 0.1, 0.05); // fringe
    for (let i = 0; i < 19; i++) { // loose upper layer, swept to one side
      const a = (i / 19) * Math.PI * 2 + 0.1;
      lock(a, reachAt(a) * (0.82 + rnd() * 0.24), 0.32 + rnd() * 0.2, 0.034 + rnd() * 0.012, 0.15 + rnd() * 0.07, 0.1 + rnd() * 0.14);
    }
    // Two long strands framing the face
    lock(1.02, 2.05, 0.1, 0.022, 0.16, 0.2);
    lock(-1.0, 1.95, -0.1, 0.02, 0.16, 0.2);
  }
  for (let i = 0; i < (old ? 8 : 22); i++) lock(rnd() * 6.28, 1.1 + rnd() * 0.7, (rnd() - 0.4) * 0.9, 0.0028, 0.2 + rnd() * 0.12, 0.3 * rnd()); // flyaways catch the sun
  return mergeGeometries(parts);
}

function ponytail() {
  const parts = [], c = V(0, 0.3, -0.2);
  for (const [dx, len, w, lift] of [[0, 0.42, 0.046, 0.1], [0.05, 0.36, 0.034, 0.07], [-0.05, 0.38, 0.034, 0.08], [0.02, 0.3, 0.034, 0.15], [-0.03, 0.28, 0.026, 0.02], [0.09, 0.27, 0.012, 0.11], [-0.09, 0.3, 0.012, 0.13]])
    parts.push(tuft([V(0, 0, 0), V(dx * 0.4, 0.05 + lift * 0.6, -0.07), V(dx, lift * 0.7, -0.17), V(dx * 1.2, -len * 0.35 + lift * 0.5, -0.24), V(dx * 1.5, -len * 0.8, -0.25 - lift * 0.3)], w, 0.6, c, 14));
  return mergeGeometries(parts);
}

function beard() {
  const parts = [], c = V(0, -0.05, 0);
  for (let i = 0; i < 11; i++) {
    const k = i / 10 - 0.5, x = k * 0.17, front = 0.105 - Math.abs(k) * 0.09, len = 0.22 - Math.abs(k) * 0.2;
    parts.push(tuft([V(x, -0.095 + Math.abs(k) * 0.07, front), V(x * 1.05, -0.15, front + 0.035), V(x * 0.75, -0.14 - len * 0.6, front + 0.04), V(x * 0.3 + 0.012 * Math.sin(i * 2), -0.14 - len, front + 0.03)], 0.026, 0.7, c));
  }
  for (const s of [-1, 1]) { // moustache and heavy brows
    parts.push(tuft([V(s * 0.004, -0.062, 0.158), V(s * 0.035, -0.066, 0.156), V(s * 0.068, -0.092, 0.132), V(s * 0.078, -0.145, 0.118)], 0.017, 0.7, c));
    parts.push(tuft([V(s * 0.02, 0.05, 0.142), V(s * 0.055, 0.066, 0.136), V(s * 0.092, 0.052, 0.112), V(s * 0.115, 0.022, 0.1)], 0.012, 0.8, c));
  }
  return mergeGeometries(parts);
}

/* ------------------------------------------------------------- assembly */

export function buildHead(head, look, { skin, hair, tie }) {
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const old = !!look.face.old, art = paintFace(look.face);
  const face = toon({ shade: look.skin[0], lit: look.skin[1], glow: '#f0683c', texture: 0.1, face: { ...art, size: SIZE, iris: look.face.iris, ink: look.face.ink } });
  add(head, skull(old), face);
  for (const s of [-1, 1]) {
    const ear = add(head, new THREE.SphereGeometry(1, 14, 12), skin, s * 0.143, -0.012, -0.012);
    ear.scale.set(0.017, 0.043, 0.03); ear.rotation.set(0.15, s * 0.55, 0);
  }
  const cap = add(head, new THREE.SphereGeometry(1, few(28), few(16), 0, 6.2832, 0, old ? 1.05 : 1.12), hair);
  cap.scale.copy(SIZE).multiplyScalar(1.035); cap.rotation.x = -0.38;
  add(head, hairMass(old), hair);
  const parts = { face, knot: null, beard: null };
  if (old) {
    parts.beard = add(head, beard(), hair);
    const straw = toon({ shade: '#8f6d3d', lit: '#ffeeb0', texture: 0.8, side: THREE.DoubleSide, weave: 1 });
    const c = new THREE.SplineCurve([[0.001, 0.33], [0.05, 0.3], [0.17, 0.185], [0.32, 0.1], [0.44, 0.045]].map(([r, y]) => new THREE.Vector2(r, y)));
    const hat = add(head, new THREE.LatheGeometry(c.getPoints(few(24)), few(48)), straw, 0, -0.005, 0);
    hat.rotation.x = -0.1;
    add(hat, new THREE.TorusGeometry(0.44, 0.007, few(6), few(48)).rotateX(Math.PI / 2), tie, 0, 0.045, 0);
  } else {
    const knot = parts.knot = new THREE.Group();
    knot.position.set(0, 0.118, -0.128);
    head.add(knot);
    const band = add(knot, new THREE.TorusGeometry(0.026, 0.013, few(8), few(16)), tie, 0, 0.018, -0.02);
    band.rotation.x = 0.5;
    add(knot, ponytail(), hair);
  }
  return parts;
}
