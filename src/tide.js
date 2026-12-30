// The drowned road's own rule. A bell warns, then the low ground floods for a while. Over deep water fire dies,
// and heavy blows send out waves that trip whoever is standing in it, unless they jump.
import * as THREE from 'three';
import { DEEP, HIGH, LOW, depthAt, footing, shared, terrainHeight } from './paint.js';

const { clamp, damp, lerp } = THREE.MathUtils, WARN = 3.2, SPEED = 6.5, FAR = 8.5, FLY = 1.05;
const WATER = ['#e8fbff', '#9fdcea', '#4fa8bc'];

export class Tide {
  constructor(game) { this.g = game; this.waves = []; this.lobs = []; this.pads = []; this.k = 0; this.reset(); }
  reset() { this.state = 'off'; this.t = 0; this.waves = []; for (const p of [...this.lobs, ...this.pads]) this.g.scene.remove(p.mesh); this.lobs = []; this.pads = []; shared.uWaves.value.forEach((w) => w.set(0, 0, 0, 0)); }
  get on() { return !!this.g.road.tide; }
  get high() { return this.k > 0.6; }
  // How far to the next change, 0 to 1, for the gauge
  get due() { const s = this.g.road.tide?.[this.g.stage]; return !s || this.state === 'off' ? 0 : this.state === 'warn' ? 1 : clamp(1 - this.t / (this.state === 'high' ? s.high : s.low), 0, 1); }
  start() { if (!this.on) return; const s = this.g.road.tide[this.g.stage]; this.state = this.g.stage === 4 ? 'warn' : 'low'; this.t = this.g.stage === 4 ? WARN : s.low; if (this.state === 'warn') this.warn(); }
  stop() { if (this.state !== 'off') { if (this.high) this.g.sound.wash(false); this.state = 'off'; } }
  warn() {
    const g = this.g; g.sound.toll(); this.state = 'warn'; this.t = WARN; this.rung = 1; g.ui.tideComing();
    if (!this.told) { this.told = true; g.ui.meet('The bell', 'The low ground will flood. Heavy hits make waves there. Jump over them'); }
  }
  // Someone rang the bell: the water comes now, or stays longer
  call() { if (this.state === 'low') this.warn(); else if (this.state === 'high') this.t += 6; }

