// Trees and bushes built from painted leaf dabs, flowers, landmarks, birds and wind.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glsl, shared, toon, groundHeight as terrainHeight, pathX, sunDir, NEAR_TILE, STANDS } from './paint.js';
import { seeded } from './rand.js';
import { makeDrowned, tidy } from './terraces.js';
import { flock } from './fuse.js';
import { lite } from './touch.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};

/* -------------------------------------------------------------- foliage */

// dark, middle, light, glow
const LEAVES = {
  pine: ['#0f4a48', '#1f7a5c', '#b9e44e', '#eefc8a'],
  broad: ['#17553c', '#3a9147', '#cdf055', '#f8ff9c'],
  maple: ['#7a1f33', '#c93a30', '#ff9a4a', '#ffe08a'],
};
// The same trees in wet evening light, and the maples in pink blossom
const DUSK = [['#10404c', '#216a66', '#9ac46a', '#ffe59a'], ['#14444a', '#2f7d66', '#b4cf5e', '#ffe9a4'], ['#5a2150', '#b4477e', '#ffa3b4', '#ffe4cc']];

function foliageMesh(dabs, wet) {
  const n = dabs.length, geo = quad();
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), rnd = new Float32Array(n * 4), kind = new Float32Array(n);
  dabs.forEach((d, i) => { pos.set(d.p, i * 3); nrm.set(d.n, i * 3); rnd.set(d.r, i * 4); kind[i] = d.k; });
  geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
  geo.setAttribute('iNrm', new THREE.InstancedBufferAttribute(nrm, 3));
  geo.setAttribute('iRnd', new THREE.InstancedBufferAttribute(rnd, 4)); // turn, tone, size, depth in crown
  geo.setAttribute('iKind', new THREE.InstancedBufferAttribute(kind, 1));
  geo.instanceCount = n;
  const cols = (wet ? DUSK : Object.values(LEAVES)).flat().map((c) => new THREE.Color(c));
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { ...shared, uCols: { value: cols } }, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 iPos, iNrm; attribute vec4 iRnd; attribute float iKind;
      uniform vec3 uCols[12];
      varying vec2 vUv; varying vec3 vCol; varying float vSeed;
      ${glsl}
      void main() {
        float gust = noise(iPos.xz * 0.13 - vec2(uTime * 0.75, uTime * 0.3));
        vec3 p = iPos;
        p.xz += vec2(0.55, 0.22) * (gust - 0.3) * 0.16 * clamp(iPos.y * 0.3, 0.2, 1.4);
        p.y += sin(uTime * 2.2 + iRnd.x * 9.0 + iPos.x) * 0.012;
        float a = iRnd.x * 6.2831 + sin(uTime * 1.7 + iRnd.y * 20.0) * 0.12 * (0.4 + gust);
        vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
        vec4 v = viewMatrix * vec4(p, 1.0);
        v.xy += q * iRnd.z * (1.0 - inTheWay(p, 2.5)) * smoothstep(1.5, 3.5, length(p - cameraPosition));
        v.z += iRnd.z * 0.4 * (iRnd.y - 0.5);
        gl_Position = projectionMatrix * v;
        vUv = position.xy; vSeed = iRnd.y;

        // Whole dabs take one tone each, which is what makes it read as brushwork.
        float ndl = dot(iNrm, uSun) + (iRnd.y - 0.5) * 0.5;
        float depth = iRnd.w;
        int k = int(iKind + 0.5) * 4;
        vec3 c = mix(uCols[k], uCols[k + 1], smoothstep(-0.35, 0.25, iNrm.y * 0.7 + (iRnd.y - 0.5) * 0.7) * depth);
        c = mix(c, uCols[k + 2], smoothstep(0.22, 0.34, ndl) * step(0.45, depth));
        c = mix(c, uCols[k + 3], smoothstep(0.78, 0.92, ndl) * 0.75);
        // Sun coming through the leaves when you look towards it
        vec3 view = normalize(p - cameraPosition);
        c = mix(c, uCols[k + 2], pow(max(dot(view, uSun), 0.0), 3.0) * 0.6 * depth);
        float dist = length(p - cameraPosition);
        vCol = mix(c, uLand > 0.5 ? vec3(0.66, 0.60, 0.74) : vec3(0.62, 0.86, 0.74), smoothstep(25.0, 140.0, dist) * 0.6);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vCol; varying float vSeed;
      float leaf(vec2 p, vec2 c, float a) {
        p -= c; p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
        return length(p * vec2(1.0, 2.5)) - 0.52;
      }
      void main() {
        float s = vSeed * 6.28;
        float d = min(min(leaf(vUv, vec2(-0.35, 0.18), 0.5 + s), leaf(vUv, vec2(0.32, 0.3), -0.7 + s)),
                      min(leaf(vUv, vec2(0.05, -0.38), 1.5 + s), leaf(vUv, vec2(0.0), 2.4 + s)));
        if (d > 0.0) discard;
        gl_FragColor = vec4(vCol * (0.94 + 0.12 * step(0.0, vUv.y - vUv.x * 0.4)), 1.0);
      }
    `,
  }));
  if (lite) { // so that trees out of view cost nothing
    const box = new THREE.Box3(), v = new THREE.Vector3(); for (const d of dabs) box.expandByPoint(v.set(...d.p)); geo.boundingSphere = box.expandByScalar(1.2).getBoundingSphere(new THREE.Sphere());
  } else m.frustumCulled = false;
  return m;
}
// Fewer, bigger dabs, fewest on trees nobody comes near; and the wood parted into stretches along the road
const REACH = 26, plot = (z) => Math.round(z / 40);
function thinned(dabs) {
  const plots = new Map(); dabs.forEach((d, i) => { const far = Math.abs(d.p[0] - pathX(d.p[2])) > REACH; if (i % 9 >= (far ? 3 : 5)) return; const k = plot(d.p[2]); if (!plots.has(k)) plots.set(k, []); plots.get(k).push({ ...d, r: [d.r[0], d.r[1], d.r[2] * (far ? 1.62 : 1.28), d.r[3]] }); });
  return [...plots.values()];
}

function limb(points, r0, r1) {
  const c = new THREE.CatmullRomCurve3(points), seg = lite ? 6 : 14, round = lite ? 5 : 9, g = new THREE.TubeGeometry(c, seg, 1, round), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (round + 1)) / seg, q = c.getPointAt(t), r = THREE.MathUtils.lerp(r0, r1, t) * (1 + 0.8 * Math.exp(-t * 14) * (r0 > 0.12 ? 1 : 0));
    p.setXYZ(i, q.x + (p.getX(i) - q.x) * r, q.y + (p.getY(i) - q.y) * r, q.z + (p.getZ(i) - q.z) * r);
  }
  g.computeVertexNormals();
  return g;
}

function plant(kindName, x, z, s, rand, out) {
  const kind = Object.keys(LEAVES).indexOf(kindName), base = V(x, terrainHeight(x, z), z), turn = rand() * 6.28;
  const pads = [];
  if (kindName === 'pine') { // leaning trunk with flat clouds of needles
    pads.push([0.5, 5.1, 0, 1.35, 0.55], [-0.95, 4.25, 0.3, 1.15, 0.45], [1.6, 4.0, -0.4, 1.05, 0.42], [-0.3, 3.35, -0.95, 0.9, 0.36], [0.9, 3.05, 1.0, 0.85, 0.34]);
  } else {
    pads.push([0, 4.4, 0, 1.25, 0.95]);
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + rand() * 0.5; pads.push([Math.cos(a) * 1.25, 3.55 + rand() * 0.9, Math.sin(a) * 1.25, 0.85 + rand() * 0.3, 0.62 + rand() * 0.2]); }
  }
  const place = (px, py, pz) => V(px * Math.cos(turn) - pz * Math.sin(turn), py, px * Math.sin(turn) + pz * Math.cos(turn)).multiplyScalar(s);
  const fork = kindName === 'pine' ? [0.35, 2.7, 0.05] : [0.05, 2.3, 0];
  const tubes = [limb([place(0, -0.3, 0), place(-0.2, 0.9, 0.05), place(0.1, 1.8, -0.05), place(...fork)], 0.21 * s, 0.13 * s)];
  for (const [px, py, pz, r, h] of pads) {
    tubes.push(limb([place(...fork), place(px * 0.45 + fork[0] * 0.5, fork[1] + (py - fork[1]) * 0.55, pz * 0.5), place(px, py, pz)], 0.1 * s, 0.03 * s));
    const n = Math.round(150 * r);
    for (let i = 0; i < n; i++) {
      const u = rand() * 2 - 1, a = rand() * 6.28, q = Math.sqrt(1 - u * u), nrm = V(Math.cos(a) * q, u, Math.sin(a) * q);
      const k = 0.62 + 0.42 * Math.sqrt(rand()), lump = 1 + 0.16 * Math.sin(a * 3 + px * 5) * q;
      const p = place(px, py, pz).add(base).add(V(nrm.x * r * k * lump * s, nrm.y * h * k * s * (nrm.y < 0 ? 0.6 : 1), nrm.z * r * k * lump * s));
      nrm.y = nrm.y * 1.2 + 0.12;
      nrm.normalize();
      out.dabs.push({ p: p.toArray(), n: nrm.toArray(), r: [rand(), rand(), (0.2 + rand() * 0.14) * s, THREE.MathUtils.smoothstep(k, 0.62, 0.92)], k: kind });
    }
  }
  for (const t of tubes) t.translate(base.x, base.y, base.z);
  out.wood.push(...tubes);
  out.blockers.push({ x, z, r: 0.38 * s });
  // Crown shadow, thrown from where the crown actually is
  const lay = 1 / sunDir.y, top = 3.7 * s * lay;
  out.casters.push(new THREE.Vector4(x - sunDir.x * top * 0.82, z - sunDir.z * top * 0.82, top * 0.32, 1.45 * s));
}

function bush(kindName, x, z, s, rand, out) {
  const kind = Object.keys(LEAVES).indexOf(kindName), y = terrainHeight(x, z);
  for (let i = 0; i < 110; i++) {
    const u = rand(), a = rand() * 6.28, q = Math.sqrt(1 - u * u), n = V(Math.cos(a) * q, u, Math.sin(a) * q), k = 0.6 + 0.4 * Math.sqrt(rand());
    out.dabs.push({ p: [x + n.x * s * k * 1.2, y + n.y * s * k * 0.85, z + n.z * s * k], n: n.toArray(), r: [rand(), rand(), 0.17 + rand() * 0.1, 0.35 + (k - 0.6) * 1.6], k: kind });
  }
}

/* -------------------------------------------------------------- flowers */

function makeFlowers() {
  const N = lite ? 2800 : 5200, rand = seeded(31), geo = quad(), off = new Float32Array(N * 2), rnd = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { off[i * 2] = rand() * NEAR_TILE; off[i * 2 + 1] = rand() * NEAR_TILE; for (let k = 0; k < 4; k++) rnd[i * 4 + k] = rand(); }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 2));
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
  geo.instanceCount = N;
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec2 aOff; attribute vec4 aRnd;
      varying vec2 vUv; varying vec3 vCol, vMid; varying float vKind;
      ${glsl}
      void main() {
        vec2 p = aOff + floor((uHero.xz - aOff) / ${NEAR_TILE.toFixed(1)} + 0.5) * ${NEAR_TILE.toFixed(1)};
        float drift = noise(p * 0.16 + 31.0);                          // flowers grow in drifts
        float grow = smoothstep(0.5, 0.62, drift + (aRnd.x - 0.5) * 0.2) * (1.0 - pathMask(p));
        if (uLand > 0.5) grow *= smoothstep(0.05, 0.25, terrainHeight(p)); // only on dry mounds
        float d = length(p - uHero.xz);
        float size = grow * mix(0.032, 0.062, aRnd.y) * smoothstep(21.0, 15.0, d) * smoothstep(0.6, 2.5, length(vec3(p.x, terrainHeight(p) + 0.4, p.y) - cameraPosition));
        float gust = noise(p * 0.11 - vec2(uTime * 0.75, uTime * 0.3));
        vec3 w = vec3(p.x, terrainHeight(p) + mix(0.34, 0.66, aRnd.z), p.y);
        w.xz += vec2(0.55, 0.22) * (gust * 0.85 - 0.1 + sin(uTime * 2.6 + aRnd.x * 6.28) * 0.07) * 0.4;
        vec2 away = p - uHero.xz;
        w.xz += normalize(away + 0.001) * smoothstep(0.7, 0.1, length(away)) * 0.35;
        vec4 v = viewMatrix * vec4(w, 1.0);
        v.xy += position.xy * size * vec2(1.0, 0.8);
        gl_Position = projectionMatrix * v;
        vUv = position.xy;
        float lit = sunMask(p), pick = noise(p * 0.07 + 80.0) + (aRnd.w - 0.5) * 0.25;
        vKind = pick;
        vec3 a = vec3(1.0, 0.98, 0.93), b = vec3(1.0, 0.83, 0.24), c = vec3(1.0, 0.42, 0.33);
        vec3 col = pick < 0.42 ? a : pick < 0.58 ? b : c;
        vCol = mix(col * vec3(0.42, 0.52, 0.68), col, lit);
        vMid = mix(vec3(0.45, 0.3, 0.12), vec3(1.0, 0.72, 0.15), lit) * (pick < 0.42 ? 1.0 : 0.75);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vCol, vMid; varying float vKind;
      void main() {
        float r = length(vUv), a = atan(vUv.y, vUv.x);
        if (r > 0.68 + 0.3 * abs(cos(a * 2.5))) discard;
        gl_FragColor = vec4(r < 0.28 ? vMid : vCol * (0.86 + 0.16 * smoothstep(0.25, 0.7, r)), 1.0);
      }
    `,
  }));
  m.frustumCulled = false;
  return m;
}

