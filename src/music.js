import { DARK } from './haunt.js';
// Fighting is playing. Each blow is the next note of a phrase, and a finishing move lands on the
// next chord of the song. The bass and drums underneath follow, so a run of combos becomes a tune.
const { min, max, PI } = Math;

// Semitones from A (440). Eight jazz chords that fall round to each other. chord: plain notes for
// flourishes, voice: how the piano plays it, bass: its root, phrase: the line your blows play over it.
const SONG = [
  { bass: -36, chord: [0, 3, 7], voice: [-9, -5, -2, 2], phrase: [0, 3, 7, 10, 14, 15] }, // Am9: home
  { bass: -31, chord: [5, 9, 12], voice: [-9, -5, -3, 2], phrase: [2, 5, 9, 12, 14, 17] }, // D13
  { bass: -31, chord: [5, 8, 12], voice: [-4, 0, 3, 7], phrase: [0, 3, 5, 8, 12, 15] }, // Dm9
  { bass: -26, chord: [-2, 2, 5], voice: [-4, 0, 2, 7], phrase: [2, 5, 7, 10, 14, 17] }, // G13
  { bass: -33, chord: [3, 7, 10], voice: [-5, -2, 2, 5], phrase: [2, 3, 7, 10, 14, 19] }, // Cmaj9
  { bass: -28, chord: [-4, 0, 3], voice: [-9, -5, -2, 0], phrase: [0, 3, 7, 8, 12, 15] }, // Fmaj9
  { bass: -34, chord: [2, 5, 8], voice: [-7, -4, 0, 2], phrase: [2, 5, 8, 12, 14, 17] }, // Bm7b5
  { bass: -29, chord: [-5, -1, 2], voice: [-7, -4, -1, 2], phrase: [2, 5, 7, 11, 14, 17] }, // E7b9, which pulls back home
];

