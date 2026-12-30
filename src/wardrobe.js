// What the slime can wear, what it costs, and the Glims that pay for it. Looks only: nothing here changes a fight.
import * as THREE from 'three';
import { toon } from './paint.js';
import { tuft } from './head.js';
import { Ribbon } from './people.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// deep, mid and pale paint the jelly; the first of each kind is free and always owned
export const KINDS = [
  { id: 'body', name: 'Colour', items: [
    { id: 'peach', name: 'Peach', cost: 0, hue: ['#c9463f', '#ff8f5e', '#ffe2a0'] },
    { id: 'mint', name: 'Mint', cost: 60, hue: ['#1f7d6b', '#5fcfa4', '#e4ffd0'] },
    { id: 'sky', name: 'Sky', cost: 80, hue: ['#2b62a8', '#6fb8ee', '#e4faff'] },
    { id: 'rose', name: 'Rose', cost: 100, hue: ['#b0356a', '#ff8fb4', '#ffe6e4'] },
    { id: 'moon', name: 'Moonlight', cost: 220, hue: ['#4a5478', '#b4bfdd', '#ffffff'] }] },
  { id: 'sprout', name: 'Sprout', items: [
    { id: 'leaves', name: 'Two leaves', cost: 0 },
    { id: 'daisy', name: 'Daisy', cost: 80 },
    { id: 'clover', name: 'Lucky clover', cost: 120 },
    { id: 'lamp', name: 'Little lantern', cost: 250 }] },
  { id: 'eyes', name: 'Eyes', items: [
    { id: 'round', name: 'Round', cost: 0 },
    { id: 'sleepy', name: 'Sleepy', cost: 80 },
    { id: 'star', name: 'Starry', cost: 150 }] },
  { id: 'sash', name: 'Sash', items: [
    { id: 'none', name: 'No sash', cost: 0 },
    { id: 'river', name: 'River sash', cost: 80, hue: ['#2f7f7c', '#a5e0b0'] },
    { id: 'festival', name: 'Festival sash', cost: 120, hue: ['#a8263a', '#ff7a5e'] },
    { id: 'gold', name: 'Golden sash', cost: 200, hue: ['#b5701a', '#ffe06a'] }] },
  { id: 'trail', name: 'Trail', items: [
    { id: 'none', name: 'No trail', cost: 0 },
    { id: 'petals', name: 'Petals', cost: 100, hue: ['#ff9ac0', '#ffe0ec', '#ff7a9a'] },
    { id: 'drops', name: 'Dew drops', cost: 140, hue: ['#7fe0e8', '#d8fbff', '#5fb8ee'] },
    { id: 'notes', name: 'Music notes', cost: 180, hue: ['#ffd45a', '#ff9a5a', '#c99af0'] }] },
];
export const item = (kind, id) => KINDS.find((k) => k.id === kind)?.items.find((i) => i.id === id);
const first = () => Object.fromEntries(KINDS.map((k) => [k.id, k.items[0].id]));
const GIFT = 60; // enough for one small thing on the first visit

// Glims for lighting a gate's lantern: more further on, a little more for holding it well and for eating plenty
export const gateGlims = (stage, marks, eaten) => [5, 10, 15, 20, 30][stage] + marks + Math.floor(eaten / 4);

// The purse and the wardrobe, remembered between visits. Anything unreadable falls back to a fresh start
export class Purse {
  constructor(store = localStorage) {
    this.store = store; let s = {}; try { s = JSON.parse(store.getItem('wardrobe')) ?? {}; } catch { /* start fresh */ }
    this.glims = Number.isFinite(s.glims) ? Math.max(0, Math.floor(s.glims)) : GIFT;
    this.owned = new Set((Array.isArray(s.owned) ? s.owned : []).filter((k) => typeof k === 'string' && item(...k.split('/'))));
    this.worn = first(); for (const k in this.worn) if (this.owns(k, s.worn?.[k])) this.worn[k] = s.worn[k];
  }
  owns(kind, id) { const i = item(kind, id); return !!i && (i.cost === 0 || this.owned.has(`${kind}/${id}`)); }
  save() { try { this.store.setItem('wardrobe', JSON.stringify({ glims: this.glims, owned: [...this.owned], worn: this.worn })); } catch { /* private window: lasts until it closes */ } }
  earn(n) { n = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0; this.glims += n; this.save(); this.changed?.(); return n; }
  buy(kind, id) { const i = item(kind, id); if (!i || this.owns(kind, id) || this.glims < i.cost) return false; this.glims -= i.cost; this.owned.add(`${kind}/${id}`); this.wear(kind, id); return true; }
  wear(kind, id) { if (!this.owns(kind, id)) return false; this.worn[kind] = id; this.save(); return true; }
}