/* ------------------------------------------------------------ landmarks */

function makeLandmarks(out, wet) {
  const group = new THREE.Group(), rand = seeded(12);
  const wood = toon({ opens: 1, shade: wet ? '#6a2440' : '#5a2f3a', lit: wet ? '#ff8a78' : '#ff9d6b', texture: 0.6, alwaysLit: 1 });
  const dark = toon({ opens: 1, shade: '#33303f', lit: '#c9a98d', texture: 0.5, alwaysLit: 1 });
  const rope = toon({ opens: 1, shade: '#a5824d', lit: '#fff0bd', texture: 0.5, alwaysLit: 1 });
  const stone = toon({ opens: 1, shade: '#4d6470', lit: '#f7ecc9', glow: '#d98a63', texture: 0.55, alwaysLit: 1 });
  // One lamp paint per gate, so each pair can be lit in turn
  out.lamps = STANDS.map(() => toon({ opens: 1, shade: '#5d6272', lit: '#c9c3b4', texture: 0.1, alwaysLit: 1 }));
  const always = toon({ opens: 1, shade: '#ffc65a', lit: '#fff3b0', texture: 0.1, alwaysLit: 1, emit: 0.8 });
  const cloth = (a, b) => toon({ opens: 1, shade: a, lit: b, glow: '#ff7a4a', side: THREE.DoubleSide, texture: 0.3, alwaysLit: 1, cloth: 1 });
  const coral = cloth('#c23c35', '#ff9a63'), teal = cloth('#1f6f78', '#9fe6bd'), cream = cloth('#b7a9b4', '#fff6dc');
  const at = (x, z, turn = 0) => { const g = new THREE.Group(); g.position.set(x, terrainHeight(x, z), z); g.rotation.y = turn; group.add(g); return g; };
  const add = (p, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
  const bearing = (z) => Math.atan2(pathX(z - 0.5) - pathX(z + 0.5), -1) + Math.PI;

  // A gate across the path, with a rope and cloth strips
  const gate = (g) => {
    for (const s of [-1, 1]) {
      add(g, new THREE.CylinderGeometry(0.13, 0.18, 4.1, 10), wood, s * 1.75, 1.9, 0).rotation.z = s * 0.045;
      add(g, new THREE.CylinderGeometry(0.24, 0.3, 0.5, 10), stone, s * 1.84, 0.12, 0);
    }
    const beam = (w, h, d, y, bow, m) => {
      const b = new THREE.BoxGeometry(w, h, d, 18, 1, 1), p = b.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + bow * (p.getX(i) / (w / 2)) ** 2);
      b.computeVertexNormals();
      add(g, b, m, 0, y, 0);
    };
    beam(5.3, 0.2, 0.42, 4.05, 0.26, dark);
    beam(4.7, 0.22, 0.26, 3.84, 0.2, wood);
    beam(4.1, 0.17, 0.18, 3.15, 0, wood);
    const sag = []; for (let i = 0; i <= 8; i++) { const k = i / 4 - 1; sag.push(V(k * 1.72, 2.72 + 0.32 * k * k, 0.14)); }
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sag), 30, 0.045, 8), rope);
    [-1.2, -0.6, 0, 0.6, 1.2].forEach((x, i) => add(g, new THREE.PlaneGeometry(0.24, 0.62, 3, 8).translate(0, -0.31, 0), [cream, coral, cream, teal, cream][i], x, 2.7 + 0.1 * x * x, 0.16));
  };
  for (const z of [...STANDS, 34]) {
    const turn = bearing(z), g = at(pathX(z), z, turn); gate(g);
    for (const s of [-1, 1]) out.blockers.push({ x: g.position.x + Math.cos(turn) * s * 1.82, z: g.position.z - Math.sin(turn) * s * 1.82, r: 0.28 });
  }
  // Tall banners marking the way
  [[-7, 1, coral], [-23, -1, teal], [9, -1, teal], [20, 1, coral], [-31, 1, cream], [-46, -1, coral], [-56, 1, teal], [-70, -1, cream], [-80, 1, coral], [-95, -1, teal], [-104, 1, cream], [-116, -1, coral], [-116, 1, coral]].forEach(([z, s, m]) => {
    const x = pathX(z) + s * 2.3, g = at(x, z, 0.25);
    add(g, new THREE.CylinderGeometry(0.03, 0.045, 4.9, 8), dark, 0, 2.3, 0);
    add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.85, 6).rotateZ(Math.PI / 2), dark, 0.38, 4.6, 0);
    add(g, new THREE.PlaneGeometry(0.72, 2.9, 8, 26).translate(0.4, -1.45, 0), m, 0, 4.58, 0);
    out.blockers.push({ x, z, r: 0.08 });
  });
  // Stone lanterns, each with a small warm light
  const lanterns = [[-3.4, -1], [5.5, 1], [15, -1], [27, 1]].map((l) => [...l, always]);
  STANDS.forEach((z, i) => lanterns.push([z + 1.6, -1, out.lamps[i]], [z + 1.6, 1, out.lamps[i]]));
  lanterns.forEach(([z, s, lamp]) => {
    const x = pathX(z) + s * 2.5, g = at(x, z, rand() * 3);
    add(g, new THREE.CylinderGeometry(0.2, 0.26, 0.2, 6), stone, 0, 0.08, 0);
    add(g, new THREE.CylinderGeometry(0.09, 0.13, 0.62, 8), stone, 0, 0.45, 0);
    add(g, new THREE.CylinderGeometry(0.23, 0.13, 0.13, 6), stone, 0, 0.8, 0);
    add(g, new THREE.CylinderGeometry(0.135, 0.135, 0.24, 6), lamp, 0, 0.98, 0);
    for (let i = 0; i < 6; i++) add(g, new THREE.BoxGeometry(0.035, 0.25, 0.035), stone, Math.sin(i * 1.047) * 0.15, 0.98, Math.cos(i * 1.047) * 0.15);
    add(g, new THREE.ConeGeometry(0.34, 0.24, 6), stone, 0, 1.21, 0);
    add(g, new THREE.SphereGeometry(0.05, 10, 8), stone, 0, 1.36, 0);
    out.blockers.push({ x, z, r: 0.24 });
  });
  // Stretches of old fence
  if (wet) { out.move = makeDrowned({ group, add, at, gate, out, paints: { wood, dark, stone, rope, always, cream, coral } }); if (lite) flock(group, new Set([coral, teal, cream])); return group; }
  const rails = [];
  for (const [z0, s] of [[-6.5, -1], [10.5, 1], [-24, 1], [-48, -1], [-73, 1], [-96, -1]]) {
    let prev = null;
    for (let i = 0; i < 5; i++) {
      const z = z0 - i * 1.5, x = pathX(z) + s * 2.6, y = terrainHeight(x, z), h = 0.95 + rand() * 0.12;
      rails.push(new THREE.CylinderGeometry(0.05, 0.06, h + 0.3, 7).rotateZ((rand() - 0.5) * 0.14).translate(x, y + h / 2 - 0.1, z));
      const now = V(x, y + 0.72, z);
      if (prev) for (const dy of [0, -0.33]) rails.push(new THREE.TubeGeometry(new THREE.LineCurve3(prev.clone().setY(prev.y + dy), now.clone().setY(now.y + dy + (rand() - 0.5) * 0.06)), 1, 0.032, 6));
      prev = now;
      out.blockers.push({ x, z, r: 0.5 });
    }
  }
  add(group, mergeGeometries(rails), dark);
  if (lite) { tidy(group, new Set([wood, dark, rope, stone, always, ...out.lamps]), new Set(), 68); flock(group, new Set([coral, teal, cream])); }
  return group;
}

