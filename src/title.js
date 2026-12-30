// The opening picture: the slime bounds down the road, thrilled, and the traveller runs after it.
import * as THREE from 'three';
import { footing, pathX, shared, terrainHeight, toon } from './paint.js';
import { Ribbon } from './people.js';
const { clamp, damp } = THREE.MathUtils;
const WIDE = 3.9, TALL = 2.72, MIDDLE = 1.05; // the room the two of them need, in metres, and how high its middle is
const FROM = 4, TO = -112, SPEED = 4.7, LEAP = 1.02, UP = 0.86, HIGH = 0.95, BEHIND = 2.35;
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Title {
  constructor({ scene, camera, hero, traveller, game, view, shade }) {
    Object.assign(this, { scene, camera, hero, traveller, game, view, shade, z: FROM, t: 0.3, on: true, step: 0 });
    // A long sash tied round the slime, which the traveller has just lost hold of
    const cloth = toon({ shade: '#2f7f7c', lit: '#a5e0b0', glow: '#7fe0c8', side: THREE.DoubleSide, texture: 0 }), soft = hero.slime.soft;
    this.band = new THREE.Mesh(new THREE.TorusGeometry(0.505, 0.04, 8, 48).rotateX(Math.PI / 2), cloth); this.band.position.y = 0.2; soft.add(this.band);
    this.tie = new THREE.Group(); this.tie.position.set(0, 0.24, -0.56); soft.add(this.tie);
    this.sash = new Ribbon(this.tie, cloth, { length: 1.5, width: 0.12, links: 16, wind: 0.25 }); scene.add(this.sash.mesh);
    // Drops of worry
    const wet = toon({ shade: '#2f8fd0', lit: '#7fd0f5', glow: '#7fd0f5', texture: 0, alwaysLit: 1, emit: 0.3 });
    this.drops = [[-1, 0.5], [-0.72, 0.95], [0.72, 0.95], [1, 0.5]].map(([x, y], i) => {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8).scale(0.7, 1.7, 0.7), wet), a = Math.atan2(x, y); o.rotation.z = -a; o.userData = { x: Math.sin(a), y: Math.cos(a), i }; traveller.head.add(o); return o;
    });
    if (traveller.staff) traveller.staff.visible = false;
    this.place();
  }
  place() { this.z = FROM; this.yaw = null; this.traveller.ribbons.forEach((r) => { r.fresh = true; }); this.sash.fresh = true; }
  // The part of the window the words leave free: under the name, beside the menu and over the controls. On a narrow window, between the name and the menu
  free() {
    if (this.room && this.t < this.look && this.room.w === innerWidth && this.room.h === innerHeight) return this.room; this.look = this.t + 0.5;
    const box = (q) => document.querySelector(`#start ${q}`)?.getBoundingClientRect(), name = box('h1'), menu = box('.menu'), help = box('.help'), w = innerWidth, h = innerHeight; if (!name?.height || !menu?.height) return this.room ?? { l: 0, r: w, t: h * 0.25, b: h * 0.7, w, h };
    const beside = w - menu.right > w * 0.4, top = name.bottom + 6, low = (beside ? (help?.height ? help.top : h * 0.9) : menu.top) - 4;
    return (this.room = { l: beside ? menu.right + 10 : 0, r: w, t: top, b: Math.max(low, top + h * 0.2), w, h });
  }
  end() {
    if (!this.on) return; this.on = false; this.camera.clearViewOffset();
    this.band.visible = this.sash.mesh.visible = false; this.drops.forEach((d) => { d.visible = false; });
    if (this.traveller.staff) this.traveller.staff.visible = true;
    this.traveller.ribbons.forEach((r) => { r.fresh = true; }); this.hero.slime.joy = 0;
  }
  // Back from a journey: the same picture again
  start() {
    this.on = true; this.high = undefined; this.flew = false; this.hero.slime.show = null; this.traveller.root.visible = true;
    this.band.visible = this.sash.mesh.visible = true; this.drops.forEach((d) => { d.visible = true; }); if (this.traveller.staff) this.traveller.staff.visible = false; this.place();
  }
  dust(p, n, size) { if (shared.uWater.value > footing(p.x, p.z) + 0.03) { this.game.splash(p.x, p.z, n); return; } this.wisps(p, n, size); }
  wisps(p, n, size) { this.game.bursts.spray({ x: p.x, y: p.y + 0.1, z: p.z }, ['#e6cda0', '#fff0cf', '#d9b98a'], n, { speed: 0.9, up: 0.8, size, life: 0.75, gravity: 0.6, dz: 0.8, spread: 0.18 }); }
  // The wardrobe: the slime alone on the road, close up, on whichever side the window leaves free
  fit(on) {
    if (on) this.camera.clearViewOffset();
    const { hero, traveller: tr } = this;
    if (on) { this.kept = { at: hero.position.clone(), heading: hero.heading, human: hero.human, tr: tr.root.visible, near: this.camera.near, fov: this.camera.fov }; hero.become(false); hero.wear({}); for (const p of hero.traits?.pieces ?? []) p.was = p.g.visible; this.trait(false); hero.position.set(pathX(0.5), footing(pathX(0.5), 0.5), 0.5); this.stand = hero.position.clone(); this.toy?.reset(); this.fitT = 0; }
    else if (this.kept) { this.toy?.reset(); this.hero.slime.show = null; hero.position.copy(this.kept.at); hero.heading = this.kept.heading; this.trait(true); this.game.dress(); this.kept = null; }
    tr.root.visible = !on; tr.ribbons.forEach((r) => { r.mesh.visible = !on; r.fresh = true; }); this.sash.fresh = true; this.sash.mesh.visible = this.band.visible = !on && this.on;
  }
  trait(on) { for (const p of this.hero.traits?.pieces ?? []) p.g.visible = on && p.was; }
  fitting(dt, time) {
    const { hero, camera, toy } = this, p = this.stand, wide = innerWidth >= 760, fov = 34, half = Math.tan((fov * Math.PI) / 360); this.fitT += dt; this.shade(0);
    const busy = toy && toy.showing && toy.showing !== 'rest', to = busy ? 0.42 + toy.sway * Math.sin(this.fitT * 9) * 0.12 : 0.35 + Math.sin(this.fitT * 0.7) * 0.55, turnBack = this.back && !busy ? Math.PI * 0.82 : 0; hero.heading += turn(hero.heading, to + turnBack) * (1 - Math.exp(-5 * dt));
    if (toy) { toy.update(dt); hero.position.copy(p).add(toy.at); } hero.update(dt, time, { happy: true, air: toy?.at.y ?? 0, vy: toy && !toy.held ? toy.vel.y * 0.5 : 0, lean: toy ? toy.sway * Math.sin(this.fitT * 7) * 0.07 : 0 }); toy?.apply(); this.trait(false);
    const dist = wide ? 4.3 : 5.2, y = p.y + 0.62, side = wide ? dist * half * camera.aspect * 0.52 : 0, down = wide ? 0.05 : dist * half * 0.5;
    camera.position.set(p.x + side, y - down + 0.85, p.z + dist); camera.lookAt(p.x + side, y - down, p.z);
    if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
  }
  update(dt, time) {
    const { hero, traveller: tr, camera, view } = this;
    this.z -= SPEED * dt; this.t += dt;
    this.shade(clamp(Math.max(1 - (FROM - this.z) / 1.6, 1 - (this.z - TO) / 2.4), 0, 1)); // dips at each end of the road
    if (this.z < TO) this.place();
    const way = (z) => Math.atan2(pathX(z - 0.6) - pathX(z + 0.6), -1.2), z = this.z, dir = way(z);
    this.yaw = this.yaw === null ? dir : this.yaw + turn(this.yaw, dir) * (1 - Math.exp(-2.2 * dt));

    // The slime: long happy leaps
    const k = (this.t % LEAP) / LEAP, s = clamp(k / UP, 0, 1), flying = k < UP, y = 4 * HIGH * s * (1 - s), vy = flying ? (4 * HIGH * (1 - 2 * s)) / (UP * LEAP) : 0;
    hero.position.set(pathX(z), footing(pathX(z), z) + y, z); hero.heading = dir - 0.5; // face half turned to us
    if (!flying && this.flew) { this.game.sound.bounce(0.17); hero.squash = 0.55; this.dust(hero.position, 9, 0.17); } this.flew = flying;
    hero.update(dt, time, { air: y, vy: vy * 0.7, happy: true, joy: 1, lean: flying ? -vy * 0.075 : 0 });
    this.sash.update(dt, time, new THREE.Vector3(-Math.sin(dir), 0.1, -Math.cos(dir)));

    // The traveller: flat out, one hand stretched after it
    const tz = z + BEHIND; tr.position.set(pathX(tz), footing(pathX(tz), tz), tz); tr.heading = way(tz);
    tr.update(dt, time, { speed: SPEED + 0.6, reach: 1, shout: true, lookAt: hero.position.clone().setY(tr.position.y + 1.75).lerp(camera.position, 0.45) });
    const step = Math.floor(tr.phase / Math.PI); if (step !== this.step) { this.step = step; this.dust(tr.position, 6, 0.14); }
    for (const o of this.drops) { const q = (time * 1.5 + o.userData.i * 0.27) % 1, r = 0.48 + q * 0.2; o.position.set(o.userData.x * r * 1.3, o.userData.y * r - 0.05, 0.05); o.scale.setScalar(Math.sin(q * Math.PI)); }

    // Camera: alongside and a little ahead, low, and just far enough off that both fit in the free part of the window
    const q = this.free(), fov = camera.aspect < 1 ? 52 : 38, half = Math.tan((fov * Math.PI) / 360), scale = Math.min((q.r - q.l) / WIDE, (q.b - q.t) / TALL), dist = clamp(q.h / (2 * half * scale), 4.6, 16);
    const mid = z + BEHIND * 0.5, fx = pathX(mid), fy = terrainHeight(fx, mid), a = this.yaw - Math.PI / 2 + 0.82;
    camera.position.set(fx + Math.sin(a) * dist, 0, mid + Math.cos(a) * dist);
    this.high = damp(this.high ?? 9, Math.max(fy + 1.25, terrainHeight(camera.position.x, camera.position.z) + 1.2), this.high === undefined ? 1e4 : 4, dt); camera.position.y = this.high;
    camera.lookAt(fx, fy + MIDDLE, mid); camera.setViewOffset(q.w, q.h, Math.round(q.w / 2 - (q.l + q.r) / 2), Math.round(q.h / 2 - (q.t + q.b) / 2), q.w, q.h);
    if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(); view.dist = dist;
  }
}
