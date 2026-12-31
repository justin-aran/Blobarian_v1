// The Endless Road: the gates never stop, every fifth is an old spirit's, and the land changes after it.
// What is eaten and earned goes into a sack. Carry it home, or walk on and risk half of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shared, toon } from './paint.js';
import { tuft } from './head.js';
import { LEVELS } from './levels.js';
import { KINDS } from './spirits.js';
import { FLAVOURS } from './moves.js';
import { ORDER } from './belly.js';
import { LOOKS } from './icons.js';
import { SCENES } from './traits.js';
import { GLIM } from './shop.js';
import { board, letters } from './stickers.js';

const GROWS = 1.1, KEPT = 0.5; // each gate the whole sack is worth more. And what is left of it when he falls
const TURN = 10, climb = (a, b) => (n) => a ** Math.min(n - 1, TURN - 1) * b ** Math.max(0, n - TURN); // so much more every gate up to the tenth, so much from there on
const HARDY = climb(1.12, 1.04), OLD = climb(1.06, 1.03), FIERCE = (n) => 1.06 ** Math.min(n - 1, 4) * 1.25 ** Math.min(TURN - LAP, Math.max(0, n - LAP)) * 1.12 ** Math.max(0, n - TURN); // health of the spirits, of the old ones, and harm of the blows. Far out it is danger that grows, not the length of the fights
const HASTE = (n) => Math.min(0.9, Math.max(0, n - 4) * 0.09); // and they wait less and less between blows. The blows themselves are never faster
const BOLD = (n) => Math.min(0.7, Math.max(0, n - 4) * 0.1); // how often a blow meant for you goes for him instead
const GUT = 4, FOODED = 0.7; // what the belly gives counts four times here, for him as well. The road is long, so each spirit feeds a little less
const LAP = 5, STRONG = 6; // gates to a land, and the first gate with strong ones
const any = (l) => l[Math.floor(Math.random() * l.length)], V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ------------------------------------------------- the sack, and what is remembered */

const num = (v, top) => (Number.isFinite(v) ? Math.min(top, Math.max(0, v)) : 0);
const bag = (o) => (typeof o?.id === 'string' && o.id ? { id: o.id, food: Object.fromEntries(ORDER.map((f) => [f, num(o.food?.[f], 1e6)])), glims: num(o.glims, 1e6) } : null);
const load = () => { let s; try { s = JSON.parse(localStorage.getItem('endless')); } catch { /* unreadable: a new start */ } return { best: Math.floor(num(s?.best, 9999)), sack: bag(s?.sack), paid: bag(s?.paid) }; };
const store = (s) => { try { localStorage.setItem('endless', JSON.stringify(s)); } catch { /* private window: lasts until it closes */ } };
// What a part of the sack comes to, in whole pieces. Every number shown is made here, and so is every payment, so they always agree
const share = (b, k = 1) => ({ food: Object.fromEntries(ORDER.map((f) => [f, Math.floor(b.food[f] * k + 1e-6)])), glims: Math.floor(b.glims * k + 1e-6) });
const meal = (s) => ORDER.reduce((n, f) => n + s.food[f], 0);
// Into the belly and the purse. The receipt is written first, and names the sack: should another window have paid out part of it already, only the rest is due
function pay(b, k, { belly, purse }) {
  const s = load(), due = share(b, k), had = s.paid?.id === b.id ? s.paid : null, rest = (v, w) => Math.max(0, v - (w ?? 0)); s.paid = { id: b.id, food: {}, glims: Math.max(due.glims, had?.glims ?? 0) };
  for (const f of ORDER) s.paid.food[f] = Math.max(due.food[f], had?.food[f] ?? 0); if (s.sack?.id === b.id) s.sack = null; store(s);
  belly.add(Object.fromEntries(ORDER.map((f) => [f, rest(due.food[f], had?.food[f])]))); purse.earn(rest(due.glims, had?.glims)); return due;
}
// A sack still lying there from last time: the page was closed on the road, and that counts as a fall
export const settle = (to) => { const { sack } = load(); if (sack) pay(sack, KEPT, to); };

/* ---------------------------------------------------------------------- the fights */