/* ------------------------------------------------- birds, butterflies, wind */

function makeWings() {
  const N = 34, geo = new THREE.InstancedBufferGeometry(), rand = seeded(8);
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.4, 1, 0, 0.1, 0, 0, 0.5, -1, 0, 0.1, 0, 0, -0.4], 3));
  const r = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) r[i] = rand();
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(r, 4));
  geo.instanceCount = N;
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aRnd; varying vec3 vCol;
      ${glsl}
      void main() {
        bool bird = float(gl_InstanceID) < 11.0;
        vec3 q = position, c; float yaw;
        if (bird) { // one loose flock, circling far off
          float a = -uTime * 0.045 - 2.0 + aRnd.x * 0.22;
          c = vec3(uHero.x + sin(a) * 62.0, 21.0 + aRnd.y * 6.0 + sin(uTime * 0.5 + aRnd.z * 6.0), uHero.z + cos(a) * (62.0 + aRnd.z * 8.0));
          yaw = a - 1.5708;
          q.y += abs(q.x) * sin(uTime * (5.0 + aRnd.w) + aRnd.x * 20.0) * 0.6;
          q *= 0.75; q.z *= 0.45;
          vCol = vec3(0.14, 0.25, 0.36);
        } else {
          vec2 h = (aRnd.xy * 24.0); h += floor((uHero.xz - h) / 24.0 + 0.5) * 24.0;
          float t = uTime * (0.4 + aRnd.z * 0.3) + aRnd.w * 40.0;
          vec2 o = vec2(sin(t) + 0.5 * sin(t * 2.3), cos(t * 0.8) + 0.4 * sin(t * 1.9)) * 1.3;
          c = vec3(h.x + o.x, 0.0, h.y + o.y);
          c.y = terrainHeight(c.xz) + 0.85 + 0.3 * sin(t * 3.1) + aRnd.z * 0.5;
          yaw = t;
          q.y += abs(q.x) * sin(uTime * 17.0 + aRnd.x * 9.0) * 1.1;
          q *= uLand > 0.5 ? 0.026 : 0.055; // fireflies in the rice
          vCol = uLand > 0.5 ? vec3(1.0, 0.92, 0.45) : aRnd.z < 0.4 ? vec3(1.0, 0.97, 0.88) : aRnd.z < 0.7 ? vec3(1.0, 0.74, 0.25) : vec3(0.55, 0.8, 1.0);
        }
        q.xz = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw)) * q.xz;
        gl_Position = projectionMatrix * viewMatrix * vec4(c + q, 1.0);
      }
    `,
    fragmentShader: 'varying vec3 vCol; void main() { gl_FragColor = vec4(vCol, 1.0); }',
  }));
  m.frustumCulled = false;
  return m;
}

// Long brush lines that show where the wind is going
function makeWind() {
  const N = 9, S = 44, geo = new THREE.InstancedBufferGeometry(), pos = [], idx = [], rand = seeded(3);
  for (let i = 0; i <= S; i++) { pos.push(i / S, -1, 0, i / S, 1, 0); if (i < S) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const r = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) r[i] = rand();
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(r, 4));
  geo.instanceCount = N;
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aRnd; varying float vA;
      ${glsl}
      void main() {
        float t = uTime * 0.17 + aRnd.x * 7.0, round_ = floor(t), k = fract(t);
        vec2 seed = vec2(hash(vec2(aRnd.y * 91.0, round_)), hash(vec2(round_, aRnd.z * 57.0)));
        vec2 start = floor(uHero.xz / 6.0) * 6.0 + (seed - 0.5) * 26.0;
        float s = position.x * 9.0;
        vec2 dir = normalize(vec2(0.55, 0.22));
        vec2 p = start + dir * (s - 4.5) + vec2(-dir.y, dir.x) * sin(s * 0.6 + aRnd.w * 6.0) * 0.5;
        float y = 1.1 + aRnd.w * 1.5 + sin(s * 0.8 + aRnd.x * 9.0) * 0.28;
        float head = k * 2.0;
        vA = smoothstep(head - 0.75, head - 0.1, position.x) * smoothstep(head, head - 0.06, position.x) * smoothstep(0.0, 0.1, position.x) * smoothstep(1.0, 0.85, position.x) * 0.55;
        vec3 w = vec3(p.x, terrainHeight(p) + y + position.y * 0.012 * sin(position.x * 3.14), p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }
    `,
    fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(1.0, 1.0, 0.94, vA); }',
  }));
  m.frustumCulled = false;
  return m;
}

