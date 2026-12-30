// Playing with fingers: a joystick, buttons, a drag to look around, and the words that go with them.
// Nothing here shows on a computer until somebody touches the screen, and a mouse puts it away again.
import { TAPS } from './icons.js';

// A phone or tablet, as far as the browser will say. Decided once, because the grass is planted once.
export const lite = matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
export const few = lite ? (n) => Math.max(5, Math.round(n * 0.55)) : (n) => n; // how finely round things are cut: a phone's screen is small
export const mode = { on: lite };

// What each key is called on the buttons
export const NAMES = { L: 'Hit', H: 'Heavy', E: 'Eat', C: 'Dash', '>': 'Dash', Q: 'Shelter', F: 'Sword', Space: 'Jump' };
const SAY = [
  ['Click four times. Each click is a different cut.', 'Tap Hit four times. Each one is a different cut.'],
  ['Click, click, right click throws it up. Keep clicking in the air.', 'Hit, Hit, then Heavy throws it up. Keep hitting in the air.'],
  ['Click, then right click', 'Tap Hit, then Heavy'], [/Right click/g, 'Heavy'], [/\bClick to/g, 'Tap Hit to'], [/then click to/g, 'then tap Hit to'],
  [/\b(P|p)ress ([EQF])\b/g, (_, p, k) => `${p === 'P' ? 'Tap' : 'tap'} ${NAMES[k]}`], [/ \(F\)/g, ' (Sword)'],
];
export const words = (t) => (mode.on && t ? SAY.reduce((s, [a, b]) => s.replace(a, b), t) : t);
export const both = (html) => { const was = mode.on; mode.on = true; const tap = words(html); mode.on = was; return `<div class="kb">${html}</div><div class="tap">${tap}</div>`; };

const BUTTONS = [['light', 'L', 'Hit'], ['heavy', 'H', 'Heavy'], ['eat', 'E', 'Eat'], ['dash', 'C', 'Dash'], ['jump', 'Space', 'Jump']];
const REACH = 46; // how far the thumb travels from rest to a full run, before scaling