// From the second land on, every wave is drawn from these. Never more than five at once, so a phone has no more to draw than on the roads
const MIXED = [{ caster: 2, wisp: 2 }, { warden: 1, wisp: 3 }, { warden: 2, caster: 1 }, { carrier: 1, stalker: 3 }, { brute: 1, caster: 2 }, { dancer: 1, wisp: 2 }, { brute: 1, warden: 1, caster: 1 }, { dancer: 1, warden: 1, wisp: 1 }, { dancer: 2 }, { brute: 1, dancer: 1, wisp: 2 }, { brute: 1, dancer: 1, warden: 1 }, { dancer: 2, caster: 1 }];
const MIXES = [
  [...MIXED, { wisp: 5 }, { wisp: 4, caster: 1 }, { stalker: 4, caster: 1 }, { carrier: 1, warden: 1, wisp: 2 }, { brute: 1, wisp: 3 }, { dancer: 1, caster: 1, wisp: 2 }, { brute: 2, caster: 1 }, { brute: 1, dancer: 1, caster: 1, wisp: 1 }],
  [...MIXED, { stalker: 5 }, { stalker: 4, lily: 1 }, { wisp: 3, lily: 2 }, { carrier: 1, stalker: 2, lily: 1 }, { brute: 1, stalker: 3 }, { dancer: 1, lily: 1, stalker: 2 }, { brute: 2, lily: 1 }, { brute: 1, dancer: 1, stalker: 2, lily: 1 }],
];
const weight = (m) => Object.entries(m).reduce((n, [k, c]) => n + c * (KINDS[k].hp + (KINDS[k].far ? 4 : 0)), 0);
const TOTAL = [150, 165, 175, 185], WAVES = [4, 4, 4, 5]; // how much health a gate sends before the climb is counted. It starts near where the last land's fourth gate stood
function draw(land, stage) {
  const n = WAVES[stage], left = MIXES[land].map((m) => [m, weight(m)]), list = [];
  for (let i = 0; i < n; i++) { const want = (TOTAL[stage] / n) * (0.7 + (0.6 * i) / (n - 1)); left.sort((a, b) => Math.abs(a[1] - want) - Math.abs(b[1] - want)); list.push(left.splice(Math.floor(Math.random() * 4), 1)[0][0]); }
  return list;
}
const SAID = [
  ['Another road? Then we walk it together.', 'I have lost count of the lanterns. Have you?', 'My feet are tired. My heart is not.', 'You have grown, little one.', 'I know that growl. Stay behind me. No, in front!'],
  ['The road goes on, and so do we.', 'They say nobody ever saw its end.', 'Is that sack heavy? You could carry me instead.', 'Every lantern we light stays lit.', 'It is back, and it is hungry.'],
];

/* ------------------------------------------------------------------ the strong ones */

const ball = (x, y, z, r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz).translate(x, y, z);
const join = (l) => mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; }));
const horn = (from) => { const g = []; for (const s of [-1, 1]) { g.push(tuft([V(s * 0.2, from, 0), V(s * 0.3, from + 0.2, 0), V(s * 0.24, from + 0.4, 0), V(s * 0.09, from + 0.5, 0)], 0.075, 0.9, V(0, from, -1))); } return g; };
// One mark each, the same on every kind of spirit, and big enough to read across the field
const MARKS = {
  split: () => join([-1, 1].flatMap((s) => [tuft([V(0, 1.45, -0.05), V(s * 0.1, 1.68, -0.05), V(s * 0.27, 1.83, -0.03)], 0.04, 0.9, V(0, 1.4, -1)), ball(s * 0.3, 1.96, 0, 0.19), ball(s * 0.3, 2.13, 0, 0.07, 1, 1.4, 1)])), // two buds on one stalk
  shell: () => { const g = new THREE.LatheGeometry([[0.2, 1.17], [0.44, 1.0], [0.55, 0.72], [0.55, 0.44], [0.44, 0.24]].map(([r, y]) => new THREE.Vector2(r, y)), 7).toNonIndexed(); g.computeVertexNormals(); g.deleteAttribute('uv'); return mergeGeometries([g, ...Array.from({ length: 7 }, (_, i) => { const a = ((i + 0.5) / 7) * 6.283, q = new THREE.ConeGeometry(0.09, 0.2, 5).rotateX(Math.PI / 2).translate(0, 0.62, 0.58).rotateY(a).toNonIndexed(); q.deleteAttribute('uv'); return q; })]); }, // plates of stone round the middle
  thief: () => join(horn(1.62)), // an open claw over its head
  loot: () => join([...horn(1.62), ball(0, 1.92, 0, 0.17, 1, 1.15, 1)]), // with what it took in it
  flag: () => join([new THREE.CylinderGeometry(0.03, 0.03, 1.75, 6).translate(0, 1.6, -0.3), ball(0, 2.5, -0.3, 0.07), new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [0.95, -0.22], [0.62, -0.36], [0.95, -0.52], [0, -0.7]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.03, bevelEnabled: false }).translate(0.02, 2.42, -0.315)]),
};
const made = {}, mark = (k) => (made[k] ??= MARKS[k]());
const TWISTS = {
  split: { name: 'Splitter', text: 'Two buds on its head. Beaten, it splits into two small ones', on: ['wisp', 'stalker', 'caster', 'lily', 'warden', 'brute'], robe: ['#175a45', '#6fd89a'], paint: ['#2f8a3a', '#d8ff7a', 0.35] },
  shell: { name: 'Stoneback', text: 'Light hits bounce off its shell. Crack it with a heavy hit', on: ['wisp', 'stalker', 'caster', 'lily', 'dancer', 'brute'], robe: ['#4a3a34', '#a88f78'], paint: ['#7a6450', '#ffe9b8', 0] },
  thief: { name: 'Flavour thief', text: 'Its hits steal the flavour you hold. Beat it to get it back', on: ['wisp', 'stalker', 'caster', 'dancer'], robe: ['#241a3c', '#5a4a8c'], paint: ['#c98a1a', '#ffe64d', 0.3] },
  flag: { name: 'Flag bearer', text: 'Everyone near its flag is faster. Beat it first', on: ['wisp', 'stalker', 'caster', 'lily', 'warden'], robe: ['#6a1420', '#e8584a'], paint: ['#b81e2c', '#ff7a4a', 0.25] },
};
const KNOWN = Object.keys(TWISTS), met = new Set(); // explained once a visit
const NEAR = 7, KEEP = new Set();

