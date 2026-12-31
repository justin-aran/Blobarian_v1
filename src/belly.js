// The belly: everything swallowed stays, feeds the flavour it tasted of, and is kept between visits.
// Also what the bigger powers leave in the world: burning ground, puddles, and a twin made of shadow.
import * as THREE from 'three';
import { glsl, shared, terrainHeight } from './paint.js';

// What each spirit is worth. Double if you swallow it yourself
export const FOOD = { wisp: 1, stalker: 1, lily: 2, caster: 3, warden: 2, carrier: 2, brute: 3, dancer: 3, boss: 15, eater: 15 };
export const ORDER = ['shadow', 'ember', 'stone', 'tide'];
const STEP = 1.15, SCALE = 180, CAP = 20; // each level needs 15% more than the last. On the roads, the small gifts stop at level 20
export const need = (level) => Math.ceil(SCALE * (STEP ** level - 1) - 1e-6);
export const levelOf = (food) => { let l = Math.max(0, Math.floor(Math.log(1 + food / SCALE) / Math.log(STEP)) - 1); while (need(l + 1) <= food) l++; return l; };

// What every level gives, and what the tenth and twentieth do
export const GIFTS = {
  shadow: { each: (n) => `+${n}% damage`, powers: [
    { id: 'echo', at: 10, name: 'Echo', text: 'A shade repeats your dash hit' },
    { id: 'twin', at: 20, name: 'Twin', text: 'Dodge late and a twin takes the next blows' }] },
  ember: { each: (n) => `+${n * 2}% flavour damage`, powers: [
    { id: 'floor', at: 10, name: 'Hot floor', text: 'Finishing moves leave burning ground' },
    { id: 'popcorn', at: 20, name: 'Popcorn', text: 'Burning spirits burst when they fall' }] },
  stone: { each: (n) => `+${n} health`, powers: [
    { id: 'skin', at: 10, name: 'Thick skin', text: 'The first hit at each gate does nothing' },
    { id: 'flop', at: 20, name: 'Belly flop', text: 'Landing from a jump shakes everyone near' }] },
  tide: { each: (n) => `Flow fills ${n}% faster`, powers: [
    { id: 'puddle', at: 10, name: 'Puddle', text: 'Your dash leaves a puddle that slows spirits' },
    { id: 'drain', at: 20, name: 'Big drain', text: 'Finishing moves pull spirits in and heal you' }] },
};
export const small = (level) => Math.min(CAP, level), capped = small;
export const MORE = 0.5, asks = (n) => 40 + 8 * n; // every molt makes food worth half as much again. How many levels the next one asks for
const whole = (n) => (Number.isFinite(n) ? Math.min(999, Math.max(0, Math.floor(n))) : 0), parse = (store, k) => { try { return JSON.parse(store.getItem(k)) ?? {}; } catch { return {}; } };
const none = () => ({ shadow: 0, ember: 0, stone: 0, tide: 0 });
const clean = (o) => { const r = none(); for (const f of ORDER) if (Number.isFinite(o?.[f])) r[f] = Math.min(1e9, Math.max(0, Math.floor(o[f]))); return r; };

