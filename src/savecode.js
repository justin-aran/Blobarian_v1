// Save codes: everything you own as one line of letters and digits, to paste into the game somewhere else. Nothing is sent anywhere.
// A code comes from a stranger until proven otherwise: only the keys below, only of the kind they should be, and a bad one changes nothing.
import { Color } from 'three';
import { Belly } from './belly.js';
import { LEVELS, Progress } from './levels.js';
import { GLIM } from './shop.js';
import { board, letters, slime } from './stickers.js';
import { bytes62, crc, letters62, squeeze, unsqueeze } from './squeeze.js';
import { mode } from './touch.js';
import { Purse, item } from './wardrobe.js';

const TAG = 'BLOB1', LONG = 200000, MOST = 110000, EACH = 8000, KEPT = 'backup', OURS = 'blobarian:'; // OURS as in save.js
const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o), num = (n) => n === null || (typeof n === 'number' && Math.abs(n) <= 1e12), json = (t) => { try { return JSON.parse(t); } catch { return undefined; } };
const list = (l, ok) => l === undefined || (Array.isArray(l) && l.length <= 500 && l.every(ok)), bag = (o, ok) => o === undefined || (plain(o) && Object.values(o).every(ok)), text = (t) => typeof t === 'string' && t.length <= 60;
const some = (t) => (json(t) ?? null) !== null; // whatever the newer things keep, it is carried as it is
// What travels, and what it must look like. A new key goes at the END: its place in this list is its letter in the code
const KEYS = Object.entries({
  levels: (t) => { const d = json(t); return plain(d) && list(d.best, num) && list(d.stars, num) && list(d.grown, text) && (d.last === undefined || num(d.last)) && (d.opened === undefined || typeof d.opened === 'boolean'); },
  best: (t) => t.length < 30 && /^[\d.e+-]+$/.test(t) && Number.isFinite(+t),
  belly: (t) => { const d = json(t); return plain(d) && bag(d.food, num) && bag(d.seen, num); },
  wardrobe: (t) => { const d = json(t); return plain(d) && (d.glims === undefined || num(d.glims)) && list(d.owned, text) && bag(d.worn, text); },
  trained: (t) => t === '1',
  nickname: (t) => t === t.trim() && [...t].length <= 12 && !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(t),
  molt: some, book: some, daily: some, endless: some,
});
const fits = (i, v) => v.length <= EACH && !v.includes('\0') && KEYS[i][1](v), same = (a, b) => KEYS.every(([k]) => a[k] === b[k]);

// What is here now. A text the game itself could not read is left behind
export const grab = (store = localStorage) => { const all = {}; KEYS.forEach(([k], i) => { const v = store.getItem(k); if (typeof v === 'string' && fits(i, v)) all[k] = v; }); return all; };
export function write(all) {
  const bytes = squeeze(new TextEncoder().encode(KEYS.map(([k], i) => (k in all ? String.fromCharCode(65 + i) + all[k] + '\0' : '')).join('') + '\0')), sum = crc(bytes), out = new Uint8Array(bytes.length + 4);
  out.set([sum >>> 24, sum >>> 16, sum >>> 8, sum]); out.set(bytes, 4); return TAG + letters62(out);
}
// Gives { all } or { wrong: what to tell the player }
export function read(line) {
  const bad = { wrong: 'That code is not complete.' }; if (typeof line !== 'string' || line.length > LONG) return bad;
  let s = line.replace(/[^0-9A-Za-z]/g, ''); if (!s) return { wrong: 'Paste your code first.' }; // spaces, line breaks and quotes come along from chats and letters
  const at = s.search(/BLOB\d/); if (at < 0) return { wrong: 'That is not a save code.' }; s = s.slice(at); if (!s.startsWith(TAG)) return { wrong: 'That code does not fit this game.' };
  const raw = bytes62(s.slice(TAG.length)); if (!raw || raw.length < 5) return bad; const packed = raw.subarray(4); if (crc(packed) !== ((raw[0] << 24) | (raw[1] << 16) | (raw[2] << 8) | raw[3]) >>> 0) return bad;
  let fresh = true; const bytes = unsqueeze(packed, MOST, (b) => { const end = !b && fresh; fresh = !b; return end; }); if (!bytes) return bad;
  let t; try { t = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); } catch { return bad; }
  const all = {}; for (const f of t.slice(0, -1).split('\0').slice(0, -1)) { const i = f.charCodeAt(0) - 65, v = f.slice(1), k = KEYS[i]?.[0]; if (!k) continue; if (k in all || !fits(i, v)) return bad; all[k] = v; } // a letter we do not know is something newer: left out
  return { all };
}
const put = (store, all) => { for (const [k] of KEYS) if (k in all) store.setItem(k, all[k]); else store.removeItem(k); };