/* ---------------------------------------------------- when nothing is left to grow */

const small = (id, as, name, text, grows, take) => { LOOKS[id] = LOOKS[as]; SCENES[id] = SCENES[as]; return { id, name, text, grows, max: 1e9, take }; };
const LITTLE = [
  small('more-edge', 'edge', 'A bit sharper', 'All your hits do 5% more damage', 'Your crystals grew a little', (s) => { s.damage += 0.05; }),
  small('more-vigour', 'vigour', 'A bit tougher', '10 more health', 'Your berries grew a little', (s) => { s.max += 10; s.hp = Math.min(s.max, s.hp + 10); }),
  small('more-shell', 'shell', 'A thicker cloak', 'The traveller takes 5% less harm', 'His charms glow a little brighter', (s) => { s.ward *= 0.95; }),
  small('more-thirst', 'thirst', 'A bit thirstier', 'Blows and spirits you eat heal 1 more', 'Your gourd grew a little', (s) => { s.leech += 1; }),
];

/* --------------------------------------------------------------------- the pictures */

const INK = '#5c1a2c';
const SACK = `<svg class="bag" viewBox="0 0 60 64" aria-hidden="true"><path d="M20 17C10 26 4 36 4 46c0 11 9 15 26 15s26-4 26-15c0-10-6-20-16-29z" fill="#e8a95c" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M6 45c0 9 8 13 24 13s24-4 24-13c-6 6-14 8-24 8S12 51 6 45z" fill="#c97f3e"/><path d="M21 16C16 9 15 5 18 4c4 0 6 3 8 3s3-4 5-4 3 4 5 4 4-3 7-2c2 2 1 6-4 11z" fill="#e8a95c" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M18 17h24" stroke="#e0564c" stroke-width="7" stroke-linecap="round"/><path d="M30 29l3.500 7 7.500 1-5.500 5.500 1.500 7.500-7-3.500-7 3.500 1.500-7.500-5.500-5.500 7.500-1z" fill="#fffbe6"/></svg>`;
const FOOD = `<svg class="berry" viewBox="0 0 44 46" aria-hidden="true"><path d="M22 14C10 9 4 17 4 26c0 10 8 17 18 17s18-7 18-17c0-9-6-17-18-12z" fill="#ff7a6a" stroke="${INK}" stroke-width="4.500"/><path d="M11 24c0-5 3-7 6-7" fill="none" stroke="#ffd0c0" stroke-width="4" stroke-linecap="round"/><path d="M22 15C21 6 27 2 36 4c0 8-6 12-14 11z" fill="#8fce4e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/></svg>`;
const loot = (s) => `<div class="loot"><span>${FOOD}<b>${meal(s)}</b>food</span><span>${GLIM}<b>${s.glims}</b>Glims</span></div>`;

