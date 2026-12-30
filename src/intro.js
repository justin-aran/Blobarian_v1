// The last fight opens with a short scene: something is wrong, the old spirit comes, it poses and roars, its name lands,
// and the view goes back to you. Nobody else moves, and no clock runs, until it is over.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HIGH, LOW, depthAt, footing, groundHeight, shared, terrainHeight, toon } from './paint.js';
import { bellShape } from './terraces.js';

const { clamp, damp, lerp } = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };
const spring = (t, w = 13, d = 5) => (t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(w * t)); // goes past, and settles
const back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

// When each beat falls, in seconds. After a defeat only the pose and the name are left
const CAST = {
  boss: {
    ink: ['#efe4cf', '#8f52ee'], name: 'The Old Hunger', line: 'It is never full', tone: 'hunger', far: 9.8, near: 9.0, look: [0.9, 3.3], up: 1.3,
    long: { wake: 1.5, come: 2.25, roar: 3.45, name: 3.75, out: 5.7, end: 6.6 }, short: { wake: -1, come: -0.5, roar: 0.28, name: 0.3, out: 1.05, end: 1.5 },
    pool: ['#8a5cff', '#2c2058', '#0c0818', 0.75],
  },
  eater: {
    ink: ['#e4f2e2', '#1fa394'], name: 'The Bell-Eater', line: 'It swallowed the bell', tone: 'bell', far: 9.8, near: 8.5, look: [0.7, 2.0], up: 1.9,
    long: { wake: 1.1, come: 2.3, roar: 3.55, name: 3.85, out: 5.8, end: 6.7 }, short: { wake: -1, come: -1.2, roar: 0.28, name: 0.3, out: 1.05, end: 1.5 },
    pool: ['#e08a2c', '#ffc65a', '#fff3c0', 0.12],
  },
};
const STARVED = V(0.4, 0.34, 0.6), DROWNED = V(0.32, 0.46, 0.56), MURK = V(0.02, 0.014, 0.045); // the colour of the dark each of them brings
const LEAP = 0.95; // how long its leap lasts

