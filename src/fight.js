// Turns button presses into moves: chains, air strings, dashes and the gulp.
import * as THREE from 'three';
import { MOVES, LOOKS } from './moves.js';

const { clamp } = THREE.MathUtils;
const LINK = 0.42; // how long a chain stays open after a move ends

export class Fight {
  constructor(game, hero, body) {
    Object.assign(this, { game, hero, body, cur: null, t: 0, hit: 0, last: null, idle: 9, chain: [], drive: null, airUsed: false });
    this.buf = { L: 0, H: 0 }; this.gulpT = -1; this.gulpWait = 0; this.dashT = 0; this.sinceDash = 9; this.dir = { x: 0, z: 0 };
  }
  press(k) { this.buf[k] = 0.3; }
  get link() { return this.game.phase === 'train' ? 2.5 : LINK; } // a learner may take their time between presses
  get open() { return !!this.cur || this.idle < this.link; }
  get busy() { return !!this.cur || this.gulpT >= 0; }
  get gulping() { return this.gulpT >= 0 && this.gulpT < 0.3 * this.game.stats.gullet; }
  get dashing() { return this.dashT > 0; }
  // What each button would do right now, for the hint on screen
  options() {
    const from = this.cur ?? (this.idle < this.link ? this.last : null);
    if (from) return { L: from.next.L, H: from.next.H };
    return this.body.grounded ? { L: 'l1', H: 'h1' } : { L: 'a1', H: 'star' };
  }
  still() { this.buf.L = this.buf.H = 0; } // forget what was pressed
  // A finishing move broken off before it lands: the music must not wait for it
  drop() { if (this.cur?.end && !this.hit) this.game.sound.music.callOff(); }
  cancel() { this.drop(); this.cur = null; this.drive = null; this.gulpT = -1; this.buf.L = this.buf.H = 0; }

  dash(x, z) {
    this.cancel(); this.last = null; this.dashT = 0.19; this.sinceDash = 0; this.dir = { x, z }; this.chain = []; this.hero.person.sword.slip();
  }
  gulp() {
    if (this.gulpWait > 0 || this.gulpT >= 0) return false;
    this.drop(); this.cur = null; this.drive = null; this.gulpT = 0; this.gulpWait = 0.62;
    return true;
  }
  // The gulp caught something: no recovery, and a counter is ready
  ate() { this.gulpT = -1; this.gulpWait = 0; this.last = null; this.chain = []; }

