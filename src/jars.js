// The belly's window: four jars, what each flavour gives, and what is still to come.
import { GIFTS, ORDER, levelOf, need, small } from './belly.js';
import { FLAVOURS } from './moves.js';
import { SKILLS } from './icons.js';
import { board, letters } from './stickers.js';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Jars {
  constructor(ui, belly) {
    Object.assign(this, { ui, belly, isOpen: false, on: ORDER[0], food: { ...belly.food } });
    const e = (this.e = document.createElement('div')); e.id = 'belly'; e.className = 'sheet centre'; e.hidden = true; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Belly');
    e.innerHTML = board({ mood: 'happy', head: '', body: `<div class="jars">${ORDER.map((f) => `<button class="jar" data-f="${f}" style="--c:${FLAVOURS[f].colour};--p:${FLAVOURS[f].pale};--d:${FLAVOURS[f].deep}"><span class="glass"><i class="juice"></i><span class="sym">${SKILLS[f]}</span></span><b></b><strong>${FLAVOURS[f].name}</strong></button>`).join('')}</div>
      <div class="well"><div class="now"><strong></strong><span></span></div><div class="powers"></div></div><p class="tip">Swallow with <b class="k" data-t="Eat">E</b> for double food</p>`, tray: '<button class="big"></button>' });
    ui.$('#wipe').before(e); this.jar = Object.fromEntries([...e.querySelectorAll('.jar')].map((b) => [b.dataset.f, b]));
    e.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) { if (this.pouring) this.rush = true; return; } if (b.dataset.f) { if (this.pouring) this.rush = true; else this.pick(b.dataset.f); } else if (this.pouring) this.rush = true; else this.close(); });
    addEventListener('keydown', (ev) => { if (this.isOpen && ev.code === 'Escape') { if (this.pouring) this.rush = true; else this.close(); } });
    this.count();
  }
  // The button on the opening screen
  count() { const b = this.ui.$('.go-belly'), n = this.belly.gained; b.querySelector('.lv').textContent = `Lv ${this.belly.total}`; b.querySelector('em').textContent = n > 0 ? `+${n}` : ''; b.querySelector('em').hidden = !(n > 0); }
  // What came since the last look pours in, one jar after another
  open(done) {
    if (this.isOpen) return; this.isOpen = true; this.done = done; const b = this.belly; b.read(); this.food = { ...b.seen }; this.e.querySelector('h2').innerHTML = letters(b.fresh ? 'Yum!' : 'Belly'); this.e.querySelector('.big').textContent = done ? 'Next' : 'Close'; this.e.hidden = false; this.ui.$('#start').inert = true;
    const fed = ORDER.filter((f) => b.food[f] > b.seen[f]), from = { ...b.seen }; for (const f of ORDER) this.fill(f); this.pick(fed[0] ?? this.on); b.look(); this.e.querySelector('.big').focus({ preventScroll: true });
    if (fed.length) this.pour(fed, from);
  }
  close() { if (!this.isOpen) return; this.isOpen = false; clearInterval(this.timer); this.pouring = false; this.e.hidden = true; this.ui.$('#start').inert = false; const d = this.done; this.done = null; d?.(); }
  pour(fed, from) {
    let i = -1, t = 0, len = 0, last = performance.now() + (calm() ? 0 : 550), f, a, z; this.pouring = true; this.rush = calm(); this.n = 0; this.e.classList.add('pouring');
    const next = () => { this.jar[f]?.classList.remove('filling'); if (++i >= fed.length) { clearInterval(this.timer); this.pouring = false; this.e.classList.remove('pouring'); return false; } f = fed[i]; a = from[f]; z = this.belly.food[f]; t = 0; len = 0.55 + Math.min(1.5, 0.2 * (levelOf(z) - levelOf(a))); this.pick(f); this.jar[f].classList.add('filling'); return true; };
    clearInterval(this.timer); this.timer = setInterval(() => {
      const now = performance.now(); if (now < last && !this.rush) return; const dt = Math.min(0.1, Math.max(0, now - last) / 1000); last = Math.max(last, now); if (i < 0 && !next()) return;
      if (this.rush) { do { this.set(f, z, true); } while (next()); return; }
      t += dt / len; const k = Math.min(1, t), s = k * k * (3 - 2 * k); this.set(f, Math.round(a + (z - a) * s)); if (t > 1.18) next();
    }, 30);
  }
  set(f, food, quiet) {
    const was = levelOf(this.food[f]), now = levelOf(food); if (food === this.food[f]) return; this.food[f] = food; this.fill(f); if (now === was) { if (!quiet && this.n++ % 3 === 0) this.ui.sound?.tick(this.n % 9); return; }
    const j = this.jar[f], r = j.querySelector('.glass').getBoundingClientRect(), won = GIFTS[f].powers.find((p) => p.at > was && p.at <= now); this.pick(f);
    j.classList.remove('up'); void j.offsetWidth; j.classList.add('up'); this.ui.splash(r.left + r.width / 2, r.top + r.height * 0.4, won ? 26 : 8, [FLAVOURS[f].colour, FLAVOURS[f].pale, '#fffbe6'], won ? 2.4 : 1);
    if (won) { this.ui.sound?.chosen(); this.e.querySelector(`[data-at="${won.at}"]`)?.classList.add('new'); } else { this.ui.sound?.star(Math.min(8, now % 9)); }
  }
  fill(f) {
    const n = this.food[f], l = levelOf(n), k = (n - need(l)) / (need(l + 1) - need(l)), j = this.jar[f]; j.style.setProperty('--k', (0.08 + 0.86 * k).toFixed(3)); j.querySelector('b').textContent = l; j.setAttribute('aria-label', `${FLAVOURS[f].name}, level ${l}`); j.classList.toggle('empty', !n);
    if (f === this.on) this.tell();
  }
  pick(f) { const same = this.on === f; this.on = f; for (const k of ORDER) this.jar[k].setAttribute('aria-pressed', k === f); if (!same) this.e.querySelector('.powers').innerHTML = ''; this.tell(); }
  tell() {
    const f = this.on, n = this.food[f], l = levelOf(n), g = GIFTS[f], box = this.e.querySelector('.powers'); this.e.querySelector('.well').style.setProperty('--c', FLAVOURS[f].colour);
    this.e.querySelector('.now strong').textContent = l ? g.each(small(l)) : 'Nothing yet'; this.e.querySelector('.now span').textContent = `${need(l + 1) - n} food to level ${l + 1}`;
    if (!box.children.length) box.innerHTML = g.powers.map((p) => `<div class="power" data-at="${p.at}"><b>${p.at}</b><p><strong>${p.name}</strong>${p.text}</p></div>`).join('');
    g.powers.forEach((p, i) => box.children[i].classList.toggle('has', l >= p.at));
  }
}