// A pool on the ground: a hole of ink the hunger climbs out of, or a drowned bell's light
function makePool() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uT: { value: 0 }, uGlow: { value: 1 }, uRim: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHeart: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uK, uT, uGlow; uniform vec3 uRim, uMid, uHeart;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float r = length(vP); vec2 d = vP / max(r, 1e-3); float n = noise(d * 2.4 + uT * 0.7) * 0.6 + noise(d * 6.0 - uT * 0.9) * 0.4, edge = uK * (0.62 + 0.36 * n), k = r / max(edge, 1e-3);
        float swirl = noise(vec2(atan(vP.y, vP.x) * 1.9 + r * 5.0 - uT * 1.6, r * 7.0 + uT));
        if (k > 1.0 || (uGlow < 0.5 ? k > 0.45 && swirl < (k - 0.45) * 1.25 : k > 0.72 && swirl < (k - 0.72) * 1.9)) discard;
        gl_FragColor = vec4(k > 0.9 ? uRim : mix(uHeart, uMid, step(0.42, k + (swirl - 0.5) * 0.5)), k > 0.9 ? 0.25 : uGlow); }`,
  })); m.frustumCulled = false; m.visible = false; return m;
}

// What is behind the mask: a mouth, kept shut the rest of the time
function makeMaw(eater) {
  const g = new THREE.Group(), put = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.layers.enable(1); g.add(o); return o; }, fangs = [];
  const dark = toon({ shade: '#1c0a1e', lit: '#4a1630', glow: '#1c0a1e', texture: 0.2, alwaysLit: 1 }), bone = toon({ shade: '#d8c39a', lit: '#fffbe6', glow: '#ff8a5a', texture: 0.1, alwaysLit: 1, emit: 0.4 }), hot = toon(eater ? { shade: '#e8922c', lit: '#fff0b0', glow: '#ffb04a', texture: 0.2, alwaysLit: 1, emit: 1 } : { shade: '#c22a3a', lit: '#ff8a5a', glow: '#ff6a4a', texture: 0.2, alwaysLit: 1, emit: 0.7 });
  put(new THREE.SphereGeometry(1, 24, 16).scale(0.13, 0.15, 0.08), dark);
  for (const [n, y, way, long] of [[5, 0.105, -1, 0.075], [4, -0.115, 1, 0.055]]) for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * 0.19, tall = long * (Math.abs(x) > 0.05 ? 1.15 : 0.85); fangs.push(new THREE.ConeGeometry(0.017, tall, 6).rotateX(way > 0 ? 0 : Math.PI).translate(x, y * Math.sqrt(1 - (x / 0.14) ** 2) + way * tall * 0.4, 0.066 - Math.abs(x) * 0.22)); }
  put(mergeGeometries(fangs), bone);
  if (eater) put(bellShape(0.115), hot, 0, 0.065, 0.055); else put(new THREE.SphereGeometry(1, 16, 10).scale(0.062, 0.042, 0.03), hot, 0, -0.062, 0.062);
  g.paints = [dark, bone, hot]; g.position.set(...(eater ? [0, 0.4, 0.8] : [0, 1.27, 0.13])); g.home = eater ? 1.85 : 1.12; g.scale.setScalar(0.001); return g;
}

// The name. Each letter is painted once, with its outline and its glow, and from then on only the finished pictures move:
// painting them afresh for every frame is what used to make this moment catch
const DARKEST = '#0d0616', smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
class Sign {
  constructor(name, bone, soul) { const em = innerWidth < 520 ? innerWidth * 0.135 : clamp(innerWidth * 0.105, 50, 164); this.sharp = Math.min(devicePixelRatio || 1, 1.5); Object.assign(this, { name, bone, soul, px: em * this.sharp, width: innerWidth, letters: [], n: 0 }); this.font = `${this.px}px "New Rocker", "Old English Text MT", Georgia, serif`; this.pen = document.createElement('canvas').getContext('2d'); }
  get fits() { return this.width === innerWidth; }
  // The next letter. False once all are done
  paint() {
    const { name, px, font, pen, bone, soul } = this, i = this.n++, l = name[i]; if (!l) return false; if (l === ' ') { this.letters.push(null); return true; }
    pen.font = font; const w = pen.measureText(l).width, x = px * 0.45, y = px * 1.25, o = { at: px * 0.35 + pen.measureText(name.slice(0, i)).width + i * px * 0.015 + w / 2, ox: x + w / 2, oy: y };
    const one = (k, fn) => { const c = document.createElement('canvas'); c.width = Math.ceil(w + px * 0.9); c.height = Math.ceil(px * 1.9); const q = c.getContext('2d', { willReadFrequently: true }); q.font = font; q.lineJoin = 'round'; fn(q); o[k] = c; createImageBitmap?.(c).then((b) => { o[k] = b; }).catch(() => {}); };
    one('ghost', (q) => { q.fillStyle = soul; q.fillText(l, x, y); });
    one('fill', (q) => { q.strokeStyle = DARKEST; q.lineWidth = px * 0.1; q.save(); q.shadowColor = soul; q.shadowBlur = px * 0.3; q.strokeText(l, x, y); q.restore(); q.strokeText(l, x, y + px * 0.05); q.strokeText(l, x, y); q.fillStyle = bone; q.fillText(l, x, y); });
    this.letters.push(o); return true;
  }
  mount(canvas) {
    while (this.paint()); const { px, sharp, name, pen } = this; pen.font = this.font; this.still = false; this.canvas = canvas; this.x = canvas.getContext('2d'); this.base = px * 1.8;
    canvas.width = Math.ceil(pen.measureText(name).width + name.length * px * 0.015 + px * 0.7); canvas.height = Math.ceil(px * 2.5); canvas.style.cssText = `width:${canvas.width / sharp}px;height:${canvas.height / sharp}px;margin:${-1.05 * px / sharp}px auto ${-0.45 * px / sharp}px`;
  }
  // Each letter seeps out of the dark, stretched, at its own moment; now and then one of them twitches. Two ghosts of the name drift off it
  draw(since, step, drift, twitch) {
    const { x, px } = this; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (let w = 0; w < 3; w++) { const d = (w === 0 ? -1 : w === 1 ? 1 : 0) * drift * px; this.letters.forEach((l, i) => {
      if (!l) return; const k = smooth((since - ((i * 5) % 7) * step * 1.6) / 0.42), jerk = i === twitch ? 1 : 0; if (k < 0.004) return;
      const skew = Math.tan(((jerk * -9 + (1 - k) * (i % 2 ? 12 : -12)) * Math.PI) / 180), sx = 1 + (1 - k) * 0.1, sy = 1 + (1 - k) * 0.9; x.globalAlpha = w < 2 ? 0.34 * k * (1 - 0.6 * smooth(since / 2)) : k * (jerk ? 0.72 : 1);
      x.setTransform(sx, 0, skew * sx, sy, l.at + d, this.base - Math.abs(d) * 0.5 + ((1 - k) * -0.12 + jerk * 0.035) * px); x.drawImage(w < 2 ? l.ghost : l.fill, -l.ox, -l.oy);
    }); }
  }
}

// Things in the dark, watching. Pairs of eyes round the edge of the picture: across, down, size, tilt, and when each pair opens
const WATCHERS = [[13, 30, 1, -6, 0.5], [86, 26, 1.15, 8, 0.75], [7, 58, 1.3, 5, 0.95], [93, 55, 0.95, -7, 1.1], [24, 19, 0.6, 4, 1.25], [74, 16, 0.65, -5, 1.4], [20, 72, 0.8, -4, 1.5], [82, 73, 1.05, 6, 1.6], [33, 28, 0.45, 0, 1.75], [66, 31, 0.5, 3, 1.85]];
const EYES = '<svg viewBox="0 0 100 34"><path d="M4 10q20-6 36 14Q14 34 4 10zM96 10q-20-6-36 14 26 10 36-14z"/><path class="slit" d="M23 11l4 8-3 7-4-8zM77 11l-4 8 3 7 4-8z"/></svg>';
const SCRATCH = '<svg class="scratch" viewBox="0 0 600 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 17Q150 6 300 11T600 7Q450 17 300 16T0 17zM60 25Q230 16 560 18 330 21 60 25z"/></svg>';

export class Intro {
  constructor(game, calm) {
    this.g = game; this.calm = calm; this.on = false; this.w = 0; this.tail = 0; this.t = 0; this.signs = {};
    this.pool = makePool(); game.scene.add(this.pool); this.maws = { boss: makeMaw(false), eater: makeMaw(true) }; for (const m of Object.values(this.maws)) { m.visible = false; game.scene.add(m); } this.eye = V(0, 0, 0); this.aim = new THREE.Quaternion(); this.lens = new THREE.PerspectiveCamera();
    const e = (this.e = document.createElement('div')); e.id = 'intro'; e.hidden = true; e.setAttribute('role', 'status'); game.ui.root.insertBefore(e, game.ui.$('#start')); document.fonts?.load('400 40px "New Rocker"').catch(() => {}); // ready before it is needed
  }
  get fog() { return this.g.finish?.quad.material.uniforms.uGloom.value; }
  // Its gate has begun: the name is painted now, a letter at a time, while nothing much is moving
  ready(waves) { for (const w of waves ?? []) for (const k of Object.keys(w)) if (CAST[k] && !this.signs[k]?.fits) { const s = (this.signs[k] = new Sign(CAST[k].name, ...CAST[k].ink)), go = () => { if (s.paint()) setTimeout(go, 70); }; document.fonts?.load('400 40px "New Rocker"').then(() => setTimeout(go, 250)).catch(() => {}); } }
  get parts() { return [this.pool, ...Object.values(this.maws)]; } // to be drawn once before play

  start(boss) {
    const g = this.g, c = CAST[boss.name]; if (!c) return; this.end(); g.sound.calmDown();
    this.brief = g.tries > 0; this.c = c; this.b = this.brief ? c.short : c.long; this.s = boss; this.on = true; g.sound.haunt.set(1, boss.name); this.t = 0; this.w = 0; this.tail = 0; this.done = new Set(); this.idle = boss.idle; this.eater = boss.name === 'eater'; this.drip = 0;
    g.fight.cancel(); g.slow.t = 0; g.freeze = 0; g.later = []; for (const q of g.gales) g.scene.remove(q.mesh); g.gales = [];
    const card = g.ui.$('#meet'); this.meet = card.classList.contains('show') && card.querySelector('strong').textContent === c.name ? card.querySelector('p').textContent : null; g.ui.hush(); // how to fight it is told afterwards
    this.stage(); boss.idle = true; boss.go('move'); boss.setDissolve(1); boss.vel.set(0, 0, 0); boss.push.set(0, 0, 0); boss.position.copy(this.at); boss.heading = this.face;
    this.maw = this.maws[boss.name]; boss.float.add(this.maw); this.horns = boss.face.children[4]; this.home = { face: boss.face.position.clone(), size: boss.face.scale.x };
    this.flood = this.eater && g.tide.state === 'warn'; // the water comes up with it
    const u = this.pool.material.uniforms, [rim, mid, heart, glow] = c.pool; u.uRim.value.set(rim); u.uMid.value.set(mid); u.uHeart.value.set(heart); u.uGlow.value = glow; u.uK.value = 0; this.pool.visible = true;
    this.e.className = c.tone; this.e.innerHTML = `<u></u><u></u><div class="name"><span class="heard">${c.name}. ${c.line}</span><div aria-hidden="true"><canvas></canvas></div>${SCRATCH}<em aria-hidden="true">${c.line}</em></div>`;
    this.e.insertAdjacentHTML('afterbegin', `<div class="dread" aria-hidden="true">${this.brief ? '' : WATCHERS.map(([x, y, s, r]) => `<span style="left:${x}%;top:${y}%;--s:${s};--r:${r}deg">${EYES}</span>`).join('')}</div>`);
    this.e.style.opacity = 1; this.e.hidden = false; const $ = (q) => this.e.querySelector(q); this.bars = [...this.e.querySelectorAll('u')]; this.name = $('.name'); this.sub = $('em'); this.scratch = $('.scratch'); this.dread = $('.dread'); this.eyes = [...this.e.querySelectorAll('.dread span')]; this.sign = this.signs[boss.name]?.fits ? this.signs[boss.name] : (this.signs[boss.name] = new Sign(c.name, ...c.ink)); this.sign.mount($('canvas')); this.sign.draw(9, 0.03, 0, -1); this.card(0); // drawn once in the dark, so nothing is new when it lands
    this.script();
  }

  // Picks where it appears and where to watch from: ahead of you already, nothing in between, and as little turning as will do
  stage() {
    const g = this.g, P = g.hero.position, T = g.traveller.position, cam = g.camera?.position ?? P, was = g.look.yaw, far = this.c.near, walls = g.world.blockers.filter((w) => Math.hypot(w.x - T.x, w.z - T.z) < 32).map((w) => ({ x: w.x, z: w.z, r: w.r < 0.1 ? 0.9 : w.r, own: w.r })); // the thinnest poles carry long flags
    // How badly a thing at x,z with radius r is in the way of the line from a to b
    const block = (a, b, x, z, r, soft) => { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, k = clamp(((x - a.x) * dx + (z - a.z) * dz) / (l * l), 0, 1), d = Math.hypot(a.x + dx * k - x, a.z + dz * k - z) - r; return d < 0.6 ? 22 : d < soft ? (6 * (soft - d)) / (soft - 0.6) : 0; };
    const eye = V(P.x + Math.sin(was) * 10, P.y + 3.5, P.z + Math.cos(was) * 10); // about where the game's own camera will be
    let low = 1e9; const turns = g.shots.on ? [0, 0.14, -0.14, 0.28, -0.28, 0.42, -0.42, 0.56, -0.56] : [0];
    for (let i = 0; i < 32; i++) for (const r of [7.7, 8.5, 9.3]) {
      const a = (i / 32) * 6.2832, B = V(T.x + Math.sin(a) * r, 0, T.z + Math.cos(a) * r), gap = Math.hypot(P.x - B.x, P.z - B.z), yaw = Math.atan2(P.x - B.x, P.z - B.z), turn = Math.abs(wrap(yaw - was));
      let own = turn * 6 + (turn > 0.75 ? 30 : 0) + Math.max(0, 5.4 - gap) * 9 + Math.max(0, gap - 13) * 2; if (own > low) continue;
      if (this.eater && groundHeight(B.x, B.z) > -0.2) own += 10;
      for (const w of walls) { const d = Math.hypot(w.x - B.x, w.z - B.z) - w.r; if (d < 2.2) own += 14 * (2.4 - d); }
      for (const t of turns) {
        let c = own + Math.abs(t) * 7; const q = was + t, C = V(B.x + Math.sin(q) * far, 0, B.z + Math.cos(q) * far); if (c > low) continue;
        C.y = Math.max(terrainHeight(C.x, C.z) + 1.2, terrainHeight(B.x, B.z) + this.c.up);
        const lean = g.shots.on ? (this.brief ? 0.55 : 1) : 0, E = lean === 1 ? C : V(lerp(eye.x, C.x, lean), lerp(eye.y, C.y, lean), lerp(eye.z, C.z, lean)); // the short scene only leans in, and without camera shots you watch from where you are
        if (lean < 1) c += Math.abs(wrap(Math.atan2(E.x - B.x, E.z - B.z) - was)) * 30 * (1 - lean);
        for (const w of walls) c += block(E, B, w.x, w.z, w.r, 2.2) + (lean ? block(cam, E, w.x, w.z, w.own, 0.9) : 0);
        for (const who of [P, T]) { c += block(E, B, who.x, who.z, 0.4, 1.3); if (lean && Math.hypot(E.x - who.x, E.z - who.z) < 1.9) c += 16; }
        for (let k = 0.15; k < 0.9; k += 0.15) if (terrainHeight(lerp(C.x, B.x, k), lerp(C.z, B.z, k)) > lerp(C.y - 0.35, terrainHeight(B.x, B.z) + 1, k)) c += 10;
        if (c < low) { low = c; this.at = B; this.yaw = q; this.goal = was + wrap(yaw - was); }
      }
    }
    const B = this.at; B.y = footing(B.x, B.z); this.from = was; this.cost = low;
    // Its leap goes across the view, from whichever side has the lower ground
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), side = [1, -1].map((k) => ({ k, h: groundHeight(B.x + fz * 4.6 * k, B.z - fx * 4.6 * k) + walls.reduce((a, w) => a + (Math.hypot(w.x - B.x - fz * 4.6 * k, w.z - B.z + fx * 4.6 * k) < w.r + 1.2 ? 3 : 0), 0) })).sort((a, b) => a.h - b.h)[0].k;
    this.side = side; this.start_ = V(B.x + fz * 4.6 * side, 0, B.z - fx * 4.6 * side); this.way = Math.atan2(B.x - this.start_.x, B.z - this.start_.z);
    this.face = this.yaw + (this.eater ? wrap(this.way - this.yaw) * 0.32 : 0);
  }

  /* ------------------------------------------------- what happens, and when */

  script() {
    const g = this.g, { sound: S, bursts, strokes, flourish, hero } = g, b = this.b, p = this.at, M = S.music, big = this.calm ? 0.3 : 1, L = (this.beats = []), on = (t, fn) => L.push([t, fn]), now = () => S.ctx?.currentTime ?? 0;
    const thud = (v) => { M.drum(now(), v); g.shake = Math.max(g.shake, 0.05 * big); }, dust = (n) => { for (let i = 0; i < n; i++) { const a = i * 2.4, r = 1.2 + (i % 4) * 0.7; bursts.spray({ x: p.x + Math.sin(a) * r, y: terrainHeight(p.x, p.z) + 0.1, z: p.z + Math.cos(a) * r }, this.eater ? ['#e8fbff', '#9fdcea', '#ffe0a0'] : ['#5d4a96', '#2c2058', '#a4d040'], 3, { speed: 0.8, up: 3.4, size: 0.09, life: 0.7, gravity: 5 }); } };
    const startle = () => { if (!hero.human) { hero.slime.stretchV += 6 * big; g.cry('hop', { rate: 1.3, urgent: true }); } };
    if (!this.brief) {
      on(0, () => { S.dread(b.roar); S.hiss(90, 420, { length: 3.2, volume: 0.16, type: 'lowpass' }); });
      for (const [t, v] of [[0.5, 0.34], [0.74, 0.22], [1.3, 0.44], [1.54, 0.3]]) on(t, () => { thud(v); dust(5); });
      on(0.9, startle); for (let i = 0; i < 30; i++) on(0.2 + i * 0.1, () => this.draw(i));
    } else on(0, () => S.hiss(120, 700, { length: 0.35, volume: 0.2, type: 'lowpass' }));
    if (this.eater) {
      if (this.flood) on(this.brief ? 0 : 0.35, () => { this.washed = true; S.wash(true); });
      if (!this.brief) {
        on(b.wake, () => { S.toll(); S.haunt.throat({ at: 0.2, from: 70, to: 48, length: 1.5, volume: 0.3, rough: 9, attack: 0.6, mouth: [300, 640] }); }); for (let i = 0; i < 6; i++) on(b.wake + 0.15 + i * 0.13, () => S.take?.('bubble', { volume: 0.16, rate: 0.55 + i * 0.07, soft: 900 + i * 300 }));
        on(b.come + 0.1, () => { S.splash(true); S.hiss(300, 2600, { length: 0.6, volume: 0.24, q: 0.6 }); this.burst(this.start_, 60, 1); startle(); });
        on(b.come + LEAP * 0.93, () => { this.burst(p, 90, 1.5); S.slam(); S.splash(true); S.hiss(1800, 260, { length: 0.8, volume: 0.26, q: 0.5 }); g.shake = 0.5 * big; this.ring = 0.5; strokes.ring(p, 5.5, { edge: '#4fa8bc', core: '#e8fbff', life: 0.7 }); });
      } else on(0, () => this.burst(p, 60, 1.2));
    } else {
      on(Math.max(0, b.wake), () => { for (const [x, z] of [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6], [1.2, 1.2], [-1.2, 1.2]]) g.world.cutGrass(p.x + x, p.z + z, 0, 0); if (!this.brief) { S.glint(false); S.take?.('bubble', { volume: 0.3, rate: 0.5, soft: 700 }); } });
      if (!this.brief) { on(b.wake + 0.15, () => S.haunt.throat({ from: 52, to: 70, length: 1.5, volume: 0.34, rough: 12, attack: 0.6 })); on(b.come, () => { S.tone(S.floor, { to: S.floor * 2, length: 1.1, volume: 0.22, attack: 0.5, type: 'triangle' }); S.hiss(120, 900, { length: 1.1, volume: 0.22, type: 'lowpass' }); startle(); }); for (let i = 0; i < 4; i++) on(b.come + 0.1 + i * 0.22, () => { g.shake = Math.max(g.shake, 0.09 * big); dust(4); }); }
    }
    on(b.roar, () => { // the pose
      S.shook?.(0.95, { times: 4, gap: 0.3 });
      S.haunt.roar(this.brief ? 1 : 2); const f = S.floor, long = this.brief ? 0.7 : 1.25; for (const [k, v] of [[2, 0.15], [2.05, 0.11], [3, 0.06]]) S.tone(f * k, { to: f * k * 0.5, length: long, volume: v, type: 'sawtooth', attack: 0.07 });
      S.hiss(this.eater ? 900 : 620, 130, { length: long, volume: 0.34, type: 'lowpass' }); S.take?.('deep', { volume: 0.4, rate: 0.6, soft: 1200 }); if (this.eater) S.bell(98);
      const [edge, core] = this.eater ? ['#ffb45a', '#fff6dc'] : ['#5d4a96', '#e6d8ff'], chest = V(p.x, p.y + 2.4, p.z);
      strokes.ring(p, 6, { edge, core, life: 0.6 }); strokes.ring(p, 9, { edge, core, wait: 0.12, life: 0.7 }); if (!this.eater) strokes.splash(p, 8, { edge: '#1e1838', core: '#5d4a96', flat: true, life: 0.8 });
      bursts.spray(chest, this.eater ? ['#e8fbff', '#ffd98a', '#9fdcea'] : ['#5d4a96', '#ff8a4a', '#2c2058'], 44, { speed: 9, up: 5, size: 0.12, life: 1, gravity: 3 }); for (let i = 0; i < 26; i++) { const a = i * 2.4, s = 5 + (i % 5) * 1.4; flourish.put(i % 3 ? 0 : 3, chest.x, chest.y - 0.5, chest.z, Math.sin(a) * s, 1.5 + (i % 4), Math.cos(a) * s, i % 2 ? edge : core, 0.11, 1.1, { g: 1.5, drag: 1.6 }); }
      g.shake = 0.42 * big; g.lines = g.flashes && !this.calm ? 0.45 : 0; if (!hero.human) { hero.slime.stretchV -= 7 * big; hero.slime.talk = 0.9; if (!this.calm) g.leap = 3.6; }
      const away = Math.atan2(hero.position.x - p.x, hero.position.z - p.z); for (let i = 0; i < 7; i++) flourish.put(2, hero.position.x + (i - 3) * 0.3, hero.position.y + 0.4 + (i % 3) * 0.4, hero.position.z, Math.sin(away) * 9, 0.4, Math.cos(away) * 9, core, 0.4, 0.3, { drag: 2 });
    });
    on(b.name - 0.12, () => S.hush(0.24));
    on(b.name + 0.12, () => { // the name lands
      S.drop(this.brief ? 0.6 : 0.95); S.choir(this.brief ? 1.2 : 2.4);
      M.settle(); const { chord: [x, y, z] } = M.here, t = now(); M.strum([x - 24, x - 12, z - 12, x, y, z, x + 12], t, 0.27, 0.02); if (M.strings) { M.comp(t, 0.24); M.play(M.ride, { t, volume: 0.1, rate: 0.7 }); } M.drum(t, 0.75); S.slam();
      if (this.eater) S.toll(); g.shake = Math.max(g.shake, 0.24 * big);
    });
    on(b.name + (this.brief ? 0.3 : 0.62), () => { S.hiss(5200, 1500, { length: 0.22, volume: 0.16, q: 2 }); S.take?.('wood', { volume: 0.2, rate: 0.6 }); });
    on(b.out, () => S.hiss(900, 2600, { length: 0.4, volume: 0.07 }));
    L.sort((x, y) => x[0] - y[0]);
  }
  // Motes and leaves drawn in towards it across the ground
  draw(i) { const g = this.g, p = this.at, c = this.eater ? ['#0e3c4c', '#9fdcea'] : ['#1e1838', '#8a5cff']; for (let k = 0; k < 3; k++) { const a = i * 2.4 + k * 2.1, r = 6.5 + (i % 3), y = terrainHeight(p.x, p.z) + 0.3 + (k * 0.5 + i * 0.13) % 1.8; g.flourish.put(k ? 0 : 2, p.x + Math.sin(a) * r, y, p.z + Math.cos(a) * r, -Math.sin(a) * 6.4 + Math.cos(a) * 1.6, 0.1, -Math.cos(a) * 6.4 - Math.sin(a) * 1.6, c[k % 2], k ? 0.08 : 0.4, 1, { drag: 0.1 }); } }
  burst(at, n, k) {
    const g = this.g, y = terrainHeight(at.x, at.z) + 0.1; g.bursts.spray({ x: at.x, y, z: at.z }, ['#ffffff', '#c9eef6', '#6fbccf'], n, { speed: 5 * k, up: 8 * k, size: 0.17, life: 1, gravity: 9, spread: 0.9 });
    for (let i = 0; i < 16; i++) { const a = i * 0.393, s = 2.6 * k + (i % 3) * 0.7; g.flourish.put(3, at.x + Math.sin(a) * 0.9, y, at.z + Math.cos(a) * 0.9, Math.sin(a) * s, (6 + (i % 4) * 1.4) * k, Math.cos(a) * s, i % 2 ? '#e8fbff' : '#8fd0e0', 0.15 + (i % 3) * 0.05, 1.1, { g: 10, drag: 0.5 }); }
    g.strokes.splash(V(at.x, y, at.z), 5 * k, { edge: '#3f8fa8', core: '#f2feff', flat: true, life: 0.7 });
  }

  /* ---------------------------------------------------------- each step */

  // Stands in for the game's own step. True while the scene runs
  update(dt) {
    if (!this.on) return false;
    const g = this.g, { hero, traveller: tr, sound: S, ui } = g, b = this.b, tp = tr.position; this.t += dt; const t = this.t;
    while (this.beats.length && this.beats[0][0] <= t) this.beats.shift()[1]();
    if (t < b.name) S.music.finishing(0.35); // the band holds its breath
    if (this.flood) { g.tide.k = Math.max(g.tide.k, this.brief ? ease(t, 0, 1) : ease(t, 0.3, 2.2)); const k = g.tide.k; shared.uTide.value = k; shared.uWater.value = lerp(LOW, HIGH, k * k * (3 - 2 * k)); }
    if (this.ring) { this.ring += dt * 7; shared.uWaves.value[0].set(this.at.x, this.at.z, this.ring, clamp((9 - this.ring) / 4, 0, 1)); if (this.ring > 9) this.ring = 0; }
    this.act(dt, t);

    // The two of them notice
    const s = this.s, q = s.position; if (!hero.slime.move || hero.human) hero.heading += wrap(Math.atan2(q.x - hero.position.x, q.z - hero.position.z) - hero.heading) * (1 - Math.exp(-7 * dt));
    const up = V(q.x, terrainHeight(q.x, q.z) + lerp(0.6, 3.4, ease(t, b.come, b.roar)), q.z); tr.update(dt, shared.uTime.value, { pray: t > b.out ? 1 : 0, lookAt: t > b.out ? null : up, shout: t > b.roar && t < b.roar + 1 });
    if (g.shots.on) g.look.yaw = lerp(this.from, this.goal, ease(t, 0, Math.min(1.6, b.out))); // so you come back facing it

    // The rest of the world goes on, but nothing in it can hurt
    g.shake = damp(g.shake, 0, 5, dt); g.hurt = damp(g.hurt, 0, 4, dt); g.lines = damp(g.lines, 0, 5, dt); g.ink = damp(g.ink, 0, 5, dt); const v = g.view; v.punch = damp(v.punch, 0, 8, dt); v.roll = damp(v.roll, 0, 7, dt); v.yaw = damp(v.yaw, 0, 2.5, dt); v.dist = damp(v.dist, 0.3, 4, dt);
    const u = g.finish.quad.material.uniforms, dip = g.flashes && !this.brief ? [0.42, 1.2, 2.05, 2.75].reduce((a, w) => a + 0.24 * Math.exp(-(((t - w) / 0.07) ** 2)), 0) : 0, night = ease(t, 0, 1.1) * (1 - ease(t, b.out, b.end)), dim = 1 - dip * night, sky = g.sky, deep = night * (1 - 0.18 * ease(t, b.roar - 0.05, b.roar + 0.25)); /* night falls early, and the lanterns gutter */ u.uMist.value.set(...(this.eater ? [0.17, 0.43, 0.47] : [0.29, 0.23, 0.49])); u.uTint.value.fromArray(sky, 0).lerp(this.eater ? DROWNED : STARVED, 0.86 * deep).multiplyScalar(dim); u.uLift.value.fromArray(sky, 3).lerp(MURK, 0.8 * deep); u.uDark.value = lerp(sky[6], 0.9, deep); u.uHurt.value = g.hurt * 0.8; u.uInk.value = g.ink < 0.02 ? 0 : g.ink; u.uImpact.value = 0; u.uLines.value = g.lines; u.uSeed.value = Math.floor(t * 18); u.uBurst.value = 0;
    g.shield.update(dt, tp, g.guard.t, g.guard.f); g.wardGlow = damp(g.wardGlow, 0.75, 3, dt); shared.uWard.value.set(tp.x, tp.z, 2.1, g.wardGlow);
    g.bursts.update(dt); g.flourish.update(dt); g.strokes.update(dt, g.camera);
    ui.bars(g.stats.hp / g.stats.max, g.life.hp / g.life.max, g.stage, g.phase, g); ui.prompt(null); this.card(t);
    this.w = (this.brief ? 0.55 : 1) * ease(t, 0, this.brief ? 0.5 : Math.min(1.7, b.come + 0.3)) * (1 - ease(t, b.out, b.end)); this.shoot(t);
    if (t >= b.end) this.finish();
    return true;
  }

  // The body. Its own idle movement goes on underneath, and every pose here melts back into that
  act(dt, t) {
    const g = this.g, s = this.s, b = this.b, at = this.at, f = s.float, u = this.pool.material.uniforms, leave = 1 - ease(t, b.out, b.end - 0.05), shown = this.brief ? ease(t, 0, 0.26) : 0;
    const world = (this.stub ??= { ...g.world_, hero: g.hero, traveller: g.traveller, others: [], ask: () => false, trick: () => null, bubble() {}, sank() {}, deep: () => false }); s.update(dt, world); s.vel.set(0, 0, 0); s.push.set(0, 0, 0); s.wait = 1; s.fear = 0;
    const roar = spring(t - b.roar, 12, 4.5) * leave, open = spring(t - b.roar, 16, 6) * (1 - ease(t, b.out - 0.35, b.out + 0.1)), held = ease(t, b.roar - 0.34, b.roar - 0.06) * (1 - ease(t, b.roar - 0.02, b.roar + 0.08)), shiver = Math.sin(t * 57) * Math.exp(-Math.max(0, t - b.roar) * 1.7) * (t > b.roar ? 1 : 0) * (this.calm ? 0.2 : 1);
    s.position.x = at.x; s.position.z = at.z; s.heading = this.face; u.uT.value = t; const ground = terrainHeight(at.x, at.z);
    let y = 0, lean = 0, tall = 1, glow = 0;
    if (this.eater) {
      const swim = ease(t, b.wake, b.come), q = clamp((t - b.come) / LEAP, 0, 1), landed = t - b.come - LEAP * 0.93, S0 = this.start_;
      if (q < 1) { // it circles under the water, then goes over in one long arc
        const x = lerp(S0.x, at.x, q), z = lerp(S0.z, at.z, q); s.position.x = x; s.position.z = z; y = -3.4 * (1 - q) ** 2 + 13 * q * (1 - q) - 0.9 * q; const dy = 6.8 * (1 - q) + 13 * (1 - 2 * q) - 0.9; lean = -Math.atan2(dy, 5.2) * 0.85; s.heading = this.way; f.rotation.z += Math.sin(q * 3.14) * 0.5 * this.side; f.rotation.y += Math.sin(t * 13) * 0.16; tall = 1 + 0.1 * Math.sin(q * 3.14);
        if (q > 0 && (this.drip -= dt) < 0) { this.drip = 0.03; g.bursts.spray({ x, y: ground + Math.max(0, y) + 0.6, z }, ['#ffffff', '#c9eef6', '#6fbccf'], 4, { speed: 1.2, up: 0.5, size: 0.11, life: 0.8, gravity: 9, spread: 0.9 }); }
      } else { const turn = ease(landed, 0, 0.42); s.heading = this.way + wrap(this.face - this.way) * turn; y = -0.9 * Math.exp(-landed * 6) - 0.55 * Math.sin(clamp(landed / 0.3, 0, 1) * 3.14); tall = 1 - 0.16 * Math.exp(-landed * 9) * Math.cos(landed * 16); }
      s.setDissolve(this.brief ? 1 - shown : t < b.come ? 1 : 0); if (this.brief) y -= 2 * (1 - shown);
      lean += held * 0.3 - roar * 0.3 + shiver * 0.02; y += roar * 0.95; tall *= 1 - held * 0.12 + roar * 0.05;
      const k = this.pool; if (t < b.come + LEAP * 0.5 && !this.brief) { const o = (1 - swim) * 2.2, x = S0.x + Math.sin(swim * 5) * o, z = S0.z + Math.cos(swim * 5) * o; k.position.set(x, terrainHeight(x, z) + 0.05, z); glow = ease(t, b.wake, b.wake + 0.5) * (1.2 + 1.2 * swim) * (1 - ease(t, b.come, b.come + 0.3)); if (glow > 0.3 && (this.drip -= dt) < 0) { this.drip = 0.035; g.bursts.spray({ x, y: k.position.y, z }, ['#ffffff', '#ffe6a8', '#8fd0dc'], 3, { speed: 0.7, up: 1.5 + swim * 2, size: 0.12, life: 0.6, gravity: 2.5, spread: 0.8 }); } }
      else { k.position.set(at.x, ground + 0.05, at.z); glow = 3 * clamp(roar, 0, 1.2) * (1 + 0.06 * Math.sin(t * 21)); }
    } else {
      const wake = this.brief ? shown : ease(t, b.wake, b.wake + 0.3), up = this.brief ? shown : ease(t, b.come, b.roar - 0.22); // two eyes in the grass, and then all the rest of it
      s.setDissolve(this.brief ? 1 - shown : 1 - ease(t, b.come - 0.1, b.come + 0.5)); s.fire.uniforms.uDissolve.value = 1 - wake; if (this.brief && t < 0.02) s.setDissolve(1);
      y = -(1 - up) * 3.35; lean = (1 - up) * 0.18 + Math.sin(up * 3.14) * 0.3 + held * 0.34 - roar * 0.2 + shiver * 0.02; tall = 1 - held * 0.17 + roar * 0.11 + Math.sin(up * 3.14) * 0.06; f.rotation.z += Math.sin(up * 6.28) * 0.12;
      this.pool.position.set(at.x, ground + 0.14, at.z); glow = 3.1 * ease(t, Math.max(0, b.wake - 0.35), b.wake + 0.5) * (1 - ease(t, b.roar + 0.5, b.out + 0.3)); if (up > 0.02 && up < 0.98 && (this.drip -= dt) < 0) { this.drip = 0.04; const a = Math.random() * 6.28; g.flourish.put(3, at.x + Math.sin(a) * 1.9, ground + 0.2, at.z + Math.cos(a) * 1.9, Math.sin(a) * 0.9, 4 + Math.random() * 3, Math.cos(a) * 0.9, Math.random() < 0.4 ? '#8a5cff' : '#1e1838', 0.2, 0.9, { g: 8, drag: 0.4 }); }
    }
    this.pool.scale.set(Math.max(glow, 0.001), 1, Math.max(glow, 0.001)); u.uK.value = glow > 0.02 ? 1 : 0;
    s.position.y = footing(at.x, at.z) - (s.draft = damp(s.draft ?? 0, this.eater && depthAt(at.x, at.z) > 0.13 ? 0.5 : 0, 4, dt)) + y; s.root.rotation.y = s.heading;
    f.rotation.x += lean; f.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall));
    // Mask up, mouth open, arms or fins thrown wide
    const o = clamp(open, 0, 1.25), m = this.maw, e = this.eater, chew = 1 + 0.07 * shiver; s.face.position.set(this.home.face.x, this.home.face.y + o * (e ? 0.3 : 0.2), this.home.face.z + o * (e ? -0.05 : 0.02)); s.face.rotation.x += -o * (e ? 0.36 : 0.5) + held * 0.25; s.face.rotation.z = lerp(s.face.rotation.z, shiver * 0.05 - (e ? 0 : 0.1 * roar), clamp(roar, 0, 1));
    m.scale.set(m.home * lerp(0.5, 1, o) * chew, m.home * Math.max(0.001, o), m.home * lerp(0.3, 1, o)); m.visible = o > 0.03;
    if (this.horns) this.horns.scale.set(1 + (e ? 0.38 : 0.1) * roar + shiver * 0.05, 1 + (e ? 0.2 : 0.12) * roar, 1);
    s.arms.forEach((a, i) => { const k = i ? 1 : -1; if (e) { a.rotation.z += k * (roar * 0.85 + shiver * 0.1); a.rotation.x += Math.sin(t * 14 + i) * 0.2 * leave; } else { a.rotation.x += held * 0.7 - roar * 0.35; a.rotation.z += k * (roar * (i ? 2.0 : 1.55) - held * 0.35 + Math.sin(t * 5 + i) * 0.05 * roar) + shiver * 0.05; a.scale.setScalar(1 + clamp(roar, 0, 1.2) * 0.45); } });
  }

  // Where the scene is watched from. A slow push in, never a swing
  shoot(t) {
    const c = this.c, b = this.b, B = this.at, k = ease(t, 0, b.end), far = lerp(c.far, c.near, this.brief ? 0.6 : ease(t, b.wake, b.roar + 0.9)), yaw = this.yaw + (this.brief ? 0 : 0.05 * (k - 0.5)), y = terrainHeight(B.x, B.z), e = this.eye, L = this.lens, n = this.g.camera?.aspect < 1 ? 1.25 : 1;
    e.set(B.x + Math.sin(yaw) * far * n, 0, B.z + Math.cos(yaw) * far * n); this.high = this.high === undefined || t < 0.05 ? terrainHeight(e.x, e.z) : this.high; e.y = Math.max(terrainHeight(e.x, e.z) + 1.1, y + c.up);
    L.position.copy(e); const look = lerp(c.look[0], c.look[1], this.brief ? 1 : ease(t, this.eater ? b.come - 0.25 : b.come, this.eater ? b.come + 0.6 : b.roar)), side = this.eater && !this.brief ? 1 - ease(t, b.come, b.come + LEAP) : 0; L.lookAt(lerp(B.x, this.start_.x, side * 0.55), y + look, lerp(B.z, this.start_.z, side * 0.55)); this.aim.copy(L.quaternion);
  }
  // Called once the game has placed its camera: leans that towards the scene's own view, and lets go of it as gently
  film(camera, real) {
    if (this.tail > 0) { this.tail = Math.max(0, this.tail - real / 0.65); if (!this.on) { const k = ease(this.tail, 0, 1); this.e.style.opacity = clamp(this.tail * 2.4 - 1.4, 0, 1); this.w = this.held * k; if (!this.tail) { this.e.hidden = true; this.w = 0; } } }
    if (!this.g.shots.on || this.w < 0.0005) return;
    const p = camera.position, q = this.g.shake * 0.35 * this.w; p.lerp(this.eye, this.w); camera.quaternion.slerp(this.aim, this.w); const T = this.t * 1; p.x += Math.sin(T * 71) * q; p.y += Math.sin(T * 93) * q;
    for (const w of this.g.world.blockers) { if (w.r < 0.5) continue; const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1, r = w.r + 0.35; if (d < r) { p.x = w.x + (dx / d) * r; p.z = w.z + (dz / d) * r; } }
    p.y = Math.max(p.y, terrainHeight(p.x, p.z) + 0.5);
  }

  // The name: letters drop in one after another, sit with a wobble, and are flung off together
  card(t) {
    const b = this.b, c = this.c, quiet = this.calm, bar = ease(t, 0, 0.45) * (1 - ease(t, b.out, b.end)), step = this.brief ? 0.014 : 0.03, out = clamp((t - b.out) / 0.34, 0, 1), since = t - b.name;
    this.bars.forEach((e, i) => { e.style.transform = `translateY(${(i ? 1 : -1) * (1 - bar) * 101}%)`; }); 
    this.fog?.set(ease(t, 0, this.brief ? 0.4 : 1.1) * (1 - ease(t, b.out, b.end)), 1.35 - 0.3 * ease(t, 0, b.roar) + (quiet ? 0 : 0.05 * Math.sin(t * 5) ** 8) + 0.22 * ease(t, b.roar, b.roar + 0.3), quiet ? 0 : t); // the dark closes in, and is thrown back by the roar
    this.eyes.forEach((e, i) => { const [, , , , at] = WATCHERS[i], a = t - at, blink = 1 - Math.exp(-(((a - 0.75 - (i % 3) * 0.3) / 0.05) ** 2)), k = ease(a, 0, 0.3) * blink * (1 - ease(t, b.roar - 0.12 + (i % 4) * 0.02, b.roar + 0.02 + (i % 4) * 0.02)); e.style.transform = `translate(-50%, -50%) rotate(var(--r)) scale(var(--s)) scaleY(${k.toFixed(3)})`; });
    if (since < 0) { this.name.style.opacity = 0.002; return; }
    if (quiet) { if (!this.sign.still) { this.sign.still = true; this.sign.draw(9, step, 0, -1); this.sub.style.opacity = 1; } this.name.style.opacity = Math.min(1, since * 5) * (1 - out); return; }
    const soft = smooth, beat = Math.floor(since * 9), twitch = since > 0.7 && beat % 5 === 0 ? (beat * 7) % c.name.length : -1;
    this.sign.draw(since, step, 0.03 + 0.075 * soft(since / 1.9), twitch);
    const cut = soft((since - 0.3) / 0.22), k = soft((since - (this.brief ? 0.2 : 0.6)) / 0.5); this.scratch.style.transform = `scaleX(${Math.max(cut, 0.001).toFixed(3)})`; this.sub.style.opacity = k.toFixed(3); this.sub.style.transform = `scaleX(${(1.16 - 0.16 * k + 0.012 * since).toFixed(4)})`;
    this.name.style.transform = `scale(${(1 + 0.045 * Math.min(since, 2.4) + out * 0.08).toFixed(4)})`; this.name.style.opacity = 1 - soft(out);
  }

  /* ------------------------------------------------------------ the end */

  finish() {
    const g = this.g, s = this.s, cut = this.t < this.b.end - 0.05, seen = this.eater ? (this.t > this.b.come ? 1 : 0) : this.brief ? 1 : ease(this.t, this.b.come, this.b.come + 0.5);
    this.on = false; this.held = this.w; this.tail = cut ? 1 : 0; if (!cut) this.e.hidden = true; if (cut && g.sound.ctx) g.sound.turn(); this.still();
    if (s && !s.gone) { s.position.set(this.at.x, footing(this.at.x, this.at.z), this.at.z); if (seen > 0.9) { s.setDissolve(0); s.go('move'); } else { s.setDissolve(1); s.go('rise'); s.t = seen * 0.7; } s.wait = 0.9; }
    if (this.flood) { g.tide.state = 'high'; g.tide.t = g.road.tide[g.stage].high; g.sound.music && !this.washed && g.sound.wash(true); }
    if (this.meet) g.ui.meet(this.c.name, this.meet); this.s = null;
  }
  // Everything borrowed goes back as it was
  still() {
    const s = this.s; this.fog?.set(0, 1, 0); this.pool.visible = false; this.beats = []; this.washed = false; if (this.ring) { this.ring = 0; shared.uWaves.value[0].w = 0; } this.maw?.removeFromParent();
    if (s) { s.idle = this.idle; s.float.scale.set(1, 1, 1); s.face.position.copy(this.home.face); this.horns?.scale.set(1, 1, 1); s.arms.forEach((a) => a.scale.setScalar(1)); }
  }
  // Dropped in the middle: the road was left, or begun again
  end() { if (this.on) this.still(); this.on = false; this.w = this.tail = 0; this.s = null; this.e.hidden = true; }
}