/* ------------------------------------------------------------------ all */

export function makeNature(level) {
  const rand = seeded(77), group = new THREE.Group();
  const wet = level.land === 1, out = { dabs: [], wood: [], blockers: [], casters: [], floats: [], move: null };
  const clear = (x, z, r) => { const d = x - pathX(z); return Math.abs(d) < r ? pathX(z) + (Math.sign(d) || 1) * r : x; };
  const trees = [['pine', -9.5, -12, 1.15], ['maple', 7.5, -17, 1.15], ['broad', 18, -26, 1.4], ['broad', -26, -30, 1.5], ['pine', 28, 6, 1.3], ['maple', -22, 14, 1.3],
    ['broad', 8, 29, 1.4], ['pine', -44, -8, 1.6], ['pine', 46, -34, 1.7], ['maple', 38, 36, 1.5], ['broad', -30, -56, 1.8], ['broad', -46, 40, 1.6], ['maple', -17, -38, 1.4], ['pine', 14, 15, 1.1], ['broad', -12, 27, 1.3], ['broad', 34, -14, 1.5]];
  for (let z = -46; z > -165; z -= 5.5) for (const side of [-1, 1]) { // the rest of the road
    if (rand() < 0.22) continue;
    const kinds = ['pine', 'pine', 'broad', 'maple'];
    trees.push([kinds[Math.floor(rand() * 4)], pathX(z) + side * (9 + rand() ** 1.6 * 34), z + rand() * 4, 1.1 + rand() * 0.6]);
  }
  // Keep the fighting ground round the later gates open
  if (wet) { // on the terraces, along their edges, and on the bigger mounds away from the fighting
    trees.length = 0;
    for (let z = 22; z > -165; z -= 5) for (const side of [-1, 1]) {
      const x = pathX(z) + side * (22 + rand() ** 1.5 * 34), q = z + rand() * 4; if (rand() < 0.8) trees.push([['pine', 'broad', 'maple', 'maple', 'broad'][Math.floor(rand() * 5)], x, q, 1.1 + rand() * 0.6]);
      for (let k = 0; k < 2; k++) { const bx = x + (rand() - 0.5) * 14, bz = q + (rand() - 0.5) * 6; if (Math.abs(bx - pathX(bz)) > 20) bush(rand() < 0.3 ? 'maple' : rand() < 0.5 ? 'pine' : 'broad', bx, bz, 0.5 + rand() * 0.5, rand, out); }
    }
    for (let i = -4; i < 5; i++) for (let j = -9; j < 3; j++) { const k = (i + j) % 2 ? null : Math.abs(i) % 2, x = ((k ? -1.571 : 1.571) + 6.283 * i - 1.3) / 0.36, z = ((k ? -1.571 : 1.571) + 6.283 * j - 0.4) / 0.31, off = Math.abs(x - pathX(z)); if (k === null || off < 9 || off > 19) continue; trees.push([rand() < 0.6 ? 'maple' : 'pine', x, z, 0.85 + rand() * 0.2]); }
  }
  const open = wet ? trees.filter(([, x, z]) => !STANDS.some((g) => Math.hypot(x - pathX(g), z - g - 2.8) < 13)) : trees.filter(([, x, z], i) => i < 16 || !STANDS.some((g) => Math.hypot(x - pathX(g), z - g - 2.8) < 14));
  for (const [k, x, z, s] of open) plant(k, clear(x, z, 3.4), z, s, rand, out);
  for (let i = 0; i < 64 && !wet; i++) {
    const z = rand() * 185 - 145, x = clear(rand() * 80 - 40, z, 3.6);
    if (Math.hypot(x, z) > 5) bush(rand() < 0.12 ? 'maple' : rand() < 0.5 ? 'pine' : 'broad', x, z, 0.45 + rand() * 0.5, rand, out);
  }
  const bark = toon({ opens: 1, shade: '#4a3040', lit: '#f5b98a', texture: 0.7, alwaysLit: 1 });
  if (lite) {
    const plots = new Map(); let paint; for (const l of thinned(out.dabs)) { const m = foliageMesh(l, wet); m.material = paint ??= m.material; m.renderOrder = 1; group.add(m); }
    for (const w of out.wood) { w.computeBoundingBox(); const k = plot(w.boundingBox.min.z); if (!plots.has(k)) plots.set(k, []); plots.get(k).push(w); }
    for (const l of plots.values()) group.add(new THREE.Mesh(mergeGeometries(l), bark));
  } else group.add(foliageMesh(out.dabs, wet), new THREE.Mesh(mergeGeometries(out.wood), bark));
  group.add(makeLandmarks(out, wet), makeFlowers(), makeWings(), makeWind());
  return { group, blockers: out.blockers, casters: out.casters, lamps: out.lamps, bell: out.bell, move: out.move };
}
