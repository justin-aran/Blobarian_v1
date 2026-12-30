// Several foes beaten in quick succession: time softens for a breath, a sticker names the feat,
// and a splash of colour opens around the slime and wherever a foe fell.
import * as THREE from 'three';
import { star } from './stickers.js';

const { clamp, damp, lerp, smootherstep } = THREE.MathUtils;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GAP = 0.7; // a kill joins the streak if it comes this soon after the one before, in the game's own time
const REST = 6, SMALL_REST = 25; // real seconds between slow moments, and before a mere pair is worth a word again
// slow: how long time takes to come back, and how far it sinks. Each tier is longer, deeper and brighter
const TIERS = [
  { name: 'Double Plop!', slow: 0.4, k: 0.5, show: 1.25, zoom: 1.2, flow: 3, c: '#b8f58a', d: '#2f9a72', splat: '#4fc48a', mid: '#a4e87c' },
  { name: 'Triple Splat!', slow: 0.62, k: 0.32, show: 1.55, zoom: 2.6, flow: 5, c: '#ffe64d', d: '#d9492f', splat: '#ff7f4a', mid: '#ffc94a' },
  { name: 'Jelly Storm!', slow: 0.8, k: 0.25, show: 1.8, zoom: 3.6, flow: 8, c: '#ffd0e2', d: '#a82a6a', splat: '#f0588e', mid: '#ff9cc0' },
  { name: 'Slimequake!', slow: 0.95, k: 0.2, show: 2.15, zoom: 4.4, flow: 11, c: '#fff08a', d: '#5b35b0', splat: '#8f63ea', mid: '#ffd94a' },
];
const N = 56, SPLAT = 0, STAR = 1, DROP = 2;

export class Streak {
  constructor(game) {
    this.g = game; this.clock = 0; this.out = 1; this.slowAt = this.shownAt = -99; this.dom(); this.paint(game.scene); this.reset();
    const own = game.pace; game.pace = (raw) => this.flow(raw, own.call(game, raw)); // the last word on how fast time runs, so nothing else there has to know
  }
  reset() { this.n = 0; this.last = -99; this.fallen = []; this.due = 0; this.shown = 0; this.run = null; this.cheerAt = 0; this.glad = 0; this.hide(); for (const b of this.bits) b.life = 0; }

  // Every foe that falls, falls by your doing: cuts, thrown foes, the fires you lit, and the shelter you fed all count
  kill(s) {
    const g = this.g; if (s.def.boss || (g.phase !== 'ward' && g.phase !== 'walk')) return;
    if (g.time - this.last > GAP) { this.n = 0; this.fallen = []; this.shown = 0; }
    this.last = g.time; this.n++; this.fallen.push(s.position.clone().setY(s.position.y + 0.8 * s.def.size)); if (this.n > 1) { this.due = this.n; this.wait = this.n < 3 ? 0.1 : 0; } // a pair waits a blink, in case a third is on its way
  }
  // Not ours to slow: a scene is playing, or this was the last foe of the gate, whose fall has its own moment
  get quiet() {
    const g = this.g; if (g.theatre.locked || g.echo?.on || g.intro?.on || (g.phase !== 'ward' && g.phase !== 'walk')) return true;
    return g.phase === 'ward' && g.pulse >= g.road.waves[g.stage].length - 1 && !g.spirits.some((s) => s.alive);
  }
  tier(n) { return Math.min(n, 5) - 2; }

