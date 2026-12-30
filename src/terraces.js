// Level 2, The Drowned Terraces: standing water, rain, and what the flood left behind.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glsl, groundHeight, pathX, shared, toon } from './paint.js';
import { seeded } from './rand.js';

// Painted water: dark where you look down into it, the evening sky where you look along it
export const waterPaint = /* glsl */ `
  uniform vec4 uWaves[5];
  vec3 waterColour(vec2 p, float level, float depth) {
    vec3 v = normalize(vec3(p.x, level, p.y) - cameraPosition);
    float side = dot(normalize(v.xz), normalize(uSun.xz)) * 0.5 + 0.5, far = length(p - cameraPosition.xz);
    float n = fbm(p * vec2(0.5, 0.2) + vec2(uTime * 0.05, uTime * 0.11)), fine = noise(p * vec2(3.1, 1.2) + vec2(0.0, uTime * 0.5));
    float sky = clamp(1.05 + v.y * 1.55 + (n - 0.5) * 0.8 + (fine - 0.5) * 0.25, 0.0, 1.0); sky = floor(sky * 4.0 + 0.5) / 4.0;
    vec3 deep = mix(vec3(0.06, 0.27, 0.34), vec3(0.13, 0.45, 0.48), step(0.52, n + (fine - 0.5) * 0.12));
    vec3 over = mix(vec3(0.44, 0.47, 0.70), vec3(1.0, 0.72, 0.58), smoothstep(0.5, 0.98, side + (n - 0.5) * 0.25));
    vec3 col = mix(deep, over, sky * 0.82);
    col = mix(col, vec3(1.0, 0.90, 0.74), step(0.80, fine) * step(0.56, n) * smoothstep(0.55, 0.9, side) * 0.8);          // glints under the sun
    col = mix(col * vec3(0.62, 0.66, 0.80), col, 0.35 + 0.65 * charShadow(vec3(p.x, level + 0.05, p.y)));
    if (uRain > 0.02 && far < 26.0) for (int i = 0; i < 2; i++) { // drops
      vec2 q = p * 1.7 + float(i) * 5.3, id = floor(q); float r = hash(id + float(i) * 17.0), t = fract(uTime * 1.1 + r), d = length(fract(q) - 0.5 - (vec2(hash(id + 3.0), hash(id + 8.0)) - 0.5) * 0.4);
      col = mix(col, vec3(0.93, 0.95, 1.0), step(abs(d - t * 0.33), 0.028) * (1.0 - t) * step(fract(r * 7.3 + floor(uTime * 1.1 + r) * 0.37), uRain * 0.75) * smoothstep(26.0, 14.0, far) * 0.75);
    }
    float shore = smoothstep(0.16, 0.0, depth + (noise(p * 2.6 + vec2(uTime * 0.25, 0.0)) - 0.5) * 0.12);
    col = mix(col, vec3(0.86, 0.94, 0.93), shore * step(0.35, noise(p * 5.0 - uTime * 0.2)) * step(0.0, depth) * 0.75);
    // Rings: whoever wades here, and the waves heavy blows send out
    vec2 h = p - uHero.xz; float hd = length(h);
    if (hd < 2.2 && uHero.y < level + 0.15) col = mix(col, vec3(0.92, 0.97, 1.0), step(abs(fract(hd * 1.5 - uTime * 0.9) - 0.5), 0.055) * smoothstep(2.0, 0.6, hd) * step(0.45, hd) * 0.8);
    for (int i = 0; i < 5; i++) { vec4 w = uWaves[i]; if (w.w <= 0.0) continue;
      float d = length(p - w.xy) - w.z + (noise(p * 2.4) - 0.5) * 0.3; col = mix(col, mix(vec3(0.10, 0.42, 0.55), vec3(0.96, 1.0, 1.0), step(-0.12, d)), step(abs(d), 0.36) * w.w); }
    return col;
  }
`;

export function makeWater(haze) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `varying vec3 vW; ${glsl} void main() { vec4 w = modelMatrix * vec4(position, 1.0); w.y = uWater; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; ${glsl} ${waterPaint} ${haze}
      void main() { vec2 rel = vW.xz - cameraPosition.xz; gl_FragColor = vec4(haze(groundMarks(waterColour(vW.xz, uWater, uWater - terrainHeight(vW.xz)), vW.xz), length(rel), rel), 1.0); }`,
  }));
  m.frustumCulled = false; return m;
}