export class Music {
  constructor(sound) { this.s = sound; this.at = 0; this.step = 0; this.last = -9; this.due = -9; this.bars = 0; this.log = null; }
  get song() { return this.s.haunt.on ? DARK : SONG; } // an old spirit brings its own
  get here() { return this.song[this.at % this.song.length]; }
  // A finishing move is on its way: from here until it lands, everything plays in the chord it will land on
  get ahead() { return !!this.s.ctx && this.s.ctx.currentTime < this.due; }
  get now() { return this.ahead ? this.song[(this.at + 1) % this.song.length] : this.here; }
  finishing(T = 1.2) { if (!this.strings) return; if (!this.ahead) this.s.turn(); this.due = max(this.due, this.s.ctx.currentTime + T); }
  homeward(T) { if (!this.strings) return; this.due = -9; this.at = this.song.length - 1; this.finishing(T); } // the swordsman's scene always lands on the first chord
  settle() { if (this.ahead) this.advance(); }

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
    o.connect(g).connect(this.s.to); if (echo) g.connect(this.s.send); n.start(at); if (length) n.stop(at + length + 0.5);
  }
  voice(set, semi, o) { const f = 440 * 2 ** (semi / 12), v = set.reduce((a, b) => (Math.abs(Math.log2(f / b.f)) < Math.abs(Math.log2(f / a.f)) ? b : a)); this.play(v.b, { ...o, rate: f / v.f }); }
  comp(t, volume, length = 0) { this.here.voice.forEach((n, i) => this.voice(this.piano, n, { t: t + i * 0.006, volume: volume * 0.5, length, bright: 3200 })); }
  // A blow's note: guitar and vibraphone together
  lead(n, t, volume) { this.pluck(n, { t, volume: volume * 0.75 }); this.voice(this.vibes, n, { t, volume: volume * 0.5, echo: true }); }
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
  bell(semi, t, volume) { const f = 440 * 2 ** (semi / 12); this.s.tone(f, { at: t, length: 0.9, volume, echo: true }); this.s.tone(f * 3, { at: t, length: 0.25, volume: volume * 0.3 }); }
  strum(notes, t, volume, gap = 0.018) { notes.forEach((n, i) => this.pluck(n, { t: t + i * gap, volume, length: 2.2 })); }
  drum(t, volume) { this.s.tone(105, { at: t, to: 38, length: 0.4, volume }); }

  // Blows sound at once, or up to 45 ms late if that puts them on the beat
  onBeat() { const now = this.s.ctx.currentTime, half = this.s.haunt.on ? this.s.haunt.pace : (this.s.beatLength * 2) / 3; let w = (this.s.next - now) % half; if (w < 0) w += half; return w < 0.045 ? now + w : now; }
  advance() { this.at = (this.at + 1) % this.song.length; this.bars = 0; this.due = -9; }

  // One blow of a move. A miss is played quietly.
  strike(m, i, landed, human) {
    if (!this.s.ctx || !this.strings) return;
    const now = this.s.ctx.currentTime, v = landed ? 1 : 0.3;
    if (now - this.last > 1.3) this.step = 0;
    this.last = now;
    const t = this.onBeat();
    if (m.end) {
      if (i === 0) { if (!this.ahead) this.s.turn(); this.advance(); }
      const [a, b, c] = this.here.chord, full = [a - 12, b, c, a + 12];
      this.step = 0;
      if (i > 0) { this.strum([b + 12, c + 12, a + 24], t, 0.2 * v); return; } // Full Moon's second turn answers an octave up
      if (m.id === 'needle') [a, b, c, a + 12, b + 12].forEach((n, k) => this.pluck(n + 12, { t: t + k * 0.045, volume: (0.16 + k * 0.03) * v })); // a run
      if (m.id === 'star') [a + 24, c + 12, b + 12, a + 12].forEach((n, k) => this.pluck(n, { t: t + k * 0.04, volume: 0.2 * v })); // tumbling down
      this.strum(full, t, 0.22 * v, m.id === 'quake' ? 0.05 : 0.018); this.comp(t, 0.3 * v); this.play(this.ride, { t, volume: 0.09 * v, rate: 0.8 });
      this.pluck(a - 24, { t, volume: 0.5 * v, length: 2.4 }); this.drum(t, 0.5 * v);
      if (human) full.forEach((n) => this.bell(n + 12, t, 0.03 * v));
      return;
    }
    const { chord: [a, b, c], phrase } = this.here, k = this.step++, up = m.air ? 12 : 0, note = phrase[k < 6 ? k : 3 + (k % 3)] + up;
    if (m.launch) [a, b, c, a + 12].forEach((n, j) => this.pluck(n + (j ? 12 : 0), { t: t + j * 0.05, volume: 0.24 * v })); // sweeps upward with them
    else if (m.breaks && !m.behind) { this.strum([a - 12, note], t, 0.32 * v); this.drum(t, 0.35 * v); }
    else if (m.behind) this.strum([note, note + 12], t, 0.3 * v);
    else this.lead(note, t, (0.32 + min(k, 5) * 0.018) * v);
    if (human) this.bell(note + 12, t, 0.05 * v);
  }
  // The swordsman's crossing: a climb, one note to a cut, and everything at the end
  cut(n) { if (!this.strings) return; const { chord } = this.now; this.pluck(chord[n % 3] + 12 * Math.floor(n / 3), { volume: 0.34 }); }
  burst() { if (!this.strings) return; this.s.turn(); this.at = 0; this.bars = 0; this.due = -9; const t = this.s.ctx.currentTime, [a, b, c] = this.here.chord; this.strum([a - 24, a - 12, c - 12, a, b, c, a + 12, b + 12], t, 0.28, 0.022); this.drum(t, 0.6); }
  // The journey is over: a bright chord, a climbing tune over it, and one last wide strum
  fanfare() {
    if (!this.strings) return; this.s.haunt.set(null); this.s.turn(); this.at = 4; this.bars = 0; this.due = -9; const t = this.s.ctx.currentTime, b = 0.17;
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
    if (s === 0 && ++this.bars > 1 && (resting || this.step === 0 || this.bars > 3)) { this.advance(); this.bars = 1; } // moves on by itself, but waits for you mid-combo
    const { bass, chord: [a, b, c], phrase } = this.here, next = this.song[(this.at + 1) % this.song.length].bass;
    if (hot > 0.3) {
      if (s % 2 === 0) this.low([bass, bass + ((b - a + 12) % 12), bass + ((c - a + 12) % 12), next + (next > bass ? -1 : 1)][s / 2], t, 0.2 + 0.1 * hot); // walks to the next chord
      if ([0, 2, 3, 4, 6, 7].includes(s)) this.play(this.ride, { t, volume: (s % 4 === 2 ? 0.05 : 0.032) * (0.6 + hot * 0.6) }); // ding, ding-a-ding
      if (s === 0) this.s.tone(95, { at: t, to: 45, length: 0.2, volume: 0.14 * hot });
      if ((i < 8 ? [0, 3] : [1, 6]).includes(s)) this.comp(t, 0.13 + 0.05 * hot, s === 0 ? 0.35 : 0.14);
      if (hot > 0.68 && s % 2 === 1 && Math.random() < 0.6) this.voice(this.vibes, phrase[(i >> 1) % 6], { t, volume: 0.03 + 0.03 * hot, echo: true }); // joins in once Flow builds
      if (resting && Math.random() < 0.34) this.solo(phrase, t, 0.1);
    } else {
      if (s === 0) { this.low(bass, t, 0.2, 1.2); this.comp(t, 0.13); }
      if (s === 4) this.low(bass + ((c - a + 12) % 12), t, 0.13, 0.9);
      if (Math.random() < 0.3) this.solo(phrase, t, 0.12);
    }
  }
  // Wanders up and down the chord, mostly by neighbouring notes
  solo(phrase, t, volume) { this.where = min(5, max(0, (this.where ?? 2) + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)])); this.voice(this.vibes, phrase[this.where], { t, volume, echo: true }); }
}
