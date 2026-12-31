// Molting: the slime sheds its skin. Flavours start again from nothing, but food is worth more for good,
// and the new skin has something the old one had not. belly.js keeps the count; here are the forms, what they do, and the scene.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mode, words } from './touch.js';
const { clamp, smoothstep, lerp } = THREE.MathUtils;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Each keeps what those before it could do
export const FORMS = [
  { id: 'freckles', name: 'Freckled', trait: 'Sugar rush', text: 'Swallowing makes you fast for a moment' },
  { id: 'dipped', name: 'Dipped', trait: 'Second hop', text: 'Jump again in the air' },
  { id: 'crown', name: 'Crowned', trait: 'Royal shelter', text: 'Once a gate, the traveller is sheltered when he is nearly down' },
  { id: 'swirl', name: 'Swirled', trait: 'Big burp', text: 'Swallowing with E throws spirits back' },
  { id: 'bud', name: 'Budded', trait: 'Little helper', text: 'Once a gate, it gets you straight back up' },
];

/* ------------------------------------------------- how the forms are painted */

// Freckles sit on the skin: round from the front, how high, how big
const R = 0.56, SPOTS = [[0.66, 0.455, 0.034], [0.84, 0.4, 0.027], [0.85, 0.505, 0.023], [-0.66, 0.455, 0.034], [-0.84, 0.4, 0.027], [-0.85, 0.505, 0.023], [0.35, 0.7, 0.045], [2.55, 0.6, 0.075], [3.15, 0.71, 0.05], [3.6, 0.53, 0.062], [4.25, 0.64, 0.05], [1.9, 0.5, 0.05]].map(([a, y, r]) => {
  let u = 0.5; for (let i = 0; i < 12; i++) u -= (0.36 + 0.46 * u + 0.1 * u ** 5 - y) / (0.46 + 0.5 * u ** 4); const w = R * (1 - 0.16 * u * u) * Math.sqrt(1 - u * u); return [Math.sin(a) * w, y, Math.cos(a) * w, r];
});
const f = (n) => n.toFixed(4);
// For the slime's own paint (slime.js). uForm: which form it has reached, 0 for the first skin
export const SKIN = {
  head: `uniform float uForm; const vec4 SPOTS[${SPOTS.length}] = vec4[${SPOTS.length}](${SPOTS.map((s) => `vec4(${s.map(f).join()})`).join()});`,
  body: `if (uForm > 0.5 && uFace > 0.5) {
      float round_ = atan(vL.x, vL.z);
      if (uForm > 3.5) { // a ribbon of cream winding up inside, clear of the face
        float s = abs(fract(round_ / 6.2832 + vL.y * 1.55 - uTime * 0.05) - 0.5), clear = vL.z > 0.0 ? smoothstep(0.30, 0.36, length((vL.xy - vec2(0.0, 0.41)) * vec2(1.0, 1.55))) : 1.0;
        col = mix(col, mix(uPale, vec3(1.0, 0.98, 0.9), 0.35), smoothstep(0.115, 0.095, s + brush * 0.03) * 0.85 * clear); col = mix(col, mix(uDeep, uMid, 0.35), smoothstep(0.025, 0.012, abs(s + brush * 0.03 - 0.118)) * 0.6 * clear);
      }
      if (uForm > 1.5) { // dipped in cream, with a wavy edge
        float d = vL.y - 0.265 - 0.034 * sin(round_ * 6.0 + 0.8) - 0.012 * sin(round_ * 11.0);
        col = mix(col, mix(uPale, vec3(1.0, 0.98, 0.9), 0.8) * mix(0.88, 1.0, smoothstep(-0.2, 0.55, ndl)), smoothstep(0.006, -0.006, d)); col = mix(col, uDeep, smoothstep(0.02, 0.008, abs(d - 0.008)) * 0.65);
      }
      for (int i = 0; i < ${SPOTS.length}; i++) col = mix(col, mix(uDeep, uMid, 0.12), smoothstep(1.06, 0.9, distance(vL, SPOTS[i].xyz) / SPOTS[i].w) * 0.8);
    }`,
};