  pick(k) {
    const g = this.game;
    if (k === 'L' && g.counter > 0) return MOVES.answer;
    if (k === 'L' && this.sinceDash < 0.34 && this.body.grounded) return MOVES.slip;
    const from = this.cur ?? (this.idle < this.link ? this.last : null), id = from?.next[k];
    if (id && (MOVES[id].air === true) === !this.body.grounded) return MOVES[id];
    if (this.body.grounded) return MOVES[k === 'L' ? 'l1' : 'h1'];
    if (k === 'H') return MOVES.star;
    return this.airUsed ? null : MOVES.a1;
  }
  // A different look each time, so even random presses read as one flowing string
  vary(m) { const l = LOOKS[m.id]; if (!l || l.length < 2 || this.game.phase === 'train') return m; const pool = l.filter((id) => id !== this.looked?.[m.id] && (!MOVES[id].human || this.hero.human)), id = pool[Math.floor(Math.random() * pool.length)]; (this.looked ??= {})[m.id] = id; return MOVES[id]; }
  start(m, k, want, go = false) {
    const { game: g, hero, body } = this, p = hero.position;
    const fresh = !(this.cur ?? (this.idle < this.link ? this.last : null))?.next[k];
    if (fresh) { this.chain = []; g.comboHits = 0; }
    if (m.end && !go) { // a combo finished: time stops for its burst, then the blow falls
      const foe = g.aim(want.len ? Math.atan2(want.x, want.z) : hero.heading, 7, m.air);
      if (foe && g.burst(m, this.chain.length + 1, () => this.start(m, k, want, true))) { hero.heading = Math.atan2(foe.position.x - p.x, foe.position.z - p.z); this.buf.L = this.buf.H = 0; return; }
    }
    m = this.vary(m);
    this.chain.push(k); if (this.chain.length > 9) this.chain.shift();
    this.cur = m; this.t = 0; this.hit = 0; this.last = m; this.idle = 0; this.buf[k] = 0; this.gulpT = -1;
    const facing = want.len ? Math.atan2(want.x, want.z) : hero.heading, foe = g.aim(facing, (m.far ?? 3) + 2.4, m.air, m.roam);

    let run = m.step ?? 0;
    if (foe) {
      const dx = foe.position.x - p.x, dz = foe.position.z - p.z, d = Math.hypot(dx, dz);
      hero.heading = Math.atan2(dx, dz);
      if (m.behind) { // slip past to the far side
        const r = foe.def.radius + 1.1; g.afterimage(); p.x = foe.position.x + (dx / d) * r; p.z = foe.position.z + (dz / d) * r; hero.heading += Math.PI; run = 0;
      } else run = clamp(d - foe.def.radius - 0.85, run * 0.3, m.far ?? run);
    } else hero.heading = facing;
    if (m.ghost && run > 1.2) g.afterimage();
    const s = Math.sin(hero.heading), c = Math.cos(hero.heading), tm = m.hits[0] ?? 0.1;
    this.drive = m.thrust ? { t: 0.22, even: true, x: s * m.thrust, z: c * m.thrust } : { t: tm, of: tm, x: (s * run) / tm, z: (c * run) / tm };
    if (m.safe) g.safe = Math.max(g.safe, m.safe);
    if (m.air) { this.airUsed = true; if (m.keep) body.vy = Math.max(body.vy, m.keep); }
    if (m.plunge) { body.vy = 5; g.safe = Math.max(g.safe, 0.7); }
    hero.play(m); g.swing(m);
  }

  // want: { x, z, len } the direction held. Returns a velocity to force, or null.
  update(dt, want, able) {
    const { body } = this;
    if (this.game.charge) return null;
    if (!this.cur || this.t > this.cur.cancel) for (const k of ['L', 'H']) this.buf[k] = Math.max(0, this.buf[k] - dt); // a press during a move waits its turn
    this.gulpWait = Math.max(0, this.gulpWait - dt); this.sinceDash += dt;
    if (body.grounded) this.airUsed = false;
    if (!able) { if (this.cur || this.gulpT >= 0) this.cancel(); this.dashT = 0; return null; }
    if (this.dashT > 0) { this.dashT -= dt; return { x: this.dir.x * 17, z: this.dir.z * 17 }; }
    if (this.gulpT >= 0 && (this.gulpT += dt) > 0.5) this.gulpT = -1;

    const m = this.cur;
    if (m) {
      this.t += dt;
      while (this.hit < m.hits.length && this.t >= m.hits[this.hit]) { this.game.strike(m, this.hit); this.hit++; if (this.hit === 1 && m.hop) { body.vy = m.hop; body.grounded = false; } if (this.cur !== m) return null; }
      if (m.plunge) { if (this.t > 0.13) body.vy = -24; if (body.grounded) { this.game.strike(m, 0); this.finish(0.3); } }
      else if (this.t >= m.t) this.cur = null;
    } else this.idle += dt;

    const open = !this.cur || (this.t >= this.cur.cancel && !this.cur.plunge), quick = this.gulpT < 0 || this.gulpT > 0.3;
    if (open && quick) for (const k of ['L', 'H']) if (this.buf[k] > 0) { const n = this.pick(k); if (n) { this.start(n, k, want); break; } }
    if (this.drive) { this.drive.t -= dt; if (this.drive.t > 0) { const d = this.drive, k = d.even ? 1 : 1.7 * clamp(1 - d.t / d.of, 0, 1) ** 0.7; return { x: d.x * k, z: d.z * k }; } this.drive = null; } // a lunge gathers speed towards the blow
    return null;
  }
  finish() { this.cur = null; this.idle = 0; }
}
