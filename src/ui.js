import { LOOKS, SKILLS } from './icons.js';
import { GLIM } from './shop.js';
import { board, letters, slime, sprigs, star, streamer } from './stickers.js';
// Everything on screen that is not the world.
import * as THREE from 'three';
import { FLAVOURS, LIST, MOVES, RANKS } from './moves.js';
import { Guide, threat } from './guide.js';
import { BOONS } from './game.js';
import { chooser, unlockNext } from './locks.js';
import { NAMES, both, mode, words } from './touch.js';

// L and H as a drawn mouse, ^ for "in the air", > for a dash, E as a key
const mouse = (k) => `<i class="mouse ${k}" role="img" aria-label="${k === 'L' ? 'click' : 'right click'}"></i>`;
// A key as drawn on a keyboard, or by the name of its button when playing with fingers
const cap = (k, name = NAMES[k]) => `<b class="k" data-t="${name}">${k}</b>`;
const KEYS = `<div class="keys"><span>${mouse('L')}Light hit</span><span>${mouse('H')}Heavy hit</span><span><b>E</b>Eat a blow, or a dazed spirit</span><span><b>C</b>Dash (or Shift)</span><span><b>WASD</b>Move</span><span><b>Space</b>Jump</span><span><b>Q</b>Shield him, or share a meal</span><span><b>F</b>Swordsman, when full</span><span><b>Tab</b>Move list</span><span><b>P</b>Pause</span></div>`;
export const keys = (s) => [...s].map((c) => (c === 'L' || c === 'H' ? mouse(c) : c === '^' ? '<em>in the air</em>' : c === '>' ? cap('C') : NAMES[c] ? cap(c) : `<b>${c}</b>`)).join('');

const MOVELIST = `<div id="list">${LIST.map(([k, id, text]) => `<div class="row"><span class="combo">${keys(k)}</span><strong>${MOVES[id].name}</strong><span>${text}</span></div>`).join('')}</div>
  <div id="flavourlist">${both(`<p><strong style="--c:#c98a00">Gold flash</strong>Press E as it lands to eat the blow, then click to answer.</p><p><strong style="--c:#d8202c">Red flash</strong>Cannot be eaten. Dash away at the last moment.</p>${Object.values(FLAVOURS).map((f) => `<p><strong style="--c:${f.colour}">${f.name}</strong>${f.text}.</p>`).join('')}<p><strong style="--c:#1d8c92">Shelter</strong>Press Q to wrap the traveller in jelly. Nothing can hurt him while it holds.</p><p><strong style="--c:#1d8c92">Share your meal</strong>Press Q after eating and his shelter strikes back. Shadow: a shade hits them. Ember: they burn. Stone: they are thrown up. You lose that flavour from your finishing move.</p><p><strong>Flow</strong>Mix your moves and don't get hit. Flow makes you stronger and fills the swordsman (F).</p><p><strong>Don't repeat</strong>Finish the same way too often and spirits will dodge it.</p>`)}</div>`;