// What cannot be painted on: a crown of jelly drops, and a bud. The bud is the slime itself again, very small, so it blinks and laughs along
export class Skin {
  constructor(slime) {
    this.slime = slime; const soft = slime.soft, body = (this.body = soft.children[0]), u = slime.paint.uniforms;
    const drops = Array.from({ length: 6 }, (_, i) => { const g = new THREE.SphereGeometry(1, 10, 8), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k), w = 1 - 0.42 * Math.max(0, y); p.setXYZ(k, p.getX(k) * w, y > 0 ? y * 1.25 : y, p.getZ(k) * w); } return g.scale(0.058, 0.09, 0.058).rotateX(0.42).translate(0, 0.86, 0.205).rotateY(i * 1.0472 + 0.5236); });
    const gem = slime.paint.clone(); for (const k in u) gem.uniforms[k] = u[k]; Object.assign(gem.uniforms, { uFace: { value: 0 }, uDeep: u.uMid, uMid: u.uPale, uPale: { value: new THREE.Color('#fffdf0') } }); // always the colours it wears, a shade lighter
    const crown = mergeGeometries(drops); crown.computeVertexNormals(); this.crown = new THREE.Mesh(crown, gem); this.bud = new THREE.Mesh(body.geometry, slime.paint); this.bud.position.set(-0.36, 0.7, 0.02); this.bud.scale.setScalar(0.3);
    for (const o of [this.crown, this.bud]) { o.layers.enable(1); o.visible = false; soft.add(o); }
  }
  wear(form) { this.slime.paint.uniforms.uForm.value = form; this.crown.visible = form >= 3; this.bud.visible = form >= 5; }
  update(t) { if (this.bud.visible) { const s = clamp(this.slime.stretchV * 0.03, -0.25, 0.25), b = 0.3 * (1 + 0.03 * Math.sin(t * 5)); this.bud.rotation.set(0, -0.1, 0.42 + s + Math.sin(t * 2.3) * 0.05); this.bud.scale.set(b * (1 - s * 0.6), b * (1 + s), b * (1 - s * 0.6)); } }
}

