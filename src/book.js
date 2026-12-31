// The spirit book: a page for every spirit met, how many were swallowed, and which came up golden (golden.js).
import * as THREE from 'three';
import { KINDS, Spirit } from './spirits.js';
import { FLAVOURS } from './moves.js';
import { shared } from './paint.js';
import { SKILLS } from './icons.js';
import { board, letters } from './stickers.js';
import { GLIM } from './shop.js';
import { REWARD, SOON, chime, gild, glitter, odds, turn } from './golden.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, INK = '#5c1a2c';
// In the order the roads bring them. said: the traveller's own words. tip: how to beat it
const PAGES = {
  wisp: ['It said boo. I said boo back.', 'Eat its claw when it flashes gold.'],
  caster: ['It saw my future. More walking.', 'Eat its fire, or hit it back.'],
  warden: ['Not a drop of rain all day. Still, the umbrella.', 'Light hits bounce off. Use a heavy hit.'],
  brute: ['Big fists, bad back. I know that walk.', 'Eat the gold blow. Dash away from the red one.'],
  dancer: ['Lovely dancing. I clapped. That was a mistake.', 'Two gold steps to eat, then a red spin to dash from.'],
  boss: ['A hundred years hungry. I offered it a rice ball.', 'Break it open with heavy hits. Jump the red wave.'],
  stalker: ['I felt the reeds watching me. They were.', 'It hides in high water. Follow the bubbles.'],
  lily: ['It threw a plate at me. There was no dinner on it.', 'Eat its pads. The ones that miss will float.'],
  carrier: ['Ring, ring. Nobody ever answers.', 'Heavy hits stop its bell before the water comes.'],
  eater: ['Who eats a bell? And without soup?', 'When the water goes, it is stuck. Hit it then.'],
};
export const ORDER = Object.keys(PAGES);
// A finished page is stamped, once, and pays. All ten: 340 Glims, a sixth of what the whole wardrobe costs
export const goal = (k) => (KINDS[k].boss ? 5 : 25), prize = (k) => (KINDS[k].boss ? 50 : 30);
const STAMP = `<svg class="seal" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4l9 7 11-3 5 10 12 1v12l10 7-4 11 5 10-9 8 1 12-12 3-4 11-12-1-7 10-10-6-11 5-6-10-12-1v-12l-9-7 4-11-6-10 9-8-1-12 12-3 4-11 12 1z" fill="#4f9f46" stroke="#fffbe6" stroke-width="5" stroke-linejoin="round"/><path d="M50 27c4 11 25 14 25 31 0 12-10 17-25 17s-25-5-25-17c0-17 21-20 25-31z" fill="#fffbe6"/><path d="M36 57q4-6 8 0M56 57q4-6 8 0M44 64q6 7 12 0" fill="none" stroke="#3a7d36" stroke-width="4" stroke-linecap="round"/></svg>`;
const STAR = '<svg class="gild" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 8l13 27 30 4-22 21 5 30-26-14-26 14 5-30L7 39l30-4z" fill="#ffd84a" stroke="#5c1a2c" stroke-width="8" stroke-linejoin="round"/></svg>';
const arrow = (d) => `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${d}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* -------------------------------------------------------------- the record */

const whole = (v, top = 1e6) => (Number.isFinite(v) ? Math.min(top, Math.max(0, Math.floor(v))) : 0);
// n swallowed, g golden ones, m met, s stamped, f something new to see. since: plain spirits since the last golden one
const clean = (o) => { const r = { since: whole(o?.since, 999), of: {} }; for (const k of ORDER) { const q = o?.of?.[k] ?? {}; r.of[k] = { n: whole(q.n), g: whole(q.g), m: +!!(q.m || q.n), s: +(q.s === 1), f: +(q.f === 1) }; } return r; };

// Only what is new is ever added to what is stored, so two open tabs (or a save brought in from elsewhere) never undo each other
class Record {
  constructor(store = localStorage) { this.store = store; this.fresh(); this.all = this.load(); }
  fresh() { this.more = { since: 0, back: null, of: {} }; this.due = false; }
  load() { let s; try { s = JSON.parse(this.store.getItem('book')); } catch { /* start with empty pages */ } return clean(s); }
  write(all) { this.all = all; try { this.store.setItem('book', JSON.stringify(all)); } catch { /* private window: lasts until it closes */ } }
  add(k, o) { // seen at once here, stored a little later
    const m = (this.more.of[k] ??= { n: 0, g: 0, m: 0, f: 0 }), a = this.all.of[k]; for (const i of ['n', 'g']) { m[i] += o[i] ?? 0; a[i] += o[i] ?? 0; } for (const i of ['m', 'f']) if (o[i]) m[i] = a[i] = 1; this.later();
  }
  passed(back = null) { if (back === null) { this.more.since++; this.all.since++; } else { this.more.since = 0; this.more.back = this.all.since = back; } this.later(); }
  later() { this.due = true; this.timer ??= setTimeout(() => this.save(), 2500); }
  // change: something to settle at the same moment, on what is truly stored
  save(change) {
    clearTimeout(this.timer); this.timer = null; if (!this.due && !change) return; const all = this.load(), { more } = this; all.since = (more.back ?? all.since) + more.since;
    for (const k in more.of) { const a = all.of[k], m = more.of[k]; a.n += m.n; a.g += m.g; a.m ||= m.m; a.f ||= m.f; } this.fresh(); change?.(all); this.write(all);
  }
}

/* ---------------------------------------------------------------- the book */

export class Book {
  constructor(game, ui) {
    Object.assign(this, { game, ui, isOpen: false, page: null, pics: {}, news: [] }); this.rec = new Record();
    const e = (this.e = document.createElement('div')); e.id = 'book'; e.className = 'sheet centre'; e.hidden = true; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Spirit book');
    e.innerHTML = board({ head: '', body: `<div class="shelves">${ORDER.map((k, i) => `<button class="spirit" data-k="${k}" style="--i:${i};--a:${KINDS[k].robe[1]};--b:${KINDS[k].robe[0]}"><span class="pic"></span><b></b>${STAR}<i class="dot"></i><strong></strong></button>`).join('')}</div><div class="leaf" hidden></div>`, tray: `<button class="turn" data-go="-1" aria-label="Page before">${arrow('M25 8L12 20l13 12')}</button><button class="big"></button><button class="turn" data-go="1" aria-label="Next page">${arrow('M15 8l13 12-13 12')}</button>` });
    e.querySelector('.board').insertAdjacentHTML('beforeend', `<div class="purse" role="status">${GLIM}<b></b><span class="heard">Glims</span></div>`);
    ui.$('#wipe').before(e); this.card = Object.fromEntries([...e.querySelectorAll('.spirit')].map((b) => [b.dataset.k, b])); this.leaf = e.querySelector('.leaf');
    e.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.k) this.turnTo(b.dataset.k); else if (b.dataset.go) this.flip(+b.dataset.go); else if (this.page) this.turnTo(null); else this.close(); });
    addEventListener('keydown', (ev) => { if (!this.isOpen) return; if (ev.code === 'Escape') { if (this.page) this.turnTo(null); else this.close(); } else if (this.page && /^Arrow(Left|Right)$/.test(ev.code)) this.flip(ev.code === 'ArrowLeft' ? -1 : 1); });
    addEventListener('storage', (ev) => { if (!ev.key?.endsWith('book')) return; this.rec.save(); this.rec.all = this.rec.load(); this.count(); });
    addEventListener('pagehide', () => this.rec.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.rec.save(); });
    ui.$('.go-book').insertAdjacentHTML('beforeend', '<em hidden></em>'); this.count();
  }
  get of() { return this.rec.all.of; }
  ripe(k) { const q = this.of[k]; return !q.s && q.n >= goal(k); } // finished, and not stamped yet
  // The button on the opening screen
  count() { const n = ORDER.filter((k) => this.of[k].f || this.ripe(k)).length, m = this.ui.$('.go-book em'); m.hidden = !n; m.textContent = n ? `+${n}` : ''; }

  /* what the fight tells it */

  spawned(s) {
    const { rec, game } = this, q = rec.all.of[s.name]; if (!q) return; const known = q.m; if (!known) { rec.add(s.name, { m: 1, f: 1 }); this.count(); }
    // The first of its kind is always a plain one: there is enough to look at. Never in training, never an old spirit, one at a time
    if (!known || s.def.boss || !['walk', 'ward'].includes(game.phase) || game.spirits.some((o) => o.golden && !o.gone)) return;
    if (Math.random() < odds(rec.all.since)) this.gild(s); else rec.passed();
  }
  gild(s) {
    this.rec.passed(0); turn(s, this.game, (beaten) => { if (beaten) this.ate(s); else if (s.name in this.of) this.rec.passed(Math.max(SOON, this.rec.all.since)); });
    this.tell(() => !s.gone && !this.ui.$('#meet').classList.contains('show') && (this.ui.meet(`Golden ${KINDS[s.name].title.toLowerCase()}`, 'Swallow it for Glims'), true), () => !s.gone);
  }
  ate(s) {
    if (s.booked || !this.of[s.name] || this.game.phase === 'train') return; s.booked = true; this.rec.add(s.name, { n: 1, ...(s.golden ? { g: 1, f: 1 } : {}) }); if (s.golden) this.reward(s); this.count();
  }
  // Paid at once and kept, even if the gate is lost after all
  reward(s) {
    const g = this.game, won = g.pay(REWARD.glims), was = g.fed; g.earned += won; g.fed = { [s.def.flavour]: REWARD.food }; g.bank(); g.fed = was; this.rec.save();
    if (['walk', 'ward', 'open', 'boon'].includes(g.phase)) { glitter(g, g.hero.position); chime(g.sound); }
    this.tell(() => { const u = this.ui; if (!['walk', 'ward'].includes(g.phase) || g.intro.on || g.theatre.on || u.$('#won').className || u.$('#title').classList.contains('show')) return false; u.won(won ? `Golden! +${won} Glims` : 'Golden!'); return true; }, () => !['title', 'won', 'lost'].includes(g.phase));
  }
  // News waits for a quiet moment, so it never pushes other news away. show() returns true once it was shown, still() whether it still matters
  tell(show, still) {
    this.news.push({ show, still }); this.asking ??= setInterval(() => { this.news = this.news.filter((n) => n.still() && !n.show()); if (!this.news.length) { clearInterval(this.asking); this.asking = null; } }, 500);
  }

  /* the window */

  open() {
    if (this.isOpen) return; this.isOpen = true; let due = []; const fresh = ORDER.filter((k) => this.of[k].f);
    // Stamped on what is stored now, so nothing is paid twice, whatever another tab or a reload has done
    this.rec.save((all) => { due = ORDER.filter((k) => !all.of[k].s && all.of[k].n >= goal(k)); for (const k of ORDER) { all.of[k].f = 0; if (due.includes(k)) all.of[k].s = 1; } });
    const won = due.reduce((n, k) => n + prize(k), 0); if (won) this.game.purse?.earn(won); this.ui.$('#start').inert = true; this.e.hidden = false; this.count();
    for (const k of ORDER) this.fill(k, fresh.includes(k)); this.turnTo(null); this.e.querySelector('.purse b').textContent = this.game.purse?.glims ?? 0; this.paint();
    due.forEach((k, i) => { const c = this.card[k]; if (calm()) return; c.classList.remove('stamped'); this.ui.after(650 + i * 420, () => { if (!this.isOpen) return; c.classList.add('stamped', 'now'); this.ui.sound?.star(i); const r = c.getBoundingClientRect(); this.ui.splash(r.left + r.width / 2, r.top + r.height * 0.4, 16, ['#ffe64d', '#fffbe6', '#8fce4e'], 1.8); }); });
    if (won) { const p = this.e.querySelector('.purse'); p.insertAdjacentHTML('beforeend', `<em>+${won}</em>`); this.ui.sound?.chosen(); }
  }
  close() { if (!this.isOpen) return; this.isOpen = false; this.e.hidden = true; clearTimeout(this.painting); this.painting = null; this.ui.$('#start').inert = false; this.e.querySelector('.purse em')?.remove(); this.ui.$('.go-book').focus({ preventScroll: true }); }
  fill(k, fresh) {
    const q = this.of[k], c = this.card[k], d = KINDS[k]; c.className = `spirit${q.m ? ' met' : ''}${q.g ? ' golden' : ''}${q.s ? ' stamped' : ''}${fresh ? ' fresh' : ''}`; c.disabled = !q.m;
    c.querySelector('strong').textContent = q.m ? d.title : '?'; c.querySelector('b').textContent = q.n; c.setAttribute('aria-label', q.m ? `${d.title}, ${q.n} swallowed${q.g ? `, ${q.g} golden` : ''}${q.s ? ', page finished' : ''}` : 'Not met yet'); if (!c.querySelector('.seal')) c.insertAdjacentHTML('beforeend', STAMP);
  }
  flip(way) { const l = ORDER.filter((k) => this.of[k].m), i = l.indexOf(this.page); this.turnTo(l[(i + way + l.length) % l.length], way); }
  // A page, or with nothing the shelves
  turnTo(k, way = 0) {
    const was = this.page, l = this.leaf, d = KINDS[k], q = this.of[k]; this.page = k; this.e.classList.toggle('reading', !!k); l.hidden = !k; this.e.querySelector('.shelves').hidden = !!k;
    this.e.querySelector('h2').innerHTML = k ? d.title : letters('Spirit book'); this.e.querySelector('.big').textContent = k ? 'Back' : 'Close'; for (const b of this.e.querySelectorAll('.turn')) b.hidden = !k || ORDER.filter((o) => this.of[o].m).length < 2;
    if (!k) { (this.card[was] ?? this.e.querySelector('.big')).focus({ preventScroll: true }); return; }
    const f = FLAVOURS[d.flavour], n = goal(k), part = Math.min(1, q.n / n); this.card[k].classList.remove('fresh');
    l.className = `leaf${q.g ? ' golden' : ''}`; l.style.cssText = `--a:${d.robe[1]};--b:${d.robe[0]};--c:${f.colour};--p:${f.pale};--d:${f.deep}`;
    l.innerHTML = `<div class="frame"><span class="pic"></span>${q.g ? `<span class="caught">${STAR}Golden${q.g > 1 ? ` x${q.g}` : ''}</span>` : ''}${q.s ? STAMP : ''}</div><div class="tale"><span class="taste">${SKILLS[d.flavour]}${f.name}</span><blockquote>${PAGES[k][0]}</blockquote><div class="well">${PAGES[k][1]}</div><div class="eaten"><span>Swallowed <b>${q.n}</b>${q.s ? '' : ` / ${n}`}</span>${q.s ? '' : `<span class="bar" style="--k:${part}"><i></i></span><span>+${prize(k)} ${GLIM}</span>`}</div></div>`;
    this.hang(l.querySelector('.pic'), k); if (!calm()) l.animate([{ opacity: 0, transform: `translateX(${way * 34}px) scale(${way ? 1 : 0.95})` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.3, 1.3, .5, 1)' }); this.e.querySelector('.big').focus({ preventScroll: true });
  }

  /* the pictures: every spirit sits for its own, once */

  hang(at, k) { const p = this.pics[k]; if (!p) return; const c = document.createElement('canvas'); c.width = c.height = p.width; c.getContext('2d').drawImage(p, 0, 0); at.replaceChildren(c); }
  // One at a time, with a pause between, so the opening picture behind keeps moving
  paint() {
    for (const k of ORDER) { const at = this.card[k].firstChild; if (this.pics[k] && !at.firstChild) this.hang(at, k); }
    const next = () => {
      const k = ORDER.find((o) => !this.pics[o]); if (!k || !this.isOpen) { this.painting = null; return; }
      try { this.pics[k] = portrait(this.game.finish.renderer, k); } catch { this.pics[k] = blank(k); }
      this.hang(this.card[k].firstChild, k); if (this.page === k) this.hang(this.leaf.querySelector('.pic'), k); this.painting = setTimeout(next, 40);
    };
    this.painting ??= setTimeout(next, 60);
  }
}

// How each holds its arms, left then right: how far forward and up (-3 is overhead), how far out
const POSES = { wisp: [[-2.1, 0.6], [-2.1, 0.6]], caster: [[-0.4, 0.4], [-2.5, 0.35]], warden: [[-0.5, 0.45], [-2.3, 0.3]], brute: [[-0.7, 1], [-0.7, 1]], dancer: [[-0.55, 1.05], [-0.55, 1.05]], boss: [[-1.7, 0.75], [-1.7, 0.75]], stalker: [[-1.5, 0.3], [-0.5, 0.4]], lily: [[-2.5, 0.5], [-0.5, 0.45]], carrier: [[-1.1, -0.1], [-1.1, -0.1]], eater: [[0, 0.5], [0, 0.5]] };
const SIZE = 320, SUN = new THREE.Vector3(0.62, 0.5, 0.6).normalize(), KEY = [0, 1, 0];
const sheet = () => { const c = document.createElement('canvas'); c.width = c.height = SIZE; return c; };
function blank(k) { const c = sheet(), x = c.getContext('2d'); x.fillStyle = KINDS[k].robe[1]; x.beginPath(); x.ellipse(SIZE / 2, SIZE * 0.55, SIZE * 0.3, SIZE * 0.38, 0, 0, 7); x.fill(); return c; }
// The real figure, drawn on a plain green ground which is then cut away, with a cream edge like the other stickers. Everything borrowed from the game is put back as it was
export function portrait(r, k, gold = false) {
  const N = SIZE * 2, scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(22, 1, 0.1, 60), at = new THREE.Vector3(0, 500, 0), who = { position: new THREE.Vector3(0, 0, 9) }, s = new Spirit(scene, k, 0, 0); if (gold) gild(s);
  const target = new THREE.WebGLRenderTarget(N, N), data = new Uint8Array(N * N * 4), was = { target: r.getRenderTarget(), clear: r.getClearColor(new THREE.Color()), alpha: r.getClearAlpha(), auto: r.autoClear, sun: shared.uSun.value.clone() };
  try {
    Object.assign(s, { seed: 0, clock: 0.6, idle: true, state: 'move', wait: 9 }); s.update(0.0001, { hero: who, traveller: who, others: [], ask: () => false }); s.setDissolve(0); s.flash = 0; for (const m of s.paints) m.uniforms.uOpens.value = 0; // high above the land, out of every shadow
    s.root.scale.setScalar(1); s.root.position.copy(at); s.root.rotation.set(0, k === 'eater' ? 0.95 : 0.32, 0); s.float.rotation.set(0.02, 0, 0); s.float.position.y = 0; s.face.rotation.set(0, 0, 0.07); s.arms.forEach((a, i) => { const [x, z] = POSES[k]?.[i] ?? [-0.55, 0.42]; a.rotation.set(x, 0, (i ? 1 : -1) * z); }); if (s.umbrella) { s.umbrella.position.set(0.16, 1.3, -0.5); s.umbrella.rotation.set(-0.1, 0.1, 0.3); } // its umbrella behind it, so the face shows
    eye.position.set(0, 501.35, 8.6); eye.lookAt(0, 500.95, 0); shared.uSun.value.copy(SUN);
    r.setRenderTarget(target); r.setClearColor(new THREE.Color(...KEY), 1); r.autoClear = true; r.render(scene, eye); r.readRenderTargetPixels(target, 0, 0, N, N, data);
  } finally { shared.uSun.value.copy(was.sun); r.setRenderTarget(was.target); r.setClearColor(was.clear, was.alpha); r.autoClear = was.auto; target.dispose(); s.remove(); }
  let x0 = N, x1 = 0, y0 = N, y1 = 0; const raw = document.createElement('canvas'); raw.width = raw.height = N; const cut = raw.getContext('2d'), img = cut.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = ((N - 1 - y) * N + x) * 4, j = (y * N + x) * 4; if (data[i] === 0 && data[i + 1] === 255 && data[i + 2] === 0) continue; img.data[j] = data[i]; img.data[j + 1] = data[i + 1]; img.data[j + 2] = data[i + 2]; img.data[j + 3] = 255; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) throw new Error('nothing drawn'); cut.putImageData(img, 0, 0);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, edge = 7, f = (SIZE - edge * 2 - 4) / Math.max(w, h), W = w * f, H = h * f, X = (SIZE - W) / 2, Y = (SIZE - H) / 2, out = sheet(), o = out.getContext('2d'), rim = sheet(), q = rim.getContext('2d'); o.imageSmoothingQuality = q.imageSmoothingQuality = 'high';
  for (let a = 0; a < 6.28; a += 0.3927) q.drawImage(raw, x0, y0, w, h, X + Math.cos(a) * edge, Y + Math.sin(a) * edge, W, H); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fffbe6'; q.fillRect(0, 0, SIZE, SIZE);
  o.drawImage(rim, 0, 0); o.drawImage(raw, x0, y0, w, h, X, Y, W, H); return out;
}