// The page starts afresh after a change. The window's own name lives through that, so it says what happened,
// and brings the progress along where the browser keeps nothing for us (some do not, inside another site's page)
const NOTE = 'blobarian code '; let moved = false;
try { if (window.name.startsWith(NOTE)) { const [now, was, how, ...old] = window.name.slice(NOTE.length).split(' '); window.name = old.join(' '); const a = read(now).all, b = read(was).all; if (a && b && !Object.keys(grab()).length && localStorage.getItem(KEPT) === null) { put(localStorage, a); localStorage.setItem(KEPT, was); } moved = how; } } catch { /* then simply no greeting */ }

const freeze = () => { const s = localStorage; s.setItem = () => {}; s.removeItem = () => {}; }; // nothing still running may write old things over the new
const face = (all) => { // everything on a card is read by the game's own classes, so a card never promises more than the game will show
  const store = { getItem: (k) => all[k] ?? null, setItem() {}, removeItem() {} }, p = new Purse(store), r = new Progress(store), belly = new Belly(store); return { name: all.nickname || 'Your slime', hue: p.worn.body === 'peach' ? null : item('body', p.worn.body).hue, belly: belly.total, molts: belly.skin || 0, glims: p.glims, roads: LEVELS.filter((_, i) => r.done(i)).length };
};
const card = (cls, head) => `<div class="own ${cls}"><h3>${head}</h3><div class="face">${slime('calm')}<strong></strong></div><dl><div><dt>Belly</dt><dd></dd></div><div class="molts"><dt>Molts</dt><dd></dd></div><div><dt>Glims</dt><dd></dd></div><div><dt>Roads</dt><dd></dd></div></dl></div>`;

