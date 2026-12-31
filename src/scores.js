// The music and noises of the finishing scenes. Each has a small tune of its own, played in the chord the blow will land on,
// that stops dead for the silence before the blow, and a comic tail for what the slime does afterwards. Times are those of scenes.js.
export class Score {
  constructor(sound) { this.s = sound; this.off = null; this.till = 0; }
  get on() { return !!this.s.ctx && this.s.ctx.currentTime < this.till; }
  stop(soft = 0.05) { this.off?.(soft); this.off = null; this.till = 0; }
  play(id) {
    const s = this.s, c = s.ctx; this.stop(); if (c?.state !== 'running' || !s.music.strings || !TUNES[id]) return;
    const T = c.currentTime + 0.01, gain = (v, into) => { const g = c.createGain(); g.gain.value = v; g.connect(into); return g; }, before = gain(BED, s.out), after = gain(TAIL, s.deep.past), wet = gain(0.8, s.echo), all = [before, after, wet], keep = [s.to, s.send, s.aside];
    this.till = T + 3; const [part, tail] = TUNES[id], kit = this.kit(T);
    try { s.to = before; s.send = wet; s.aside = before; part(kit); this.lean(kit); s.to = s.send = s.aside = after; tail(kit); } finally { [s.to, s.send, s.aside] = keep; }
    this.off = (soft) => { const t = c.currentTime; for (const g of all) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, soft); } setTimeout(() => all.forEach((g) => g.disconnect()), soft * 8000 + 100); };
  }
  // The last thing before the silence: the fifth of the chord, low and twice, so the blow falls home from it
  lean({ chord: [, , c], pluck }) { [1.46, 1.6].forEach((t, i) => pluck(c - 12, t, 0.26 + i * 0.08, 0.2, 1800)); }
  // The players
  kit(T) {
    const s = this.s, c = s.ctx, m = s.music, chord = m.now.chord, hz = (n) => 440 * 2 ** (n / 12);
    const bend = (type, points, t, len, v, { rate = 0, depth = 0, attack = 0.02, square = false } = {}) => { // one voice along a line of pitches, with a wobble if asked
      const o = c.createOscillator(), g = c.createGain(), at = T + t; o.type = type; points.forEach(([when, f], i) => (i ? o.frequency.exponentialRampToValueAtTime(f, at + when) : o.frequency.setValueAtTime(f, at + when)));
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + attack); g.gain.setValueAtTime(v, at + Math.max(attack, len * 0.6)); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      if (rate) { const l = c.createOscillator(), d = c.createGain(); l.type = square ? 'square' : 'sine'; l.frequency.value = rate; d.gain.value = depth; l.connect(d).connect(o.detune); l.start(at); l.stop(at + len); }
      o.connect(g).connect(s.to); o.start(at); o.stop(at + len + 0.03);
    };
    return {
      chord, hz, bend,
      pluck: (n, t, v, length = 0.7, bright) => m.pluck(n, { t: T + t, volume: v, length, bright, echo: false }), vibe: (n, t, v) => m.voice(m.vibes, n, { t: T + t, volume: v, echo: true }), key: (n, t, v, length = 0.2) => m.voice(m.piano, n, { t: T + t, volume: v, length, bright: 3600 }),
      pad: (notes, t, len, v) => notes.forEach((n) => { for (const d of [0.997, 1.004]) s.tone(hz(n) * d, { at: T + t, length: len, attack: len * 0.72, volume: v, type: 'triangle', echo: true }); }),
      taiko: (t, v) => { s.tone(150, { at: T + t, to: s.floor, length: 0.42, volume: v * 0.85, attack: 0.003 }); s.hiss(700, 120, { at: T + t, length: 0.12, volume: v * 0.5, type: 'lowpass' }); s.take('deep', { at: T + t, volume: v * 0.5, rate: 1.1, soft: 1500 }); },
      stick: (t, v) => s.take('wood', { at: T + t, volume: v, rate: 1.5, soft: 5200 }), take: (name, t, volume, rate = 1, soft = 4000) => s.take(name, { at: T + t, volume, rate, soft }),
      ride: (t, v, rate = 1) => m.play(m.ride, { t: T + t, volume: v, rate }), air: (from, to, t, length, volume, q = 0.8) => s.hiss(from, to, { at: T + t, length, volume, q }),
      boing: (t, v = 0.2, f = 170) => bend('triangle', [[0, f], [0.05, f * 2.6], [0.42, f * 1.5]], t, 0.44, v, { rate: 19, depth: 420, attack: 0.008 }), // a spring let go
      blob: (t, v, up) => s.blob(v, up, T + t),
    };
  }
}
const BED = 1, TAIL = 1;