export class Touch {
  // on: { want, look(dx, dy), pause(), playing(), skip(), scene() }
  constructor(ui, canvas, on) {
    Object.assign(this, { ui, canvas, on, x: 0, y: 0, len: 0, stick: null, still: 9, tall: false });
    const pad = (this.pad = document.createElement('div')); pad.id = 'pad';
    pad.innerHTML = `<div id="stick"><i></i></div>${BUTTONS.map(([act, k, name]) => `<button class="tapkey" data-act="${act}" data-k="${k}" aria-label="${name}"><span class="sym">${TAPS[act]}</span><span class="tag">${name}</span></button>`).join('')}<button id="hold" aria-label="Pause"><i></i><i></i></button>`;
    ui.$('#hud').append(pad); this.base = pad.querySelector('#stick'); this.knob = this.base.firstChild;
    this.keys = Object.fromEntries([...pad.querySelectorAll('.tapkey')].map((b) => [b.dataset.k, b])); this.keys.Q = ui.$('#s-guard'); this.keys.F = ui.$('#s-form');
    for (const b of pad.querySelectorAll('.tapkey')) this.button(b, b.dataset.act);
    this.button(this.keys.Q, 'guard'); this.button(this.keys.F, 'change');
    pad.querySelector('#hold').addEventListener('click', () => on.pause());
    const turn = document.createElement('div'); turn.id = 'turn'; turn.className = 'sheet'; turn.hidden = true;
    turn.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="30" y="12" width="40" height="76" rx="9"/><circle cx="50" cy="79" r="3.500"/></svg><strong>Turn your phone sideways</strong><small>Won’t turn? Switch off the rotation lock.</small><button class="big">Turn it for me</button>';
    ui.root.append(turn); this.turn = turn; turn.querySelector('button').addEventListener('click', () => this.wide()); if (!screen.orientation?.lock || !document.documentElement.requestFullscreen) turn.querySelector('button').remove(); // iPhones do not let a page turn them

    // The first touch on a computer with a touchscreen. On a page, wait until the tap is over: moving a button from under the finger would lose the press
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && on.playing()) this.set(true); }, true);
    addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') setTimeout(() => this.set(true), 80); }, true);
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && this.on_ && (e.movementX || e.movementY)) this.set(false); }, true);
    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.down(e); });
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') this.move(e); });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (e.pointerId === this.stick?.id) this.rest(); if (e.pointerId === this.eye?.id) this.eye = null; });
    addEventListener('resize', () => this.fit()); this.set(mode.on);
    // The keyboard covers half a phone: windows with a box to type in keep to the part still visible
    const v = window.visualViewport, see = () => { document.documentElement.style.setProperty('--seen', `${Math.round(v.height)}px`); }; if (v) { v.addEventListener('resize', see); see(); }
  }
  set(on) { if (on === this.on_) return; this.on_ = mode.on = on; document.documentElement.classList.toggle('touch', on); if (!on) this.rest(); this.fit(); }
  fit() { this.u = Math.min(1.3, Math.max(0.84, Math.min(innerWidth, innerHeight) / 390)); document.documentElement.style.setProperty('--u', this.u.toFixed(3)); this.tall = innerWidth < innerHeight && innerWidth < 600; }
  // A press counts the moment the finger lands. Sliding on from a button looks around, so the thumb need not leave it
  button(b, act) {
    b.addEventListener('pointerdown', (e) => {
      if (!mode.on) return; e.preventDefault(); if (!this.on.playing()) return;
      this.on.want[act] = 0.16; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); this.eye ??= { id: e.pointerId, x: e.clientX, y: e.clientY, slack: 14 * this.u };
    });
    b.addEventListener('pointermove', (e) => this.move(e));
  }
  down(e) {
    if (!this.on.playing() || this.on.skip()) return;
    if (!this.stick && e.clientX < innerWidth * 0.42) { // the stick comes to wherever the thumb lands
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.base.classList.add('on'); this.base.style.translate = 'none'; this.base.style.left = `${e.clientX}px`; this.base.style.top = `${e.clientY}px`; this.base.style.bottom = 'auto'; this.move(e);
    } else this.eye ??= { id: e.pointerId, x: e.clientX, y: e.clientY, slack: 0 };
  }
  move(e) {
    const s = this.stick, v = this.eye;
    if (s?.id === e.pointerId) {
      const R = REACH * this.u, dx = e.clientX - s.x, dy = e.clientY - s.y, d = Math.hypot(dx, dy), k = Math.min(1, d / R);
      this.knob.style.translate = `${d ? (dx / d) * k * R : 0}px ${d ? (dy / d) * k * R : 0}px`;
      this.len = k < 0.16 ? 0 : k; this.x = this.len ? dx / d : 0; this.y = this.len ? -dy / d : 0; // y: away from you
    } else if (v?.id === e.pointerId) {
      const dx = e.clientX - v.x, dy = e.clientY - v.y; if (v.slack && Math.hypot(dx, dy) < v.slack) return;
      if (v.slack) v.slack = 0; else this.on.look(dx / this.u, dy / this.u); v.x = e.clientX; v.y = e.clientY; this.still = 0;
    }
  }
  rest() { this.stick = null; this.x = this.y = this.len = 0; this.base.classList.remove('on'); for (const p of ['left', 'top', 'bottom', 'translate']) this.base.style[p] = ''; this.knob.style.translate = ''; }
  let() { this.rest(); this.eye = null; }
  // With both thumbs busy the view comes round by itself, slowly, towards the way you walk. Walking at the viewer leaves it alone
  follow(view, heading, dt) {
    if (this.eye) return; this.still += dt; if (!this.len || this.still < 1.2) return;
    const off = Math.atan2(Math.sin(heading + Math.PI - view.yaw), Math.cos(heading + Math.PI - view.yaw)); view.yaw += Math.sin(off) * 0.75 * this.len * dt;
  }
  // True while a phone is held upright. The game is made for a wide picture, so from the first moment it asks to be turned
  check(inPlay) { const t = (lite || (mode.on && inPlay)) && this.tall; if (t === this.turn.hidden) { this.turn.hidden = !t; this.let(); } return t; }
  // Which button to press next glows; the one that answers the blow on its way glows harder
  show(next, now, food) {
    const s = `${next}|${now}|${food}`; if (s === this.shown) return; this.shown = s; this.base.classList.toggle('next', next === 'move');
    for (const [k, b] of Object.entries(this.keys)) { b.classList.toggle('next', k === next); b.classList.toggle('now', k === now || (k === 'E' && food && !now)); }
  }
  // The whole screen, sideways, where the browser allows it
  wide() { if (!mode.on) return; const e = document.documentElement; try { Promise.resolve(e.requestFullscreen?.({ navigationUI: 'hide' })).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch { /* it plays in the page, then */ } }
}
