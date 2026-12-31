// Mostly synthesised. The squishes, pops, drops and wooden taps are recordings: see sounds/CREDITS.txt.
import { Music } from './music.js';
import { Haunt } from './haunt.js';
import { Drop, ECHO } from './drop.js';
import { Score } from './scores.js';

const FILES = import.meta.glob('./sounds/*.ogg', { eager: true, query: '?url', import: 'default' });

// The pitch each cry of the slime rests on, in hertz, so it can be sung in tune with the band
const VOICE = 0.3; // a little quieter than the notes your blows play
const CRIES = { hop1: 455, hop2: 470, yay1: 735, yay2: 640, yay3: 500, yum1: 600, yum2: 441, ouch1: 425, ouch2: 430, call1: 530 };

export class Sound {
  constructor() { this.ctx = null; this.muted = localStorage.getItem('muted') === '1'; this.beat = 0; this.next = 0; this.tension = 0; this.haunt = new Haunt(this); this.music = new Music(this); this.score = new Score(this); this.warned = -9; }
  get beatLength() { return 0.27 - 0.08 * Math.min(1, Math.max(0, (this.tension - 0.15) / 0.35)); }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const c = (this.ctx = new C());
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.7;
    const squash = c.createDynamicsCompressor();
    squash.connect(c.destination); this.deep = new Drop(this, this.out, squash);
    // A soft echo gives the plucks some air
    const echo = (this.echo = c.createDelay(1)), back = (this.back = c.createGain()), wet = (this.wet = c.createGain());
    echo.delayTime.value = 0.38; back.gain.value = 0.36; wet.gain.value = 0.3;
    echo.connect(back).connect(echo); echo.connect(wet).connect(this.out);
    const n = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // The band has its own volume, so it can step back while you play
    this.band = c.createGain(); this.bandSend = c.createGain(); this.band.connect(this.out); this.bandSend.connect(this.echo); this.level = 1; this.turn();
    this.next = c.currentTime + 0.3;
    this.music.start(); this.load();
  }
  // Recordings, grouped by name without its number. Each is levelled, and starts where its sound does.
  async load() {
    this.takes = {};
    await Promise.all(Object.entries(FILES).map(async ([path, url]) => {
      try {
        const b = await this.ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()), d = b.getChannelData(0), w = Math.floor(b.sampleRate * 0.005); let loud = 0, from = -1; const e = [];
        for (let i = 0; i + w <= d.length; i += w) { let s = 0; for (let k = 0; k < w; k++) s += d[i + k] ** 2; e.push(Math.sqrt(s / w)); loud = Math.max(loud, e.at(-1)); }
        from = Math.max(0, e.findIndex((v) => v > loud * 0.1) - 1) * w / b.sampleRate;
        (this.takes[path.match(/([a-z]+)\d*\.ogg/)[1]] ??= []).push({ b, from, gain: 0.3 / loud, id: path.match(/(\w+)\.ogg/)[1] });
      } catch (err) { console.warn('Sound not loaded', path, err); } // the synthesised layer still plays
    }));
  }
  // Never the same take twice running, and never at quite the same pitch
  take(name, { volume = 0.4, rate = 1, soft = 3800, at = 0 } = {}) {
    const l = this.takes?.[name]; if (!l) return;
    const c = this.ctx, k = l.length > 1 ? l.filter((q) => q !== l.last) : l, q = (l.last = k[Math.floor(Math.random() * k.length)]), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = q.b; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12); f.type = 'lowpass'; f.frequency.value = soft; g.gain.value = q.gain * volume;
    s.connect(f).connect(g).connect(this.aside ?? this.out); s.start(Math.max(c.currentTime, at), q.from);
  }
  // The slime's own voice. One cry at a time, with a breath between them, unless this one cannot wait. True if it was heard
  voice(name, { volume = 1, rate = 1.18, wait = 0, gap = 0.55, urgent = false } = {}) {
    const l = this.takes?.[name]; if (!l || this.ctx.state !== 'running') return false;
    const c = this.ctx, t = c.currentTime + wait; if (!urgent && t < (this.hushed ?? 0)) return false;
    const k = l.length > 1 ? l.filter((q) => q !== l.last) : l, q = (l.last = k[Math.floor(Math.random() * k.length)]), sung = CRIES[q.id] * rate, r = (rate * this.near(sung)) / sung;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = q.b; s.playbackRate.value = r; f.type = 'lowpass'; f.frequency.value = 5600; g.gain.value = q.gain * VOICE * volume;
    s.connect(f).connect(g).connect(this.out); g.connect(this.echo); s.start(t, q.from);
    if (this.crying && this.crying.end > t) this.crying.g.gain.setTargetAtTime(0, t, 0.02);
    const end = t + (q.b.duration - q.from) / r; this.crying = { g, end }; this.hushed = end + gap; return true;
  }
  // A charm lands on the rope: a soft tap and the next note of the chord
  deal(n) { const t = this.ctx?.currentTime; for (let i = 0; i < n; i++) { const at = t + 0.62 + i * 0.13; this.take('wood', { volume: 0.12, soft: 2200, at }); this.tone(this.key(i, Math.floor(i / 3)), { at, type: 'triangle', length: 0.5, volume: 0.07, echo: true }); } }
  // A brush drawn across paper, then the lantern catches and rings
  won(small) { const t = this.ctx?.currentTime; this.hiss(900, 3000, { length: 0.35, volume: small ? 0.05 : 0.1, q: 0.7 }); if (small) this.steps([this.key(0), this.key(2)], 0.1, { type: 'triangle', length: 0.4, volume: 0.06, echo: true }); else { this.music.flourish(3); this.tone(this.key(0, 1), { at: t + 0.65, length: 1.6, volume: 0.09, echo: true }); } }
  // Buttons: a wooden tap and a pluck or two of the chord. Start is a whole strum
  hover() { if (this.once('hover', 0.06) && this.ctx.state === 'running') this.tone(this.key(2, 1), { length: 0.09, volume: 0.022, attack: 0.008 }); }
  press(kind) {
    if (!this.ctx) return; const t = this.ctx.currentTime, p = this.music.now.chord, on = (n, k, v) => this.music.pluck(n, { t: t + k, volume: v, length: 0.9 });
    this.take('wood', { volume: kind === 'small' ? 0.18 : 0.3, soft: 3000 }); this.take('pop', { volume: 0.16, rate: 0.9 });
    if (kind === 'start') { this.music.strum([p[0] - 12, p[1], p[2], p[0] + 12, p[1] + 12], t + 0.02, 0.3, 0.045); this.music.drum(t, 0.4); this.bell(294); } else if (kind === 'big') { on(p[0], 0, 0.26); on(p[2], 0.07, 0.26); on(p[0] + 12, 0.14, 0.26); }
    else if (kind === 'on') { on(p[1], 0, 0.2); on(p[2], 0.08, 0.24); } else if (kind === 'off') { on(p[2], 0, 0.2); on(p[0], 0.08, 0.2); } else on(p[1], 0, 0.2);
  }
  // A skill can be used again: two soft rising notes, four for the swordsman
  ready(big) { const t = this.ctx?.currentTime; if (t === undefined) return; for (let i = 0; i < (big ? 4 : 2); i++) this.tone(this.key(i + (big ? 0 : 1), 1), { at: t + i * 0.09, type: 'triangle', length: 0.4, volume: 0.05, echo: true }); }
  notch(k) { const n = Math.round(k * 10); if (n === this.notched) return; this.notched = n; if (this.once('notch', 0.04)) this.music.pluck(this.music.now.chord[((n % 3) + 3) % 3] + 12 * Math.floor(n / 10), { volume: 0.1, length: 0.4 }); }
  unroll() { this.hiss(1400, 2600, { length: 0.4, volume: 0.08, q: 0.8 }); const t = this.ctx?.currentTime; for (let i = 0; i < 3; i++) { this.take('wood', { volume: 0.2, soft: 2400, at: t + 0.45 + i * 0.22 }); this.tone(this.key(i, 1), { at: t + 0.45 + i * 0.22, type: 'triangle', length: 0.4, volume: 0.06, echo: true }); } }
  // An upgrade is taken: it is snatched up, stamped, and rings out
  chosen() {
    if (!this.ctx) return; const t = this.ctx.currentTime, p = this.music.now.chord; this.hiss(500, 3200, { length: 0.28, volume: 0.13 }); this.take('wood', { volume: 0.25 });
    this.take('deep', { volume: 0.5, soft: 1800, at: t + 0.3 }); this.take('wood', { volume: 0.4, rate: 0.8, at: t + 0.3 }); this.music.drum(t + 0.3, 0.45);
    [p[0], p[1], p[2], p[0] + 12, p[1] + 12, p[2] + 12, p[0] + 24].forEach((n, i) => this.music.lead(n, t + 0.32 + i * 0.065, 0.24));
  }
  lantern(i) { const f = this.key(i, 1 + Math.floor(i / 3)); this.tone(f, { length: 1.8, volume: 0.13, echo: true }); this.tone(f * 2.76, { length: 0.6, volume: 0.035 }); this.hiss(500, 1500, { length: 0.3, volume: 0.09 }); this.take('drop', { volume: 0.2, rate: 0.9 + i * 0.08 }); }
  // A star lands: a knock and a bright note, higher each time
  star(i) { const t = this.ctx?.currentTime; this.take('wood', { volume: 0.32, rate: 1 + i * 0.1 }); this.take('pop', { volume: 0.2 }); for (const [k, v] of [[0, 0.12], [2, 0.07]]) this.tone(this.key(i + k, 1 + Math.floor((i + k) / 3)), { at: t + k * 0.03, length: 1, volume: v, echo: true }); }
  tick(i) { this.tone(this.key(i % 3, 1), { type: 'triangle', length: 0.06, volume: 0.035 }); }
  triumph() { this.music.fanfare(); this.bell(147); this.hiss(400, 3600, { length: 0.9, volume: 0.14 }); }
  // The drowned road: the bell under the water, the flood, splashes, and rain that never quite stops
  toll(near) { this.bell(near ? 196 : 98); if (!near) this.tone(this.floor, { length: 2.6, volume: 0.16, attack: 0.02, echo: true }); }
  wash(up) { this.hiss(up ? 260 : 900, up ? 1100 : 220, { length: 2.6, volume: up ? 0.24 : 0.15, q: 0.6 }); this.tone(this.floor * (up ? 1 : 2), { to: this.floor * (up ? 2 : 1), length: 2, volume: 0.12, attack: 0.5 }); }
  splash(big) { if (!this.once('splash', 0.09)) return; this.hiss(big ? 1500 : 2300, big ? 300 : 700, { length: big ? 0.5 : 0.24, volume: big ? 0.2 : 0.1, q: 0.7 }); this.take('drop', { volume: big ? 0.3 : 0.16, rate: big ? 0.65 : 0.95 }); }
  fizz() { if (!this.once('fizz', 0.15)) return; this.hiss(5200, 1600, { length: 0.6, volume: 0.1, q: 0.8 }); }
  rain(k) {
    if (!this.ctx || Math.abs(k - (this.damp ?? 0)) < 0.02) return; this.damp = k;
    if (!this.drizzle) { const c = this.ctx, s = c.createBufferSource(), hi = c.createBiquadFilter(), lo = c.createBiquadFilter(); this.drizzle = c.createGain(); this.drizzle.gain.value = 0; s.buffer = this.noise; s.loop = true; hi.type = 'highpass'; hi.frequency.value = 900; lo.type = 'lowpass'; lo.frequency.value = 5200; s.connect(hi).connect(lo).connect(this.drizzle).connect(this.out); s.start(); }
    this.drizzle.gain.setTargetAtTime(k * 0.035, this.ctx.currentTime, 0.8);
  }
  puff() { this.take('pop', { volume: 0.13, rate: 0.6, soft: 1800 }); this.breath(this.key(Math.floor(Math.random() * 3), 1), { length: 0.5, volume: 0.16 }); }
  toggle() {
    this.muted = !this.muted; localStorage.setItem('muted', this.muted ? '1' : '0');
    if (this.ctx) { this.out.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.05); this.deep.mute(this.muted); }
    return this.muted;
  }

  hurry(now) { const { old, t } = this.going; if (t > now) for (const g of old) { g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, 0.03); } } // you struck just before the band changed chord: the old one leaves at once
  // The harmony is about to move, now or at time `at`: what was still ringing dies away, echo and all, so two chords never blur together.
  // all: false when the band moves on by itself. Then only the band and your tune fade, and chimes that are still playing keep going
  turn(at = 0, all = true) {
    const c = this.ctx, t = Math.max(c.currentTime, at), bus = (into) => { const g = c.createGain(); g.connect(into); return g; }, old = [this.tune, this.tuneEcho, this.bandTo, this.bandEcho, ...(all ? [this.mine, this.mineEcho] : [])].filter(Boolean), beat = this.haunt.on ? this.haunt.pace * 2 : this.beatLength * 2, lap = this.haunt.on ? (beat > 0.5 ? beat / 2 : beat) : beat > 0.42 ? (beat * 2) / 3 : beat; // the echo comes back on the beat
    for (const g of old) { g.gain.setValueAtTime(1, t); g.gain.setTargetAtTime(0, t, 0.05); }
    if (old.length) { for (const [p, v] of [[this.back.gain, 0.36], [this.wet.gain, 0.3]]) { p.cancelScheduledValues(c.currentTime); p.setTargetAtTime(0, t, 0.03); p.setTargetAtTime(v, t + lap, 0.01); } this.echo.delayTime.cancelScheduledValues(c.currentTime); this.echo.delayTime.setValueAtTime(lap, t + 0.15); setTimeout(() => old.forEach((g) => g.disconnect()), (t - c.currentTime) * 1000 + 700); }
    this.going = { old, t }; if (all) [this.mine, this.mineEcho] = [bus(this.out), bus(this.echo)];
    [this.tune, this.tuneEcho, this.bandTo, this.bandEcho] = [bus(this.out), bus(this.echo), bus(this.band), bus(this.bandSend)]; this.to = this.mine; this.send = this.mineEcho;
  }
  tone(freq, { type = 'sine', to = freq, at = 0, attack = 0.005, length = 0.3, volume = 0.2, echo = false } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = Math.max(c.currentTime, at || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(this.to); if (echo) g.connect(this.send);
    o.start(t); o.stop(t + length + 0.05);
  }
  hiss(from, to, { at = 0, length = 0.2, volume = 0.2, q = 1.2, type = 'bandpass' } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = Math.max(c.currentTime, at || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + length * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(this.aside ?? this.out); s.start(t, Math.random()); s.stop(t + length + 0.05);
  }

  // Every pitched fight sound is taken from the chord the song is on, or about to land on, so it agrees with the notes your blows play
  key(n, octave = 0) { return 440 * 2 ** (this.music.now.chord[n % 3] / 12 + octave); }
  get floor() { const b = this.music.now.bass; return 440 * 2 ** ((b + (b < -29 ? 12 : 0)) / 12 - 1); } // the chord's root, as low as a drum: 41 to 78 Hz
  near(f) { const s = 12 * Math.log2(f / 440); return f * 2 ** (this.music.now.chord.map((n) => ((((n - s) % 12) + 18) % 12) - 6).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)) / 12); } // the closest note of the chord
  // Struck by five foes at once, a sound still plays once
  once(k, gap = 0.05) { if (!this.ctx) return false; const t = this.ctx.currentTime, was = (this.heard ??= {})[k] ?? -9; if (t - was < gap) return false; this.heard[k] = t; return true; }
  steps(notes, gap, o) { const t = this.ctx?.currentTime; notes.forEach((f, i) => this.tone(f, { ...o, at: t + i * gap })); } // notes one after another, never sliding between them
  breath(f, o) { this.hiss(f, f * 1.001, { q: 40, ...o }); this.tone(f, { at: o.at, attack: (o.length ?? 0.2) * 0.3, length: o.length ?? 0.2, volume: o.volume * 0.05 }); } // air with a pitch to it, like blowing across a bottle
  slash(n) { this.hiss(900 + n * 250, 4200, { length: 0.16, volume: 0.1 }); this.breath(this.key(n, 1), { length: 0.22, volume: 0.34 }); }
  hit(heavy, end) {
    if (!this.once('hit')) return;
    this.take('squish', { volume: heavy ? 0.4 : 0.34 }); this.hiss(2600, 500, { length: 0.06, volume: 0.07 }); this.tone(end ? this.floor * 2 : this.key(0, -1), { to: end ? this.floor : this.key(0, -2), length: 0.12, volume: 0.15, type: 'triangle' });
    if (heavy) { this.take('deep', { volume: 0.2, rate: 1.1, soft: 1600 }); this.take('wood', { volume: 0.1, soft: 2400 }); }
  }
  bloom() { const t = this.ctx?.currentTime; for (let i = 0; i < 6; i++) this.breath(this.key(i, 1 + Math.floor(i / 3)), { at: t + 0.05 + i * 0.05, length: 0.55, volume: 0.42 }); } // a finishing move shimmers in its own chord
  fell() { if (!this.once('fell', 0.09)) return; this.breath(this.key(2, 1), { length: 0.4, volume: 0.25 }); this.steps([this.key(2), this.key(1), this.key(0)], 0.07, { length: 0.22, volume: 0.045, attack: 0.015, echo: true }); this.take('pop', { volume: 0.2, rate: 0.8 }); }
  banish() { this.steps([this.key(0), this.key(1), this.key(2), this.key(0, 1)], 0.07, { length: 0.35, volume: 0.05, attack: 0.015, echo: true }); }
  hurt() { this.tone(this.near(this.floor * 3), { to: this.floor, length: 0.28, volume: 0.36, type: 'triangle', attack: 0.012 }); this.hiss(600, 180, { length: 0.2, volume: 0.22 }); }
  dash() { this.hiss(400, 1900, { length: 0.26, volume: 0.17, q: 0.7 }); this.breath(this.key(2), { length: 0.24, volume: 0.22 }); }
  // A round, wet blob: the pitch sinks as it flattens and swells as it fills out again. up: letting go of the ground instead of meeting it
  blob(volume = 0.2, up = false, at = 0) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = Math.max(c.currentTime, at), o = c.createOscillator(), g = c.createGain(), f = this.near(116) * (0.96 + Math.random() * 0.08), len = up ? 0.17 : 0.21;
    if (up) { o.frequency.setValueAtTime(f * 0.8, t); o.frequency.exponentialRampToValueAtTime(f * 2.7, t + len); } else { o.frequency.setValueAtTime(f * 2.3, t); o.frequency.exponentialRampToValueAtTime(f * 0.78, t + 0.055); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + len); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.012); g.gain.setTargetAtTime(0.0001, t + (up ? 0.07 : 0.09), 0.032); o.connect(g).connect(this.aside ?? this.to); o.start(t); o.stop(t + len + 0.12);
    this.take('bubble', { volume: volume * 0.75, rate: up ? 0.95 : 0.62, soft: 1500, at: t + (up ? 0.02 : 0.045) }); this.take('squish', { volume: volume * 0.5, rate: 0.7, soft: 1100, at: t });
  }
  jump() { this.blob(0.24, true); this.hiss(400, 1100, { length: 0.14, volume: 0.04 }); this.steps([this.key(0), this.key(2)], 0.05, { length: 0.14, volume: 0.035, attack: 0.012 }); }
  slam() { if (!this.once('slam')) return; this.tone(this.floor * 2, { to: this.floor, length: 0.6, volume: 0.42, attack: 0.012 }); this.hiss(420, 90, { length: 0.5, volume: 0.24, type: 'lowpass' }); }
  cast() { this.steps([this.key(0), this.key(1)], 0.12, { length: 0.36, volume: 0.07, type: 'triangle', attack: 0.03, echo: true }); }
  // Something long is sucked in: wet, climbing and wobbling, and ended by the gulp
  slurp(length = 0.5) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, o = c.createOscillator(), w = c.createOscillator(), wg = c.createGain(), g = c.createGain(), lp = c.createBiquadFilter(), f = this.key(0, -2);
    o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.7, t); o.frequency.exponentialRampToValueAtTime(f * 2.4, t + length); w.frequency.setValueAtTime(13, t); w.frequency.linearRampToValueAtTime(27, t + length); wg.gain.value = f * 0.16; w.connect(wg).connect(o.frequency);
    lp.type = 'lowpass'; lp.Q.value = 5; lp.frequency.setValueAtTime(380, t); lp.frequency.exponentialRampToValueAtTime(1500, t + length); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + length * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + length + 0.05);
    o.connect(lp).connect(g).connect(this.to); for (const q of [o, w]) { q.start(t); q.stop(t + length + 0.08); }
    this.take('squish', { volume: 0.2, rate: 0.7, soft: 1800 }); for (let i = 0; i < 3; i++) this.take('bubble', { at: t + length * (0.25 + i * 0.22), volume: 0.12 + i * 0.05, rate: 1 + i * 0.22 });
  }
  gulp() { this.take('bubble', { volume: 0.4 }); this.tone(this.key(0, -1), { to: this.floor * 2, length: 0.16, volume: 0.2, attack: 0.012 }); this.tone(this.key(0, -2), { at: this.ctx?.currentTime + 0.13, to: this.key(0), length: 0.16, volume: 0.15, attack: 0.012 }); }
  shelter() { this.take('bubble', { volume: 0.55, rate: 0.75 }); this.take('drop', { volume: 0.3, at: this.ctx?.currentTime + 0.12 }); this.steps([this.key(0, -1), this.key(2, -1), this.key(0)], 0.09, { length: 0.45, volume: 0.07, attack: 0.03, echo: true }); this.music.eaten(); }
  wobble() { if (!this.once('wobble')) return; this.take('squish', { volume: 0.34, rate: 0.75 }); this.steps([this.key(2, -1), this.key(0, -1)], 0.08, { length: 0.26, volume: 0.1, attack: 0.012 }); }
  bounce(volume = 0.21) { if (this.once('blob', 0.08)) this.blob(volume); }
  // The shelter is gone: it bursts like a bubble and falls in drops
  unshelter() { if (!this.ctx) return; const t = this.ctx.currentTime; this.take('pop', { volume: 0.6, rate: 0.62, soft: 3000 }); this.take('squish', { volume: 0.4, rate: 0.6, soft: 1600 }); this.hiss(2600, 500, { length: 0.3, volume: 0.13, q: 0.7 }); this.steps([this.key(0), this.key(2, -1), this.key(1, -1), this.key(0, -1)], 0.075, { length: 0.34, volume: 0.09, type: 'triangle', attack: 0.01, echo: true }); for (let i = 0; i < 4; i++) this.take('drop', { volume: 0.16, rate: 1.25 - i * 0.12, at: t + 0.16 + i * 0.09 }); this.shook?.(0.3, { times: 2 }); }
  // They are coming: a horn calls twice from beyond the trees, and something with many feet draws near. Nearly four seconds; the foes arrive about two in
  approach() {
    this.shook?.(0.3, { times: 2 }); this.shook?.(0.42, { wait: 1.05, times: 3 }); const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + 0.02, all = (this.warning = c.createGain()), keep = [this.to, this.send, this.aside], far = c.createGain(); this.warned = t; all.gain.value = 1.25; all.connect(this.out); far.gain.value = 0.9; all.connect(far).connect(this.echo);
    const horn = (at, len, v, notes) => { const lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.Q.value = 1.2; lp.frequency.setValueAtTime(260, at); lp.frequency.exponentialRampToValueAtTime(1500, at + len * 0.45); lp.frequency.exponentialRampToValueAtTime(320, at + len); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + 0.13); g.gain.setValueAtTime(v, at + len * 0.62); g.gain.exponentialRampToValueAtTime(0.0001, at + len); lp.connect(g).connect(all);
      for (const [f, k] of notes) for (const d of [0.996, 1.005]) { const o = c.createOscillator(), q = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * d * 0.94, at); o.frequency.exponentialRampToValueAtTime(f * d, at + 0.16); q.gain.value = k; o.connect(q).connect(lp); o.start(at); o.stop(at + len + 0.05); } };
    const f = this.near(110), up = this.near(f * 1.5); horn(t, 0.95, 0.2, [[f, 0.6], [f * 2, 0.3]]); horn(t + 1.05, 2, 0.25, [[up, 0.6], [f, 0.4], [up * 2, 0.16], [up * 1.055, 0.1]]);
    this.to = this.aside = all; this.send = far; for (const [at, v] of [[0, 0.5], [0.17, 0.3], [0.86, 0.5], [1.03, 0.34], [1.6, 0.46], [1.76, 0.34], [2.16, 0.44], [2.31, 0.36], [2.62, 0.4], [2.75, 0.36], [2.98, 0.34], [3.1, 0.3], [3.3, 0.22]]) { this.tone(92, { at: t + at, to: 40, length: 0.3, volume: v }); this.take('wood', { at: t + at + 0.02, volume: v * 0.3, rate: 0.55, soft: 1500 }); }
    this.hiss(220, 1700, { at: t, length: 3.7, volume: 0.13, q: 0.6 }); for (let i = 0; i < 9; i++) this.take('wood', { at: t + 1.5 + i * 0.17 + Math.random() * 0.05, volume: 0.07 + i * 0.012, rate: 1.7 + Math.random() * 0.4, soft: 4200 }); [this.to, this.send, this.aside] = keep;
  }
  calmDown() { if (!this.warning) return; this.warning.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12); this.warning = null; }
  // Before an old spirit shows itself, for T seconds: a hum that is not quite in tune, breath and whispers from every side, a music box running down, a heart, and then everything drawn in
  dread(T) {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + 0.02, f = this.floor, end = t + T, put = (pan) => { const p = c.createStereoPanner(); p.pan.value = pan; p.connect(this.to); return p; };
    for (const [k, v] of [[1, 0.2], [2, 0.07], [2.12, 0.06], [3.02, 0.035], [4.24, 0.02]]) this.tone(f * k, { at: t, length: T + 0.4, attack: T * 0.7, volume: v, type: k > 1 ? 'triangle' : 'sine' });
    for (let i = 0; i < 7; i++) { const at = t + 0.25 + (i / 7) * (T - 0.7), len = 0.5 + Math.random() * 0.25, s = c.createBufferSource(), a = c.createBiquadFilter(), g = c.createGain(), p = put(i % 2 ? 0.8 : -0.8); s.buffer = this.noise; s.loop = true; a.type = 'bandpass'; a.Q.value = 7; [900, 2100, 1300, 2700, 1100].forEach((q, k) => a.frequency.linearRampToValueAtTime(q * (0.85 + Math.random() * 0.4), at + (k / 4) * len)); g.gain.setValueAtTime(0, at); for (let k = 1; k < 7; k++) g.gain.linearRampToValueAtTime(k % 2 ? 0.34 : 0.05, at + (k / 7) * len); g.gain.linearRampToValueAtTime(0, at + len); s.connect(a).connect(g).connect(p); g.connect(this.send); s.start(at, Math.random()); s.stop(at + len + 0.05); } // words, almost
    const [a, b] = this.music.now.chord; [b + 12, a + 13, a + 12, b, a + 1].forEach((n, i) => { const at = t + 0.35 + i * (T - 0.9) / 5 * (1 + i * 0.05), q = 440 * 2 ** (n / 12) * (1 - i * 0.006); this.tone(q, { at, length: 0.9, volume: 0.075, echo: true }); this.tone(q * 2.76, { at, length: 0.3, volume: 0.018 }); });
    for (let at = t + 0.15, gap = 0.86; at < end - 0.35; at += gap, gap *= 0.86) for (const [w, v] of [[0, 0.5], [0.16, 0.32]]) this.tone(74, { at: at + w, to: 38, length: 0.24, volume: v });
    const s = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; lp.type = 'lowpass'; lp.frequency.setValueAtTime(200, end - 1.2); lp.frequency.exponentialRampToValueAtTime(5200, end); g.gain.setValueAtTime(0.0001, end - 1.2); g.gain.exponentialRampToValueAtTime(0.26, end - 0.02); g.gain.linearRampToValueAtTime(0, end); s.connect(lp).connect(g).connect(this.to); s.start(end - 1.2); s.stop(end + 0.02); // breathed in, backwards
  }
  // Voices under the name, dying away
  choir(length = 2.2) { const f = this.floor * 2; for (const [k, v] of [[1, 0.1], [1.5, 0.07], [2.12, 0.035], [3, 0.03]]) for (const d of [0.994, 1.007]) this.tone(f * k * d, { length, attack: 0.25, volume: v, type: 'triangle', echo: true }); }
  // A finishing move without a scene still lands with weight: a thud, a ring of air, and a short answer from the hills
  smack() { if (!this.once('smack', 0.2)) return; const t = this.ctx.currentTime; for (const [w, k] of [[0, 1], [0.24, 0.4], [0.48, 0.17]]) { this.tone(130, { at: t + w, to: this.floor, length: 0.42, volume: 0.5 * k, attack: 0.004 }); this.tone(260, { at: t + w, to: this.floor * 2, length: 0.16, volume: 0.2 * k, type: 'triangle' }); this.hiss(1800, 200, { at: t + w, length: 0.26, volume: 0.24 * k, q: 0.6 }); } this.music.play(this.music.ride, { t, volume: 0.12, rate: 0.75 }); this.shook?.(0.36, { times: 3, gap: 0.24, fall: 0.5 }); }
  glint(gold) { if (gold) { this.tone(this.key(0, 2), { length: 0.3, volume: 0.09, type: 'triangle', echo: true }); this.tone(this.key(2, 2), { length: 0.2, volume: 0.05 }); } else { const f = this.key(0, -1); this.tone(f, { length: 0.4, volume: 0.13, type: 'sawtooth' }); this.tone(f * 1.03, { length: 0.4, volume: 0.09, type: 'sawtooth' }); } } // red growls: the same note, beating against itself
  clang() { this.take('wood', { volume: 0.5 }); for (const f of [this.key(0, 1), this.key(2, 1)]) this.tone(f, { length: 0.16, volume: 0.025, type: 'triangle' }); }
  thump(big) { if (!this.once('thump')) return; this.take('deep', { volume: big ? 0.33 : 0.24, rate: big ? 0.8 : 1, soft: 1600 }); this.tone(big ? this.floor * 2 : this.near(this.floor * 3), { to: this.floor, length: big ? 0.45 : 0.22, volume: big ? 0.28 : 0.18, attack: 0.008 }); this.hiss(1200, 200, { length: 0.16, volume: 0.1 }); }
  bite() { this.take('pop', { volume: 0.6 }); this.take('bubble', { volume: 0.3, at: this.ctx?.currentTime + 0.09 }); this.steps([this.key(0, -1), this.key(0)], 0.05, { length: 0.12, volume: 0.1, attack: 0.01 }); this.music.eaten(); }
  // A finishing blow: the world falls silent for `secs`, then a blade snaps and the bass drops (drop.js)
  hush(secs = 0.3) { if (this.ctx?.state === 'running') this.deep.hush(secs); }
  drop(size = 0.7, wait = 0, still = false) { if (!still) this.shook?.(0.6 + size * 0.4, { wait, times: 4, gap: ECHO }); if (this.ctx?.state === 'running') this.deep.blow(size, wait); }
  get dropped() { return !!this.ctx && this.ctx.currentTime - (this.deep?.at ?? -9) < 0.35; }
  crack() { this.hiss(3200, 600, { length: 0.22, volume: 0.24 }); this.take('wood', { volume: 0.4, rate: 0.8 }); this.tone(this.key(0), { to: this.key(0, -2), length: 0.24, volume: 0.16, type: 'triangle' }); }
  blast() { if (!this.once('blast')) return; this.hiss(900, 80, { length: 0.7, volume: 0.3, type: 'lowpass' }); this.tone(this.floor * 2, { to: this.floor, length: 0.6, volume: 0.36, attack: 0.015 }); }
  draw() { this.hiss(1800, 4600, { length: 0.5, volume: 0.1 }); this.steps([this.key(0, 1), this.key(1, 1), this.key(2, 1), this.key(0, 2)], 0.09, { length: 0.7, volume: 0.05, type: 'triangle', attack: 0.015, echo: true }); }
  rank(n) { this.music.flourish(n); }
  parry() { this.tone(this.key(1, 2), { length: 0.5, volume: 0.11, type: 'triangle', echo: true }); this.tone(this.key(2, 2), { length: 0.4, volume: 0.05 }); }
  rise() { this.tone(this.floor * 2, { length: 1.1, volume: 0.09, type: 'sawtooth', attack: 0.5 }); this.tone(this.floor * 2.04, { length: 1.1, volume: 0.05, type: 'sawtooth', attack: 0.5 }); }
  bell(f = 196) { this.shook?.(f < 150 ? 0.42 : 0.26, { times: 3 }); f = this.near(f); for (const [k, v, l] of [[1, 0.24, 4], [2.01, 0.12, 3], [2.76, 0.09, 2.2], [5.4, 0.035, 1.1]]) this.tone(f * k, { length: l, volume: v, echo: true }); }
  pick() { this.music.settle(); this.steps([this.key(0), this.key(1), this.key(2)], 0.07, { type: 'triangle', length: 0.6, volume: 0.11, echo: true }); }

  // Jazz: piano and vibraphone on a quiet road, a walking bass and ride cymbal when there is danger. Every second step comes late, so it swings.
  // In a fight the band drops to under half, to a quarter while your blows are playing the tune, and almost to nothing just before a finishing move lands
  duck(goal) { if (goal === this.level) return; const down = goal < this.level, t = this.ctx.currentTime; this.level = goal; for (const g of [this.band, this.bandSend]) g.gain.setTargetAtTime(goal, t, down ? 0.07 : 0.6); }
  update(dt, tension, fighting = false, boss = null) { // boss: { left, name } while an old spirit is about
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.tension += (tension - this.tension) * Math.min(1, dt * 1.5);
    this.haunt.set(boss ? boss.left : null, boss?.name); this.haunt.lurk(dt); const c = this.ctx, dark = this.haunt.on;
    this.duck(this.score.on ? 0.03 : c.currentTime < this.quietTill ? 0.12 : c.currentTime - this.warned < 3.4 ? (dark ? 0.55 : 0.3) : !fighting ? 1 : this.music.ahead ? (dark ? 0.4 : 0.15) : c.currentTime - this.music.last < 1.5 ? (dark ? 0.6 : 0.25) : dark ? 0.95 : 0.45);
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.12) {
      const i = this.beat++ % 16; this.to = this.bandTo; this.send = this.bandEcho; this.music.beat(i, this.next, this.tension); this.to = this.mine; this.send = this.mineEcho;
      this.next += dark ? this.haunt.pace : (this.beatLength * (i % 2 ? 2 : 4)) / 3;
    }
  }
}