// Puts the clothes on
export class Outfit {
  constructor(scene, hero) {
    this.hero = hero; const s = (this.slime = hero.slime), soft = s.soft, paint = (shade, lit, glow, emit = 0) => toon({ shade, lit, glow, texture: 0.25, side: THREE.DoubleSide, alwaysLit: 1, emit });
    const group = (at, parts) => { const g = new THREE.Group(); g.position.copy(at); for (const [geo, m] of parts) { const o = new THREE.Mesh(geo, m); o.layers.enable(1); g.add(o); } g.visible = false; return g; };
    const stem = () => [tuft([V(0, -0.05, 0), V(0.01, 0.08, 0), V(0.03, 0.17, 0)], 0.017, 1, V(0, 0, -1)), leaf], ball = (x, y, z, rx, ry, rz) => new THREE.SphereGeometry(1, 14, 10).scale(rx, ry, rz).translate(x, y, z);
    const leaf = paint('#2f7d47', '#d4f25e', '#8fd04a'), white = paint('#d9c6d8', '#fffdf2', '#fff6dc', 0.15), yolk = paint('#e08a1a', '#ffd84a', '#ffc23a', 0.2), green = paint('#2a8a4a', '#8fe06a', '#6fd05a', 0.1), glow = paint('#ff9a3a', '#fff0a0', '#ffe08a', 1), red = paint('#8a2a30', '#d8524a', '#c9402f');
    // The sprout turns with the head, so the others hang from the same stalk
    this.leaves = s.sprout.children.slice();
    const petal = (a) => new THREE.SphereGeometry(1, 12, 8).scale(0.085, 0.042, 0.026).translate(0.115, 0, 0).rotateZ(a).translate(0.03, 0.27, 0.02);
    const heart = (a) => [-1, 1].map((k) => [new THREE.SphereGeometry(1, 12, 8).scale(0.095, 0.062, 0.022).rotateZ(k * 0.42).translate(0.1, k * 0.04, 0).rotateZ(a).translate(0.03, 0.25, 0), green]);
    this.sprouts = {
      daisy: group(V(0, 0, 0), [stem(), ...Array.from({ length: 8 }, (_, i) => [petal(i * 0.785), white]), [ball(0.03, 0.27, 0.035, 0.062, 0.062, 0.035), yolk]]),
      clover: group(V(0, 0, 0), [stem(), ...[0.78, 2.35, 3.93, 5.5].flatMap(heart)]),
      lamp: group(V(0, 0, 0), [stem(), [tuft([V(0.03, 0.15, 0), V(0.05, 0.27, 0), V(0.16, 0.33, 0), V(0.23, 0.27, 0)], 0.015, 1, V(0, 0, -1)), leaf], [ball(0.235, 0.15, 0, 0.088, 0.098, 0.088), glow], [new THREE.CylinderGeometry(0.052, 0.052, 0.032, 12).translate(0.235, 0.25, 0), red], [new THREE.CylinderGeometry(0.052, 0.052, 0.032, 12).translate(0.235, 0.05, 0), red]]),
    };
    for (const g of Object.values(this.sprouts)) { g.scale.setScalar(1.25); s.sprout.add(g); }
    // A sash: a band round the middle, a knot, and two tails that catch the wind
    const cloth = (this.cloth = toon({ shade: '#2f7f7c', lit: '#a5e0b0', glow: '#ffe0a0', side: THREE.DoubleSide, texture: 0 }));
    this.band = group(V(0, 0.275, 0), [[new THREE.TorusGeometry(0.548, 0.05, 8, 48).scale(1, 1, 1.5).rotateX(Math.PI / 2), cloth], [ball(0, 0, -0.6, 0.1, 0.08, 0.07), cloth], ...[-1, 1].map((k) => [new THREE.SphereGeometry(1, 14, 10).scale(0.15, 0.085, 0.04).rotateZ(k * 0.35).translate(k * 0.15, 0.05, -0.62), cloth])]); this.band.rotation.x = 0.2; soft.add(this.band); // low in front, clear of the mouth, and high behind
    this.tie = new THREE.Group(); this.tie.position.set(0, 0.38, -0.62); soft.add(this.tie);
    this.tails = [[0.95, 0.1], [0.7, 0.085]].map(([length, width]) => { const r = new Ribbon(this.tie, cloth, { length, width, links: 10, wind: 0.25 }); r.mesh.visible = false; scene.add(r.mesh); return r; });
    this.next = 0; this.on = first();
  }
  // worn: { body, sprout, eyes, sash, trail }
  wear(worn) {
    this.on = { ...worn }; this.changed?.(); const hue = item('body', worn.body).hue, root = document.documentElement.style;
    for (const p of [this.slime.paint, this.slime.jelly]) ['uDeep', 'uMid', 'uPale'].forEach((u, i) => p.uniforms[u].value.set(hue[i]));
    // The drawn slime on every notice and window matches
    const mix = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
    if (worn.body === 'peach') for (const k of ['--s1', '--s2', '--s3']) root.removeProperty(k); else { root.setProperty('--s1', mix(hue[1], hue[2], 0.4)); root.setProperty('--s2', hue[1]); root.setProperty('--s3', mix(hue[1], hue[0], 0.25)); }
    this.leaves.forEach((o) => { o.visible = worn.sprout === 'leaves'; }); for (const k in this.sprouts) this.sprouts[k].visible = k === worn.sprout;
    this.slime.ownEyes = { round: 0, sleepy: 1, star: 2 }[worn.eyes];
    const sash = item('sash', worn.sash).hue; if (sash) { this.cloth.uniforms.uShade.value.set(sash[0]); this.cloth.uniforms.uLit.value.set(sash[1]); }
  }
  // moving: how fast it goes. quiet: the opening picture has a sash of its own
  update(dt, t, flourish, { moving = 0, quiet = false, show = false } = {}) {
    const seen = !this.hero.human && this.slime.root.visible, sash = seen && !quiet && this.on.sash !== 'none', h = this.slime.root.rotation.y; this.band.visible = sash;
    this.tails.forEach((r, i) => { if (sash && !r.mesh.visible) r.fresh = true; r.mesh.visible = sash; if (sash && dt > 0) r.update(dt, t + i, V(-Math.sin(h + (i ? 0.35 : -0.25)), 0.1, -Math.cos(h + (i ? 0.35 : -0.25)))); });
    const trail = item('trail', this.on.trail).hue; if (!trail || !seen || !(moving > 1.5 || show) || (this.next -= dt) > 0) return;
    this.next = show ? 0.09 : 0.075; const p = this.slime.root.position, a = Math.random() * 6.28, r = show ? 0.75 : 0.3, colour = trail[Math.floor(Math.random() * 3)], R = Math.random;
    const kind = { petals: 0, notes: 1, drops: 3 }[this.on.trail], size = { petals: 0.1, notes: 0.2, drops: 0.07 }[this.on.trail];
    flourish.put(kind, p.x + Math.sin(a) * r, p.y + 0.15 + R() * 0.5, p.z + Math.cos(a) * r, (R() - 0.5) * 0.7, 0.7 + R() * 0.6, (R() - 0.5) * 0.7, colour, size * (0.8 + R() * 0.5), 0.9 + R() * 0.4, { g: kind === 3 ? 2.4 : 0.6, drag: 0.9 });
  }
}