// Small pictures of the forms for the belly's window
const INK = '#5c1a2c', DROP = 'M50 16c5 13 38 21 38 47 0 18-16 25-38 25S12 81 12 63c0-26 33-34 38-47z';
export const picture = (i) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${DROP}" fill="var(--s1,#ffc48a)"/>${[
  `<g fill="#c9463f"><circle cx="26" cy="52" r="5"/><circle cx="35" cy="42" r="4"/><circle cx="64" cy="38" r="5"/><circle cx="76" cy="55" r="5"/><circle cx="72" cy="46" r="3"/></g>`,
  `<path d="M12 68q9-8 19 0t19 0 19 0 19 0c-2 14-18 20-38 20S14 82 12 68z" fill="#fffbe6" stroke="${INK}" stroke-width="3"/>`,
  `<g fill="#ffe64d" stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"><path d="M26 38c-3-9-3-14 0-22 7 6 9 11 10 17 3-10 8-18 14-24 6 6 11 14 14 24 1-6 3-11 10-17 3 8 3 13 0 22-14 6-34 6-48 0z"/></g>`,
  `<path d="M17 72c26 8 66-2 66-16M24 47c14 6 40 3 48-8" fill="none" stroke="#fffbe6" stroke-width="8" stroke-linecap="round"/>`,
  `<g transform="translate(-6 -4) rotate(-14 28 30) scale(.5)"><path d="${DROP}" fill="var(--s1,#ffc48a)" stroke="${INK}" stroke-width="9"/><path d="M36 62h.1M62 62h.1" stroke="${INK}" stroke-width="12" stroke-linecap="round"/></g>`][i]}
  <path d="${DROP}" fill="none" stroke="${INK}" stroke-width="5.500"/><path d="M39 63h.1M63 63h.1" stroke="${INK}" stroke-width="9" stroke-linecap="round"/></svg>`;

/* ------------------------------------------------------ the forms in a fight */

const RUSH = 1.7, OPEN = 1.9, TOLD = 2.9; // the scene: when the old skin gives way, and when the new form is named
export class Molt {
  constructor(belly, on) {
    Object.assign(this, { belly, ...on, on: false, rush: 0, hopped: false, used: {}, was: '', skin: new Skin(on.game.hero.slime) }); this.dress(); on.jars.molt = this;
    const e = (this.e = document.createElement('div')); e.id = 'molt'; e.className = 'sheet'; e.hidden = true; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'A new form');
    e.innerHTML = '<div class="strip" hidden><i class="face"></i><p><strong></strong><span></span></p><b class="more"></b><button class="big">Lovely</button></div>'; on.ui.$('#wipe').before(e); this.strip = e.querySelector('.strip');
    e.addEventListener('click', (ev) => { if (ev.target.closest('.big')) this.leave(); else this.skip(); });
    addEventListener('keydown', (ev) => { if (!this.on || ev.repeat) return; if (!this.told) { if (['Escape', 'Space', 'Enter'].includes(ev.code)) { ev.preventDefault(); this.skip(); } } else if (ev.code === 'Escape') this.leave(); });
    addEventListener('storage', (ev) => { if (/(^|:)(molt|belly)$/.test(ev.key ?? '') && !on.jars.isOpen && !this.on) { belly.read(); belly.changed?.(); } }); // molted in another tab
  }
  get count() { return this.belly.skin; }
  get form() { return Math.min(FORMS.length, this.count); }
  dress() { this.shown = this.count; this.skin.wear(this.form); }
  get fighting() { return ['ward', 'walk'].includes(this.game.phase); }
  // Sugar rush
  get speed() { return 1 + 0.3 * Math.min(1, this.rush * 2.5); }
  // A spirit went down
  ate(s) {
    const g = this.game, { hero } = g; if (!this.fighting) return; if (this.form >= 1) this.rush = RUSH;
    if (this.form >= 4 && s.byHand && !hero.human) g.later.push({ t: 0.34, fn: () => { // up comes the air it swallowed with it
      if (!this.fighting || g.cine || g.theatre.locked) return; const p = hero.position; hero.slime.talk = 0.4; hero.slime.stretchV += 5; g.sound.blob(0.3); g.sound.take('bubble', { volume: 0.35, rate: 0.5, soft: 1400 }); g.strokes.ring(p, 3.2, { edge: '#ffb45a', core: '#fff6dc' });
      for (let i = 0; i < 10; i++) { const a = i * 0.628; g.flourish.put(3, p.x + Math.sin(a) * 0.5, p.y + 0.5, p.z + Math.cos(a) * 0.5, Math.sin(a) * 4, 0.9, Math.cos(a) * 4, i % 2 ? '#fff6dc' : '#ffc48a', 0.08, 0.5, { drag: 2 }); }
      for (const o of g.spirits) { if (!o.solid || o.keepAlive || o === s) continue; const dx = o.position.x - p.x, dz = o.position.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 3.4 + o.def.radius) { o.push.set(dx / d, 0, dz / d).multiplyScalar(o.def.boss ? 2 : 8); if (!o.def.boss) o.wait += 0.35; } }
    } });
  }
  // Second hop. Just above the ground a press is meant for the next jump
  hop(high, vy) {
    if (this.form < 2 || this.hopped || (vy < 0 && high < 0.35)) return false; this.hopped = true; const g = this.game, p = g.hero.position; g.sound.blob(0.2, true); g.cry('hop', { chance: 0.6, rate: 1.4 }); if (!g.hero.human) g.hero.slime.stretchV += 4;
    for (let i = 0; i < 8; i++) { const a = i * 0.785; g.flourish.put(3, p.x + Math.sin(a) * 0.35, p.y + 0.05, p.z + Math.cos(a) * 0.35, Math.sin(a) * 1.8, -0.6, Math.cos(a) * 1.8, i % 2 ? '#fffbe6' : '#ffe2a0', 0.07, 0.4, { g: 3, drag: 1 }); } return true;
  }
  update(dt) {
    const g = this.game, st = g.stats; if (this.shown !== this.count && !this.on) this.dress(); this.skin.update(g.hero.slime.root.visible ? (this.t_ = (this.t_ ?? 0) + dt) : 0);
    if (this.hopped && g.fight.body.grounded) this.hopped = false; this.rush = Math.max(0, this.rush - dt);
    if (this.rush > 0.2 && this.fighting && (this.drip = (this.drip ?? 0) - dt) < 0) { this.drip = 0.07; const p = g.hero.position; g.flourish.put(3, p.x + (Math.random() - 0.5) * 0.5, p.y + 0.15 + Math.random() * 0.5, p.z + (Math.random() - 0.5) * 0.5, 0, 0.5, 0, Math.random() < 0.5 ? '#ffe64d' : '#fff6dc', 0.06, 0.45, { g: 0.5, drag: 1 }); }
    if (g.phase !== this.was) { this.was = g.phase; if (g.phase === 'ward') this.used = {}; } if (!this.fighting || g.cine || g.echo.on || g.theatre.locked) return;
    if (this.form >= 3 && g.phase === 'ward' && !this.used.crown && g.life.hp > 0 && g.life.hp < g.life.max / 3 && g.guard.t <= 0) { // Royal shelter: three seconds, and Q is left as it was
      this.used.crown = true; const p = g.traveller.position; g.guard.t = 3; g.shield.flash = 1; g.sound.shelter(); g.strokes.ring(p, 3, { edge: '#f8b93f', core: '#fffbe6' }); g.bursts.spray({ x: p.x, y: p.y + 0.8, z: p.z }, ['#ffe64d', '#fff6d0', '#ffb45a'], 22, { speed: 4, up: 3, size: 0.08, life: 0.8 }); g.ui.move('Royal shelter', 'Once at each gate', '#ffe98a');
    }
    if (this.form >= 5 && !this.used.bud && st.hp <= 0 && g.downFor > 0 && g.downFor < 2.3) { // Little helper: up again after a moment, as from any fall
      this.used.bud = true; g.downFor = 1e-3; g.hero.slime.stretchV += 7; g.sound.blob(0.26, true); g.cry('yay', { rate: 1.7, urgent: true }); g.strokes.ring(g.hero.position, 2, { edge: '#ff8f5e', core: '#fffbe6' }); g.ui.move('Little helper', 'Once at each gate', '#ffd9b8');
    }
  }

  /* ----------------------------------------------------------- the scene */

  // The molt is already saved when this starts, so it may be skipped, or never seen. done: once the window has closed again
  play(done) {
    this.on = true; this.done = done; this.told = this.split = false; this.t = 0; this.beat = 0; this.old = this.skin.slime.paint.uniforms.uForm.value;
    this.ui.wipe(() => { this.jars.hide(); this.strip.hidden = true; this.e.hidden = false; this.title.fit(true); this.live = true; this.t = 0; this.shell(); const s = this.game.hero.slime; s.stretch = s.stretchV = 0; s.show = null; }, 60);
  }
  // The old skin: the slime's own paint and shape in two halves, a hair larger
  shell() {
    const s = this.game.hero.slime, src = s.paint, group = (this.group = new THREE.Group()); this.halves = [1, -1].map((side) => {
      const m = src.clone(); for (const k in src.uniforms) m.uniforms[k] = ['uDeep', 'uMid', 'uPale', 'uForm', 'uEyes', 'uJoy', 'uMouth', 'uMood', 'uBlink', 'uKin', 'uFull', 'uTaste'].includes(k) ? m.uniforms[k] : src.uniforms[k]; Object.assign(m.uniforms, { uSide: { value: side }, uGap: { value: 0 }, uTop: { value: 1 } }); m.side = THREE.DoubleSide; m.uniforms.uEyes.value = 4; m.uniforms.uMood.value = m.uniforms.uJoy.value = m.uniforms.uMouth.value = m.uniforms.uBlink.value = 0;
      m.fragmentShader = src.fragmentShader.replace('void main() {', `uniform float uSide, uGap, uTop; void main() { float open_ = smoothstep(uTop, uTop + 0.16, vL.y), cut_ = (vL.x - 0.035 * (abs(fract(vL.y * 4.5) - 0.5) * 4.0 - 1.0)) * uSide - uGap * open_; if (cut_ < 0.0) discard;`)
        .replace('col = mix(col, vec3(1.0, 0.95, 0.85), uFlash);', 'if (!gl_FrontFacing) col = mix(uMid, uPale, 0.45 + 0.3 * brush); col = mix(col, uDeep * 0.45, smoothstep(0.026, 0.014, cut_) * step(0.05, open_));');
      const hinge = new THREE.Group(), o = new THREE.Mesh(this.skin.body.geometry, m); hinge.position.x = side * 0.3; o.position.x = -side * 0.3; o.frustumCulled = false; hinge.add(o); group.add(hinge); return { side, m, hinge, from: ['uDeep', 'uMid', 'uPale'].map((k) => m.uniforms[k].value.clone()) };
    }); group.visible = false; this.scene.add(group); this.dry = new THREE.Color('#e9d3b8');
  }
  // The new form shows. Everything the belly gave is gone with the skin
  renew() { if (this.split) return; this.split = true; const g = this.game; g.digest(); g.dress(); g.hero.wear({}); this.title.trait(false); this.dress(); }
  tell() {
    if (this.told) return; this.told = true; const i = this.form - 1, F = FORMS[i], fresh = this.count <= FORMS.length, q = (k) => this.strip.querySelector(k); q('.face').innerHTML = picture(i);
    q('strong').textContent = fresh ? F.name : `Skin ${this.count}`; q('span').textContent = fresh ? words(`${F.trait}: ${F.text}`) : 'Soft and shiny again'; q('.more').innerHTML = `<small>Food</small>+${this.belly.more}%`; this.strip.hidden = false; q('.big').focus({ preventScroll: true });
  }
  skip() { if (!this.live || this.told || this.t < 0.3) return; this.renew(); this.t = Math.max(this.t, 5); this.tell(); this.game.hero.slime.stretchV += 4; }
  leave() { if (!this.live || !this.told || this.leaving) return; this.leaving = true; this.ui.wipe(() => { this.leaving = this.on = this.live = false; this.e.hidden = true; for (const h of this.halves) h.m.dispose(); this.scene.remove(this.group); this.title.fit(false); const d = this.done; this.done = null; d?.(); }, 80); }
  note(i, o = {}) { const s = this.sound; s.tone(s.key(i % 3, Math.floor(i / 3)), { type: 'triangle', length: 0.5, volume: 0.09, attack: 0.012, echo: true, ...o }); }
  // Stands in for the wardrobe's camera (main.js): close, straight on, and nearly still
  fitting(dt, time) {
    const { game: g, title, camera, sound: S } = this, h = g.hero, s = h.slime, p = title.stand, still = calm(); title.shade(0); if (!this.live) return; const before = this.t, t = (this.t += Math.min(dt, 0.05)), at = (k) => before < k && t >= k;
    // Three tugs at the old skin, each a note higher, and the crack runs further down
    [0.5, 0.95, 1.4].forEach((k, i) => { if (!at(k) || this.split) return; this.beat = i + 1; if (!still) s.stretchV += (i % 2 ? -1 : 1) * (4 + i * 1.6); S.blob(0.15 + i * 0.04, i % 2 === 1); S.take('squish', { volume: 0.14 + i * 0.05, rate: 0.9 + i * 0.12 }); this.note(i); this.bits(4 + i * 2, 0.8); });
    if (t >= OPEN && !this.split) {
      this.renew(); S.take('pop', { volume: 0.4, rate: 0.85 }); S.blob(0.26, true); [3, 4, 5].forEach((n, i) => this.note(n, { at: S.ctx?.currentTime + 0.05 + i * 0.09 })); S.music.flourish(3); g.cry('yay', { wait: 0.18, urgent: true }); if (!still) s.stretchV += 8; this.bits(16, 1.5);
    }
    if (at(OPEN + 0.62) && t < 5 && !still) { S.blob(0.18); S.take('squish', { volume: 0.22, rate: 0.75 }); } if (t >= TOLD) this.tell();
    const a = t - OPEN, up = !still && a > 0 && a < 0.62 ? 0.42 * 4 * (a / 0.62) * (1 - a / 0.62) : 0; if (this.up && !up) { h.squash = 0.4; S.bounce(0.16); } this.up = up;
    h.heading = 0.12 + (a > 1 ? Math.sin((a - 1) * 0.6) * 0.3 : 0); h.position.copy(p); h.position.y += up;
    s.show = a < 0 ? { eyes: 4, open: 0, gaze: [0, 0] } : { joy: 1, eyes: a < 2.2 ? 5 : undefined, gaze: [0, 0] }; // straining, then delighted
    h.update(dt, time, { happy: true, air: up, vy: 0 }); this.skin.update(t); title.trait(false); h.wear({}); this.peel(a, still);
    const wide = innerWidth >= 600, fov = 34, dist = (wide ? 4.35 : 5) - 0.25 * (still ? 1 : smoothstep(t, 0, 3)), y = p.y + (wide ? 0.42 : 0.3); camera.position.set(p.x, y + 0.75, p.z + dist); camera.lookAt(p.x, y, p.z); if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld();
  }
  // The skin dries, cracks from the top, falls open like a jelly cup, wobbles, and melts into the road
  peel(a, still) {
    const s = this.game.hero.slime, G = this.group, gone = still ? smoothstep(a, 0, 0.7) : smoothstep(a, 0.95, 1.75); G.visible = this.t > 0.02 && gone < 1; if (!G.visible) return;
    if (a < 0) { G.position.copy(s.root.position); G.position.y += s.soft.position.y; G.rotation.y = s.root.rotation.y; G.scale.copy(s.soft.scale).multiplyScalar(1.03); } else { this.big ??= 1; G.position.copy(this.title.stand); }
    const dry = smoothstep(this.t, 0.3, 1.5) * 0.45, crack = [1, 0.62, 0.34, 0.1][this.beat], fall = still ? 0 : a <= 0 ? 0 : a < 0.62 ? (a / 0.62) ** 2 * 1.42 : 1.42 - 0.2 * Math.exp(-(a - 0.62) * 6) * Math.abs(Math.sin((a - 0.62) * 13));
    for (const q of this.halves) {
      ['uDeep', 'uMid', 'uPale'].forEach((k, i) => q.m.uniforms[k].value.copy(q.from[i]).lerp(this.dry, dry * (i ? 1 : 0.5))); const top = q.m.uniforms.uTop; top.value = a > 0 ? -0.4 : lerp(top.value, crack, 0.25); q.m.uniforms.uGap.value = 0.012; if (a > 0) q.m.uniforms.uEyes.value = 5;
      q.hinge.rotation.z = -q.side * fall; q.hinge.position.set(q.side * (0.3 + fall * 0.17), fall * 0.17, fall * 0.06); q.hinge.scale.set(1, 1, 1).multiplyScalar(1); G.scale.y = a > 0 ? Math.max(0.001, 1.03 * (1 - gone)) : G.scale.y; if (a > 0) G.scale.x = G.scale.z = 1.03 + gone * 0.22;
    }
  }
  bits(n, push) { const g = this.game, p = this.title.stand, c = this.halves[0].from; if (calm()) n = 3; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 0.35; g.flourish.put(i % 3 ? 3 : 0, p.x + Math.sin(a) * r, p.y + 0.55 + Math.random() * 0.4, p.z + Math.cos(a) * r, Math.sin(a) * push, 1 + Math.random() * push, Math.cos(a) * push, `#${c[1 + (i % 2)].getHexString()}`, 0.05 + Math.random() * 0.04, 0.8, { g: 4, drag: 0.8 }); } }
}