  begin() {
    const g = this.g, n = this.due, i = this.tier(n), T = TIERS[i], more = this.shown > 0, news = more || i > 0 || this.clock - this.shownAt > SMALL_REST; this.due = 0;
    if (!news) return; const at = this.fallen.splice(0); // a pair soon after another highlight passes without a word
    const p = g.hero.position, grand = i > 1; this.shown = n; this.shownAt = this.clock; this.show(n);
    g.gain(T.flow, 'streak'); this.chime(i, n);
    this.splat(p.x, p.y + 0.7, p.z, 1.45 + i * 0.22, i, 0); at.slice(-6).forEach((q, k) => this.splat(q.x, q.y, q.z, 1 + i * 0.12, i, 0.05 + k * 0.045));
    this.throw(p, 6 + i * 5, T); if (grand) g.strokes.ring(p, 3 + i * 0.6, { edge: T.d, core: T.c, life: 0.6 });
    g.cry('yay', { wait: 0.1, urgent: i > 0 }); g.hero.slime.stretchV += (calm ? 2 : 5) + i; this.glad = 0.7 + i * 0.25; this.cheerAt = T.slow * 0.75;
    if (!this.quiet && (this.run || this.clock - this.slowAt > REST)) this.slowly(T.slow, T.k, T.zoom);
  }
  // Time sinks from wherever it is now, rests, and climbs back. A second call carries on from the first
  slowly(t, k, zoom = this.run?.zoom ?? 0) { const r = this.run, spent = r ? r.spent : 0; this.slowAt = this.clock; if (!r) this.base = 1; this.run = { t: 0, T: Math.min(t, Math.max(0.3, 1.5 - spent)), k: r ? Math.min(k, r.k) : k, from: clamp(this.out, 0.15, 1), spent, zoom: Math.max(zoom, r?.zoom ?? 0) }; }
  // Called once a frame with the real time that passed, and how fast time would run without us
  flow(raw, pace) {
    const g = this.g; this.clock += raw; this.glad = Math.max(0, this.glad - raw);
    if (this.cheerAt > 0 && (this.cheerAt -= raw) <= 0) g.hero.slime.stretchV += calm ? 1 : 6; // a second, happier bounce as time returns
    if (this.due && !g.theatre.locked && (this.wait -= raw) <= 0) { if (['ward', 'walk', 'open'].includes(g.phase)) this.begin(); else this.due = 0; }
    if (this.run && this.quiet) this.run = null;
    if (this.up && ((this.up -= raw) <= 0 || g.theatre.locked)) this.hide();
    const r = this.run; this.move(raw);
    if (r) {
      if (g.slow.t > 0) { const { t, k } = g.slow; g.slow.t = 0; pace = 1; if (r.T - r.t < t) { this.slowly(t, k); return this.flow(0, 1); } } // another slow moment melts into this one
      r.t += raw; r.spent += raw; this.slowAt = this.clock;
      const down = 0.13, rest = r.T * 0.42, e = r.t < down ? lerp(r.from, r.k, smootherstep(r.t, 0, down)) : lerp(r.k, 1, smootherstep(r.t, Math.max(down, rest), r.T));
      if (g.shots.on && !calm) g.view.punch = Math.max(g.view.punch, r.zoom * smootherstep(r.t, 0, 0.22) * (1 - smootherstep(r.t, rest, r.T)));
      if (r.t >= r.T) this.run = null;
      this.base = damp(this.base, pace < 0.6 || r.t < rest ? 1 : pace, 12, raw); // the hold after a blow is part of our own slowness, so it never shows as a jolt
      return (this.out = e * this.base);
    }
    return (this.out = pace);
  }

  /* ---------------------------------------------------------- the sticker */

