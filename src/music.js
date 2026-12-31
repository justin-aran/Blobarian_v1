import { DARK } from './haunt.js';
// Fighting is playing. Each blow is the next note of a phrase, and a finishing move lands on the
// next chord of the song. The bass and drums underneath follow, so a run of combos becomes a tune.
const { min, max, PI } = Math, clamp = (n, lo, hi) => min(hi, max(lo, n));

// Semitones from A (440). Eight jazz chords that fall round to each other. chord: plain notes for flourishes, voice: how the piano
// plays it on a quiet road, shell: the same with nothing a half step from your tune, bass: its root, scale: the notes your blows may
// step through, strong: those they may rest on. home: a chord that sounds finished, so finishing moves only ever land on one of these.
const SONG = [
  { bass: -36, chord: [0, 3, 7], voice: [-9, -5, -2, 2], shell: [-9, -5, -2], scale: [0, 3, 5, 7, 10], strong: [0, 3, 7, 10], home: true }, // Am9
  { bass: -31, chord: [5, 9, 12], voice: [-9, -5, -3, 2], shell: [-9, -3], scale: [0, 2, 5, 7, 9], strong: [5, 9, 0] }, // D13
  { bass: -31, chord: [5, 8, 12], voice: [-4, 0, 3, 7], shell: [-4, 0, 3], scale: [0, 3, 5, 8, 10], strong: [5, 8, 0, 3], home: true }, // Dm9
  { bass: -26, chord: [-2, 2, 5], voice: [-4, 0, 2, 7], shell: [-4, 2], scale: [0, 2, 5, 7, 10], strong: [10, 2, 5] }, // G13
  { bass: -33, chord: [3, 7, 10], voice: [-5, -2, 2, 5], shell: [-5, -2], scale: [0, 3, 5, 7, 10], strong: [3, 7, 10], home: true }, // Cmaj9
  { bass: -28, chord: [-4, 0, 3], voice: [-9, -5, -2, 0], shell: [-9, -4, 0], scale: [0, 3, 5, 8, 10], strong: [8, 0, 3], home: true }, // Fmaj9
  { bass: -34, chord: [2, 5, 8], voice: [-7, -4, 0, 2], shell: [-7, -4, 0], scale: [0, 2, 5, 8], strong: [2, 5, 8, 0] }, // Bm7b5
  { bass: -29, chord: [-5, -1, 2], voice: [-7, -4, -1, 2], shell: [-7, -1, 2], scale: [2, 5, 7, 11], strong: [7, 11, 2, 5] }, // E7b9, which pulls back home
];
const PHRASES = [[0, 1, 2, 1], [0, -1, 1, 0], [0, 1, -1, 1]]; // steps along the scale: one that asks, one that answers, one that turns. The first and last blow of each rest on the chord
const near = (list, n) => list.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)), rub = (n, notes) => notes.some((q) => [1, 13, 25].includes(Math.abs(n - q)));

export class Music {
  constructor(sound) { this.s = sound; this.at = 0; this.step = 0; this.last = -9; this.due = -9; this.bars = 0; this.log = null; this.note = 7; this.turns = 0; this.hold = -9; }
  get song() { return this.s.haunt.on ? DARK : SONG; } // an old spirit brings its own
  get here() { return this.song[this.at % this.song.length]; }
  // A finishing move is on its way: from here until it lands, everything plays in the chord it will land on
  get ahead() { return !!this.s.ctx && this.s.ctx.currentTime < this.due; }
  get now() { return this.ahead ? this.song[this.home] : this.here; }
  get home() { const n = this.song.length; for (let k = 1; k <= n; k++) if (this.song[(this.at + k) % n].home) return (this.at + k) % n; return 0; } // where the next finishing move lands
  finishing(T) { if (!this.strings) return; if (!this.ahead) this.s.turn(); this.due = max(this.due, this.s.ctx.currentTime + (T ?? 1.2)); if (T === undefined && !this.s.score.on) { this.release(); this.lean(); } } // T is left out for a blow already on its way
  homeward(T) { if (!this.strings) return; this.due = -9; this.at = this.song.length - 1; this.finishing(T); } // the swordsman's scene always lands on the first chord
  settle() { if (this.ahead) this.land(); }