const lantern = `<svg class="lantern" viewBox="0 0 40 54" aria-hidden="true"><path class="skin" d="M12 9h16c8 5 11 11 11 17s-3 13-11 18H12C4 39 1 32 1 26S4 14 12 9z"/><path class="rib" d="M6 15q14 4 28 0M6 39q14 4 28 0"/><path class="face" d="M10 26q3-5 6 0M24 26q3-5 6 0M17 28q3 4 6 0"/><path class="cap" d="M12 4h16v6H12zM12 43h16v6H12z"/></svg>`;
const CHIPS = ['#ffe64d', '#ff8f57', '#a58bff', '#7fdc8a', '#ff8a9a', '#fffbe6'];
const rain = (n) => `<div class="petals" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--x:${(Math.random() * 112).toFixed(1)}%;--s:${(5 + Math.random() * 5).toFixed(1)}s;--w:-${(Math.random() * 10).toFixed(1)}s;--p:${CHIPS[i % 6]}"></i>`).join('')}</div>`;
const trio = (n) => `<div class="trio">${[0, 1, 2].map((i) => star(i < n).replace('<svg', `<svg style="--i:${i}"`)).join('')}</div>`;

// The badges of everything the slime has grown, for the end card
const chips = (taken) => BOONS.filter((b) => taken[b.id]).map((b, i) => `<span role="img" aria-label="${b.name}" title="${b.name}" style="--c:${LOOKS[b.id].c};--i:${i}">${LOOKS[b.id].icon}${taken[b.id] > 1 ? `<b>${taken[b.id]}</b>` : ''}</span>`).join('');
// Writes only what is new: every rewrite makes the browser look over the whole page again
const put = (e, k, x) => { const was = (e.put_ ??= {}); if (was[k] !== x) e.style[k] = was[k] = x; };
export class UI {
  constructor() {
    const root = (this.root = document.getElementById('ui'));
    root.innerHTML = `
      <div id="hud" hidden>
        <div id="old"><i id="ward" aria-hidden="true"><u>${SKILLS.guard}</u><u>${SKILLS.guard}</u></i>The traveller<div class="stroke"><i></i></div><div id="gates">${'<b></b>'.repeat(5)}</div><div id="goal"></div></div>
        <div id="you">You<div class="stroke"><i></i></div></div>
        <div id="flow"><strong></strong><div class="stroke"><i></i></div></div>
        <div id="move"><strong></strong><span></span></div>
        <div id="guide" aria-hidden="true"></div>
        <div id="react" hidden><b></b><i></i><span></span></div>
        <div id="chain"><div class="opt" data-k="L">${mouse('L')}<span></span></div><div id="chips"></div><div class="opt" data-k="H">${mouse('H')}<span></span></div></div>
        <div id="skills">${['slot', 'slot'].map((c) => `<div class="skill ${c}"><div class="halo"></div><div class="drop"><i></i><span class="mark sym">${SKILLS.empty}</span></div><span class="tag"></span></div>`).join('')}<div class="skill" id="s-guard" style="--c:#3fa89e;--d:#155a5c"><div class="halo"></div><div class="drop"><i></i><span class="mark sym">${SKILLS.guard}</span></div><b class="cap">Q</b><span class="tag">Shelter</span></div><div class="skill" id="s-form" style="--c:#5a78d0;--d:#26346f"><div class="halo"></div><div class="drop"><i></i><span class="mark sym">${SKILLS.form}</span></div><b class="cap">F</b><span class="tag">Swordsman</span></div></div>
        <div id="tide" hidden><i></i><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6c8 0 11 7 11 15 0 7 2 10 5 13H8c3-3 5-6 5-13C13 13 16 6 24 6z"/><path d="M19 38a5 5 0 0 0 10 0z"/></svg><span></span></div>
        <div id="boss" hidden><b></b><div class="stroke"><i></i></div></div>
        <div id="foe" hidden><div class="stroke"><i></i></div><div class="stroke guard"><i></i></div></div>
        <div id="arrows"></div>
        <div id="prompt" hidden>${cap('E')}Swallow</div>
        <div id="lesson" hidden><span id="step"></span><strong></strong><div class="combo"></div><p></p><small class="kb">Press T to skip training</small><button id="untrain" class="tap">Skip training</button></div>
        <div id="meet"><strong></strong><p></p></div>
      </div>
      <div id="burst" aria-hidden="true"><i></i><i></i><div><strong></strong><span></span></div></div>
      <div id="title" role="status"><i class="mark"></i><h2></h2><p></p></div>
      <div id="won" role="status"></div>
      <div id="say" role="status"></div>
      <div id="start" class="sheet"><div id="shade"></div><button class="go-creator">Credits</button><h1 aria-label="Blobarian"><span class="logo" aria-hidden="true">${['rind', 'flesh'].map((k) => `<span class="${k}"><span class="jelly">${[...'Blob'].map((l, i) => `<i style="--i:${i}">${l}</i>`).join('')}</span><span class="savage">arian</span></span>`).join('')}</span></h1><div id="foot"><div class="menu"><h2>Choose a road</h2><div id="roads" role="group" aria-label="Choose a road"></div><p></p><div class="act"><button class="big">Start</button><button class="go-belly">Belly<span class="lv"></span><em hidden></em></button><button class="go-shop">Wardrobe <span class="purse">${GLIM}<b></b></span></button><button class="go-book">Book</button></div><div class="tune"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><rect x="2.5" y="13" width="5.5" height="8" rx="2.4"/><rect x="16" y="13" width="5.5" height="8" rx="2.4"/></svg>Best with music on<button class="go-code">Save code</button></div></div><div class="help"><h2>Controls</h2>${KEYS}</div></div></div>
      <div id="call" class="sheet centre" hidden>${board({ mood: 'happy', head: 'Who are you?', body: '<label for="nick">Your nickname</label><input id="nick" type="text" maxlength="12" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="go"><b class="pill" aria-live="polite"></b>', tray: '<button class="big">Play</button>' })}</div>
      <div id="boon" class="sheet centre" hidden>${rain(14)}<div class="head ribbon"><h2>Choose how to grow</h2></div><div id="cards"></div></div>
      <div id="end" class="sheet centre" hidden>${board({ mood: 'sad', head: '', body: '<div class="well"></div><p></p>', tray: '<button class="big"></button>' })}</div>
      <div id="finale" class="sheet" hidden>${rain(26)}<div id="grew"><b class="pill">Your slime</b><div></div></div><div class="row5">${lantern.repeat(5)}</div>${board({ mood: 'happy', head: letters('The road is safe!'), body: '<div id="stars"></div><div class="shelf"></div><div class="well"><strong class="whose"></strong><small>Time on the road</small><span id="clock"></span><div class="sums"></div><b id="best" class="pill" hidden>New best!</b></div>', tray: `<button class="big">Next road</button><button class="alt">Walk it again</button><button class="go-shop">Wardrobe <span class="purse">${GLIM}<b></b></span></button><button class="alt go-home">Home</button>` })}</div>
      <div id="pause" class="sheet centre" hidden>${board({ mood: 'calm', head: 'Paused', body: `<div id="tabs" role="tablist"><button role="tab" data-leaf="settings">Settings</button><button role="tab" data-leaf="moves">Moves</button></div>
        <section data-leaf="settings"><label id="sense"><span class="kb">Mouse sensitivity</span><span class="tap">Look speed</span><input type="range" min="0.2" max="3" step="0.1"><output></output></label>
          <div id="switches">${[['mute', 'Sound<span class="kb"> (M)</span>'], ['flashes', 'Screen flashes'], ['shots', 'Camera shots'], ['guiding', 'Combo guide']].map(([id, name]) => `<button id="${id}" class="switch" aria-pressed="false"><i></i>${name}<b></b></button>`).join('')}</div>
          <div id="grownhead" hidden><h3>What you have grown</h3><div id="taken"></div></div><div class="pair"><button id="retrain">Train again</button><button id="leave">Go back to home</button></div></section>
        <section data-leaf="moves" hidden>${MOVELIST}</section>`, tray: '<button class="big">Keep going</button>' })}</div><div id="wipe" aria-hidden="true"></div>`;
    this.$ = (s) => root.querySelector(s);
    this.fill = { you: this.$('#you i'), old: this.$('#old .stroke i'), boss: this.$('#boss i'), flow: this.$('#flow i'), foe: this.$('#foe i'), guard: this.$('#foe .guard i'), form: this.$('#s-form i'), shelter: this.$('#s-guard i') };
    this.slots = [...root.querySelectorAll('.slot')];
    this.opts = Object.fromEntries([...root.querySelectorAll('.opt')].map((o) => [o.dataset.k, { el: o, text: o.querySelector('span') }]));
    this.gates = [...root.querySelectorAll('#gates b')];
    this.arrows = Array.from({ length: 9 }, () => { const a = document.createElement('div'); a.className = 'arrow'; a.hidden = true; this.$('#arrows').append(a); return a; });
    for (const t of root.querySelectorAll('#tabs button')) t.addEventListener('click', () => this.leaf(t.dataset.leaf)); this.leaf('settings');
    root.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.press(b); }, true);
    root.addEventListener('pointerover', (e) => { const b = e.target.closest('button'); if (b && e.pointerType !== 'touch' && !b.contains(e.relatedTarget)) this.sound?.hover(); });
    this.timers = {}; this.cache = {}; this.guide = new Guide(); this.guide_ = localStorage.getItem('guide');
    this.v = new THREE.Vector3(); this.nameWindow();
  }
  // The window that asks whose slime this is. The name is remembered on this computer, and can be changed at every start
  nameWindow() {
    const e = this.$('#call'), box = this.$('#nick'), pill = e.querySelector('.pill'), clean = () => [...box.value.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, 12).join('');
    const show = () => { const n = clean(); pill.textContent = n ? `${n}'s slime` : '…'; pill.classList.toggle('none', !n); };
    const go = () => { const n = clean(); if (!n) { box.classList.remove('no'); void box.offsetWidth; box.classList.add('no'); this.sound?.press('small'); box.focus(); return; } this.nick = n; box.blur(); this.named?.(); };
    this.askName = () => { box.value = this.nick; show(); this.show('#call', true); this.$('#start').inert = true; if (mode.on && this.nick) return; /* no keyboard over the window when the name is known */ box.focus({ preventScroll: true }); box.select(); };
    const close = () => { this.show('#call', false); this.$('#start').inert = false; this.$('#start .big').focus({ preventScroll: true }); };
    box.addEventListener('input', () => { show(); this.sound?.blob(0.12, true); }); this.on('#call .big', go);
    e.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.isComposing) return; if (k.key === 'Enter' && k.target === box) { k.preventDefault(); go(); } if (k.key === 'Escape') close(); }); // letters typed here are not commands
    e.addEventListener('pointerdown', (k) => { if (k.target === e) close(); });
  }
  get nick() { try { return localStorage.getItem('nickname') ?? ''; } catch { return ''; } }
  set nick(n) { try { localStorage.setItem('nickname', n); } catch { /* only this visit, then */ } }
  // The combo guide shows until the first gate is lit, then steps back. Setting it by hand keeps it on or off
  get guiding() { return this.guide_ ? this.guide_ === '1' : (this.stage ?? 0) < 1; }
  set guiding(on) { this.guide_ = on ? '1' : '0'; }
  // Only touch the page when something changed
  set(key, value, fn) { if (this.cache[key] !== value) { this.cache[key] = value; fn(value); } }
  on(sel, fn) { this.$(sel).addEventListener('click', fn); }
  leaf(name) { for (const t of this.root.querySelectorAll('#tabs button')) t.setAttribute('aria-selected', t.dataset.leaf === name); for (const p of this.root.querySelectorAll('#pause section')) p.hidden = p.dataset.leaf !== name; }
  lit(id, on) { const e = this.$(id); e.setAttribute('aria-pressed', on); e.querySelector('b').textContent = on ? 'On' : 'Off'; }
  // A fight is over. The big notice carries stars for how well it went; the small one counts the waves
  won(head, { stars = 0, note = '', waves, glims = 0, wait = 0 } = {}) {
    clearTimeout(this.timers.won); this.timers.won = setTimeout(() => {
      const e = this.$('#won'), T = stars ? 3.8 : 2.1, face = slime('happy');
      this.$('#title').classList.remove('show'); this.$('#say').classList.remove('show'); e.style.setProperty('--t', `${T}s`); e.className = stars ? '' : `small ${waves ? 'wave' : 'path'}`;
      e.innerHTML = stars ? `<div class="peek">${face}</div>${streamer}<div class="under">${trio(stars)}</div><b class="pill">${note}</b>${glims ? `<span class="glims">+${glims} ${GLIM}</span>` : ''}` : streamer + (waves ? `<div class="under pips">${Array.from({ length: waves[1] }, (_, i) => `<i class="pip${i < waves[0] ? ' on' : ''}${i === waves[0] - 1 ? ' new' : ''}"></i>`).join('')}</div>` : '');
      e.querySelector('strong').innerHTML = letters(head); e.querySelector('.streamer').insertAdjacentHTML('beforeend', stars ? sprigs : ''); void e.offsetWidth; e.classList.add('go');
      const r = e.querySelector('.streamer').getBoundingClientRect(), x = innerWidth / 2, y = e.offsetTop + e.querySelector('.streamer').offsetTop + 40;
      if (stars) { this.after(200, () => this.splash(x, y, 34, CHIPS, 3, 1.7)); for (let i = 0; i < stars; i++) this.after(780 + i * 200, () => this.sound?.star(i)); } else this.after(200, () => this.splash(x, y, 14, CHIPS, 1.9, 1));
      this.timers.won = setTimeout(() => { e.className = ''; }, T * 1000);
    }, wait * 1000);
  }
  // Something a moment later, dropped if the scene changes first
  after(ms, fn) { (this.soon ??= new Set()); const id = setTimeout(() => { this.soon.delete(id); fn(); }, ms); this.soon.add(id); }
  calmly() { for (const id of this.soon ?? []) clearTimeout(id); this.soon?.clear(); }
  show(sel, yes) { this.$(sel).hidden = !yes; if (sel === '#start') this.$(sel).inert = false; }
  flash(id, ms) { const e = this.$(id); e.classList.add('show'); clearTimeout(this.timers[id]); this.timers[id] = setTimeout(() => e.classList.remove('show'), ms); }

  say(text, who) { const e = this.$('#say'); e.textContent = words(text); if (who) { const s = document.createElement('span'); s.textContent = who; e.prepend(s); } this.flash('#say', 2200 + text.length * 45); }
  title(head, text) { this.$('#title h2').textContent = head; this.$('#title p').textContent = words(text); this.$('#title').className = ''; this.flash('#title', 2800); }
  // The same ribbon as a cleared wave, in the red of danger, with two quick beats
  ambush() { this.title('', ''); const e = this.$('#title'); e.classList.add('ambush'); e.querySelector('h2').innerHTML = streamer; e.querySelector('strong').textContent = 'Ambush!'; }
  // The name of what has just grown, with its symbol. Stays until hush
  grew(head, text, look) { this.title(head, text); clearTimeout(this.timers['#title']); const e = this.$('#title'); e.classList.add('grew'); e.style.setProperty('--c', look.c); e.style.setProperty('--d', look.d); e.querySelector('i').innerHTML = look.icon; }
  // What changes with the road
  level(l) { this.$('#boss b').textContent = l.land ? 'The Bell-Eater' : 'The Old Hunger'; this.$('#start p').textContent = l.blurb; const more = l.land === 0; this.$('#finale .big').textContent = more ? 'Next road' : 'Walk it again'; this.$('#finale .alt').textContent = more ? 'Walk it again' : 'All roads'; }
  roads(progress, now, pick) { chooser(this, progress, now, pick); } // now: a road's number, or a special journey's id
  // The bell and the water: how close the next change is
  tide(t) {
    const on = t.state !== 'off', how = !on ? '' : t.state === 'warn' ? 'warn' : t.high || t.state === 'high' ? 'high' : 'low';
    this.set('tideHow', how, () => { const e = this.$('#tide'); e.hidden = !on; e.className = how; e.querySelector('span').textContent = { warn: 'Water!', high: 'High water', low: 'Low water' }[how] ?? ''; });
    if (on) this.set('tideK', Math.round(t.due * 60), (k) => { this.$('#tide i').style.setProperty('--k', (how === 'high' ? 60 - k : k) / 60); });
  }
  tideComing() { const e = this.$('#tide'); this.pop(e); }
  hush() { clearTimeout(this.timers.won); this.calmly(); this.$('#won').className = ''; for (const id of ['#say', '#title', '#meet']) this.$(id).classList.remove('show'); }
  goal(t) { if (t !== this.goalText) this.$('#goal').textContent = this.goalText = t; }
  boss(k) { const on = k !== null; if (on !== this.bossOn) { this.bossOn = on; this.show('#boss', on); } if (on) this.fill.boss.style.transform = `scaleX(${k})`; }
  struck() { const e = this.$('#old'); e.classList.remove('struck'); void e.offsetWidth; e.classList.add('struck'); }

  rank(name, n) { const e = this.$('#flow'); e.querySelector('strong').textContent = name; e.className = n < 0 ? '' : `on r${n}`; if (n > 0) this.pop(e); }
  pop(e) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  move(name, sub, colour) { const e = this.$('#move'); e.querySelector('strong').textContent = name; e.querySelector('span').textContent = words(sub) ?? ''; e.style.setProperty('--c', colour ?? '#fff6dc'); this.pop(e); }
  meet(name, text) { this.$('#meet strong').textContent = name; this.$('#meet p').textContent = words(text); this.flash('#meet', 6500); }
  lesson(l, i, n) {
    this.show('#lesson', !!l); this.$('#lesson').classList.remove('done');
    if (!l) return;
    this.$('#step').innerHTML = `Training ${i + 1} of ${n}<i class="dots">${Array.from({ length: n }, (_, k) => `<u class="${k < i ? 'on' : k === i ? 'at' : ''}"></u>`).join('')}</i>`; this.$('#lesson strong').textContent = l.head; this.$('#lesson .combo').innerHTML = l.on === 'move' && mode.on ? '' : keys(l.keys) + (l.times ? `<b class="count">0/${l.times}</b>` : ''); this.$('#lesson p').textContent = mode.on ? l.tap : l.text; this.pop(this.$('#lesson'));
  }
  lessonCount(n, of) { const e = this.$('#lesson .count'); if (e) { e.textContent = `${n}/${of}`; this.pop(e); } }
  lessonDone() { this.$('#lesson').classList.add('done'); this.$('#lesson strong').textContent = 'Well done!'; const e = this.$('#lesson .count'); if (e) e.textContent = e.textContent.replace(/^\d/, e.textContent.slice(-1)); }

  bars(you, old, stage, phase, game) {
    this.stage = stage;
    const st = game.stats, set = (k, v) => this.set(k, Math.round(Math.max(0, v) * 200) / 200, (x) => { this.fill[k].style.transform = `scaleX(${x})`; });
    set('you', you); set('old', old); this.set('faint', old < 0.35 && ['ward', 'walk'].includes(phase), (on) => this.$('#old').classList.toggle('faint', on)); set('flow', game.flow / 100);
    this.set('gates', `${stage}${phase}`, () => this.gates.forEach((g, i) => g.classList.toggle('lit', i < stage || (i === stage && ['open', 'boon', 'won'].includes(phase)))));
    this.slots.forEach((e, i) => { const s = game.slots[i]; this.set('slot' + i, s ? s.f + s.n : '', () => { const had = e.classList.contains('on'); e.classList.toggle('on', !!s); if (s) this.pop(e); else if (had) this.used(e); e.querySelector('.sym').innerHTML = SKILLS[s?.f ?? 'empty']; e.querySelector('.tag').textContent = s ? FLAVOURS[s.f].name + (s.n > 1 ? ` ×${s.n}` : '') : ''; e.style.setProperty('--c', s ? FLAVOURS[s.f].colour : 'transparent'); e.style.setProperty('--d', s ? FLAVOURS[s.f].deep : '#2b1a30'); }); });
    { const w = this.$('#ward'), held = game.guard.t > 0; this.set('ward', held, (on) => { const had = w.className === 'on'; w.className = on ? 'on' : had ? 'off' : ''; this.$('#old').classList.toggle('held', on); if (on) w.style.setProperty('--c', FLAVOURS[game.guard.f]?.colour ?? '#3fa89e'); }); }
    { const g = game.guard, on = g.t > 0, k = on ? g.t / st.shelterFor : 1 - g.wait / st.shelterWait; set('shelter', k); put(this.fill.shelter, 'transform', `scaleY(${(+k).toFixed(3)})`); this.skill('#s-guard', on ? 'busy' : game.canShelter ? 'ready' : 'wait');
      const meal = game.canShelter ? game.meal : null; this.set('share', meal ?? '', (f) => { this.$('#s-guard .tag').textContent = f ? `Share ${FLAVOURS[f].name}` : 'Shelter'; this.$('#s-guard').style.setProperty('--c', f ? FLAVOURS[f].colour : '#3fa89e'); this.$('#s-guard').style.setProperty('--d', f ? FLAVOURS[f].deep : '#155a5c'); this.$('#s-guard').classList.toggle('share', !!f); if (f) this.pop(this.$('#s-guard')); }); }
    this.set('form', `${st.formOpen}${Math.round(st.form)}${game.hero.human}`, () => { this.$('#s-form').style.display = st.formOpen ? '' : 'none'; this.skill('#s-form', game.hero.human ? 'busy' : st.formOpen && st.form >= 100 ? 'ready' : 'wait'); this.fill.form.style.transform = `scaleY(${st.form / 100})`; });
    // The chain so far, and where each button would take it
    this.coach(game, !game.cine && game.downFor <= 0 && (phase === 'train' || (['ward', 'walk'].includes(phase) && game.spirits.some((s) => s.alive))));
    this.set('film', !!game.charge || game.theatre.locked || !!game.cine || game.intro.on || phase === 'grow' || phase === 'boon', (y) => this.$('#hud').classList.toggle('film', y));
    this.set('taken', JSON.stringify(st.taken), () => { const e = this.$('#taken'), l = BOONS.filter((b) => st.taken[b.id]); this.$('#grownhead').hidden = !l.length; e.innerHTML = l.map((b) => `<span style="--c:${LOOKS[b.id].c};--d:${LOOKS[b.id].d}"><i class="mark">${LOOKS[b.id].icon}</i>${b.name}${st.taken[b.id] > 1 ? ` ${st.taken[b.id]}` : ''}</span>`).join(''); });
    const f = game.fight, o = f.options(), live = f.cur || f.idle < 0.42;
    this.set('chips', live ? f.chain.join('') : '', (c) => { this.$('#chips').innerHTML = keys(c); });
    for (const k of ['L', 'H']) this.set('opt' + k, game.counter > 0 && k === 'L' ? 'answer' : o[k] ?? '', (id) => { this.opts[k].text.textContent = id ? MOVES[id].name : ''; this.opts[k].el.classList.toggle('off', !id); this.opts[k].el.classList.toggle('end', !!MOVES[id]?.end || id === 'answer'); });
  }
  // ready: it glows and chimes once. busy: in use now. wait: dim, filling up again
  skill(sel, how) {
    this.set(sel, how, () => {
      const e = this.$(sel), was = e.dataset.how; e.dataset.how = how; e.classList.toggle('on', how !== 'wait'); e.classList.toggle('ready', how === 'ready');
      if (how === 'ready' && was) { this.pop(e); if (was === 'wait') this.sound?.ready(sel === '#s-form'); } else if (how === 'busy') this.used(e);
    });
  }
  used(e) { e.classList.remove('used'); void e.offsetWidth; e.classList.add('used'); }
  // Every combo open from here. Lit: pressed. Pulsing: press this next.
  coach(game, on) {
    const g = on ? this.guide.read(game) : null, learn = game.phase === 'train', show = g && this.guiding && !learn, f = game.fight;
    this.set('guideOn', !!show, (y) => this.$('#hud').classList.toggle('guided', y));
    this.$('#hud').classList.toggle('learn', learn); this.set('hint', on && !learn ? g.next : '', (n) => { for (const k of ['L', 'H']) this.opts[k].el.classList.toggle('hint', n === k); });
    if (show) {
      this.set('guide', g.list.map((r) => r.keys + r.left.length).join() + '|' + g.goal?.keys, () => {
        this.$('#guide').innerHTML = g.list.map((r) => { const n = r.keys.length - r.left.length; return `<div class="way${r === g.goal ? ' goal' : ''}${r.left ? '' : ' won'}"><span>${[...r.keys].map((k, i) => `<i class="mouse ${k} ${i < n ? 'done' : i === n ? 'next' : ''}"></i>`).join('')}</span><strong>${r.name}</strong><u></u></div>`; }).join('');
        this.link = this.$('#guide .goal u');
      });
      if (this.link) this.link.style.transform = `scaleX(${!g.done ? 0 : f.cur ? 1 : Math.max(0, 1 - f.idle / 0.42)})`;
    }
    // A blow on its way: the ring closes on the key as it lands
    const ask = learn ? game.asked : '', t = learn ? (ask && ask !== 'move' ? { key: ask, k: 0 } : null) : on ? threat(game) : null, e = this.$('#react');
    this.set('react', (t?.key ?? '') + (learn ? '+' : ''), (v) => { const k = v.replace('+', ''); e.hidden = !k; if (k) { e.className = learn ? `${k} asked` : k; if (k === 'L' || k === 'H') e.querySelector('b').innerHTML = mouse(k); else e.querySelector('b').textContent = k; e.querySelector('span').textContent = learn ? (mode.on ? `Tap ${NAMES[k]}` : k === 'L' ? 'Click' : k === 'H' ? 'Right click' : `Press ${k}`) : { E: 'Eat it', C: 'Dash away', Q: game.meal ? 'Share it' : 'Shield him', Space: 'Jump' }[k]; } });
    this.touch?.show(learn ? ask : on ? g.next : '', t?.key ?? '', on && !learn && !!this.morsel);
    if (t) e.querySelector('i').style.scale = 1 + Math.max(0, t.k) * 1.6;
  }
  burst(name, combo, colour, T) { const e = this.$('#burst'); e.querySelector('strong').textContent = name; e.querySelector('span').innerHTML = keys(combo); e.style.setProperty('--c', colour); e.style.setProperty('--t', `${T}s`); this.$('#say').classList.remove('show'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  prompt(s) { this.morsel = s; }
  // How much food that was, rising from the slime
  fed(at, n, f, camera) { const v = at.project(camera), e = document.createElement('div'); if (v.z > 1) return; e.className = 'fed'; e.style.cssText = `left:${((v.x + 1) / 2 * innerWidth).toFixed()}px;top:${((1 - v.y) / 2 * innerHeight).toFixed()}px;--c:${f.pale}`; e.textContent = `+${n}`; this.$('#hud').append(e); setTimeout(() => e.remove(), 950); }

  // Things that follow the world: the swallow prompt, and arrows to whatever is out of view
  size() { this.W = innerWidth; this.H = innerHeight; } // asking the page for these in the middle of a frame makes it lay itself out again
  track(camera, game) {
    const W = this.W ?? innerWidth, H = this.H ?? innerHeight, v = this.v, hide = (e, y) => { if (e.hidden !== y) e.hidden = y; }, at = (p, y) => v.set(p.x, p.y + y, p.z).project(camera);
    const s = this.morsel, box = (this.box ??= this.$('#prompt'));
    hide(box, !s);
    if (s) { at(s.position, 1.9 * s.def.size); box.style.translate = `${(v.x + 1) * W / 2}px ${Math.max(150, (1 - v.y) * H / 2)}px`; }
    const f = game.target, foe = (this.foe_ ??= this.$('#foe')), see = f && f.alive && !f.def.boss && !game.cine; this.set('foe', !!see, (y) => { foe.hidden = !y; });
    if (see) { at(f.position, 2.0 * f.def.size); put(foe, 'transform', `translate(${((v.x + 1) * W / 2 - 40).toFixed(1)}px, ${((1 - v.y) * H / 2).toFixed(1)}px)`); put(this.fill.foe, 'transform', `scaleX(${Math.max(0, f.hp / f.max).toFixed(3)})`); hide(this.fill.guard.parentNode, !f.def.poise); put(this.fill.guard, 'transform', `scaleX(${(f.state === 'open' ? 0 : Math.max(0, f.poise / (f.def.poise || 1))).toFixed(3)})`); }
    const cry = (this.cry ??= this.$('#react')); if (!cry.hidden) { at(game.hero.position, 2.1); cry.style.translate = `${(v.x + 1) * W / 2}px ${Math.max(170, (1 - v.y) * H / 2)}px`; }
    let i = 0;
    const point = (p, old) => {
      at(p, 1);
      const behind = v.z > 1;
      if (i >= this.arrows.length || (!behind && Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.96)) return;
      let x = behind ? -v.x : v.x, y = behind ? -Math.abs(v.y) - 0.3 : v.y;
      const k = Math.min(0.9 / Math.max(Math.abs(x), 1e-3), 0.72 / Math.max(Math.abs(y), 1e-3)); x *= k; y *= k;
      const e = this.arrows[i++]; hide(e, false); e.classList.toggle('old', !!old);
      put(e, 'transform', `translate(${((x + 1) * W / 2).toFixed(1)}px, ${((1 - y) * H / 2).toFixed(1)}px) rotate(${Math.atan2(-y * H, x * W).toFixed(2)}rad)`);
    };
    if (game.phase === 'ward' || game.phase === 'walk') point(game.traveller.position, true);
    if (game.phase === 'ward' || game.phase === 'walk') for (const q of game.spirits) if (q.alive) point(q.position);
    while (i < this.arrows.length) hide(this.arrows[i++], true);
  }

  // Cards drop in one after another. When one is taken, it jumps to the middle and the others fall away
  boons(list, pick, grade, taken = {}, head = 'Choose how to grow') {
    if (list) this.$('#boon h2').textContent = head;
    const page = this.$('#boon'); clearTimeout(this.timers.boon);
    if (!list) { if (page.hidden) return; page.classList.add('leaving'); this.timers.boon = setTimeout(() => { page.hidden = true; }, 380); return; }
    page.classList.remove('leaving', 'picking'); page.hidden = false; this.pick = pick; this.picking = false; this.dealt = performance.now() + 750; // clicks left over from the fight must not choose
    const box = this.$('#cards'); box.innerHTML = '';
    list.forEach((b, i) => {
      const l = LOOKS[b.id], c = document.createElement('button'), lv = taken[b.id] ? `<small>Level ${taken[b.id] + 1}</small>` : '';
      c.style.cssText = `--i:${i};--c:${l.c};--d:${l.d}`; c.setAttribute('aria-keyshortcuts', i + 1);
      c.innerHTML = `<div class="charm"><div class="sign mark">${l.icon}</div>${lv}<strong>${b.name}</strong><span>${b.text}</span><em>${i + 1}</em></div>`;
      c.addEventListener('click', () => this.choose(i)); box.append(c);
    });
  }
  get ready() { return performance.now() > (this.dealt ?? 0); }
  choose(i) {
    const c = this.root.querySelectorAll('#cards button')[i]; if (!c || !this.ready || this.picking) return; this.picking = true;
    const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    c.style.setProperty('--tx', `${innerWidth / 2 - x}px`); c.style.setProperty('--ty', `${innerHeight / 2 - y}px`); c.insertAdjacentHTML('afterbegin', '<i class="rays"></i>'); c.classList.add('picked'); this.$('#boon').classList.add('picking');
    const colour = c.style.getPropertyValue('--c'); this.sound?.chosen(); setTimeout(() => this.splash(innerWidth / 2, innerHeight / 2, 26, [colour, '#fffbe6', '#ffe64d'], 3, 1.1), 300);
    setTimeout(() => { this.picking = false; this.pick(i); }, 900);
  }
  // Chips, stars and a ring thrown from a point on the screen
  splash(x, y, n = 10, colours = CHIPS, far = 1, life = 0.85) {
    const e = document.createElement('div'); e.className = 'splash'; e.style.cssText = `left:${x}px;top:${y}px;--far:${far};--life:${life}s;--sink:${Math.round(60 * far * life)}px`;
    e.innerHTML = `<b style="--p:${colours[0]}"></b>` + Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + Math.random() * 0.5, d = (50 + Math.random() * 80) * far; return `<i style="--dx:${(Math.cos(a) * d * 1.25).toFixed()}px;--dy:${(Math.sin(a) * d - 20 * far).toFixed()}px;--r:${Math.round((Math.random() - 0.5) * 1100)}deg;--p:${colours[i % colours.length]}"></i>`; }).join('');
    this.root.append(e); setTimeout(() => e.remove(), life * 1000 + 100);
  }
  // A striped flag is pulled across the whole view; the scene changes behind it
  wipe(fn, wait = 0) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { fn(); return; }
    const e = this.$('#wipe'); setTimeout(() => { e.className = 'in'; }, wait); setTimeout(() => { fn(); e.className = 'out'; }, wait + 430); setTimeout(() => { e.className = ''; }, wait + 960);
  }
  // Every button answers: a squash, a splash and a sound
  press(b) {
    if (b.getAttribute('aria-disabled')) return; // a locked road answers for itself
    b.classList.remove('pressed'); void b.offsetWidth; b.classList.add('pressed');
    if (b.closest('#cards')) return; // the charms have their own
    if (b.closest('.pay')) { this.sound?.press('big'); return; } const r = b.getBoundingClientRect(), big = b.classList.contains('big'); if (big) this.splash(r.left + r.width / 2, r.top + r.height / 2, 14, undefined, 1.3);
    this.sound?.press(b.closest('#start') ? 'start' : big ? 'big' : b.classList.contains('switch') ? (b.getAttribute('aria-pressed') === 'true' ? 'off' : 'on') : 'small');
  }

  /* the ending */
  finale(done) { this.hush(); this.$('#finale h2').innerHTML = letters(done); this.$('#hud').hidden = true; const e = this.$('#finale'); e.className = 'sheet'; e.hidden = false; for (const l of e.querySelectorAll('.lantern')) l.classList.remove('lit'); }
  finaleLamp(i) { this.$('#finale').querySelectorAll('.lantern')[i]?.classList.add('lit'); }
  finaleTitle() { this.$('#finale').classList.add('titled'); }
  // Everything counts up: stars land one by one while the clock runs to its time
  finaleCard({ time, stars, spirits, held, best, glims = 0, taken = {}, of = 5 }) {
    const $ = this.$, e = $('#finale'), clock = (s) => { $('#clock').textContent = `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
    $('#stars').innerHTML = trio(stars); $('#best').hidden = !best; $('#finale .sums').innerHTML = `<span><b>${spirits}</b>eaten</span><span><b>${held} of ${of}</b>perfect gates</span><span class="glims"><b>+${glims}&thinsp;${GLIM}</b>earned</span>`; for (const e of [$('#grew .pill'), $('#finale .whose')]) e.textContent = this.nick ? `${this.nick}'s slime` : 'Your slime'; $('#grew div').innerHTML = chips(taken); clock(0); e.classList.add('carded'); this.sound?.unroll(); unlockNext(this);
    const b = e.querySelector('.ribbon').getBoundingClientRect(), y = b.top + b.height / 2; this.after(150, () => { for (const x of [b.left, b.right]) this.splash(x, y, 26, CHIPS, 3, 1.8); });
    for (let i = 0; i < stars; i++) this.after(760 + i * 360, () => { this.sound?.star(i); const r = $('#stars').querySelectorAll('.star')[i].getBoundingClientRect(); this.splash(r.left + r.width / 2, r.top + r.height / 2, 9, ['#ffe64d', '#fffbe6'], 1.2); });
    for (let i = 1; i <= 24; i++) this.after(900 + i * 50, () => { clock(time * i / 24); if (i % 2) this.sound?.tick(i); }); if (best) this.after(2250, () => { this.sound?.star(3); this.sound?.press('big'); });
  }
  finaleOver() { this.calmly(); this.$('#finale').hidden = true; this.$('#hud').hidden = false; }
  end(head, where, tip, button) { this.hush(); this.$('#end h2').innerHTML = letters(head); this.$('#end .well').textContent = where; this.$('#end p').textContent = words(tip); this.$('#end button').textContent = button; this.show('#end', true); }
}