  deep(x, z) { return depthAt(x, z) > DEEP && !this.pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.r); }
  // Standing in it, and not in the air
  wading(who) { const p = who.position; return p.y - footing(p.x, p.z) < 0.35 && this.deep(p.x, p.z); }
  // Lily pads bear your weight
  floor(x, z) { let y = footing(x, z); for (const p of this.pads) if (Math.hypot(p.x - x, p.z - z) < p.r) y = Math.max(y, shared.uWater.value + 0.05); return y; }

  wave(x, z, by, r = 1.5) { if (!this.on || depthAt(x, z) < DEEP) return; this.waves.push({ x, z, r, by, hit: new Set([by]) }); this.g.sound.splash(true); this.g.splash(x, z, 26); }
  steam(at) { const g = this.g; g.bursts.spray({ x: at.x, y: at.y, z: at.z }, ['#ffffff', '#dfe6ee', '#b9c4d6'], 16, { speed: 1.4, up: 2.6, size: 0.16, life: 1, gravity: -1 }); g.sound.fizz(); if (!this.saidFire) { this.saidFire = true; g.ui.say('Fire dies over deep water.', ''); } }

  lob(s, atk) { // a pad thrown in a high arc
    const g = this.g, to = s.prey.position.clone(), a = Math.random() * 6.28, off = s.prey === g.hero ? 0.35 : 0; to.x += Math.cos(a) * off; to.z += Math.sin(a) * off;
    const mesh = new THREE.Mesh(this.shape ??= new THREE.CylinderGeometry(1, 0.86, 0.13, 20, 1, false, 0.2, 5.9), this.paint ??= g.padPaint()); mesh.scale.setScalar(0.55); g.scene.add(mesh);
    this.lobs.push({ mesh, from: s.position.clone().setY(s.position.y + 1.7), to, t: 0, who: s.prey, by: s, atk }); g.strokes.ring(to, 1.5, { edge: '#ffb45a', core: '#fff6dc', life: FLY }); g.sound.dash();
  }
  land(l) {
    const g = this.g, { to, atk } = l, ground = terrainHeight(to.x, to.z), at = { x: to.x, y: ground + 0.2, z: to.z }; g.strokes.ring(to, 1.9, { edge: '#3f9f7a', core: '#e8ffd6' }); g.sound.splash(false);
    let eaten = false; for (const who of [g.hero, g.traveller]) { const p = who.position; if (Math.hypot(p.x - to.x, p.z - to.z) < 1.55 && p.y - footing(p.x, p.z) < 1.2 && g.blow(who, atk, null, l.from.x, l.from.z, l.by) === 'eaten') eaten = true; }
    if (!eaten && depthAt(to.x, to.z) > 0.05 && this.pads.length < 6) { l.mesh.scale.set(1.35, 1, 1.35); l.mesh.rotation.set(0, Math.random() * 6, 0); this.pads.push({ x: to.x, z: to.z, r: 1.35, t: 14, mesh: l.mesh }); g.splash(to.x, to.z, 16); }
    else { g.scene.remove(l.mesh); g.bursts.spray(at, ['#7fc27a', '#3f7f6a', '#ffb0c4'], 16, { speed: 4, up: 3, size: 0.09 }); }
  }

  update(dt) {
    const g = this.g; if (!this.on) return;
    if (this.state !== 'off') {
      const s = g.road.tide[g.stage]; this.t -= dt;
      if (this.state === 'warn' && this.rung < 3 && this.t < WARN - this.rung * 1.05) { this.rung++; g.sound.toll(); }
      if (this.t <= 0) {
        if (this.state === 'low') this.warn();
        else if (this.state === 'warn') { this.state = 'high'; this.t = s.high; g.sound.wash(true); if (!this.toldHigh && g.stage < 4) { this.toldHigh = true; g.ui.say('The water is up. Fire dies in it.', ''); } }
        else { this.state = 'low'; this.t = s.low; g.sound.wash(false); this.ebb = true; }
      }
    }
    const was = this.k; this.k = clamp(this.k + (this.state === 'high' ? dt / 1.8 : -dt / 2.2), 0, 1); shared.uTide.value = this.k; shared.uWater.value = lerp(LOW, HIGH, this.k * this.k * (3 - 2 * this.k));
    if (this.ebb && this.k < 0.25) { this.ebb = false; const b = g.boss; if (b?.alive && b.name === 'eater') { b.strand(s_(g).low - 1.5); g.ui.title('It is stranded!', 'Hit it now'); g.sound.thump(true); g.shake = 0.4; } }
    if (was < 0.5 && this.k >= 0.5) for (const s of g.spirits) if (s.solid && this.deep(s.position.x, s.position.z)) g.splash(s.position.x, s.position.z, 5);

    for (const w of this.waves) {
      w.r += SPEED * dt; const near = (p) => Math.abs(Math.hypot(p.x - w.x, p.z - w.z) - w.r) < 0.5;
      if (!w.hit.has(g.hero) && near(g.hero.position)) { w.hit.add(g.hero); if (this.wading(g.hero)) g.trip(w); else if (this.deep(g.hero.position.x, g.hero.position.z) || this.pads.length) g.gain(9, 'jump'); }
      for (const s of g.spirits) if (!w.hit.has(s) && s.alive && !s.def.boss && s.air <= 0 && near(s.position)) { w.hit.add(s); if (!this.deep(s.position.x, s.position.z)) continue; const dx = s.position.x - w.x, dz = s.position.z - w.z, d = Math.hypot(dx, dz) || 1; if (s.flush()) { g.splash(s.position.x, s.position.z, 20); g.gain(10, 'flush'); continue; } if (s.solid) { g.land(s, { dmg: 0.6, poise: 4, dx: dx / d, dz: dz / d, force: 0.35, breaks: true }); s.wait += 0.6; } }
    }
    this.waves = this.waves.filter((w) => w.r < FAR);
    shared.uWaves.value.forEach((v, i) => { const w = this.waves[this.waves.length - 1 - i]; if (w) v.set(w.x, w.z, w.r, clamp((FAR - w.r) / 3, 0, 1)); else v.w = 0; });

    for (const l of this.lobs) { l.t += dt; const k = Math.min(1, l.t / FLY); l.mesh.position.set(lerp(l.from.x, l.to.x, k), lerp(l.from.y, terrainHeight(l.to.x, l.to.z) + 0.1, k) + Math.sin(k * 3.14) * 2.6, lerp(l.from.z, l.to.z, k)); l.mesh.rotation.set(Math.sin(k * 6) * 0.5, l.t * 9, 0.3); if (k >= 1) { l.done = true; this.land(l); } }
    this.lobs = this.lobs.filter((l) => !l.done);
    for (const p of this.pads) { p.t -= dt; const on = Math.hypot(g.hero.position.x - p.x, g.hero.position.z - p.z) < p.r; p.dip = damp(p.dip ?? 0, on ? 0.05 : 0, 8, dt); p.mesh.position.set(p.x, shared.uWater.value + 0.02 - p.dip - Math.max(0, 1 - p.t) * 0.3, p.z); if (p.t < 0) g.scene.remove(p.mesh); }
    this.pads = this.pads.filter((p) => p.t > 0);

    // Wading throws up drops
    if ((this.drip = (this.drip ?? 0) - dt) < 0) { this.drip = 0.16; const p = g.hero.position, moved = this.was ? Math.hypot(p.x - this.was.x, p.z - this.was.z) : 0; this.was = { x: p.x, z: p.z }; if (moved > 0.35 && moved < 3 && depthAt(p.x, p.z) > 0.03 && p.y - footing(p.x, p.z) < 0.2) g.bursts.spray({ x: p.x, y: terrainHeight(p.x, p.z) + 0.05, z: p.z }, WATER, 4, { speed: 1.4, up: 2, size: 0.05, life: 0.4, gravity: 9, spread: 0.3 }); }
  }
}
const s_ = (g) => g.road.tide[g.stage];
export const FLIGHT_OF_PAD = FLY, WAVE_SPEED = SPEED;