export class Belly {
  constructor(store = localStorage) { this.store = store; this.read(); }
  // `seen` is what the jars last showed, so the next look can pour in what came since
  // `skin` is the molt this food belongs to. Food from an older skin counts for nothing: so a molt is one small write (`molt`), and neither a closed tab nor a second one can bring the old belly back
  read() { const s = parse(this.store, 'belly'), own = whole(s.skin); this.skin = Math.max(own, whole(parse(this.store, 'molt').n)); const old = this.skin > own; this.food = clean(old ? null : s.food); this.seen = clean(old ? null : s.seen); for (const f of ORDER) this.seen[f] = Math.min(this.seen[f], this.food[f]); }
  save() { if (whole(parse(this.store, 'molt').n) > this.skin) { this.read(); return; } try { this.store.setItem('belly', JSON.stringify({ food: this.food, seen: this.seen, skin: this.skin })); } catch { /* private window: lasts until it closes */ } }
  add(more) { if (!ORDER.some((f) => more[f] > 0)) return; if (this.store.getItem?.('belly')) this.read(); for (const f of ORDER) this.food[f] += more[f] ?? 0; this.save(); this.changed?.(); }
  level(f) { return levelOf(this.food[f]); }
  get total() { return ORDER.reduce((n, f) => n + this.level(f), 0); }
  get fresh() { return ORDER.some((f) => this.food[f] > this.seen[f]); }
  get gained() { return ORDER.reduce((n, f) => n + this.level(f) - levelOf(this.seen[f]), 0); }
  // What a mouthful is worth in this skin, in whole numbers: halves are kept for the next one
  get more() { return Math.round(this.skin * MORE * 100); }
  worth(f, n) { const all = n * (1 + MORE * this.skin) + ((this.crumbs ??= {})[f] ?? 0), w = Math.floor(all + 1e-9); this.crumbs[f] = all - w; return w; }
  get asks() { return asks(this.skin); }
  get ripe() { return this.total >= this.asks; }
  // Sheds the skin. False if it is not time, or if it could not be written down
  shed() { if (this.store.getItem?.('belly')) this.read(); if (!this.ripe) return false; try { this.store.setItem('molt', JSON.stringify({ n: this.skin + 1 })); } catch { return false; } this.read(); this.crumbs = {}; this.save(); this.changed?.(); return true; }
  look() { this.seen = { ...this.food }; this.save(); this.changed?.(); }
  // Everything it does for you in a fight
  gut(free) { // free: no cap on the small gifts
    const small = free ? (l) => l : capped;
    const g = { damage: small(this.level('shadow')) * 0.01, spice: small(this.level('ember')) * 0.02, hp: small(this.level('stone')), flow: small(this.level('tide')) * 0.01 };
    for (const f of ORDER) for (const p of GIFTS[f].powers) g[p.id] = this.level(f) >= p.at; return g;
  }
  get powers() { return ORDER.flatMap((f) => GIFTS[f].powers.filter((p) => this.level(f) >= p.at).map(() => f)); }
}

/* ------------------------------------------------- burning ground and puddles */