  // Plucked strings, worked out once: a burst of noise going round a loop that softens it a little each time
  start() {
    const c = this.s.ctx, sr = c.sampleRate;
    this.strings = [110, 220, 440, 880].map((f) => {
      const N = Math.round(sr / f), len = Math.floor(sr * (f < 200 ? 2.6 : 2)), b = c.createBuffer(1, len, sr), d = b.getChannelData(0), loop = new Float32Array(N), keep = f < 200 ? 0.997 : 0.9955;
      let soft = 0; for (let i = 0; i < N; i++) { soft += (Math.random() * 2 - 1 - soft) * 0.55; loop[i] = soft; }
      const pick = Math.floor(N * 0.18), src = loop.slice(); for (let i = 0; i < N; i++) loop[i] = src[i] - src[(i + N - pick) % N] * 0.8;
      let top = 0;
      for (let i = 0; i < len; i++) { const j = i % N, v = loop[j]; d[i] = v; loop[j] = (v + loop[(j + 1) % N]) * 0.5 * keep; top = max(top, Math.abs(v)); }
      for (let i = 0; i < len; i++) d[i] *= (0.9 / top) * min(1, i / 40) * min(1, (len - i) / 4000);
      return { b, f: sr / (N - 0.5) }; // the softening shortens the loop by half a sample
    });
    this.instruments();
  }
  // The rest of the band, also worked out once: electric piano, vibraphone and ride cymbal
  instruments() {
    const c = this.s.ctx, sr = c.sampleRate, W = 2 * PI, make = (secs, fn) => { const n = Math.floor(sr * secs), b = c.createBuffer(1, n, sr), d = b.getChannelData(0); let top = 0; for (let i = 0; i < n; i++) { d[i] = fn(i / sr); top = max(top, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] *= (0.9 / top) * min(1, i / 60) * min(1, (n - i) / 3000); return b; };
    const at = (list, fn) => list.map((f) => ({ f, b: make(2.4, (t) => fn(f, t)) }));
    this.piano = at([220, 440], (f, t) => Math.sin(W * f * t + 1.3 * Math.exp(-5 * t) * Math.sin(W * f * t)) * Math.exp(-1.5 * t) + 0.1 * Math.sin(W * f * 7 * t) * Math.exp(-16 * t));
    this.vibes = at([440, 880], (f, t) => (Math.sin(W * f * t) + 0.22 * Math.sin(W * f * 4 * t) * Math.exp(-7 * t)) * Math.exp(-1.9 * t) * (1 - 0.18 * (0.5 - 0.5 * Math.cos(W * 5 * t))));
    let was = 0; const fizz = () => { const v = Math.random() * 2 - 1, o = v - was; was = v; return o; };
    this.ride = make(0.7, (t) => [3140, 4270, 5510, 6790, 8030].reduce((a, f, i) => a + Math.sin(W * f * t + i), 0) * 0.12 * Math.exp(-6 * t) + fizz() * 0.5 * Math.exp(-26 * t));
  }
  play(b, { t = 0, volume = 0.1, rate = 1, length = 0, echo = false, bright = 0 } = {}) {
    const c = this.s.ctx, at = max(c.currentTime, t), n = c.createBufferSource(), g = c.createGain(); n.buffer = b; n.playbackRate.value = rate; g.gain.setValueAtTime(volume, at);
    if (length) { g.gain.setTargetAtTime(0.0001, at + length, 0.07); }
    let o = n; if (bright) { o = c.createBiquadFilter(); o.type = 'lowpass'; o.frequency.value = bright; n.connect(o); }
    o.connect(g).connect(this.s.to); if (echo) g.connect(this.s.send); n.start(at); if (length) n.stop(at + length + 0.5); return g;
  }
  voice(set, semi, o) { const f = 440 * 2 ** (semi / 12), v = set.reduce((a, b) => (Math.abs(Math.log2(f / b.f)) < Math.abs(Math.log2(f / a.f)) ? b : a)); return this.play(v.b, { ...o, rate: f / v.f }); }
  comp(t, volume, length = 0, notes = this.here.voice) { this.chordal(notes, t, volume, length); }
  chordal(notes, t, volume, length = 0) { notes.forEach((n, i) => this.voice(this.piano, n, { t: t + i * 0.006, volume: volume * 0.5, length, bright: 3200 })); }
  // A blow's note: guitar and vibraphone together
  lead(n, t, volume, bright = 5200) { this.pluck(n, { t, volume: volume * 0.75, bright }); this.voice(this.vibes, n, { t, volume: volume * 0.5, echo: true }); }
  low(n, t, volume, length = 0.5) { this.pluck(n, { t, volume, length, echo: false, bright: 750 }); this.s.tone(440 * 2 ** (n / 12), { at: t, length, volume: volume * 0.45 }); }
  pluck(semi, { t = 0, volume = 0.3, length = 1.4, echo = true, bright = 5200 } = {}) {
    const c = this.s.ctx; if (!c || !this.strings) return;
    const f = 440 * 2 ** (semi / 12), at = max(c.currentTime, t), v = this.strings.reduce((a, b) => (Math.abs(Math.log2(f / b.f)) < Math.abs(Math.log2(f / a.f)) ? b : a));
    const n = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter();
    n.buffer = v.b; n.playbackRate.value = f / v.f; lp.type = 'lowpass'; lp.frequency.value = bright;
    g.gain.setValueAtTime(volume, at); g.gain.setTargetAtTime(0.0001, at + length * 0.45, length * 0.2);
    n.connect(lp).connect(g).connect(this.s.to); if (echo) g.connect(this.s.send);
    n.start(at); n.stop(at + length + 0.4);
    this.log?.push({ t: at, semi, volume, chord: this.at });
  }
  bell(semi, t, volume) { const f = 440 * 2 ** (semi / 12); if (f > 3000) return; this.s.tone(f, { at: t, length: 0.9, volume, echo: true }); this.s.tone(f * 3, { at: t, length: 0.25, volume: volume * 0.3 }); }
  strum(notes, t, volume, gap = 0.018) { notes.forEach((n, i) => this.pluck(n, { t: t + i * gap, volume, length: 2.2 })); }
  drum(t, volume) { this.s.tone(105, { at: t, to: this.s.floor, length: 0.4, volume }); } // it comes to rest on the chord

  // Blows sound at once, or up to 45 ms late if that puts them on the beat
  get grid() { return this.s.haunt.on ? this.s.haunt.pace : (this.s.beatLength * 2) / 3; }
  onBeat() { const now = this.s.ctx.currentTime, half = this.grid; let w = (this.s.next - now) % half; if (w < 0) w += half; return w < 0.045 ? now + w : now; }
  // The band moves on by itself at time t, and what rang in the old chord fades there. A finishing move lands where the song can rest
  advance(t) { this.at = (this.at + 1) % this.song.length; this.bars = 1; this.due = -9; const s = this.s; s.turn(t, false); s.to = s.bandTo; s.send = s.bandEcho; }
  land() { this.at = this.home; this.bars = 0; this.due = -9; }

  // The next note of your tune: it starts near the last one, steps along the scale, and comes to rest on the chord. A miss (keep: false) hears it without using it up
  melody(H, air, keep) {
    const k = this.step % 4, bed = H.shell ?? H.voice, [lo, hi] = air ? [9, 21] : [2, 15], all = Array.from({ length: 27 }, (_, i) => i - 1).filter((n) => H.scale.includes((n + 12) % 12)), rest = all.filter((n) => H.strong.includes((n + 12) % 12) && n >= lo && n <= hi && !rub(n, bed));
    const from = k && this.root !== undefined ? this.root : near(rest.filter((n) => n !== this.note), clamp(this.note, lo, hi)), p = PHRASES[(this.turns + (k ? 0 : 1)) % PHRASES.length], i = all.indexOf(near(all, from)) + p[k];
    let n = all[clamp(i, 0, all.length - 1)]; if (k === 0) n = from; else if (k === 3) n = near(rest.filter((q) => q !== this.note && (q - this.song[this.home].chord[0]) % 12), n); // leaves the note a finishing move will land on for that move
    else if (n < lo - 3 || n > hi + 3) n = near(rest, n);
    if (Math.abs(n - this.note) > 7 && k) n = near(rest, this.note);
    if (keep) { if (!k) { this.turns++; this.root = n; } this.note = n; this.step++; } return n;
  }
  // The two notes that lean on the chord to come: a half step under its root, and the seventh that falls to its third
  lean() {
    const [a, b] = this.now.chord, top = near([a, a + 12, a + 24], this.note), third = near([b - 12, b, b + 12], top - 5), sev = third + ((b - a + 12) % 12 === 4 ? 1 : 2);
    this.goal = [top, third]; const s = this.s, t = s.ctx.currentTime, to = s.to; s.to = s.tune; this.held = [top - 1, sev].map((n) => this.voice(this.vibes, n, { t, volume: 0.1, length: 0.5 })); s.to = to;
  }
  release() { const t = this.s.ctx?.currentTime; this.held?.forEach((g) => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.015); }); this.held = null; }
  // The finishing move was broken off before it landed: the song stays where it was
  callOff() { if (this.ahead) this.due = -9; this.release(); this.goal = null; }

  // One blow of a move. A miss is played quietly.
  strike(m, i, landed, human) {
    if (!this.s.ctx || !this.strings) return;
    const s = this.s, now = s.ctx.currentTime, v = landed ? 1 : 0.3;
    if (now - this.last > 1.3) this.step = 0;
    this.last = now;
    const t = this.onBeat(); if (landed) this.lag(now); s.hurry(now);
    if (m.end && i === 0) { if (!this.ahead) s.turn(); this.land(); this.release(); }
    const { to, send } = s; s.to = s.tune; s.send = s.tuneEcho; try { this.blow(m, i, t, v, human); } finally { s.to = to; s.send = send; } this.clean = false;
  }
  blow(m, i, t, v, human) {
    const s = this.s, H = this.clean ? SONG[0] : this.here, [a, b, c] = H.chord;
    if (m.end) {
      const full = [a - 12, b, c, a + 12], now = s.ctx.currentTime, bass = s.dropped || now - (s.heard?.smack ?? -9) < 0.1; // something deeper is already falling
      if (s.dropped) v *= 0.7;
      this.step = 0;
      if (i > 0) { this.strum([b + 12, c + 12, a + 24], t, 0.2 * v); return; } // Full Moon's second turn answers an octave up
      if (m.id === 'needle') [a, b, c, a + 12, b + 12].forEach((n, k) => this.pluck(n + 12, { t: t + k * 0.045, volume: (0.16 + k * 0.03) * v })); // a run
      if (m.id === 'star') [a + 24, c + 12, b + 12, a + 12].forEach((n, k) => this.pluck(n, { t: t + k * 0.04, volume: 0.2 * v })); // tumbling down
      this.strum(full, t, 0.22 * v, m.id === 'quake' ? 0.05 : 0.018); this.chordal(H.shell ?? H.land, t, 0.3 * v); this.play(this.ride, { t, volume: 0.09 * v, rate: 0.8 });
      const [top, third] = this.goal ?? [near([a, a + 12], this.note), near([b, b - 12], this.note - 4)]; this.goal = null; this.note = top; for (const [n, k] of [[top, 0.2], [third, 0.14]]) this.voice(this.vibes, n, { t, volume: k * v, echo: true }); // where the two leaning notes were going
      if (!bass) { this.pluck(a - 24, { t, volume: 0.5 * v, length: 2.4 }); this.drum(t, 0.5 * v); }
      if (human) full.forEach((n) => this.bell(n + 12, t, 0.03 * v));
      return;
    }
    const k = this.step, q = v * ((s.crying?.end ?? 0) > t ? 0.7 : 1); // your tune makes a little room for the slime's own voice
    if (m.launch) { [a, b, c, a + 12].forEach((n, j) => this.pluck(n + (j ? 12 : 0), { t: t + j * 0.05, volume: 0.24 * q })); if (v === 1) { this.step += 4 - (this.step % 4); this.note = near([a + 12, a + 24], 15); this.root = undefined; } return; } // sweeps upward with them
    const note = this.melody(H, m.air, v === 1);
    if (m.breaks && !m.behind) { this.strum([a - 12, near([b - 12, b], 0)], t, 0.32 * q); this.drum(t, 0.35 * v); }
    else if (m.behind) this.strum([note, note + 12], t, 0.3 * q);
    else this.lead(note, t, (0.32 + min(k, 5) * 0.018) * q, 3400 + min(k, 4) * 450); // soft at first, brighter as a combo grows
    if (this.clean) this.strum([a - 12, b, c], t, 0.16 * v); // an old spirit is beaten: for once, a plain chord
    if (human) this.bell(note + 12, t, 0.05 * v);
  }
  // The band leans towards you: each blow moves its beat by a hair, never enough to notice
  lag(now) { const s = this.s, g = this.grid; let e = (((now - s.next) % g) + g) % g; if (e > g / 2) e -= g; s.next += clamp(e * 0.2, -0.012, 0.012); }
  // You stopped in the middle of a phrase: the band ends it for you, softly
  tidy(t) { if (!this.step || t - this.last < 1) return; const [a, b] = this.here.chord, n = near([a, b, a + 12, b + 12].filter((q) => !rub(q, this.here.voice)), this.note); this.step = 0; this.note = n; this.voice(this.vibes, n, { t, volume: 0.12, echo: true }); }
  // The swordsman's crossing: a climb, one note to a cut, and everything at the end
  cut(n) { if (!this.strings) return; const { chord } = this.now; this.pluck(chord[n % 3] + 12 * Math.floor(n / 3), { volume: 0.34 }); }
  burst() { if (!this.strings) return; this.s.turn(); this.at = 0; this.bars = 0; this.due = -9; const t = this.s.ctx.currentTime, [a, b, c] = this.here.chord; this.strum([...(this.s.dropped ? [] : [a - 24]), a - 12, c - 12, a, b, c, a + 12, b + 12], t, 0.28, 0.022); if (!this.s.dropped) this.drum(t, 0.6); }
  // The journey is over: a bright chord, a climbing tune over it, and one last wide strum
  fanfare() {
    if (!this.strings) return; this.s.haunt.set(null); this.s.turn(); this.at = 4; this.bars = 0; this.due = -9; const t = this.s.ctx.currentTime, b = 0.17; this.hold = t + 16 * b;
    this.strum([-21, -9, -5, -2, 3, 7, 10, 15], t, 0.28, 0.02); this.drum(t, 0.6); this.comp(t, 0.3); this.play(this.ride, { t, volume: 0.12, rate: 0.8 });
    [[2, 7], [3, 10], [4, 15], [6, 14], [7, 15], [8, 19], [10, 17], [11, 19], [12, 22]].forEach(([k, n]) => { this.lead(n, t + k * b, 0.34); this.bell(n + 12, t + k * b, 0.035); });
    for (const k of [4, 8]) { this.comp(t + k * b, 0.2, 0.3); this.drum(t + k * b, 0.3); }
    const e = t + 14 * b; this.strum([-21, -9, -2, 3, 7, 10, 15, 19, 22, 27], e, 0.27, 0.035); this.drum(e, 0.6); this.play(this.ride, { t: e, volume: 0.13, rate: 0.7 });
  }
  // Strings gathering speed towards the chord that is coming
  gather(T) {
    if (!this.strings) return; this.finishing(T + 1.2); const { chord: [a, b, c] } = this.now, t = this.s.ctx.currentTime, n = T > 0.7 ? 9 : 5;
    for (let i = 0; i < n; i++) this.pluck([a, b, c][i % 3] + 12 * Math.floor(i / 3) - 12, { t: t + T * (1 - (1 - i / n) ** 1.7), volume: 0.1 + 0.18 * (i / n), length: 0.8 });
    this.s.hiss(300, 2600, { length: T, volume: 0.09 });
  }
  flourish(n) { if (!this.strings) return; const { chord: [a, b, c] } = this.now, t = this.s.ctx.currentTime; [a, b, c, a + 12, b + 12].slice(0, 2 + n).forEach((k, i) => this.bell(k + 12, t + 0.12 + i * 0.07, 0.05)); }
  eaten() { if (!this.strings) return; const { chord: [a, b, c] } = this.now, t = this.s.ctx.currentTime; [c, b + 12, a + 24].forEach((n, i) => this.bell(n, t + i * 0.06, 0.09)); }

  // The band. hot runs from 0 (a quiet road) to 1 (a fight going very well). Sixteen steps are two bars.
  beat(i, t, hot) {
    if (this.s.haunt.on) { this.s.haunt.beat(i, t, hot); return; }
    const resting = t - this.last > 1.2, s = i % 8;
    if (this.ahead) { if (hot > 0.3 && [0, 2, 3, 4, 6, 7].includes(s)) this.play(this.ride, { t, volume: 0.04 }); return; } // holds its breath: only the cymbal goes on
    if (s === 0 && ++this.bars > 1 && t > this.hold && (resting || this.step === 0 || this.bars > 3)) this.advance(t); // moves on by itself, but waits for you mid-combo
    if (s % 2 === 0) this.tidy(t);
    const { bass, chord: [a, b, c], voice, shell } = this.here, piano = resting ? voice : shell, next = this.song[(this.at + 1) % this.song.length].bass;
    if (hot > 0.3) {
      if (s % 2 === 0) this.low([bass, bass + ((b - a + 12) % 12), bass + ((c - a + 12) % 12), next + (next > bass ? -1 : 1)][s / 2], t, 0.2 + 0.1 * hot); // walks to the next chord
      if ([0, 2, 3, 4, 6, 7].includes(s)) this.play(this.ride, { t, volume: (s % 4 === 2 ? 0.05 : 0.032) * (0.6 + hot * 0.6) }); // ding, ding-a-ding
      if (s === 0) this.s.tone(95, { at: t, to: 45, length: 0.2, volume: 0.14 * hot });
      if ((i < 8 ? [0, 3] : [1, 6]).includes(s)) this.comp(t, 0.13 + 0.05 * hot, s === 0 ? 0.35 : 0.14, piano);
      if (hot > 0.68 && s % 2 === 1 && Math.random() < 0.6) this.voice(this.vibes, [a, c, b + 12, a + 12][(i >> 1) % 4], { t, volume: 0.03 + 0.03 * hot, echo: true }); // joins in once Flow builds
      if (resting && Math.random() < 0.34) this.solo(t, 0.1);
    } else {
      if (s === 0) { this.low(bass, t, 0.2, 1.2); this.comp(t, 0.13); }
      if (s === 4) this.low(bass + ((c - a + 12) % 12), t, 0.13, 0.9);
      if (Math.random() < 0.3) this.solo(t, 0.12);
    }
  }
  // Wanders up and down the chord, mostly by neighbouring notes
  solo(t, volume) { const { scale, voice } = this.here, phrase = Array.from({ length: 18 }, (_, i) => i).filter((n) => scale.includes(n % 12) && !rub(n, voice)); this.where = min(5, max(0, (this.where ?? 2) + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])); this.voice(this.vibes, phrase[min(this.where, phrase.length - 1)], { t, volume, echo: true }); }
}