/* ---------------------------------------------------------------------- the journey */

class Endless {
  constructor({ game, ui, progress, home, onward, again }) {
    Object.assign(this, { g: game, ui, progress, home, onward_: onward, again, road: 0, lap: 0, free: true, best: load().best, lit_: 0, news: [], quiet: 0 });
    this.sack = bag({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}` });
  }
  get gate() { return this.lap * LAP + this.g.stage + 1; }
  get depth() { return Math.min(LAP - 1, this.gate - 1); } // how far up the ordinary road this would be: how many press at once, and how strictly a gate is judged
  get harm() { return FIERCE(this.gate) / (1 + 0.12 * this.depth); } // the road's own climb is taken out, so that this one runs on evenly
  get tough() { return HARDY(this.gate); }

  begin() {
    const g = this.g, st = g.stats, was = st.gut, more = GUT - 1, hp = (was.hp ?? 0) * more; g.trained = true; // who has finished a road needs no lesson
    st.gut = { ...was, hp: (was.hp ?? 0) * GUT, damage: (was.damage ?? 0) * GUT, spice: (was.spice ?? 0) * GUT, flow: (was.flow ?? 0) * GUT }; st.damage += (was.damage ?? 0) * more; st.max += hp; st.hp += hp; g.life.max = g.life.hp = 100 + st.gut.hp;
    let owed = 0; const feed = g.feed.bind(g); g.feed = (f, n, shown) => { owed += n * FOODED; const whole = Math.floor(owed + 1e-6); owed -= whole; if (whole) feed(f, whole, shown); }; // always in whole pieces, so the +1 he sees is what goes in
    const e = (this.e = document.createElement('div')), w = (this.w = document.createElement('div')), l = this.ui.$('#leave');
    e.id = 'sack'; e.setAttribute('role', 'status'); e.innerHTML = `${SACK}<div><span>${FOOD}<b></b></span><span>${GLIM}<b></b></span></div><em>+10%</em>`; this.ui.$('#hud').append(e); this.n = e.querySelectorAll('b');
    w.id = 'choice'; w.className = 'sheet centre'; w.hidden = true; w.setAttribute('role', 'dialog'); this.ui.$('#wipe').before(w); w.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b && performance.now() > this.ready) this.press(b.dataset.go); });
    this.key_ = (ev) => { if (w.hidden || ev.repeat) return; const l = [...w.querySelectorAll('button')], i = { Digit1: 0, Numpad1: 0, Digit2: 1, Numpad2: 1 }[ev.code], at = { ArrowLeft: 0, ArrowRight: 1, KeyA: 0, KeyD: 1 }[ev.code]; if (i !== undefined) l[i].click(); else if (at !== undefined) l[at].focus(); else if (ev.code === 'Escape' && this.over) this.press('home'); }; addEventListener('keydown', this.key_);
    this.leaveText = l.textContent; l.textContent = 'Leave with half'; this.lay(); this.count();
  }
  // Left early, or left behind: whatever was not carried home by choice is half lost
  end() {
    if (this.ended) return; this.ended = true; this.settleUp(KEPT); delete this.g.feed; this.e?.remove(); this.w?.remove(); if (this.key_) { removeEventListener('keydown', this.key_); this.ui.$('#leave').textContent = this.leaveText; }
  }
  settleUp(k) { if (this.over) return null; this.over = true; return pay(this.sack, k, this.g); }
  save() { const s = load(); s.sack = this.sack; s.best = this.best = Math.max(s.best, this.best); store(s); }

  // The five gates of this land
  lay() {
    const g = this.g, L = LEVELS[g.index], n = this.lap * LAP, on = this.lap > 0, last = `Gate ${n + LAP}`;
    g.road = { ...L, final: last, last: `${last} safe!`, said: on ? SAID[(this.lap - 1) % SAID.length] : L.said, waves: on ? [...WAVES.map((_, i) => draw(L.land, i)), L.waves[4]] : L.waves, ambush: on ? [null, ...[0, 1, 2, 3].map(() => any(L.ambush.slice(1)))] : L.ambush };
  }

  /* the sack */
  glims(n) { this.sack.glims += n; return 0; }
  bank(fed) {
    if (this.over) return true; for (const f of ORDER) this.sack.food[f] += num(fed[f], 1e6);
    if (this.g.phase === 'open' && this.lit_ < this.gate) { // a gate has just been lit: that is counted, and the whole sack is worth more
      this.lit_ = this.gate; this.record = this.gate > this.best; this.best = Math.max(this.best, this.gate); for (const f of ORDER) this.sack.food[f] *= GROWS; this.sack.glims *= GROWS;
      this.e.classList.remove('grew'); void this.e.offsetWidth; this.e.classList.add('grew');
    }
    this.save(); this.count(); return true;
  }
  count() { const s = share(this.sack), t = [meal(s), s.glims]; let more = false; t.forEach((v, i) => { const x = `${v}`; if (this.n[i].textContent !== x) { more = +x > +this.n[i].textContent; this.n[i].textContent = x; } }); if (more) this.ui.pop(this.e); }

  /* home, or on? */
  // The gate is lit and he has waved. True if the choice comes before the upgrade
  lit() { const n = this.gate % LAP; if (n !== 3 && n !== 0) return false; this.ask(); return true; }
  open(html, label, focus) { const w = this.w; w.innerHTML = html; w.setAttribute('aria-label', label); w.hidden = false; this.ready = performance.now() + 700; w.querySelector(`[data-go=${focus}]`).focus({ preventScroll: true }); this.g.sound.deal(2); } // presses left over from the fight must not choose
  ask() {
    const g = this.g, n = this.gate, boss = n % LAP === 0, to = boss ? n + 3 : n + 2, next = boss ? LEVELS[this.other] : g.road; g.finishFeast(); g.phase = 'won'; this.ui.hush(); this.count();
    const all = share(this.sack), half = share(this.sack, KEPT);
    this.open(board({ mood: 'happy', head: letters('Home, or on?'), body: `<div class="well"><small>In your sack</small>${loot(all)}</div><p>Next stop: <b>gate ${to}</b>, ${boss ? next.name : next.land ? 'The Bell-Eater' : 'The Old Hunger'}</p>`,
      tray: `<button class="big" data-go="home">Go home<small>Keep all of it</small></button><button class="big on" data-go="on">Keep walking<small>If he falls: ${meal(half)} food, ${half.glims} Glims</small></button>` }), 'Home, or on?', 'on');
  }
  press(go) {
    if (go === 'on') { this.w.hidden = true; this.g.offer(); }
    else if (!this.over) this.goHome();
    else if (go === 'again') this.again(); else this.home();
  }
  goHome() { const g = this.g, got = this.settleUp(1); g.sound.won(false); g.cry('yay', { wait: 0.2, urgent: true }); this.card('happy', 'Home safe!', 'You carried home', got); }
  win() { return true; }
  lost() { const got = this.settleUp(KEPT); this.ui.after(1100, () => { if (this.g.phase === 'lost') this.card('sad', 'Oh no!', 'Half came home', got); }); return true; }
  card(mood, head, what, got) {
    const n = this.lit_, best = this.record && n > 0; this.count();
    this.open(board({ mood, head: letters(head), body: `<div class="far"><b>${n}</b>gate${n === 1 ? '' : 's'} lit</div><b class="pill${best ? ' new' : ''}">${best ? 'New record!' : `Record: ${this.best}`}</b><div class="well"><small>${what}</small>${loot(got)}</div>`,
      tray: '<button class="big on" data-go="again">Again</button><button class="big" data-go="home">Home</button>' }), head, 'again');
  }

  /* from land to land */
  get other() { const i = this.g.index ? 0 : 1; return this.progress.open(i) ? i : this.g.index; }
  // The upgrade after an old spirit has grown. The brush comes across, and behind it the land changes
  onward() {
    const g = this.g; if (g.stage < LAP) return false; g.phase = 'open'; g.wait = 1e9; this.keep();
    setTimeout(() => { if (g.mode === this && !this.ended) this.onward_(this.other, () => this.arrive()); }); return true;
  }
  // One paint of every kind outlives its land, so its shader is still there when that land comes round again. The first visit mixes them, later ones do not wait
  keep() {
    this.g.scene.traverse((o) => { const m = o.material; if (!m?.isShaderMaterial) return; const k = [m.vertexShader, m.fragmentShader, JSON.stringify(m.defines), !!o.isInstancedMesh, m.side, m.transparent, m.alphaToCoverage].join('|'); if (!KEEP.has(k)) { KEEP.add(k); m.dispose = () => {}; } });
  }
  arrive() {
    const g = this.g, { slots, flow, guard } = g, s = LEVELS[g.index].sky[0]; g.clear(); g.boss = null; g.reset(); g.slots = slots; g.hero.slime.taste(slots.map((q) => q.f)); g.flow = flow; g.guard.wait = guard.wait; g.guard.meal = guard.meal;
    this.lap++; g.stage = 0; for (let i = 0; i < LAP; i++) g.lamp(i, false); if (g.world.bell) g.world.bell.visible = false; g.sky = [...s[0], ...s[1], s[2]]; shared.uRain.value = s[3]; g.tide.k = 0;
    this.lay(); g.walk(); this.ui.title(g.road.name, `Gate ${this.gate} is ahead`);
  }
  // Nothing big left to grow: small things, without end
  offer(pick, want) { const l = [...LITTLE]; while (pick.length < want && l.length) pick.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); }

  /* the spirits */
  spawned(s) {
    const g = this.g, d = s.def; if (this.half) { this.shape(s, 0.7); s.hp = s.max = d.hp * this.tough * 0.3; return; }
    s.hp = s.max = d.hp * (d.boss ? OLD(this.gate) : this.tough); if (!g.met[s.name] && s.name !== 'wisp') { this.quiet = 7; return; } // one new thing at a time
    if (this.gate < STRONG || d.boss || Math.random() < 0.45) return; let n = 0; for (const o of g.spirits) if (o.twist && o.alive) n++; if (n >= (this.gate > 2 * LAP ? 2 : 1)) return;
    const wave = Object.values(g.road.waves[g.stage][g.pulse] ?? {}).reduce((a, b) => a + b, g.heat ? 2 : 0), room = wave < 6 && !g.spirits.some((o) => o.twist === 'split' && o.alive), fits = (k) => TWISTS[k].on.includes(s.name) && (k !== 'split' || room); // two from one must not crowd the field
    const l = KNOWN.slice(0, this.gate - STRONG + 1), fresh = l.find((k) => !met.has(k)), k = fresh && fits(fresh) ? fresh : any(l.filter(fits)); if (k) this.dress(s, k);
  }
  shape(s, k) { s.def = { ...s.def, size: s.def.size * k, radius: s.def.radius * (k > 1 ? 1 : k) }; s.root.scale.setScalar(s.def.size); }
  dress(s, k) {
    const T = TWISTS[k], [shade, lit, emit] = T.paint, f = FLAVOURS[s.def.flavour], m = toon({ soul: true, shade, lit, glow: lit, texture: 0.2, alwaysLit: 1, emit, side: THREE.DoubleSide }), u = m.uniforms, b = s.body.uniforms;
    u.uSoul.value.set(f.colour); u.uSoulPale.value.set(f.pale); u.uOpens.value = 1; u.uDissolve.value = 1; s.paints.push(m); b.uShade.value.set(T.robe[0]); b.uLit.value.set(T.robe[1]);
    const o = (s.crest = new THREE.Mesh(mark(k), m)); o.layers.enable(1); s.float.add(o); s.twist = k; s.hp = s.max *= 1.2; this.shape(s, 1.1);
    if (k === 'shell') this.armour(s, m);
    if (!met.has(k)) { met.add(k); this.news.push(T); }
  }
  // Nothing light gets through until something heavy has
  armour(s, m) {
    this.g.told = true; s.shelled = true; Object.defineProperty(s, 'guarded', { configurable: true, get: () => s.shelled });
    s.hurt = (hit) => {
      if (!s.solid) return null; if (!hit.breaks) { s.push.set(hit.dx, 0, hit.dz).multiplyScalar(1.5); m.uniforms.uFlash.value = 0.5; s.ringing = 0.15; return 'block'; }
      s.shelled = false; delete s.guarded; delete s.hurt; const o = s.crest, g = this.g, p = s.position; s.scene.attach(o); s.debris = { u: o, t: 0, v: V(hit.dx * 3, 6, hit.dz * 3) }; s.crest = null; m.uniforms.uFlash.value = 0;
      g.bursts.spray({ x: p.x, y: p.y + 0.8, z: p.z }, ['#ffe9b8', '#a88f78', '#7a6450'], 22, { speed: 6, up: 4, size: 0.13, life: 0.9, gravity: 8 }); const r = s.hurt(hit); if (s.alive && s.hp > 0) { s.expose(1.6); return 'break'; } return r;
    };
  }
  // One of theirs got through to somebody
  hurt(who, s) {
    const g = this.g; if (s?.twist !== 'thief' || who !== g.hero || s.loot || !s.alive || !g.slots.length) return; const { f } = (s.loot = g.slots.at(-1)), c = FLAVOURS[f], u = s.crest.material.uniforms;
    g.slots = g.slots.slice(0, -1); g.hero.slime.taste(g.slots.map((q) => q.f)); s.crest.geometry = mark('loot'); u.uShade.value.set(c.colour); u.uLit.value.set(c.pale); u.uEmit.value = 0.8; g.toss(g.hero.position, s.position, c); this.ui.move('Stolen!', `It has your ${c.name}`, c.pale);
  }
  downed(s) {
    const g = this.g, k = s.twist; s.twist = null; if (!k) return;
    if (k === 'thief' && s.loot) { const c = FLAVOURS[s.loot.f]; g.toss(s.position, g.hero.position, c); g.taste(s.loot.f); this.ui.move('Got it back!', c.name, c.pale); s.loot = null; }
    if (k !== 'split') return; const p = s.position, a = Math.random() * 3; this.half = true; g.strokes.ring(p, 2, { edge: '#6fd89a', core: '#f0ffd0' });
    for (const way of [0, Math.PI]) { const q = g.spawn(s.name, p, 0.5, 0.6), x = Math.sin(a + way), z = Math.cos(a + way); q.position.x = p.x + x * 0.7; q.position.z = p.z + z * 0.7; q.push.set(x, 0, z).multiplyScalar(7); q.body.uniforms.uShade.value.set(TWISTS.split.robe[0]); q.body.uniforms.uLit.value.set(TWISTS.split.robe[1]); q.wait += 0.5; } this.half = false;
  }
  update(dt) {
    const g = this.g; if (this.quiet > 0) this.quiet -= dt; else if (this.news.length && ['ward', 'walk'].includes(g.phase)) { const t = this.news.shift(); this.ui.meet(t.name, t.text); this.quiet = 7; }
    const haste = HASTE(this.gate), bold = BOLD(this.gate);
    for (const s of g.spirits) {
      if (haste && s.alive) { const h = haste * (s.def.boss ? 1.5 : 1); s.wait -= dt * h; if (s.state === 'rest') s.t += dt * h * 0.6; }
      if (bold && s.state === 'approach' && s.t === 0 && !s.cued && !s.def.boss && s.prey === g.hero && Math.random() < bold && !g.spirits.some((o) => o !== s && o.busy && o.prey === g.traveller)) s.prey = g.traveller; // still one at a time on him
      if (!s.twist) continue; if (s.ringing > 0 && (s.ringing -= dt) <= 0 && s.crest) s.crest.material.uniforms.uFlash.value = 0;
      if (s.twist !== 'flag' || !s.alive) continue; s.crest.rotation.y = Math.sin(s.clock * 2.4) * 0.22;
      for (const o of g.spirits) { // sooner up, sooner at it, and quicker on their feet. The blows themselves are no faster, so the time to eat one stays the same
        if (o === s || !o.alive || o.def.boss || Math.abs(o.position.x - s.position.x) + Math.abs(o.position.z - s.position.z) > NEAR) continue; o.wait -= dt * 0.7; if (o.state === 'rest') o.t += dt * 0.6; o.position.x += o.vel.x * dt * 0.4; o.position.z += o.vel.z * dt * 0.4;
        if ((o.spur = (o.spur ?? 0) - dt) < 0) { o.spur = 0.16; g.flourish.put(3, o.position.x, o.position.y + 0.15, o.position.z, -o.vel.x * 0.3, 0.9, -o.vel.z * 0.3, '#ff7a4a', 0.07, 0.5, { drag: 0.5 }); }
      }
    }
  }
}

export const ENDLESS = { id: 'endless', name: 'The Endless Road', colour: '#7a4fa8', blurb: 'The gates never stop. Carry your sack home, or walk on and risk half. Your belly counts four times here.', open: (progress) => progress.done(0) && progress.done(1), need: 'Finish roads 1 and 2 first', line: () => { const { best } = load(); return best ? `Furthest: gate ${best}` : 'How far can you go?'; }, make: (o) => new Endless(o) };