const RINGS = 5, ROUND = 26, MANY = 9;
const patchVert = `varying vec2 vQ; varying vec3 vP; void main() { vQ = uv; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const patchFrag = `varying vec2 vQ; varying vec3 vP; uniform float uFire, uAge, uLeft; ${glsl}
  void main() {
    float r = length(vQ), a = atan(vQ.x, vQ.y), open = min(1.0, uAge * 6.0) * smoothstep(0.0, 0.5, uLeft), n = fbm(vP.xz * 1.7 + vec2(0.0, uTime * mix(0.12, 0.9, uFire)));
    if (r > open * (0.78 + 0.34 * (n - 0.35))) discard;
    float edge = r / max(0.01, open);
    if (uFire > 0.5) {
      float lick = fbm(vP.xz * 3.2 - vec2(uTime * 0.7, uTime * 1.6)) + (1.0 - edge) * 0.35;
      vec3 c = mix(vec3(0.42, 0.09, 0.10), vec3(0.93, 0.27, 0.13), step(0.46, lick)); c = mix(c, vec3(1.0, 0.62, 0.20), step(0.62, lick)); c = mix(c, vec3(1.0, 0.93, 0.56), step(0.80, lick));
      gl_FragColor = vec4(c, mix(0.75, 0.2, step(0.46, lick)));
    } else {
      float wave = abs(fract(edge * 2.2 - uTime * 0.45 + n * 0.5) - 0.5);
      vec3 c = mix(vec3(0.13, 0.42, 0.62), vec3(0.27, 0.68, 0.86), step(0.42, n + 0.2 * (1.0 - edge))); c = mix(c, vec3(0.86, 0.98, 1.0), step(wave, 0.035) * 0.8 + step(0.74, n));
      gl_FragColor = vec4(c, 0.86);
    }
  }`;

export class Patches {
  constructor(scene) {
    const index = [], uv = [0, 0]; for (let i = 1; i <= RINGS; i++) for (let j = 0; j < ROUND; j++) { const a = (j / ROUND) * 6.2832; uv.push(Math.sin(a) * i / RINGS, Math.cos(a) * i / RINGS); }
    const at = (i, j) => (i ? 1 + (i - 1) * ROUND + (j % ROUND) : 0); for (let i = 0; i < RINGS; i++) for (let j = 0; j < ROUND; j++) { index.push(at(i, j), at(i + 1, j), at(i + 1, j + 1)); if (i) index.push(at(i, j), at(i + 1, j + 1), at(i, j + 1)); }
    this.uv = uv;
    this.all = Array.from({ length: MANY }, () => {
      const g = new THREE.BufferGeometry(); g.setIndex(index); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(uv.length / 2 * 3), 3));
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: patchVert, fragmentShader: patchFrag, side: THREE.DoubleSide, uniforms: { ...shared, uFire: { value: 0 }, uAge: { value: 0 }, uLeft: { value: 0 } } }));
      m.frustumCulled = false; m.visible = false; scene.add(m); return { m, u: m.material.uniforms, left: 0 };
    });
  }
  get meshes() { return this.all.map((p) => p.m); }
  put(kind, x, z, r, life) {
    const p = this.all.reduce((a, b) => (a.left < b.left ? a : b)), q = p.m.geometry.attributes.position;
    for (let i = 0; i < q.count; i++) { const px = x + this.uv[i * 2] * r * 1.15, pz = z + this.uv[i * 2 + 1] * r * 1.15; q.setXYZ(i, px, terrainHeight(px, pz) + 0.09, pz); }
    q.needsUpdate = true; Object.assign(p, { kind, x, z, r, left: life, puff: 0 }); p.u.uFire.value = kind === 'fire' ? 1 : 0; p.u.uAge.value = 0; p.u.uLeft.value = life; p.m.visible = true;
  }
  update(dt, game) {
    for (const p of this.all) {
      if (p.left <= 0) continue; p.left -= dt; p.u.uAge.value += dt; p.u.uLeft.value = p.left; if (p.left <= 0) { p.m.visible = false; continue; }
      for (const s of game.spirits) if (s.solid && s.air <= 0 && Math.hypot(s.position.x - p.x, s.position.z - p.z) < p.r + s.def.radius * 0.5) { if (p.kind === 'fire') s.burn = Math.max(s.burn, 0.5); else s.mire = 0.25; }
      if ((p.puff -= dt) < 0) { const fire = p.kind === 'fire', a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * p.r * 0.85, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; p.puff = fire ? 0.05 : 0.22; if (p.left > 0.4) game.flourish.put(3, x, terrainHeight(x, z) + 0.15, z, 0, fire ? 1.5 + Math.random() : 0.7, 0, fire ? ['#ffd060', '#ff8a3a', '#ff5a2a'][Math.floor(Math.random() * 3)] : '#d8f6ff', fire ? 0.06 + Math.random() * 0.06 : 0.05, fire ? 0.5 : 0.6, { drag: 0.4 }); }
    }
  }
  clear() { for (const p of this.all) { p.left = 0; p.m.visible = false; } }
}

/* ----------------------------------------------------------- a twin of shadow */

export class Twin {
  constructor(scene, slime) {
    const body = slime.soft.children.find((o) => o.material === slime.paint); this.slime = slime; this.position = new THREE.Vector3(); this.t = 0; this.hop = 0;
    const m = slime.paint.clone(); Object.assign(m.uniforms, shared); m.uniforms.uForm = slime.paint.uniforms.uForm; m.uniforms.uDeep.value = new THREE.Color('#2b1f52'); m.uniforms.uMid.value = new THREE.Color('#7a5cc4'); m.uniforms.uPale.value = new THREE.Color('#d9c6ff'); m.uniforms.uKin.value = slime.paint.uniforms.uKin.value.map(() => new THREE.Vector4());
    this.mesh = new THREE.Mesh(body.geometry, m); this.mesh.visible = false; scene.add(this.mesh);
  }
  get on() { return this.t > 0; }
  show(at, heading) { this.position.copy(at); this.t = this.life = 3.2; this.hop = 1; this.mesh.position.copy(at); this.mesh.rotation.y = heading; this.mesh.visible = true; }
  struck() { this.hop = 1; }
  update(dt, gone) {
    if (!this.on) return; this.t -= dt; this.hop = Math.max(0, this.hop - dt * 3); const k = Math.min(1, (this.life - this.t) * 7) * Math.min(1, this.t * 6), w = Math.sin(this.hop * 9) * this.hop * 0.22; this.mesh.scale.set(1 + w, 1 - w, 1 + w).multiplyScalar(Math.max(0.01, k) * this.slime.size); this.mesh.material.uniforms.uJoy.value = 1;
    if (this.t <= 0) { this.mesh.visible = false; gone(); }
  }
  end() { this.t = 0; this.mesh.visible = false; }
}