// Falling rain, moved by the graphics card. uRain says how much of it to draw
export function makeRain() {
  const N = 620, rand = seeded(9), g = new THREE.InstancedBufferGeometry(), r = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) r[i] = rand();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = N;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aRnd; varying float vA; ${glsl}
      void main() {
        if (aRnd.w > uRain) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA = 0.0; return; }
        float y = fract(aRnd.y - uTime * (1.5 + aRnd.z * 0.5)) * 9.0; vec2 p = aRnd.xz * 20.0 + vec2(y * -0.10, 0.0); p += floor((uHero.xz - p) / 20.0 + 0.5) * 20.0;
        vec3 w = vec3(p.x - position.y * 0.055, uHero.y - 0.6 + y + position.y * 0.62, p.y); vec4 v = viewMatrix * vec4(w, 1.0); v.x += position.x * 0.0075;
        vA = smoothstep(1.2, 3.5, -v.z) * 0.42; gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'varying float vA; void main() { gl_FragColor = vec4(0.86, 0.90, 1.0, vA); }',
  }));
  m.frustumCulled = false; return m;
}

// Lily pads and lotus flowers that ride up and down with the water
function makeLilies() {
  const rand = seeded(23), spots = [];
  for (let i = 0; i < 9000 && spots.length < 420; i++) {
    const cz = 12 - rand() * 150, side = rand() < 0.5 ? -1 : 1, cx = pathX(cz) + side * (4 + rand() * 15); if (groundHeight(cx, cz) > -0.27) continue;
    for (let k = 0, n = 2 + rand() * 6; k < n; k++) { const a = rand() * 6.28, r = Math.sqrt(rand()) * 1.7, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (groundHeight(x, z) < -0.27) spots.push([x, z, 0.16 + rand() * 0.24, rand()]); }
  }
  const pad = new THREE.CircleGeometry(1, 16, 0.25, 5.8).rotateX(-Math.PI / 2), petals = [];
  for (const [n, r, y, lean] of [[7, 0.42, 0.10, 1.0], [5, 0.26, 0.2, 0.55]]) for (let i = 0; i < n; i++) petals.push(new THREE.ConeGeometry(0.2, 0.62, 4).scale(1, 1, 0.35).translate(0, 0.31, 0).rotateX(lean).translate(0, y, r * 0.35).rotateY((i / n) * 6.283 + y * 3));
  const flower = mergeGeometries(petals), group = new THREE.Group();
  for (const [shape, list, kind] of [[pad, spots, 0], [flower, spots.filter((s) => s[3] > 0.86), 1]]) {
    const g = new THREE.InstancedBufferGeometry(); g.index = shape.index; g.attributes.position = shape.attributes.position; g.instanceCount = list.length; g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: shared, side: THREE.DoubleSide, defines: { FLOWER: kind },
      vertexShader: `attribute vec4 iS; varying vec3 vL, vC; varying float vS; ${glsl}
        void main() { vL = position; vS = iS.w; float a = iS.w * 40.0, k = iS.z * (FLOWER == 1 ? 1.15 : 1.0); vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xz * k;
          vec3 w = vec3(iS.x + q.x + sin(uTime * 0.6 + a) * 0.03, uWater + 0.02 + position.y * k + 0.012 * sin(uTime * 1.7 + iS.x + q.y * 4.0) + float(FLOWER) * 0.02, iS.y + q.y);
          float lit = 0.35 + 0.65 * charShadow(w); vC = vec3(lit); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
      fragmentShader: `varying vec3 vL, vC; varying float vS; ${glsl}
        void main() { float r = length(vL.xz), a = atan(vL.z, vL.x); vec3 c;
          if (FLOWER == 1) c = mix(vec3(1.0, 0.92, 0.90), vec3(0.98, 0.45, 0.62), smoothstep(0.55, 0.05, vL.y + noise(vL.xz * 9.0) * 0.12));
          else { c = mix(vec3(0.16, 0.44, 0.36), vec3(0.50, 0.74, 0.40), step(0.45, noise(vL.xz * 3.0 + vS * 30.0) + 0.2 * vL.x)); c = mix(c, vec3(0.80, 0.90, 0.56), step(abs(fract(a * 1.4) - 0.5), 0.05) * step(r, 0.86) * 0.6); c = mix(c, vec3(0.62, 0.30, 0.36), step(0.90, r)); }
          gl_FragColor = vec4(c * mix(vec3(0.55, 0.62, 0.80), vec3(1.0), vC), 1.0); }`,
    }));
    m.frustumCulled = false; group.add(m);
  }
  return group;
}

// `kit`: { group, add(parent, geometry, paint, x, y, z), at(x, z, turn), gate(group), paints, out }
export function makeDrowned({ group, add, at, gate, paints: { wood, dark, stone, rope, always, cream, coral }, out }) {
  const rand = seeded(41), box = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), post = (r, h, x, y, z) => new THREE.CylinderGeometry(r, r * 1.15, h, 7).translate(x, y, z);
  const plank = toon({ opens: 1, shade: '#4b3350', lit: '#e8a583', glow: '#ff8a5a', texture: 0.55, alwaysLit: 1 }), thatch = toon({ opens: 1, shade: '#3a2d4d', lit: '#b98a86', glow: '#ff9a6a', texture: 0.8, alwaysLit: 1 }), bronze = toon({ opens: 1, shade: '#2b5a58', lit: '#f0c678', glow: '#ffb04a', texture: 0.4, alwaysLit: 1 });
  const block = (x, z, r) => out.blockers.push({ x, z, r }), beside = (z, d) => [pathX(z) + d, z];

  // The stilt village: lit windows over the water
  const houses = [[-25, 15.5, 1], [-29, 20.5, 0.8], [-49, 16, 1.1], [-53.5, -17, 0.95], [-74, 16.5, 1], [-77.5, 21, 0.85], [-73, -17.5, 1.05], [-98, 16, 1.1], [-101.5, -16.5, 0.9]];
  for (const [z, d, s] of houses) {
    const [x] = beside(z, d), g = at(x, z, (d > 0 ? -1.57 : 1.57) + (rand() - 0.5) * 0.5); g.scale.setScalar(s); g.rotation.z = (rand() - 0.5) * 0.07; block(x, z, 2.5 * s);
    const W = 3.4, D = 2.8, H = 1.55, frame = [], walls = [box(W + 1.2, 0.14, D + 1.2, 0, H, 0), box(W, 1.75, D, 0, H + 0.95, 0)], roof = [];
    for (const px of [-1, 0, 1]) for (const pz of [-1, 1]) frame.push(post(0.09, H + 1.1, px * (W / 2 + 0.3), H / 2 - 0.5, pz * (D / 2 + 0.35)));
    for (const px of [-1, 1]) for (const pz of [-1, 1]) frame.push(box(0.13, 1.9, 0.13, (px * W) / 2, H + 1, (pz * D) / 2));
    frame.push(box(W + 1.3, 0.07, 0.07, 0, H + 0.62, D / 2 + 0.56), box(0.08, 0.62, 0.08, -W / 2 - 0.5, H + 0.32, D / 2 + 0.56), box(0.08, 0.62, 0.08, W / 2 + 0.5, H + 0.32, D / 2 + 0.56), box(0.42, 0.06, 2.4, 1.3, H / 2 - 0.1, D / 2 + 1.35, 0.85));
    roof.push(new THREE.ConeGeometry(2.75, 1.7, 4, 3).rotateY(Math.PI / 4).scale(1.05, 1, 0.9).translate(0, H + 2.6, 0), new THREE.ConeGeometry(1.1, 0.8, 4).rotateY(Math.PI / 4).translate(0, H + 3.35, 0));
    add(g, mergeGeometries(frame), dark); add(g, mergeGeometries(walls), plank); add(g, mergeGeometries(roof), thatch);
    add(g, mergeGeometries([box(0.62, 0.62, 0.06, -0.85, H + 1.1, D / 2 + 0.01), box(0.62, 0.62, 0.06, 0.85, H + 1.1, D / 2 + 0.01), box(0.06, 0.55, 0.6, W / 2 + 0.01, H + 1.1, 0), box(0.06, 0.55, 0.6, -W / 2 - 0.01, H + 1.1, 0)]), always);
    add(g, mergeGeometries([-1, 1].flatMap((k) => [box(0.05, 0.64, 0.05, k * 0.85, H + 1.1, D / 2 + 0.05), box(0.64, 0.05, 0.05, k * 0.85, H + 1.1, D / 2 + 0.05)])), dark);
    if (rand() < 0.75) { add(g, new THREE.SphereGeometry(0.16, 12, 8).scale(1, 1.25, 1), always, -W / 2 - 0.35, H + 1.25, D / 2 + 0.5); }
  }

  // A leaning water wheel that still turns, faster when the water is high
  const [wx, wz] = beside(-34, -12.5), mill = at(wx, wz, 0.5), wheel = new THREE.Group(); mill.rotation.z = -0.09; wheel.position.set(0, 2.5, 0); mill.add(wheel); block(wx, wz, 2.2);
  const rim = [], blades = []; for (const s of [-0.45, 0.45]) { rim.push(new THREE.TorusGeometry(2.9, 0.1, 6, 40).translate(0, 0, s), new THREE.TorusGeometry(2.2, 0.06, 6, 36).translate(0, 0, s)); for (let i = 0; i < 8; i++) rim.push(box(0.1, 5.8, 0.08, 0, 0, s, 0, 0, (i * Math.PI) / 8)); }
  for (let i = 0; i < 16; i++) blades.push(box(0.09, 0.85, 1.05, 0, 2.7, 0).rotateZ((i * Math.PI) / 8)); add(wheel, mergeGeometries(rim), dark); add(wheel, mergeGeometries(blades), plank); add(wheel, new THREE.CylinderGeometry(0.2, 0.2, 1.7, 10).rotateX(Math.PI / 2), wood);
  add(mill, mergeGeometries([-0.8, 0.8].flatMap((s) => [box(0.2, 3.9, 0.2, -0.75, 0.9, s, 0, 0, -0.34), box(0.2, 3.9, 0.2, 0.75, 0.9, s, 0, 0, 0.34)])), wood);

  // The bell tower, half drowned, standing past the last gate. Its bell is gone until the end
  const [tx, tz] = beside(-127, -7.5), tower = at(tx, tz, 0.35); tower.position.y -= 1.1; tower.rotation.z = 0.1; tower.rotation.x = -0.05; block(tx, tz, 2.4);
  const legs = []; for (const px of [-1, 1]) for (const pz of [-1, 1]) legs.push(box(0.32, 9, 0.32, px * 1.35, 4.5, pz * 1.35, pz * -0.06, 0, px * 0.06)); for (const y of [2.2, 5.2]) for (const s of [-1, 1]) legs.push(box(3.0, 0.2, 0.2, 0, y, s * 1.42), box(0.2, 0.2, 3.0, s * 1.42, y, 0)); legs.push(box(2.6, 0.24, 0.24, 0, 8.3, 0));
  add(tower, mergeGeometries(legs), wood); add(tower, mergeGeometries([box(3.6, 0.18, 3.6, 0, 6.05, 0)]), plank); add(tower, mergeGeometries([new THREE.ConeGeometry(3.3, 1.6, 4, 3).rotateY(Math.PI / 4).translate(0, 9.6, 0), new THREE.ConeGeometry(1.4, 1.0, 4).rotateY(Math.PI / 4).translate(0, 10.6, 0)]), thatch);
  const bell = (out.bell = new THREE.Group()); bell.position.set(0, 8.1, 0); tower.add(bell); add(bell, bellShape(), bronze).scale.setScalar(1.15); bell.visible = false;

  // Old gates sunk to their beams, a boat, and lines of paper lanterns between poles
  for (const [z, d, turn, tilt, sink] of [[-20, -14, 0.5, 0.2, 1.3], [-45, 13, -0.4, -0.16, 1.6], [-68, -13.5, 0.3, 0.13, 1.1], [-95, 13.5, 0.6, -0.22, 1.5]]) { const [x] = beside(z, d), g = at(x, z, turn); g.position.y -= sink; g.rotation.z = tilt; gate(g); block(x + Math.cos(turn) * 1.8, z - Math.sin(turn) * 1.8, 0.35); block(x - Math.cos(turn) * 1.8, z + Math.sin(turn) * 1.8, 0.35); }
  for (const [z, d, turn] of [[-5, 7.5, 0.7], [-60, 12, 2.2], [-84, -11.5, -0.6]]) {
    const [x] = beside(z, d), g = at(x, z, turn), hull = new THREE.SphereGeometry(1, 20, 10, 0, 6.283, Math.PI / 2, Math.PI / 2).scale(0.55, 0.45, 1.8); g.position.y = 0; out.floats.push(g); block(x, z, 1.1);
    add(g, hull, toon({ opens: 1, shade: '#4b3350', lit: '#e8a583', texture: 0.5, alwaysLit: 1, side: THREE.DoubleSide }), 0, 0.28, 0); add(g, mergeGeometries([box(0.95, 0.05, 0.3, 0, 0.2, 0.5), box(0.95, 0.05, 0.3, 0, 0.2, -0.5), new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6).rotateX(1.2).translate(0.25, 0.6, 0.2)]), dark);
  }
  for (const [z0, z1, s] of [[-3, -9.5, 1], [-20, -28, -1], [-44, -53, 1], [-68, -76, -1], [-92, -100, 1]]) {
    const a = new THREE.Vector3(pathX(z0) + s * 2.7, 0, z0), b = new THREE.Vector3(pathX(z1) + s * 2.7, 0, z1), poles = [];
    for (const q of [a, b]) { q.y = groundHeight(q.x, q.z); poles.push(post(0.05, 3.6, q.x, q.y + 1.6, q.z)); q.y += 3.25; block(q.x, q.z, 0.12); }
    const mid = a.clone().lerp(b, 0.5).setY(Math.min(a.y, b.y) - 0.75), c = new THREE.QuadraticBezierCurve3(a, mid, b); add(group, mergeGeometries(poles), dark); add(group, new THREE.TubeGeometry(c, 20, 0.018, 5), rope);
    add(group, mergeGeometries([0.14, 0.32, 0.5, 0.68, 0.86].map((k) => { const p = c.getPoint(k); return new THREE.SphereGeometry(0.17, 12, 8).scale(1, 1.2, 1).translate(p.x, p.y - 0.24, p.z); })), always);
    add(group, mergeGeometries([0.14, 0.32, 0.5, 0.68, 0.86].flatMap((k) => { const p = c.getPoint(k); return [-0.03, -0.45].map((y) => new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8).translate(p.x, p.y + y, p.z)); })), dark);
  }
  tidy(group, new Set([wood, dark, stone, rope, always, plank, thatch]), new Set([wheel, bell, ...out.floats])); group.add(makeLilies());
  let turn = 0; return (dt) => { turn -= dt * (0.22 + shared.uTide.value * 0.9); wheel.rotation.z = turn; const t = shared.uTime.value; out.floats.forEach((g, i) => { g.position.y = shared.uWater.value - 0.02 + Math.sin(t * 1.3 + i) * 0.03; g.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.05; }); if (bell.visible) bell.rotation.z = Math.sin(t * 2.1) * 0.22; };
}

// Hundreds of small still pieces become a few big ones, by paint and by stretch of road: far fewer things to draw
export function tidy(root, paints, moving, reach = 34) {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), piles = new Map(), at = new THREE.Vector3();
  const walk = (o) => { if (moving.has(o)) return; if (o.isMesh && !o.isInstancedMesh && paints.has(o.material) && o.visible) { const k = `${o.material.id}/${Math.round(at.setFromMatrixPosition(o.matrixWorld).z / reach)}`; if (!piles.has(k)) piles.set(k, []); piles.get(k).push(o); } o.children.forEach(walk); };
  walk(root);
  for (const list of piles.values()) {
    if (list.length < 2) continue;
    const parts = list.map((o) => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k in g.attributes) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g.applyMatrix4(o.matrixWorld).applyMatrix4(back); });
    const one = new THREE.Mesh(mergeGeometries(parts), list[0].material); one.castShadow = list[0].castShadow; one.layers.mask = list[0].layers.mask; root.add(one);
    for (const o of list) { o.removeFromParent(); o.geometry.dispose(); }
  }
}

// A temple bell, hung from its loop at 0,0,0
export function bellShape(k = 1) {
  const cup = new THREE.LatheGeometry(new THREE.SplineCurve([[0.02, 0], [0.32, -0.05], [0.46, -0.3], [0.5, -0.8], [0.62, -1.18], [0.6, -1.22], [0.5, -1.1]].map(([r, y]) => new THREE.Vector2(r, y))).getPoints(22), 22), parts = [cup, new THREE.TorusGeometry(0.13, 0.045, 7, 12).translate(0, 0.1, 0)];
  for (const y of [-0.34, -0.92]) parts.push(new THREE.TorusGeometry(y < -0.5 ? 0.54 : 0.475, 0.028, 6, 24).rotateX(Math.PI / 2).translate(0, y, 0)); for (let i = 0; i < 8; i++) parts.push(new THREE.SphereGeometry(0.045, 6, 5).translate(Math.sin(i * 0.785) * 0.49, -0.55, Math.cos(i * 0.785) * 0.49));
  return mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; })).scale(k, k, k);
}
