// Today's road: three gates instead of five, and one odd rule, the same for everybody that day.
// The date picks the rule, the land and the fights, so nothing has to be fetched. Everything a rule changes is put back in end().
import { footing, pathX, terrainHeight, STANDS } from './paint.js';
import { LEVELS } from './levels.js';
import { FLAVOURS } from './moves.js';

const BONUS = 60, EXTRA = 5, MOST = 90; // Glims for the first finish of a day, more for each day in a row, up to a cap
const FIRST = 2; // it is walked along the last three gates of a road, so the land, the lamps and the old spirit are where they always are
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), any = (l) => l[Math.floor(Math.random() * l.length)];

/* ------------------------------------------------------- what day is it */

// The player's own calendar day, as a number that goes up by one at midnight
export const dayOf = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const luck = (seed) => { let a = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// Every rule comes round once before any comes again, and the first three of a new round are none of the last three of the old one
const START = 2600, mixed = (n, again) => { const r = luck(n * 7919 + again * 104729 + 17), l = RULES.map((_, i) => i); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
let known = null;
function round(n) {
  if (known?.n === n) return known.l; let i = n < START || n > START + 9000 ? n : START, l = mixed(i, 0); // each round looks back at the one before, all the way from the end of 2026
  while (i < n) { i++; const last = l.slice(-3); let again = 0; do l = mixed(i, again++); while (l.slice(0, 3).some((k) => last.includes(k))); } known = { n, l }; return l;
}
export const ruleOf = (day) => { const n = Math.floor(day / RULES.length); return RULES[round(n)[day - n * RULES.length]]; };
const landOf = (day) => (luck(day * 31 + 5)() < 0.5 ? 0 : 1);

/* --------------------------------------------- which days have been done */

// Kept as stretches of days in a row, [first, last], so a day pays once however the clock is turned. `old`: everything up to here has been let go of, and counts as done
export class Days {
  constructor(store = localStorage) { this.store = store; this.read(); }
  read() {
    let s; try { s = JSON.parse(this.store.getItem('daily')); } catch { /* unreadable: a new start */ } const ok = (n) => Number.isInteger(n) && n > 0 && n < 1e6;
    this.old = ok(s?.old) ? s.old : 0; const l = (Array.isArray(s?.runs) ? s.runs : []).filter((r) => Array.isArray(r) && ok(r[0]) && ok(r[1]) && r[0] <= r[1]).map(([a, b]) => [a, b]).sort((a, b) => a[0] - b[0]);
    this.runs = []; for (const r of l) { const p = this.runs.at(-1); if (p && r[0] <= p[1] + 1) p[1] = Math.max(p[1], r[1]); else this.runs.push(r); }
  }
  done(day) { return day <= this.old || this.runs.some(([a, b]) => day >= a && day <= b); }
  // Days in a row up to this one. Before today's road is walked, up to yesterday
  streak(day) { const at = this.runs.find(([a, b]) => day >= a && day - 1 <= b); return at ? Math.min(at[1], day) - at[0] + 1 : 0; }
  // True the first time only
  mark(day) {
    this.read(); if (this.done(day)) return false; this.runs.push([day, day]); const l = this.runs.sort((a, b) => a[0] - b[0]); this.runs = [];
    for (const r of l) { const p = this.runs.at(-1); if (p && r[0] === p[1] + 1) p[1] = r[1]; else this.runs.push(r); }
    while (this.runs.length > 40) this.old = this.runs.shift()[1];
    try { this.store.setItem('daily', JSON.stringify({ runs: this.runs, old: this.old })); } catch { /* private window: lasts until it closes */ } return true;
  }
}
export const bonusFor = (streak) => Math.min(MOST, BONUS + EXTRA * (Math.max(1, streak) - 1));

/* ------------------------------------------------------------- the rules */

// Makes one spirit bigger, tougher or quicker than its kind. Its kind stays as it was
function alter(s, { size = 1, hp = 1, speed = 1, pause = 1, ...more }) {
  const d = s.def; s.def = { ...d, size: d.size * size, radius: d.radius * size, speed: d.speed * speed, pause: d.pause * pause, ...more }; s.hp = s.max = s.max * hp; s.root.scale.setScalar(s.def.size);
}
const boss = (s) => s.def.boss;

// name: on the tile. tip: under it on the ribbon. said: the traveller's own view of it. harm: how hard blows land. you, him: how big each of you is
// t is the journey (class Today). t.instead(object, method, fn) puts fn in a method's place until the journey ends; fn gets the old one first
const RULES = [
  {
    id: 'giant', name: 'Everything is giant', tip: 'Even your belly flop', said: 'Were the trees always this small?', harm: 0.95, you: 1.75, him: 1.55, far: 9.8,
    spawned: (t, s) => alter(s, boss(s) ? { size: 1.25, hp: 0.95 } : { size: 1.65, hp: 1.1, speed: 0.85, pause: 1.1 }),
    begin(t) { t.instead(t.g, 'strike', (was, m, i) => was({ ...m, reach: (m.reach ?? 2) * 1.3, ...(m.ring ? { ring: m.ring * 1.25 } : {}) }, i)); },
    update(t) { t.g.stats.gut.flop = true; }, // whoever is this big shakes the ground when he lands
  },
  {
    id: 'tiny', name: 'Everyone is tiny', tip: 'Tiny, and in a hurry', said: 'Oh dear. How tall the grass is today!', harm: 1, you: 0.62, him: 0.62, far: 5.4,
    spawned: (t, s) => alter(s, boss(s) ? { size: 0.5, hp: 0.95, speed: 1.15 } : { size: 0.62, hp: 0.95, speed: 1.3, pause: 0.85 }),
    begin(t) { t.g.stats.speed *= 1.1; t.instead(t.g, 'strike', (was, m, i) => was({ ...m, reach: (m.reach ?? 2) * 0.85 }, i)); },
  },
  {
    id: 'moon', name: 'Moon jumps', tip: 'Everyone is as light as a feather', said: 'Wheee! My knees feel young again!', harm: 1.05,
    begin(t) { // he bounds along too
      t.instead(t.tr, 'update', (was, dt, now, pose) => { const p = t.tr.position, up = pose.speed > 0.1 && t.g.phase === 'walk'; t.bound = damp(t.bound ?? 0, up ? 1 : 0, 5, dt); p.y = footing(p.x, p.z) + Math.abs(Math.sin(now * 2.5)) * 0.8 * t.bound; was(dt, now, pose); });
    },
    update(t, dt) { const b = t.g.fight.body, m = t.g.fight.cur; if (!b.grounded && !m?.plunge && !m?.air && !t.g.finale.on) b.vy += 8.4 * dt; }, // takes away more than half of your weight
    spawned(t, s) {
      const own = Math.random() * 3; s.update = function (dt, world) { // the hop is only in the picture: they are struck as if they stood
        Object.getPrototypeOf(this).update.call(this, dt, world); if (this.gone) return; if (this.air > 0 && this.vy > -10) this.vy += 7 * dt;
        const hops = ['move', 'approach'].includes(this.state) && !boss(this) && this.air <= 0; this.light = damp(this.light ?? 0, hops ? 1 : 0, 9, dt); this.float.position.y += Math.abs(Math.sin(this.clock * 2.3 + own)) * 0.95 * this.light;
      };
    },
  },
  {
    id: 'twins', name: 'Weak spirits, but in twos', tip: 'Even the old one has brought somebody', said: 'Am I seeing double?', harm: 0.8, pairs: true,
    spawned(t, s) {
      if (boss(s)) { if (!t.twin) { alter(s, { hp: 0.8 }); t.due = s; } return; }
      alter(s, { size: 0.86, hp: 0.6 }); if (t.twin) return; t.twin = true; const p = s.position; t.g.spawn(s.name, p, 0.9, 1.5); t.twin = false;
    },
    // Once the old spirit has made its entrance, its own little one comes out from behind it
    update(t) {
      const b = t.due, g = t.g; if (!b || g.intro.on || g.boss !== b || b.state === 'rise') return; t.due = null; t.twin = true;
      const s = g.spawn(b.name, b.position, 1.6, 2.2); t.twin = false; s.name = 'wisp'; s.max = s.hp = 30; Object.assign(s, { poise: 9 });
      s.def = { ...s.def, boss: false, title: 'Little one', size: 1.05, radius: 0.55, poise: 9, weight: 0.7, keep: 3.4, speed: 3.4, pause: 1.3, attacks: ['claw'] }; s.root.scale.setScalar(1.05); s.float.scale.setScalar(1);
      g.ui.say('It has brought its little one!', 'Traveller');
    },
  },
  {
    id: 'sleepy', name: 'Spirits keep falling asleep', tip: 'It is night, all day long', said: 'Yawn. Is it bedtime already?', harm: 1.2, night: true,
    spawned(t, s) {
      if (!boss(s)) alter(s, { hp: 1.1 });
      s.update = function (dt, world) { // eyes shut, and nodding
        Object.getPrototypeOf(this).update.call(this, dt, world); if (this.gone || this.ghost > 0 || (!this.nap && !this.shut)) return; this.shut = damp(this.shut ?? 0, this.nap ? 1 : 0, 9, dt); if (this.shut < 0.02) this.shut = 0;
        const e = this.eyes; e.scale.y = 1 - 0.86 * this.shut; e.position.y = (this.eyeAt ??= this.eyeLine()) * (1 - e.scale.y); this.float.rotation.x += this.shut * (0.24 + 0.12 * Math.sin(this.clock * 2.2));
      };
    },
    update(t, dt) {
      const g = t.g; if (g.phase !== 'ward' && g.phase !== 'walk') return; t.nap = (t.nap ?? 2.5) - dt;
      if (t.nap < 0 && !g.cine && !g.theatre.on) {
        const l = g.spirits.filter((s) => s.alive && ['move', 'rest'].includes(s.state) && !s.idle && s.air <= 0 && !(s.firm > 0) && !(s.under > 0.3)); const s = any(l); t.nap = s && boss(s) ? 9 : 2.6;
        if (s) { s.expose(boss(s) ? 2.6 : 3.4); s.nap = true; }
      }
      for (const s of g.spirits) if (s.nap) { // a small lullaby rises from it while it sleeps
        if (s.state !== 'open') { s.nap = false; continue; } if ((s.snore = (s.snore ?? 0) - dt) > 0) continue; s.snore = 0.5; const p = s.position, z = s.def.size;
        g.flourish.put(1, p.x + 0.25 * z, p.y + 1.6 * z, p.z, 0.3, 0.7, 0, any(['#dff4ff', '#a9d8ff', '#ffe9a8']), 0.2 + 0.05 * z, 1.7, { drag: 0.3 });
      }
    },
  },
  {
    id: 'fly', name: 'One hit and they fly', tip: 'And so do you', said: 'Mind my hat! They are coming down again!', harm: 1.1,
    spawned: (t, s) => alter(s, boss(s) ? { poise: s.def.poise * 0.7 } : { hp: 1.25 }),
    begin(t) {
      const { g } = t;
      t.instead(g, 'land', (was, s, hit, m) => {
        const r = was(s, hit, m); if ((r !== 'hit' && r !== 'break') || !s.alive) return r;
        if (boss(s)) { if (m?.end || m?.breaks) s.push.set(hit.dx, 0, hit.dz).multiplyScalar(12); return r; } // too heavy to fly, but it slides
        if (s.air > 0.06 || t.now - (s.flew ?? -9) < 1.1) return r; s.flew = t.now; if (s.state !== 'open') s.go('stagger');
        s.air = 0.06; s.vy = m ? 8.2 : 5.5; s.slammed = !!m; s.push.set(hit.dx, 0, hit.dz).multiplyScalar(m ? 9 : 5); g.sound.bounce(); return r; // struck by you, it comes down hard and throws up its friends
      });
      t.instead(g, 'wound', (was, who, ...a) => { const hp = g.stats.hp; was(who, ...a); if (who === g.hero && g.stats.hp < hp && g.stats.hp > 0) { g.leap = 7.4; if (g.knock) { g.knock.x *= 1.5; g.knock.z *= 1.5; } } });
    },
  },
  {
    id: 'huge', name: 'Eat and grow huge', tip: 'One hit makes you small again', said: 'Eat up! There is plenty of you to come.', harm: 1.15,
    begin(t) {
      const { g } = t, most = 2.1; t.fat = 0;
      const more = (n) => { const was = t.fat; t.fat = Math.min(1, t.fat + n); if (was < 1 && t.fat === 1) g.ui.move('Huge!', 'Do not get hit', '#ffe08a'); t.k = 1 + (most - 1) * t.fat; };
      t.k = 1; t.small = () => { t.fat = 0; t.k = 1; };
      t.instead(g, 'swallowed', (was, s) => { was(s); more(0.2); });
      t.instead(g, 'blow', (was, ...a) => { const r = was(...a); if (r === 'eaten') more(0.14); return r; });
      t.instead(g, 'land', (was, s, hit, m) => was(s, t.fat ? { ...hit, dmg: hit.dmg * (1 + 0.55 * t.fat) } : hit, m));
      t.instead(g, 'strike', (was, m, i) => was(t.fat ? { ...m, reach: (m.reach ?? 2) * (1 + 0.35 * t.fat), ...(m.ring ? { ring: m.ring * (1 + 0.3 * t.fat) } : {}) } : m, i));
      t.instead(g, 'wound', (was, who, ...a) => {
        const hp = g.stats.hp; was(who, ...a); if (who !== g.hero || g.stats.hp >= hp || !t.fat) return; if (t.fat > 0.3) { g.ui.move('Small again', 'Eat to grow', '#ffb08a'); const p = g.hero.position; g.bursts.spray({ x: p.x, y: p.y + 0.8, z: p.z }, ['#ff8f5e', '#ffe2a0', '#fff6dc'], 24, { speed: 6, up: 4, size: 0.12, life: 0.8 }); g.sound.gulp(); } t.small();
      });
    },
    retry: (t) => t.small(),
  },
  {
    id: 'pop', name: 'Beaten spirits go pop', tip: 'And pop everyone near them', said: 'Pop, pop, pop! Like corn in a pan.', harm: 1.15, more: true,
    spawned: (t, s) => { if (!boss(s)) alter(s, { hp: 1.12 }); },
    begin(t) {
      const { g } = t; t.instead(g, 'downed', (was, s) => {
        was(s); if (boss(s) || g.phase === 'train') return; const f = FLAVOURS[s.def.flavour], q = s.position.clone();
        g.later.push({ t: 0.2, fn: () => {
          const at = { x: q.x, y: q.y + 0.8, z: q.z }; g.strokes.ring(q, 3, { edge: f.colour, core: f.pale }); g.flourish.bloom(q, 2.4, f.colour, '#fff6dc'); g.bursts.spray(at, [f.colour, f.pale, '#ffe08a', '#ff8a9a'], 22, { speed: 8, up: 6, size: 0.13, life: 0.9, gravity: 6 });
          for (let i = 0; i < 8; i++) { const a = i * 0.785; g.flourish.put(i % 2, at.x, at.y, at.z, Math.sin(a) * 5, 2.5, Math.cos(a) * 5, i % 2 ? '#ffe08a' : f.pale, 0.14, 0.8, { g: 3 }); }
          g.sound.puff(); g.shake = Math.max(g.shake, 0.14); g.area([q], 3, { dmg: 3.4 * g.stats.damage, poise: 3, force: 0.8, launch: 4.5 });
        } });
      });
    },
  },
];
export { RULES };

/* -------------------------------------------------------------- the road */

// Three easy pulses, three harder ones, then the old spirit. A few of each, so the same rule does not meet the same fights every time
const FIGHTS = [
  { a: [[{ wisp: 3 }, { wisp: 3, caster: 1 }, { warden: 1, wisp: 2, caster: 1 }], [{ wisp: 2, caster: 1 }, { wisp: 4 }, { warden: 1, wisp: 3 }], [{ warden: 1, wisp: 2 }, { wisp: 3, caster: 1 }, { wisp: 4, caster: 1 }]], b: [[{ dancer: 1, wisp: 2 }, { warden: 1, wisp: 3 }, { brute: 1, caster: 1, wisp: 2 }], [{ brute: 1, wisp: 3 }, { wisp: 4, caster: 1 }, { dancer: 1, caster: 1 }], [{ warden: 1, wisp: 3 }, { dancer: 1, wisp: 2 }, { brute: 1, dancer: 1 }]], ambush: { wisp: 3 }, crowd: 'wisp' },
  { a: [[{ stalker: 3 }, { wisp: 3, lily: 1 }, { stalker: 2, lily: 1, wisp: 1 }], [{ wisp: 3, lily: 1 }, { stalker: 3 }, { carrier: 1, stalker: 2 }], [{ stalker: 2, lily: 1 }, { wisp: 4 }, { carrier: 1, wisp: 3 }]], b: [[{ dancer: 1, stalker: 2 }, { carrier: 1, wisp: 3 }, { brute: 1, lily: 1, stalker: 2 }], [{ brute: 1, wisp: 3 }, { stalker: 3, lily: 1 }, { dancer: 1, carrier: 1 }], [{ warden: 1, stalker: 3 }, { dancer: 1, wisp: 2 }, { brute: 1, dancer: 1 }]], ambush: { stalker: 3 }, crowd: 'stalker' },
];
function roadFor(day, land, rule) {
  const L = LEVELS[land], F = FIGHTS[land], r = luck(day * 101 + 3), one = (l) => l[Math.floor(r() * l.length)], sky = L.sky, dark = sky[3];
  const fit = (w) => { w = { ...w }; if (rule.pairs) for (const k in w) w[k] = Math.ceil(w[k] / 2); if (rule.more) w[F.crowd] = (w[F.crowd] ?? 0) + 2; return w; }; // twos: half as many, twice over
  return {
    ...L, waves: [[], [], one(F.a).map(fit), one(F.b).map(fit), L.waves[4]], calls: L.calls.map(fit), ambush: [null, null, null, fit(F.ambush), null],
    said: [, , rule.said, L.said[3], L.said[4]], sky: rule.night ? [dark, dark, dark, dark, dark, sky[5]] : [sky[0], sky[0], sky[0], sky[2], sky[4], sky[5]], // the day passes sooner, as the road is shorter
    ...(L.tide ? { tide: [L.tide[0], L.tide[0], L.tide[0], L.tide[1], L.tide[4]] } : {}), done: 'Done for today!',
  };
}

/* ----------------------------------------------------------- the journey */

class Today {
  constructor({ game, ui, progress }) {
    this.id = 'daily'; this.g = game; this.ui = ui; this.tr = game.traveller; this.day = dayOf(); this.rule = ruleOf(this.day); this.days = new Days(); this.now = 0; this.undo = [];
    this.road = progress.open(1) ? landOf(this.day) : 0;
  }
  get gate() { return this.g.stage - FIRST + 1; }
  get harm() { return this.rule.harm * HARM / (1 + 0.12 * FIRST); } // it starts as gently as a first gate
  glims(n) { return Math.round(n * 0.7); } // three gates pay a little less than five
  instead(o, name, fn) {
    const own = Object.hasOwn(o, name), was = o[name]; o[name] = (...a) => fn((...b) => was.apply(o, b), ...a); this.undo.push(() => { if (own) o[name] = was; else delete o[name]; });
  }

  begin(g) {
    this.close(); this.now = 0; this.told = false; this.look = false; this.k = this.size = this.rule.you ?? 1; this.nap = this.due = undefined;
    g.trained = true; g.road = roadFor(this.day, this.road, this.rule); g.stage = FIRST; g.stats.formOpen = true; g.stats.form = 100;
    const z = STANDS[FIRST - 1] - 10, s = g.road.sky[FIRST]; this.tr.standOn(pathX(z), z); g.hero.standOn(pathX(z + 1.6) + 0.9, z + 1.6); g.shots.jump = true; // the view goes along at once
    for (let i = 0; i < FIRST; i++) { g.lamp(i, true); this.ui.gates[i].hidden = true; } g.sky = [...s[0], ...s[1], s[2]];
    const base = this.tr.root.scale.clone(), h = g.hero, body = (this.body = h.person.root.scale.clone()), him = this.rule.him ?? 1;
    this.tr.root.scale.multiplyScalar(him); this.undo.push(() => { this.tr.root.scale.copy(base); h.person.root.scale.copy(body); if (g.theatre.tall) g.theatre.tall = null; if (this.set) h.slime.size = this.plain; this.set = 0; for (const b of this.ui.gates) b.hidden = false; });
    if (him !== 1) this.instead(g.shield, 'update', (was, ...a) => { was(...a); g.shield.mesh.scale.multiplyScalar(him); if (him > 1) g.shield.mesh.position.y += 0.4; g.shield.bits.position.copy(g.shield.mesh.position); });
    this.instead(g, 'retry', (was) => { was(); this.rule.retry?.(this); this.grow(0, true); });
    this.rule.begin?.(this); this.grow(0, true);
  }
  spawned(s) { if (boss(s)) alter(s, { hp: BOSS }); this.rule.spawned?.(this, s); }
  update(dt) {
    const g = this.g; this.now += dt; if (g.phase === 'title') return; if (!this.look) { this.look = true; g.look.wantDist = this.rule.far ?? g.look.wantDist; }
    this.rule.update?.(this, dt); this.grow(dt);
    if (!this.told && g.phase === 'walk' && (this.soon = (this.soon ?? 0.9) - dt) < 0) { this.told = true; this.tell(); }
  }
  // The rule, once, on the ribbon that also tells of a cleared road. It stays a little longer, with a word of explanation under it
  tell() {
    const { ui, rule } = this, e = ui.$('#won'); this.g.sound.chosen(); ui.won(rule.name);
    ui.after(60, () => { e.style.setProperty('--t', '4.2s'); e.insertAdjacentHTML('beforeend', `<b class="pill">${rule.tip}</b>`); clearTimeout(ui.timers.won); ui.timers.won = setTimeout(() => { e.className = ''; }, 4200); });
  }
  // Your size. The game sets its own from time to time, and this goes on top. On the stage of a finishing move everyone has the size the scene was drawn for
  grow(dt, now) {
    const g = this.g, h = g.hero, s = h.slime, T = g.theatre, staged = T.on && T.on.cut < 0; if (!this.set || s.size !== this.set) this.plain = s.size;
    this.size = now ? this.k : damp(this.size, this.k, 5, g.raw ?? dt); const k = staged ? 1 : this.size; this.set = s.size = this.plain * k;
    if (T.on) { if (T.tall) T.tall.copy(this.body); } else h.person.root.scale.copy(this.body).multiplyScalar(1 + (this.size - 1) * 0.75);
  }

  win() {
    const g = this.g, stars = g.fine >= 3 ? 3 : g.fine >= 1 ? 2 : 1, first = this.days.mark(this.day), row = this.days.streak(this.day), bonus = first ? bonusFor(row) : 0;
    g.tide.stop(); if (g.world.bell) g.world.bell.visible = true; g.earned += g.purse?.earn(stars * 5 + bonus) ?? 0;
    this.ui.$('#best').textContent = row > 1 ? `${row} in a row! +${bonus}` : `Bonus +${bonus}`; this.ui.$('#finale .big').textContent = 'Home'; this.ui.$('#finale .alt').textContent = 'Walk it again';
    this.undo.push(() => { this.ui.$('#best').textContent = 'New best!'; this.ui.$('#finale').classList.remove('three'); this.ui.level(LEVELS[g.index]); });
    g.finale.start({ time: g.time, stars, glims: g.earned, spirits: g.banished, held: g.fine, of: 3, best: first, taken: g.stats.taken }); this.ui.$('#finale').classList.add('three'); return true;
  }
  close() { while (this.undo.length) this.undo.pop()(); } // last changed, first put back
  end() { const g = this.g, s = (g.road = LEVELS[g.index]).sky[0]; this.close(); g.look.wantDist = 7.6; g.sky = [...s[0], ...s[1], s[2]]; }
}
const HARM = 1.15, BOSS = 0.8; // tuned so it is won about as often as an ordinary road

/* -------------------------------------------------------------- the tile */

const TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 11l4 4 8-10" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
let shown = 0;
const line = () => { const day = (shown = dayOf()), d = new Days(), n = d.streak(day), row = n > 1 || (n && !d.done(day)) ? `<i class="inarow">${n} ${n > 1 ? 'days' : 'day'}</i>` : ''; return `${ruleOf(day).name}${row}${d.done(day) ? `<em>${TICK}Done today</em>` : ''}`; };
// A page left open overnight wakes up with the new day's rule on its tile
const wake = () => { if (document.hidden || !shown || shown === dayOf()) return; const e = document.querySelector('#roads .m-daily:not(.shut) > span'); if (e) e.innerHTML = line(); };
addEventListener('focus', wake); document.addEventListener('visibilitychange', wake);

export const DAILY = { id: 'daily', name: "Today's road", colour: '#c4567c', blurb: 'Three short gates and one odd rule. It changes every day.', open: (progress) => progress.done(0), line, make: (o) => new Today(o) };