  dom() {
    const hud = this.g.ui.$('#hud'), e = (this.e = document.createElement('div')), v = (this.edge = document.createElement('div')); e.id = 'streak'; v.id = 'streakedge'; e.setAttribute('aria-hidden', 'true');
    let d = ''; for (let i = 0; i < 46; i++) { const a = (i / 46 + Math.random() * 0.012) * 6.283, w = 0.008 + Math.random() * 0.017, q = 0.70 + Math.random() * 0.22, pt = (b, r) => `${(500 + Math.cos(b) * r * 500).toFixed()} ${(500 + Math.sin(b) * r * 500).toFixed()}`; d += `M${pt(a - w, 1.6)}L${pt(a, q)}L${pt(a + w, 1.6)}z`; }
    v.innerHTML = `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none"><path d="${d}"/></svg>`; hud.prepend(v); hud.append(e);
  }
  show(n) {
    const T = TIERS[this.tier(n)], e = this.e, v = this.edge, word = (t) => [...t].map((c, i) => (c === ' ' ? ' ' : `<i style="--l:${i}">${c}</i>`)).join(''), thick = (cls, t) => `<div class="${cls}">${['rim', 'ink', 'face'].map((l) => `<span class="${l}">${t}</span>`).join('')}</div>`;
    const lobes = 11, pts = Array.from({ length: lobes * 2 }, (_, i) => { const a = (i / lobes) * 3.1416, r = i % 2 ? 60 : 82 + ((i * 37) % 17); return [100 + Math.cos(a) * r * 1.12, 100 + Math.sin(a) * r * 0.9]; }), mid = (a, b) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
    const path = `M${mid(pts.at(-1), pts[0])}${pts.map((q, i) => `Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${mid(q, pts[(i + 1) % pts.length])}`).join('')}z`;
    const stars = 2 + this.tier(n) * 2;
    e.innerHTML = `<div class="tilt"><svg class="blob" viewBox="-14 0 228 200"><path class="rim" d="${path}"/><path class="ink" d="${path}"/><path class="fill" d="${path}"/><path class="shine" d="M52 62q14-22 42-25"/></svg>${thick('count', `<small>×</small>${n}`)}${thick('name', word(T.name))}${Array.from({ length: stars }, (_, i) => { const a = -1.75 + (i * 3.5) / (stars - 1); return `<b style="--x:${(Math.sin(a) * 140).toFixed()}px;--y:${(-Math.cos(a) * 92 - 14).toFixed()}px;--l:${i};--z:${[40, 27, 33][i % 3]}px">${star()}</b>`; }).join('')}</div>`;
    for (const q of [e, v]) { q.className = ''; for (const [k, x] of [['--c', T.c], ['--d', T.d], ['--s', T.splat], ['--t', `${T.show}s`], ['--e', `${T.slow + 0.35}s`]]) q.style.setProperty(k, x); }
    void e.offsetWidth; e.className = `go t${this.tier(n)}`; v.className = this.tier(n) > 0 && this.g.flashes && !this.quiet ? `go t${this.tier(n)}` : ''; this.up = T.show;
  }
  hide() { this.e.className = this.edge.className = ''; this.up = 0; }

  /* ---------------------------------------------------------- the colours */

