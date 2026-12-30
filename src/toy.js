// Playing with the slime in the wardrobe: poke it, stroke it, pull it like dough, carry it about, or shake it silly.
import * as THREE from 'three';
const { clamp, damp } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAFFY = 0.8; // how far the skin stretches before the rest comes too

// joy: a big grin. shut: closed eyes. open: the mouth. cross: a frown. eyes: 3 dizzy, 4 squeezed tight, 5 happily closed
const FACES = {
  rest: {}, look: { open: 0.38 }, bliss: { eyes: 5, open: 0 }, giggle: { joy: 1, eyes: 4 }, ouch: { eyes: 4, open: 0.7 }, cross: { cross: 1, open: 0 },
  tug: { open: 0.9 }, strain: { eyes: 4, open: 1.5 }, whee: { joy: 1 }, dizzy: { eyes: 3, open: 0.55 }, splat: { eyes: 4, open: 0 },
};

export class Toy {
  // zone: the window's empty part. cry(name, how) is its voice, puff(kind, n) throws bits off it
  constructor(zone, camera, hero, { sound, cry, puff }) {
    Object.assign(this, { zone, camera, hero, sound, cry, puff, slime: hero.slime, body: hero.slime.soft.children[0], ray: new THREE.Raycaster(), plane: new THREE.Plane(), home: V() });
    this.reset();
    zone.addEventListener('pointerdown', (e) => { if (e.target !== zone || e.button > 0) return; this.point(e); if (this.over()) { zone.setPointerCapture?.(e.pointerId); this.grab(); } });
    zone.addEventListener('pointermove', (e) => { this.point(e); this.free = e.target === zone; });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, () => this.drop());
    zone.addEventListener('pointerleave', () => { this.free = false; }); addEventListener('blur', () => this.drop());
  }
  reset() { Object.assign(this, { held: false, free: false, m: new THREE.Vector2(9, 9), was: new THREE.Vector2(9, 9), at: V(), vel: V(), pull: V(), pullV: V(), want: V(), spot: V(0, 0.45, 0.45), t: 0, face: 'rest', faceT: 0, pokes: [], turns: [], way: 0, rub: 0, purr: 0, dizzy: 0, far: 0, stretched: false }); this.apply?.(0); }
  point(e) { this.m.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); }
  // Is the pointer on it? Measured on the screen, a little generously
  over() { const p = this.hero.slime.root.position, a = V(p.x, p.y + 0.42, p.z).project(this.camera), b = V(p.x, p.y + 1.02, p.z).project(this.camera), r = Math.abs(b.y - a.y); return Math.hypot((this.m.x - a.x) * this.camera.aspect, this.m.y - a.y) < r * 1.05; }
  // Where the pointer is, at the depth of the slime
  reach() { this.ray.setFromCamera(this.m, this.camera); return this.ray.ray.intersectPlane(this.plane, V()); }
  mood(face, t) { this.face = face; this.faceT = t; }

  grab() {
    this.ray.setFromCamera(this.m, this.camera); const hit = this.ray.intersectObject(this.body)[0], root = this.slime.root.position, p = hit?.point ?? V(root.x, root.y + 0.45, root.z + 0.3);
    this.spot = this.slime.soft.worldToLocal(p.clone()); this.plane.setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(V()), p); this.from = this.reach() ?? p; this.start = this.at.clone();
    Object.assign(this, { held: true, heldT: 0, moved: 0, turns: [], way: 0, stretched: false }); this.want.set(0, 0, 0); this.slime.stretchV -= 2.5; this.sound.take('squish', { volume: 0.22, rate: 1.2 });
  }
  drop() {
    if (!this.held) return; this.held = false; const far = this.pull.length();
    if (this.moved < 0.1 && this.heldT < 0.35) this.poke();
    else if (far > 0.2) { this.pullV.addScaledVector(this.pull, -9); this.sound.take('pop', { volume: 0.3, rate: 1.1 }); this.sound.wobble(); if (this.dizzy <= 0) { this.mood('giggle', 0.9); this.cry('yay', { rate: 1.45, urgent: true }); } }
    this.want.set(0, 0, 0);
  }
  poke() {
    this.pokes = [...this.pokes.filter((q) => this.t - q < 2.6), this.t]; const n = this.pokes.length, d = this.camera.getWorldDirection(V());
    this.pullV.addScaledVector(d, 7); this.slime.stretchV -= 5; this.sound.wobble();
    if (n >= 7) { this.pokes = []; this.mood('giggle', 1.8); this.vel.y = 3.4; this.cry('yay', { rate: 1.6, urgent: true }); this.puff('note', 6); } // gives in and laughs
    else if (n >= 4) { this.mood('cross', 1.5); this.cry('call', { rate: 0.85, urgent: true }); }
    else { this.mood(n % 2 ? 'ouch' : 'giggle', 0.55); this.cry(n % 2 ? 'ouch' : 'hop', { rate: 1.3 + n * 0.06, urgent: true }); }
  }
  shaken() { this.dizzy = 2.8; this.turns = []; this.pokes = []; this.cry('call', { rate: 1.5, urgent: true }); this.puff('star', 8); }

  update(dt) {
    dt = Math.min(dt, 1 / 24); this.t += dt; const on = this.free && !this.held && this.over(), step = this.m.distanceTo(this.was) / Math.max(dt, 1e-3), dx = this.m.x - this.was.x;
    this.zone.classList.toggle('hold', this.held); this.zone.classList.toggle('near', on);
    if (this.held) {
      this.heldT += dt; const q = this.reach(); if (q) this.want.copy(q).sub(this.from);
      this.want.x = clamp(this.want.x, -2.2, 2.2); this.want.y = clamp(this.want.y, -0.5, 1.5); this.moved = Math.max(this.moved, this.want.length());
      // Shaking: quick changes of direction, one after another
      if (Math.abs(dx) > 0.012 && Math.sign(dx) !== this.way) { this.way = Math.sign(dx); this.turns = [...this.turns.filter((q) => this.t - q < 1.5), this.t]; if (this.turns.length >= 6 && this.dizzy <= 0) this.shaken(); }
    } else if (on && step > 7 && this.was.x < 5 && this.dizzy <= 0 && !(this.flick > 0)) { // a quick swish across it sends it sliding
      this.flick = 0.7; this.vel.x += Math.sign(dx) * 3.4; this.vel.y = Math.max(this.vel.y, 1.6); this.pullV.x += Math.sign(dx) * 6; this.mood('whee', 0.9); this.cry('yay', { rate: 1.35 }); this.sound.take('squish', { volume: 0.25 });
    }
    // Stroking: moving slowly over it
    this.pace = damp(this.pace ?? 0, step, 7, dt); if (on && this.pace > 0.07 && this.pace < 4) this.rub = Math.min(1.6, this.rub + dt); else this.rub = Math.max(0, this.rub - dt * 0.8);
    if (this.rub > 0.5 && this.faceT <= 0 && this.dizzy <= 0) { this.mood('bliss', 0.6); this.slime.stretchV += Math.sin(this.t * 9) * 0.12; if ((this.purr -= dt) <= 0) { this.purr = 1.5; this.cry('yum', { rate: 0.95, volume: 0.8 }); this.puff('petal', 3); } }
    this.flick = (this.flick ?? 0) - dt; this.was.copy(this.m);

    // The skin gives first. What it cannot give, the whole body follows
    const far = this.want.length(), skin = this.held && far > 0 ? this.want.clone().multiplyScalar((TAFFY * Math.tanh(far / TAFFY)) / far) : V();
    for (let left = dt; left > 1e-5; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.pullV.addScaledVector(skin.clone().sub(this.pull), (this.held ? 420 : 230) * h).multiplyScalar(Math.exp(-(this.held ? 26 : 6.5) * h)); this.pull.addScaledVector(this.pullV, h);
      if (this.held) { const go = this.start.clone().add(this.want).sub(skin); go.y = Math.max(0, go.y); this.vel.copy(go.sub(this.at)).multiplyScalar(14); this.at.addScaledVector(this.vel, h); }
      else { this.vel.y -= 15 * h; this.vel.x += -this.at.x * 9 * h; this.vel.z += -this.at.z * 9 * h; const rub = Math.exp(-(this.at.y > 0.02 ? 0.8 : 4.5) * h); this.vel.x *= rub; this.vel.z *= rub; this.at.addScaledVector(this.vel, h); }
      this.at.x = clamp(this.at.x, -1.7, 1.7); this.at.z = clamp(this.at.z, -0.7, 0.7);
      if (this.at.y <= 0) { if (this.vel.y < -1.6) this.land(-this.vel.y); this.at.y = 0; this.vel.y = Math.max(0, this.vel.y); }
    }
    if (this.pull.length() > 0.95) this.pull.setLength(0.95);
    const long = this.pull.length(); if (this.held && long > 0.48 && !this.stretched) { this.stretched = true; this.sound.take('squish', { volume: 0.3, rate: 0.8 }); if (this.dizzy <= 0) this.cry('ouch', { rate: 1.5, volume: 0.7 }); } else if (long < 0.25) this.stretched = false;
    if ((this.dizzy -= dt) > 0) this.sway = this.dizzy; else this.sway = 0;
    this.faceT -= dt; const now = this.dizzy > 0 ? 'dizzy' : this.faceT > 0 && !(this.held && this.moved > 0.1) ? this.face : this.held ? (this.at.y > 0.3 ? 'whee' : long > 0.5 ? 'strain' : 'tug') : on ? 'look' : 'rest';
    this.showing = now; this.apply(dt);
  }
  land(v) { this.slime.stretchV -= Math.min(8, v * 1.6); this.sound.bounce(); this.sound.take('squish', { volume: Math.min(0.4, v * 0.07) }); if (v > 2.6) { this.puff('dust', 6); if (this.dizzy <= 0) this.mood('splat', 0.5); if (v > 3.5) this.cry('ouch', { rate: 1.25 }); } }
  // Tells the slime's own drawing what is being done to it
  apply() {
    const s = this.slime, f = FACES[this.showing ?? 'rest'], u = s.paint.uniforms, q = s.soft.getWorldQuaternion(new THREE.Quaternion()).invert();
    u.uGrab.value.copy(this.spot); u.uPull.value.copy(this.pull).applyQuaternion(q);
    const top = clamp(1 - Math.hypot(this.spot.x, this.spot.y - 0.88, this.spot.z) / 0.9, 0, 1); s.sprout.position.set(0, 0.88, 0).addScaledVector(u.uPull.value, top * top);
    s.show = this.showing && this.showing !== 'rest' ? { ...f, gaze: this.gaze() } : null;
  }
  gaze() { const p = this.slime.root.position, a = V(p.x, p.y + 0.42, p.z).project(this.camera); return [clamp((this.m.x - a.x) * 0.16, -0.05, 0.05), clamp((this.m.y - a.y) * 0.1, -0.03, 0.035)]; }
}