const TUNES = {
  // Full Moon: a tiptoeing waltz, then a harp all the way up to the moon. Lands giddy, with birds round its head
  l4: [({ chord: [a, b, c], hz, bend, pluck, vibe, key, pad, air, stick, blob }) => {
    [0.04, 0.5].forEach((t, i) => { pluck([a, c][i] - 24, t, 0.62, 0.6, 900); for (const k of [1, 2]) [b - 12, c - 12, a].forEach((n) => key(n, t + k * 0.155, 0.17, 0.08)); }); vibe(a + 12, 0.3, 0.3); stick(0.31, 0.2); vibe(b + 12, 0.66, 0.2); vibe(c + 12, 0.82, 0.24);
    blob(0.86, 0.3); air(500, 3600, 0.96, 0.7, 0.2); bend('sine', [[0, hz(a)], [0.6, hz(a + 24)]], 0.98, 0.7, 0.05, { rate: 6, depth: 25 });
    for (let i = 0; i < 12; i++) pluck([a, b, c][i % 3] + 12 * Math.floor(i / 3) - 12, 0.98 + i * 0.045, 0.24 + i * 0.008, 1.2, 7000); pad([a - 12, b - 12, c - 12, a], 0.95, 0.8, 0.06); [[c + 12, 1.42], [b + 24, 1.53], [a + 24, 1.64]].forEach(([n, t]) => vibe(n, t, 0.24));
  }, ({ chord: [a, b, c], hz, bend, pluck, key, pad, blob }) => {
    pad([a - 12, c - 12, b], 2.12, 0.8, 0.045); bend('sine', [[0, hz(c)], [0.62, hz(b)]], 2.34, 0.62, 0.09, { rate: 5.2, depth: 190, attack: 0.05 }); // dizzy
    [2.4, 2.56, 2.72, 2.84].forEach((t, i) => bend('sine', [[0, 2300 + i * 130], [0.05, 3300], [0.09, 2500]], t, 0.1, 0.05)); [2.36, 2.58, 2.8].forEach((t, i) => (i ? [b - 12, c - 12].forEach((n) => key(n, t, 0.16, 0.08)) : pluck(a - 24, t, 0.45, 0.5, 900))); blob(2.94, 0.22);
  }],
  // Needle: a string drawn tighter and tighter, then a gallop. Skids with a squeal and springs back
  needle: [({ chord: [a, b, c], hz, bend, pluck, vibe, pad, taiko, air, stick, take }) => {
    for (let i = 0; i < 13; i++) pluck([a - 24, a - 12, a - 24, [b, c, a + 12, b + 12][Math.floor(i / 4)] - 12][i % 4], 0.03 + i * 0.08, 0.3 + i * 0.015, 0.16, 2600); [0.03, 0.35, 0.67, 0.99].forEach((t, i) => taiko(t, 0.3 + i * 0.06)); [0.19, 0.51, 0.83].forEach((t) => stick(t, 0.24));
    bend('sawtooth', [[0, 130], [0.7, 470]], 0.36, 0.74, 0.022, { rate: 31, depth: 130 }); air(900, 3400, 0.36, 0.74, 0.1, 4); // the bowstring creaks
    taiko(1.17, 0.62); air(3600, 500, 1.15, 0.42, 0.42, 0.6); take('squish', 1.17, 0.4, 1.4); for (let i = 0; i < 5; i++) pluck([a, b, c][i % 3] + 12 * Math.floor(i / 3), 1.17 + i * 0.03, 0.3, 0.8); taiko(1.29, 0.36);
    pad([a - 24, c - 24, a - 12], 1.3, 0.46, 0.1); air(420, 180, 1.36, 0.4, 0.22, 2); vibe(c + 12, 1.42, 0.26); vibe(a + 24, 1.58, 0.28);
  }, ({ chord: [a, b, c], hz, bend, pluck, air, stick, boing, take, taiko }) => {
    air(2600, 900, 2.1, 0.4, 0.26, 7); bend('sawtooth', [[0, 1180], [0.36, 760]], 2.1, 0.38, 0.03, { rate: 44, depth: 160 }); boing(2.48, 0.2, 190); take('squish', 2.49, 0.4, 1.2); // skids, snaps back
    [2.28, 2.36, 2.44].forEach((t) => stick(t, 0.2)); taiko(2.5, 0.3); [a - 12, b - 12, c - 12, a].forEach((n, i) => pluck(n, 2.56 + i * 0.07, 0.3, 0.4)); air(1500, 500, 2.76, 0.22, 0.12, 1.5); // phew
  }],
  // Thunder Drum: a festival drum under every bounce, a roll, and a slide whistle going up. It lands like a pancake
  drum: [({ chord: [a, b, c], hz, bend, pluck, taiko, stick, ride, air, blob }) => {
    [[0.24, 0.62], [0.47, 0.3], [0.585, 0.34], [0.7, 0.72], [0.96, 0.34], [1.09, 0.4], [1.22, 0.86]].forEach(([t, v]) => taiko(t, v)); [0.03, 0.12, 0.35, 0.82, 0.89, 1.02, 1.15].forEach((t, i) => stick(t, 0.2 + (i % 2) * 0.08)); [0.24, 0.7, 1.22].forEach((t, i) => { blob(t, 0.34); ride(t, 0.1); [a - 24, c - 24, a - 12][i] !== undefined && pluck([a - 24, c - 24, a - 12][i], t, 0.6, 0.5, 900); [a, b, c].forEach((n) => pluck(n + (i > 1 ? 12 : 0), t, 0.16, 0.25)); });
    [[b, 0.4], [c, 0.52], [a + 12, 0.86], [c, 0.98], [b + 12, 1.08]].forEach(([n, t]) => pluck(n, t, 0.24, 0.3)); bend('sine', [[0, hz(a)], [0.42, hz(a + 24)]], 1.26, 0.46, 0.09, { rate: 7, depth: 30 }); air(400, 2600, 1.24, 0.48, 0.14);
    for (let i = 0; i < 11; i++) taiko(1.34 + 0.37 * (1 - (1 - i / 11) ** 1.6), 0.13 + i * 0.022);
  }, ({ chord: [a, b, c], pluck, stick, take, boing, taiko, ride, blob }) => {
    take('squish', 2.12, 0.7, 0.55, 1800); stick(2.26, 0.24); stick(2.4, 0.24); boing(2.5, 0.2, 150); blob(2.51, 0.34, true); // flat, blink, blink, pop
    [[2.58, 0.4], [2.7, 0.3], [2.82, 0.5]].forEach(([t, v]) => taiko(t, v)); ride(2.82, 0.1); [a, b, c].forEach((n) => pluck(n, 2.82, 0.2, 0.4)); pluck(a + 12, 2.7, 0.22, 0.3);
  }],
  // Earth Bell: three great breaths, a tuba climbing with each, and a hum from under the ground. Then all the air comes out
  quake: [({ chord: [a, b, c], hz, bend, pluck, pad, taiko, air, take }) => {
    [[0.1, a], [0.52, b], [0.94, c]].forEach(([t, n], i) => { air(300 + i * 90, 1500 + i * 500, t, 0.36, 0.3, 1.2); taiko(t + 0.16, 0.44 + i * 0.14); for (const d of [0, 12]) bend('sawtooth', [[0, hz(n - 24 + d)], [0.3, hz(n - 24 + d) * 1.01]], t + 0.14, 0.34, 0.045 + i * 0.012, { attack: 0.03 }); pluck(n - 24, t + 0.14, 0.6, 0.5, 700); pluck(n - 12, t + 0.28, 0.24, 0.2, 1500); take('squish', t + 0.18, 0.34, 0.7 - i * 0.1, 1600); bend('triangle', [[0, 420 + i * 160], [0.22, 760 + i * 220]], t + 0.12, 0.24, 0.05, { rate: 38, depth: 90 }); });
    pad([a - 24, c - 24, b - 12], 1.22, 0.55, 0.13); [1.36, 1.48, 1.58, 1.65, 1.7].forEach((t, i) => taiko(t, 0.2 + i * 0.05));
  }, ({ chord: [a, b, c], hz, bend, pluck, air, take, blob, taiko }) => {
    bend('sawtooth', [[0, 210], [0.2, 330], [0.46, 105]], 2.12, 0.5, 0.075, { rate: 33, depth: 700, square: true }); air(1900, 600, 2.12, 0.48, 0.12, 2); // a balloon let go
    take('pop', 2.67, 0.7, 0.8); blob(2.68, 0.34, true); [2.3, 2.5].forEach((t) => pluck(c - 24, t, 0.4, 0.2, 800)); taiko(2.68, 0.44); [a - 12, b - 12, c - 12, a].forEach((n) => pluck(n, 2.7, 0.2, 0.5)); pluck(a - 24, 2.7, 0.5, 0.6, 900);
  }],
  // Falling Star: sneaking to the edge, a gulp, uh-oh, and down it goes with the wind in its ears
  star: [({ chord: [a, b, c], hz, bend, pluck, taiko, air, take, ride, blob, stick }) => {
    [[a - 12, 0.04], [b - 12, 0.15], [c - 12, 0.26]].forEach(([n, t]) => { pluck(n, t, 0.42, 0.13, 1800); stick(t, 0.12); }); take('bubble', 0.4, 0.55, 0.7); blob(0.42, 0.26); bend('triangle', [[0, hz(b)], [0.05, hz(b)]], 0.55, 0.1, 0.12); bend('triangle', [[0, hz(b - 1)], [0.12, hz(a - 2)]], 0.66, 0.16, 0.12);
    bend('sine', [[0, hz(a + 24)], [0.94, hz(a - 5)]], 0.78, 0.96, 0.085, { rate: 8, depth: 40 }); air(500, 3000, 0.78, 0.95, 0.3, 0.6); // the long fall
    for (let i = 0; i < 13; i++) pluck([c, b, a][i % 3] + 24 - 12 * Math.floor(i / 3), 0.8 + i * 0.07, 0.24, 0.4); for (let i = 0; i < 9; i++) taiko(0.8 + i * 0.105, (i % 3 ? 0.24 : 0.46) + i * 0.012); [0.8, 1.115, 1.43].forEach((t) => { ride(t, 0.09); pluck(a - 24, t, 0.5, 0.3, 800); });
  }, ({ chord: [a, b, c], bend, pluck, vibe, take, blob, taiko }) => {
    bend('triangle', [[0, 116], [0.46, 104]], 2.1, 0.5, 0.2, { rate: 24, depth: 260, attack: 0.005 }); // stuck, and humming like a ruler
    [2.24, 2.36, 2.48, 2.58].forEach((t, i) => bend('triangle', [[0, 520 + i * 90], [0.07, 860 + i * 110]], t, 0.09, 0.09)); take('pop', 2.69, 0.7, 0.9); blob(2.7, 0.36, true); taiko(2.7, 0.3); [a, c, a + 12, c + 12].forEach((n, i) => { pluck(n, 2.72 + i * 0.05, 0.24, 0.4); vibe(n + 12, 2.72 + i * 0.05, 0.12); });
  }],
  // Moonlit Crossing: a bamboo flute, a few koto notes, drums that run with him, and then nothing but the ring of the blade
  cine: [({ chord: [a, b, c], hz, bend, pluck, pad, taiko, air, stick, vibe }) => {
    taiko(0.02, 0.62); pad([a - 24, c - 24], 0, 1.7, 0.08); bend('sine', [[0, hz(c) * 0.94], [0.1, hz(c)], [0.5, hz(b)]], 0.06, 0.6, 0.12, { rate: 5.5, depth: 38, attack: 0.09 }); air(1300, 1100, 0.05, 0.58, 0.1, 6); [[a, 0.1], [b, 0.22], [c, 0.3], [a + 12, 0.42]].forEach(([n, t]) => pluck(n, t, 0.34, 0.9, 7000));
    for (let i = 0; i < 9; i++) { const t = 0.6 + i * 0.095; taiko(t, i % 3 ? 0.24 : 0.5); if (i % 2) stick(t, 0.2); pluck([a - 24, a - 24, c - 24][i % 3], t, 0.44, 0.14, 1200); }
    air(5200, 7600, 1.48, 0.24, 0.16, 3); for (const f of [2093, 3140, 4710]) bend('sine', [[0, f], [0.24, f]], 1.49, 0.25, 0.035, { attack: 0.004 }); vibe(a + 24, 1.5, 0.22);
  }, ({ chord: [a, b, c], hz, bend, pluck, pad, taiko, air, vibe }) => {
    pad([a - 12, b - 12, c - 12], 2.12, 0.8, 0.05); taiko(2.3, 0.4); [c + 12, a + 12, c, b, a].forEach((n, i) => pluck(n, 2.3 + i * 0.06, 0.26, 0.9, 7000));
    air(900, 2200, 2.42, 0.18, 0.1, 3); air(3800, 1100, 2.61, 0.18, 0.4, 0.9); bend('triangle', [[0, 620], [0.13, 300]], 2.61, 0.16, 0.12); [a + 24, c + 24, b + 24].forEach((n, i) => vibe(n, 2.78 + i * 0.06, 0.12)); // sneezes
  }],
};