  // One set of flat stickers in the world, drawn in one go: splats that open like a ring, stars and drops
  paint(scene) {
    const g = (this.geo = new THREE.InstancedBufferGeometry()), make = () => new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
    this.a = make(); this.b = make(); this.c = make(); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.setAttribute('iC', this.c); // place and size, colour and age, colour and kind
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: `attribute vec4 iA, iB, iC; varying vec2 vUv; varying vec3 vP, vQ; varying float vK, vT;
        void main() { vUv = position.xy; vP = iB.rgb; vQ = iC.rgb; vK = iB.w; vT = iC.w; float k = floor(iC.w), a = fract(iC.w) * 6.283; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
          vec4 v = viewMatrix * vec4(iA.xyz, 1.0); if (k < 0.5) v.xyz += normalize(v.xyz) * 0.7; v.xy += q * iA.w; gl_Position = projectionMatrix * v; }`, // a splat opens behind whoever it is for
      fragmentShader: `varying vec2 vUv; varying vec3 vP, vQ; varying float vK, vT;
        void main() { float k = floor(vT), r = length(vUv), a = atan(vUv.y, vUv.x); vec3 cream = vec3(1.0, 0.98, 0.90), c;
          if (k < 0.5) {
            float lobe = 0.70 + 0.17 * pow(abs(cos(a * 5.0)), 0.8) + 0.07 * cos(a * 3.0 + 1.0), hole = (0.30 + 0.78 * pow(vK, 0.75)) * (0.86 + 0.14 * cos(a * 7.0 + 2.0));
            if (r > lobe || r < hole) discard; float w = lobe - r; c = w < 0.055 ? cream : w < 0.20 ? vP : vQ; if (r < hole + 0.05) c = cream;
          } else if (k < 1.5) {
            float t = abs(fract(a / 1.2566 + 0.5) - 0.5) * 1.2566, d = r * (cos(t) + 1.9 * sin(t)); if (d > 1.0) discard; c = d > 0.62 ? vQ : vP;
          } else { if (r > 0.85) discard; c = r > 0.62 ? vQ : length(vUv - vec2(-0.2, 0.25)) < 0.2 ? cream : vP; }
          gl_FragColor = vec4(c, 0.55); }`,
    })); m.frustumCulled = false; scene.add(m);
    this.bits = Array.from({ length: N }, () => ({ life: 0, max: 1, wait: 0, size: 0, kind: 0, turn: 0, spin: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), d: new THREE.Color() })); this.next = 0;
  }
  put(kind, x, y, z, size, life, c, d, wait = 0) { const b = this.bits[(this.next = (this.next + 1) % N)]; b.kind = kind; b.p.set(x, y, z); b.v.set(0, 0, 0); b.size = size; b.life = b.max = life; b.wait = wait; b.c.set(c); b.d.set(d); b.turn = Math.random(); b.spin = 0; return b; }
  splat(x, y, z, size, i, wait) { const T = TIERS[i]; this.put(SPLAT, x, y, z, size, 0.52 + i * 0.05, T.splat, T.mid, wait).spin = 0.12; }
  throw(p, n, T) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.random() * 0.4, s = 3.2 + Math.random() * 2.6, b = this.put(i % 3 ? STAR : DROP, p.x, p.y + 0.8, p.z, 0.13 + Math.random() * 0.1, 0.85 + Math.random() * 0.45, i % 3 ? '#ffe64d' : T.splat, i % 3 ? '#fffbe6' : T.d); b.v.set(Math.sin(a) * s, 3 + Math.random() * 2.4, Math.cos(a) * s); b.spin = (Math.random() - 0.5) * 1.6; } }
  move(raw) {
    this.bits.forEach((b, i) => {
      if (b.wait > 0) b.wait -= raw; else if (b.life > 0) { b.life -= raw; if (b.kind !== SPLAT) { b.v.multiplyScalar(Math.exp(-1.9 * raw)); b.v.y -= 5 * raw; b.p.addScaledVector(b.v, raw); } b.turn = (b.turn + b.spin * raw + 1) % 1; }
      const k = clamp(1 - b.life / b.max, 0, 1), on = b.life > 0 && b.wait <= 0, q = k - 1, grow = b.kind === SPLAT ? 1 + 2.7 * (Math.min(1, k * 1.7) - 1) ** 3 + 1.7 * (Math.min(1, k * 1.7) - 1) ** 2 : Math.min(1, k * 9) * Math.min(1, -q * 4); // springs a little past its size, then settles
      this.a.setXYZW(i, b.p.x, b.p.y, b.p.z, on ? b.size * grow : 0); this.b.setXYZW(i, b.c.r, b.c.g, b.c.b, k); this.c.setXYZW(i, b.d.r, b.d.g, b.d.b, b.kind + Math.min(b.turn, 0.999));
    });
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }

  // A run up the chord the song is on: two notes for a pair, and further for every foe after
  chime(i, n) {
    const s = this.g.sound, m = s.music, t = s.ctx?.currentTime; if (t === undefined || !m.strings) return;
    if (i > 0) s.shook?.(0.22 + i * 0.12, { times: 3, gap: 0.3 });
    const [a, b, c] = m.now.chord, run = [a, c, a + 12, b + 12, c + 12, a + 24, b + 24].slice(0, 3 + i); s.take('pop', { volume: 0.3, rate: 0.95 + i * 0.08 }); s.take('drop', { volume: 0.18, rate: 1 + i * 0.1, at: t + 0.06 });
    run.forEach((q, k) => { m.pluck(q, { t: t + k * 0.062, volume: 0.15 + k * 0.015, length: 0.9 }); m.bell(q + 12, t + k * 0.062, 0.035 + i * 0.006); });
    if (i > 1) { m.drum(t, 0.4); s.hiss(500, 3400, { length: 0.4, volume: 0.07, q: 0.7 }); m.strum([a + 12, b + 12, c + 12, a + 24], t + run.length * 0.062 + 0.04, 0.11, 0.03); }
  }
}
