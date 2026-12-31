// The belly's window: four jars, what each flavour gives, and what is still to come.
import { GIFTS, ORDER, levelOf, need, small } from './belly.js';
import { FLAVOURS } from './moves.js';
import { SKILLS } from './icons.js';
import { words } from './touch.js';
import { board, letters } from './stickers.js';
import { FORMS, picture } from './molt.js';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Jars {
  constructor(ui, belly) {
    Object.assign(this, { ui, belly, isOpen: false, on: ORDER[0], food: { ...belly.food } });
    const e = (this.e = document.createElement('div')); e.id = 'belly'; e.className = 'sheet centre'; e.hidden = true; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Belly');
    e.innerHTML = board({ mood: 'happy', head: '', body: `<div class="jars">${ORDER.map((f) => `<button class="jar" data-f="${f}" style="--c:${FLAVOURS[f].colour};--p:${FLAVOURS[f].pale};--d:${FLAVOURS[f].deep}"><span class="glass"><i class="juice"></i><span class="sym">${SKILLS[f]}</span></span><b></b><strong>${FLAVOURS[f].name}</strong></button>`).join('')}</div>
      <div class="well"><div class="now"><strong></strong><span></span></div><div class="powers"></div></div><div class="below"><p class="tip">Swallow with <b class="k" data-t="Eat">E</b> for double food</p><button class="peel" aria-pressed="false"></button></div>
      <div class="ask" hidden><div class="well"><strong>You lose</strong><div class="lose"></div><p>These levels and all they gave</p></div><div class="well keep"><strong>You keep for good</strong><p class="gain"></p><p class="new"></p><p>Glims, clothes, stars and roads</p></div></div>`, tray: '<button class="big"></button><button class="shed" hidden>Molt</button><button class="sure" hidden>Yes, molt</button>' });
    ui.$('#wipe').before(e); this.jar = Object.fromEntries([...e.querySelectorAll('.jar')].map((b) => [b.dataset.f, b]));
    e.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) { if (this.pouring) this.rush = true; return; } if (b.matches('.shed')) this.asking(true); else if (b.matches('.sure')) this.molted(); else if (this.asked) this.asking(false); else if (b.dataset.form) { this.form = +b.dataset.form; this.tell(); } else if (b.matches('.peel')) { if (this.pouring) this.rush = true; else this.pick(this.on === 'skin' ? this.last : 'skin'); } else if (b.dataset.f) { if (this.pouring) this.rush = true; else this.pick(b.dataset.f); } else if (this.pouring) this.rush = true; else this.close(); });
    addEventListener('keydown', (ev) => { if (this.isOpen && ev.code === 'Escape') { if (this.molt?.on) return; if (this.pouring) this.rush = true; else if (this.asked) this.asking(false); else this.close(); } });
    this.count();
  }
  // The button on the opening screen
  count() { const b = this.ui.$('.go-belly'), n = this.belly.gained; b.querySelector('.lv').textContent = `Lv ${this.belly.total}`; const ripe = this.belly.ripe; b.querySelector('em').textContent = n > 0 ? `+${n}` : ripe ? 'Molt' : ''; b.querySelector('em').hidden = !(n > 0 || ripe); }
  // What came since the last look pours in, one jar after another
  open(done) {
    if (this.isOpen || this.molt?.on) return; this.isOpen = true; this.done = done; this.form = null; this.asking(false, true); const b = this.belly; b.read(); this.food = { ...b.seen }; this.e.querySelector('h2').innerHTML = letters(b.fresh ? 'Yum!' : 'Belly'); this.e.querySelector('.big').textContent = done ? 'Next' : 'Close'; this.e.hidden = false; this.ui.$('#start').inert = true;
    const fed = ORDER.filter((f) => b.food[f] > b.seen[f]), from = { ...b.seen }; for (const f of ORDER) this.fill(f); this.pick(fed[0] ?? (this.on === 'skin' ? ORDER[0] : this.on)); b.look(); this.e.querySelector('.big').focus({ preventScroll: true });
    if (fed.length) this.pour(fed, from); this.skinned();
  }
  close() { if (!this.isOpen) return; this.isOpen = false; clearInterval(this.timer); this.pouring = false; this.e.hidden = true; this.ui.$('#start').inert = false; const d = this.done; this.done = null; d?.(); }
  pour(fed, from) {
    let i = -1, t = 0, len = 0, last = performance.now() + (calm() ? 0 : 550), f, a, z; this.pouring = true; this.rush = calm(); this.n = 0; this.e.classList.add('pouring');
    const next = () => { this.jar[f]?.classList.remove('filling'); if (++i >= fed.length) { clearInterval(this.timer); this.pouring = false; this.e.classList.remove('pouring'); this.skinned(); return false; } f = fed[i]; a = from[f]; z = this.belly.food[f]; t = 0; len = 0.55 + Math.min(1.5, 0.2 * (levelOf(z) - levelOf(a))); this.pick(f); this.jar[f].classList.add('filling'); return true; };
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
    if (f === this.on) this.tell(); this.skinned();
  }
  /* the next molt */
  get levels() { return ORDER.reduce((n, f) => n + levelOf(this.food[f]), 0); }
  // How far it is. Once the time has come, and everything has been poured in, there is a button for it
  skinned() {
    const b = this.belly, left = b.asks - this.levels, ripe = left <= 0; this.put(this.e.querySelector('.peel'), ripe ? 'Ready to molt' : `Next molt: ${left} level${left === 1 ? '' : 's'}`); this.e.querySelector('.shed').hidden = this.asked || this.pouring || !b.ripe; if (this.on === 'skin') this.tell();
  }
  put(e, text) { if (e.textContent !== text) e.textContent = text; }
  // Asked first, and in so many words. The button that is ready for the next press is the one that changes nothing
  asking(on, quiet) {
    this.asked = on; const q = (k) => this.e.querySelector(k), b = this.belly; clearTimeout(this.wary); for (const k of ['.jars', '.now', '.below']) (k === '.now' ? q('.now').parentNode : q(k)).hidden = on; q('.ask').hidden = !on; q('.sure').hidden = !on; q('.sure').disabled = true; this.e.classList.toggle('asks', on);
    q('.big').textContent = on ? 'Not yet' : this.done ? 'Next' : 'Close'; if (quiet) return; q('h2').innerHTML = letters(on ? 'Molt?' : 'Belly'); this.skinned(); q('.big').focus({ preventScroll: true }); if (!on) return;
    q('.lose').innerHTML = ORDER.map((f) => `<span style="--c:${FLAVOURS[f].colour};--p:${FLAVOURS[f].pale};--d:${FLAVOURS[f].deep}" aria-label="${FLAVOURS[f].name}, level ${b.level(f)} to 0"><i class="sym">${SKILLS[f]}</i>${b.level(f)}<u></u>0</span>`).join('');
    const next = FORMS[b.skin]; q('.gain').textContent = `Food is worth +${b.more + 50}%${b.more ? `, now +${b.more}%` : ''}`; q('.new').innerHTML = next ? `A new form${b.skin ? ', and the old ones' : ' with a gift of its own'}` : 'All your forms';
    this.wary = setTimeout(() => { q('.sure').disabled = false; }, 700);
  }
  molted() {
    if (!this.asked || this.molt.on) return; if (!this.belly.shed()) { this.belly.read(); this.food = { ...this.belly.food }; this.asking(false); for (const f of ORDER) this.fill(f); return; }
    for (const b of this.e.querySelectorAll('.tray button')) b.disabled = true; this.molt.play(() => { for (const b of this.e.querySelectorAll('.tray button')) b.disabled = false; this.close(); });
  }
  hide() { this.e.hidden = true; }

  pick(f) { if (this.on !== 'skin') this.last = this.on; const same = this.on === f; this.on = f; this.e.querySelector('.peel').setAttribute('aria-pressed', f === 'skin'); for (const k of ORDER) this.jar[k].setAttribute('aria-pressed', k === f); if (!same) this.e.querySelector('.powers').innerHTML = ''; this.tell(); }
  // The well shows the skins instead: what they gave, and what is still a secret
  forms() {
    const b = this.belly, box = this.e.querySelector('.powers'), have = Math.min(FORMS.length, b.skin), left = b.asks - this.levels, at = (this.form ??= Math.max(0, have - 1)), F = FORMS[at], mine = at < have; this.e.querySelector('.well').style.setProperty('--c', '#ffe64d');
    this.put(this.e.querySelector('.now strong'), have ? `Food +${b.more}%` : 'Shed your skin'); this.put(this.e.querySelector('.now span'), left > 0 ? `At ${b.asks} levels in all` : 'Any time you like');
    if (!box.querySelector('.forms')) box.innerHTML = `<div class="forms">${FORMS.map((_, i) => `<button data-form="${i}"></button>`).join('')}</div><p class="trait"><strong></strong><span></span></p>`;
    box.querySelectorAll('.forms button').forEach((e, i) => { const has = i < have; if (e.dataset.has !== `${has}`) { e.dataset.has = has; e.innerHTML = has ? picture(i) : '?'; e.setAttribute('aria-label', has ? FORMS[i].name : `Molt ${i + 1}, still a secret`); } e.setAttribute('aria-pressed', i === at); });
    this.put(box.querySelector('.trait strong'), mine ? `${F.name}: ${F.trait}` : `Molt ${at + 1}`); this.put(box.querySelector('.trait span'), mine ? words(F.text) : at === have ? 'A new form with a gift, and food worth more. Flavours start again' : 'Still a secret');
  }
  tell() {
    if (this.on === 'skin') { this.forms(); return; }
    const f = this.on, n = this.food[f], l = levelOf(n), g = GIFTS[f], box = this.e.querySelector('.powers'); this.e.querySelector('.well').style.setProperty('--c', FLAVOURS[f].colour);
    this.e.querySelector('.now strong').textContent = l ? g.each(small(l)) : 'Nothing yet'; this.e.querySelector('.now span').textContent = `${need(l + 1) - n} food to level ${l + 1}`;
    if (!box.children.length) box.innerHTML = g.powers.map((p) => `<div class="power" data-at="${p.at}"><b>${p.at}</b><p><strong>${p.name}</strong>${p.text}</p></div>`).join('');
    g.powers.forEach((p, i) => box.children[i].classList.toggle('has', l >= p.at));
  }
}