export class SaveCode {
  constructor(ui) {
    Object.assign(this, { ui, isOpen: false, next: null }); const e = (this.e = document.createElement('div')); e.id = 'code'; e.className = 'sheet centre'; e.hidden = true; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Save code');
    const typing = 'spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off"';
    e.innerHTML = board({ mood: 'happy', head: '', body: `<div class="halves"><section class="take"><h3>Take it with you</h3><textarea class="mine" readonly ${typing} aria-label="Your code"></textarea><button class="do copy">Copy</button></section>
      <section class="bring"><h3>Bring it here</h3><textarea class="theirs" maxlength="${LONG}" ${typing} enterkeyhint="go" placeholder="Your code" aria-label="A code from somewhere else"></textarea><div class="two"><button class="do paste">Paste</button><button class="do load">Load</button></div></section></div>
      <div class="weigh" hidden>${card('here', 'Here now')}<i class="into" aria-hidden="true"></i>${card('there', '')}</div><p class="word" role="status"></p>`, tray: '<button class="alt undo">Undo the last load</button><button class="alt keep">Keep mine</button><button class="big"></button>' });
    ui.$('#wipe').before(e); const $ = (this.$ = (s) => e.querySelector(s)); this.mine = $('.mine'); this.box = $('.theirs');
    // Letters typed or pasted here are not commands: nothing gets past this window while it is open
    for (const k of ['keydown', 'keyup', 'keypress']) addEventListener(k, (ev) => { if (!this.isOpen) return; ev.stopImmediatePropagation(); if (k !== 'keydown' || ev.isComposing) return; if (ev.key === 'Escape') { ev.preventDefault(); this.back(); } else if (ev.key === 'Enter' && ev.target === this.box) { ev.preventDefault(); this.load(); } }, true);
    e.addEventListener('contextmenu', (ev) => ev.stopPropagation()); // the browser's own Copy and Paste
    e.addEventListener('mousedown', (ev) => { if (ev.target.closest('button')) ev.preventDefault(); }); // the box keeps the keyboard until the press is over: nothing moves from under the finger
    let out = false; e.addEventListener('pointerdown', (ev) => { out = ev.target === e && !e.classList.contains('typing'); }); e.addEventListener('click', (ev) => { if (out && ev.target === e) this.close(); }); // a press beside the window closes it, or first puts the keyboard away
    this.box.addEventListener('focus', () => e.classList.toggle('typing', mode.on)); this.box.addEventListener('blur', () => e.classList.remove('typing')); this.box.addEventListener('input', () => this.say(''));
    this.mine.addEventListener('click', () => this.mine.select());
    const v = window.visualViewport; v?.addEventListener('scroll', () => { if (this.isOpen) e.style.top = `${Math.round(v.offsetTop)}px`; });
    const on = (s, fn) => $(s).addEventListener('click', fn); on('.copy', () => this.copy()); on('.paste', () => this.paste()); on('.load', () => this.load()); on('.undo', () => this.undo()); on('.keep', () => this.back()); on('.big', () => (this.next ? this.swap() : this.close()));
    if (!navigator.clipboard?.readText || document.featurePolicy?.allowsFeature?.('clipboard-read') === false) $('.paste').remove();
    addEventListener('storage', (ev) => { if (ev.key === OURS + KEPT && ev.newValue) { freeze(); setTimeout(() => location.reload(), 400); } }); // replaced in another tab: this one must not write its old progress back
    if (moved) { this.open(); this.say(moved === 'undo' ? 'Your old slime is back.' : 'Your slime is here.'); }
  }
  say(t) { this.$('.word').textContent = t; }
  head(t) { this.$('h2').innerHTML = letters(t); }
  open() {
    if (this.isOpen) return; this.isOpen = true; this.mine.value = write(grab()); this.box.value = ''; this.e.style.top = ''; this.e.hidden = false; this.ui.$('#start').inert = true; this.plain(); this.$('.copy').focus({ preventScroll: true });
  }
  close() { if (!this.isOpen) return; this.isOpen = false; this.box.blur(); this.next = null; this.e.hidden = true; this.ui.$('#start').inert = false; this.ui.$('#start .go-code')?.focus({ preventScroll: true }); }
  back() { if (this.next) { this.plain(); this.$('.big').focus({ preventScroll: true }); } else this.close(); }
  // The two halves
  plain() { this.next = null; this.say(''); this.head('Save code'); this.$('.halves').hidden = false; this.$('.weigh').hidden = this.$('.keep').hidden = true; this.$('.undo').hidden = !this.kept(); this.$('.copy').textContent = 'Copy'; this.$('.big').textContent = 'Close'; }
  kept() { const c = localStorage.getItem(KEPT); return c ? read(c).all : null; }
  // Some browsers refuse the clipboard inside another site's page. The old way may still do, and failing that the player copies what is already picked out
  async copy() {
    let ok = false; const m = this.mine, b = this.$('.copy'); try { await navigator.clipboard.writeText(m.value); ok = true; } catch { m.focus({ preventScroll: true }); m.select(); m.setSelectionRange(0, m.value.length); try { ok = document.execCommand('copy'); } catch { /* by hand, then */ } }
    if (!this.isOpen) return; if (!ok) { this.say(mode.on ? 'Hold the code, then tap Copy.' : 'Now press Ctrl+C.'); return; }
    this.say(''); b.textContent = 'Copied'; b.classList.add('yes'); clearTimeout(this.timer); this.timer = setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('yes'); }, 2200); if (m === document.activeElement) { m.setSelectionRange(0, 0); b.focus({ preventScroll: true }); }
  }
  async paste() {
    let t; try { t = await navigator.clipboard.readText(); } catch { if (this.isOpen) { this.say(mode.on ? 'Hold the box, then tap Paste.' : 'Now press Ctrl+V.'); this.box.focus({ preventScroll: true }); } return; }
    if (!this.isOpen || this.next) return; this.box.value = t.slice(0, LONG); this.load(); // it asks before it does anything
  }
  load() {
    const r = read(this.box.value); this.box.blur(); if (r.wrong) { this.say(r.wrong); const b = this.box; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; }
    if (same(r.all, grab())) { this.say('You already have this one.'); return; } this.weigh(r.all, 'load');
  }
  undo() { const all = this.kept(); if (!all) return; if (same(all, grab())) this.say('You already have this one.'); else this.weigh(all, 'undo'); }
  // Side by side, before anything is replaced
  weigh(all, how) {
    this.next = all; this.how = how; const cards = [[this.$('.here'), face(grab())], [this.$('.there'), face(all)]]; this.$('.there h3').textContent = how === 'undo' ? 'Before' : 'From the code';
    for (const [c, f] of cards) {
      c.querySelector('strong').textContent = f.name; [`Lv ${f.belly}`, String(f.molts), f.glims.toLocaleString('en'), `${f.roads} of ${LEVELS.length}`].forEach((t, i) => { c.querySelectorAll('dd')[i].textContent = t; }); c.querySelectorAll('dd')[2].insertAdjacentHTML('beforeend', GLIM); c.querySelector('.molts').hidden = !cards.some((l) => l[1].molts); // a slime that shed its skin starts low again, and is not the smaller for it
      const mix = (a, b, k) => `#${new Color(a).lerp(new Color(b), k).getHexString()}`, h = f.hue ?? ['#c9463f', '#f79a62', '#ffc48a']; c.style.setProperty('--s1', f.hue ? mix(h[1], h[2], 0.4) : h[2]); c.style.setProperty('--s2', h[1]);
    }
    this.head('Replace?'); this.say(how === 'undo' ? '' : 'You can undo this later.'); this.$('.halves').hidden = this.$('.undo').hidden = true; this.$('.weigh').hidden = this.$('.keep').hidden = false; this.$('.big').textContent = 'Replace'; this.$('.keep').focus({ preventScroll: true });
  }
  // What was here becomes the way back, so an undo can itself be undone
  swap() {
    const store = localStorage, was = {}; for (const k of [KEPT, ...KEYS.map((l) => l[0])]) was[k] = store.getItem(k); const old = write(grab()), next = this.next;
    try { store.setItem(KEPT, old); put(store, next); if (!same(next, grab())) throw 0; } catch { for (const k in was) try { if (was[k] === null) store.removeItem(k); else store.setItem(k, was[k]); } catch { /* it still holds the old one */ } this.plain(); this.say('No room to save here. Nothing was changed.'); return; }
    try { window.name = [NOTE + write(next), old, this.how, window.name].join(' '); } catch { /* no greeting, then */ } freeze(); this.e.inert = true; location.reload();
  }
}
