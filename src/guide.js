// Which combos are open from here, and which one to suggest. Everything is read from the moves themselves.
import { MOVES } from './moves.js';
import { FLIGHT } from './spirits.js';
import { FLIGHT_OF_PAD, WAVE_SPEED } from './tide.js';

const GROUND = ['LLLL', 'LH', 'LLHLLLH', 'LLLH', 'HH', 'LLHH'], AIR = ['LLLH', 'H'];
const walk = (id, s) => { for (const k of s) { id = MOVES[id]?.next[k]; if (!id) return null; } return id; };
const first = (k, air) => (k === 'L' ? (air ? 'a1' : 'l1') : air ? 'star' : 'h1');
export const nameOf = (s, end) => (s === 'LLHLLLH' ? 'Sky dance' : s === 'LLHH' ? 'Up and down' : MOVES[end].name);

// Every way on from a move to a finisher, shortest first, one for each finisher
function waysOn(id) {
  const out = [], seen = new Set(); let list = [['', id]];
  for (let d = 0; d < 4 && list.length; d++) list = list.flatMap(([s, at]) => Object.entries(MOVES[at].next).map(([k, to]) => { if (MOVES[to].end && !seen.has(to)) { seen.add(to); out.push([s + k, to]); } return [s + k, to]; }));
  return out;
}

export class Guide {
  constructor() { this.goal = null; this.turn = 0; }
  // { done, list: [{ keys, name, left }], goal, next }
  read(game) {
    const f = game.fight, live = f.cur || f.idle < 0.42, at = live ? f.last?.as ?? f.last?.id ?? null : null, air = !f.body.grounded, done = live ? f.chain.join('') : '';
    if (game.counter > 0 && !(f.cur?.id === 'answer')) return this.settle(game, '', [{ keys: 'L', name: 'The Answer', left: 'L' }]);
    if (!at || !done) return this.settle(game, '', (air ? AIR : GROUND).map((s) => ({ keys: s, name: nameOf(air ? '' : s, walk(first(s[0], air), s.slice(1))), left: s })));
    if (MOVES[at].end) return this.settle(game, done, [{ keys: done, name: MOVES[at].name, left: '' }]);
    let list = GROUND.filter((s) => s.startsWith(done) && walk(first(s[0]), done.slice(1)) === at).map((s) => ({ keys: s, name: nameOf(s, walk(at, s.slice(done.length))), left: s.slice(done.length) })).filter((r) => r.left);
    if (!list.length) list = waysOn(at).map(([s, end]) => ({ keys: done + s, name: MOVES[end].name, left: s }));
    return this.settle(game, done, list);
  }
  settle(game, done, list) {
    let goal = list.find((r) => r.keys === this.goal);
    if (!goal && list.length) {
      const p = game.hero.position, near = game.spirits.filter((s) => s.alive && s.position.distanceTo(p) < 5).length, tired = game.finishes.at(-1), want = game.target?.guarded ? 'HH' : near > 2 && tired !== 'l4' ? 'LLLL' : null;
      goal = list.find((r) => r.keys === want) ?? list[done ? 0 : this.turn++ % list.length];
      this.goal = goal.keys;
    }
    if (goal && !goal.left) this.goal = null; // finished: suggest another next time
    return { done, list, goal, next: goal?.left[0] ?? '' };
  }
}

// The blow about to reach you, the key that deals with it, and how long is left
export function threat(game) {
  const p = game.hero.position; let best = null;
  const offer = (key, left, span) => { if (left > -0.02 && left < span && (!best || left < best.left)) best = { key, left, k: left / span }; };
  for (const s of game.spirits) if (s.state === 'windup' && s.prey === game.hero && !s.atk.orbs && !s.atk.ringwave && !s.atk.toss && !s.atk.lob && !s.atk.toll) {
    const a = s.atk, d = a.area && s.mark ? Math.hypot(p.x - s.mark.x, p.z - s.mark.z) - a.area : s.position.distanceTo(p) - (a.reach ?? 3) - (a.lunge ? 2 : 0) - s.def.radius;
    if (a.rush) offer('C', a.tell - s.t + Math.max(0, s.position.distanceTo(p) - s.def.radius - 1.2) / a.rush, 0.6);
    else if (d < 0.8) offer(a.gold ? 'E' : 'C', a.tell - s.t, 0.65);
  }
  for (const s of game.spirits) if (s.state === 'thrown' && s.at === game.hero) offer('E', FLIGHT - s.t, 0.6);
  for (const o of game.orbs) if (!o.friendly && !o.gone) { const dx = p.x - o.position.x, dz = p.z - o.position.z, d = Math.hypot(dx, dz), v = Math.hypot(o.vel.x, o.vel.z) || 1; if ((dx * o.vel.x + dz * o.vel.z) / (d * v || 1) > 0.9) offer('E', (d - 0.8) / v, 0.65); }
  for (const l of game.tide.lobs) if (Math.hypot(l.to.x - p.x, l.to.z - p.z) < 1.9) offer('E', FLIGHT_OF_PAD - l.t, 0.6);
  for (const w of game.tide.waves) if (!w.hit.has(game.hero) && game.tide.deep(p.x, p.z)) { const gap = Math.hypot(p.x - w.x, p.z - w.z) - w.r; if (gap > 0 && gap < 3) offer('Space', gap / WAVE_SPEED, 0.45); }
  for (const w of game.rings) { const gap = Math.hypot(p.x - w.x, p.z - w.z) - w.r; if (gap > 0 && gap < 3.5) offer('Space', gap / 8.5, 0.45); }
  // Someone is about to hit the traveller, and he can be sheltered
  if (!best && game.canShelter && (game.guard.t <= 0 || !game.guard.f) && game.phase !== 'train') for (const s of game.spirits) if (s.state === 'windup' && s.prey === game.traveller && (game.guard.t <= 0 || (s.atk.gobble && game.meal))) offer('Q', s.atk.tell - s.t, s.atk.gobble ? 2.6 : 1);
  return best;
}
