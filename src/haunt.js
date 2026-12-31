// The old spirits' own sound. While one is about, the jazz gives way to a slow, dark tune: a drone, a heart, a music box
// that is not quite in tune, and a bass that creeps by half steps. Each of the two also has a voice.
const { max, min, random } = Math;

// Semitones from A (440), like the songs in music.js, so blows and finishing moves still land in the right chord
// land: what the piano plays under a finishing move. The rest of these words are explained there
export const DARK = [
  { bass: -36, chord: [0, 3, 7], voice: [-12, -5, 3, 11], land: [-12, -5, 3], scale: [0, 3, 5, 7, 8, 11], strong: [0, 3, 7], home: true }, // A minor with a raised seventh: home, but wrong
  { bass: -35, chord: [1, 5, 8], voice: [-11, -4, 1, 5], scale: [1, 3, 5, 8, 10], strong: [1, 5, 8] }, // B flat, a half step too high
  { bass: -30, chord: [-6, -3, 0], voice: [-6, -3, 0, 3], scale: [0, 3, 6, 9, 11], strong: [0, 3, 6] }, // diminished: no floor to stand on
  { bass: -29, chord: [-5, -1, 2], voice: [-10, -4, -1, 5], scale: [2, 5, 7, 8, 11], strong: [2, 7, 11] }, // E with a flat ninth, which pulls back home
];
const BOX = [[0, 12, 15, 19, 23, 19, 15], [1, 13, 17, 20, 25, 20, 17], [0, 12, 15, 18, 21, 18, 15], [-1, 11, 14, 17, 20, 17, 14]]; // the music box: one bar to each chord
const WHEN = [0, 3, 6, 8, 11, 14]; // a waltz that stumbles

export class Haunt {
  constructor(sound) { this.s = sound; this.on = false; this.left = 1; this.wait = 4; }
  // left: how much of it is still standing, 1 to 0. null: it is gone. who: 'boss' or 'eater'
  set(left, who) {
    const s = this.s, on = left !== null; if (on) { this.left = left; this.who = who ?? this.who; }
    if (on === this.on || !s.ctx) return; this.on = on; this.wait = 4;
    const m = s.music; s.turn(); m.clean = false; m.at = 0; m.bars = 0; m.step = 0; m.due = -9; s.beat = 0; s.next = max(s.next, s.ctx.currentTime + 0.1);
    if (!on && this.bus) { this.bus.gain.setTargetAtTime(0, s.ctx.currentTime, 0.25); this.bus = null; }
  }
  get rage() { return this.left < 0.5; }
  get pace() { return this.left <= 0 ? 0.34 : this.rage ? 0.2 : 0.25; } // seconds to a step

  /* ----------------------------------------------------------- the tune */

  beat(i, t, hot) {
    const m = this.s.music, s = this.s, heart = (k, v) => { s.tone(78, { at: t + k, to: 36, length: 0.3, volume: v }); }, bar = i === 0;
    if (!m.ahead) { if (bar && ++m.bars > 1 && (t - m.last > 1.2 || m.step === 0 || m.bars > 3)) m.advance(t); if (i % 4 === 0) m.tidy(t); }
    if (i % 8 === 0) { heart(0, 0.5); heart(this.pace * 0.75, 0.32); }
    if (this.left > 0 && this.rage && i % 8 === 4) { heart(0, 0.4); heart(this.pace * 0.75, 0.26); }
    if (m.ahead) return; // it holds its breath, and only the heart goes on
    const { bass, voice } = m.here, hz = (n) => 440 * 2 ** (n / 12), len = this.pace * 17, low = bass < -33 ? bass + 12 : bass;
    if (bar) { // the drone swells and sinks once to a bar; its two halves beat against each other, and a tritone lies over it
      s.tone(hz(low), { at: t, length: len, attack: len * 0.45, volume: 0.24, type: 'triangle' }); s.tone(hz(low) * 1.008, { at: t, length: len, attack: len * 0.5, volume: 0.17, type: 'triangle' });
      s.tone(hz(low + 18) * 1.004, { at: t, length: len, attack: len * 0.6, volume: 0.035, type: 'triangle', echo: true });
      for (const [k, v] of [[0, 0.05], [0.012, 0.04]]) for (const n of voice.slice(1)) s.tone(hz(n) * (1 + k), { at: t, length: len, attack: len * 0.4, volume: v * 0.6, echo: true }); // voices far off
      voice.forEach((n, k) => m.voice(m.piano, n - 12, { t: t + k * 0.03, volume: 0.09, echo: true, bright: 900 }));
    }
    if (this.left <= 0) { if (WHEN.includes(i) && i % 2 === 0) this.box(i, t, 0.05, 0.965); return; } // beaten: the box runs down
    if ([0, 6, 11, 14].includes(i)) m.pluck(bass + (i === 14 ? 1 : i === 6 ? 12 : 0), { t, volume: 0.3, length: 0.8, echo: false, bright: 620 });
    if (WHEN.includes(i)) this.box(i, t, 0.1, 1);
    if (this.rage && i % 2 === 0) for (const n of [voice[2] + 12, voice[2] + 13]) s.tone(hz(n), { at: t, length: this.pace * 0.9, attack: 0.02, volume: 0.022, type: 'sawtooth' }); // strings shiver, a half step apart
    if (hot > 0.3 && this.rage && i % 4 === 2) m.play(m.ride, { t, volume: 0.035, rate: 0.6 });
    if (i === 12 && random() < 0.4) s.tone(hz(voice[3] + 24), { at: t, to: hz(voice[3] + 22.4), length: 1.8, attack: 0.5, volume: 0.03, echo: true }); // something calls, and slides away
  }
  box(i, t, volume, sour) {
    const m = this.s.music, n = BOX[m.at % 4][1 + WHEN.indexOf(i)], out = sour * (1 + (random() - 0.5) * 0.009);
    m.voice(m.vibes, n, { t, volume, echo: true }); this.s.tone(440 * 2 ** (n / 12) * 2.76 * out, { at: t, length: 0.22, volume: volume * 0.2 }); this.s.tone(440 * 2 ** (n / 12) * 1.012 * out, { at: t + 0.012, length: 0.7, volume: volume * 0.35 });
  }

  /* --------------------------------------------------------- its voice */

  // A throat: two rough notes through two moving mouths, torn by a flutter
  throat({ at = 0, from = 70, to = 50, length = 1, volume = 0.5, mouth = [420, 900], shut = [260, 620], rough = 27, attack = 0.12, pan = 0, last = false } = {}) {
    const s = this.s, c = s.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + 0.01 + at, all = c.createGain(), side = c.createStereoPanner(), tear = c.createGain(), o3 = c.createOscillator(), depth = c.createGain();
    if (!last && !this.bus) { this.bus = c.createGain(); this.bus.connect(s.out); } side.pan.value = pan; all.connect(side); side.connect(last ? s.out : this.bus); const far = c.createGain(); far.gain.value = 0.5; side.connect(far).connect(s.echo);
    all.gain.setValueAtTime(0.0001, t); all.gain.exponentialRampToValueAtTime(volume, t + attack); all.gain.setValueAtTime(volume, t + max(attack, length * 0.5)); all.gain.exponentialRampToValueAtTime(0.0001, t + length);
    tear.gain.value = 0.62; o3.frequency.setValueAtTime(rough, t); o3.frequency.linearRampToValueAtTime(rough * 0.7, t + length); depth.gain.value = 0.38; o3.connect(depth).connect(tear.gain); o3.start(t); o3.stop(t + length + 0.05); tear.connect(all);
    const mouths = mouth.map((f, i) => { const b = c.createBiquadFilter(), g = c.createGain(); b.type = 'bandpass'; b.Q.value = i ? 6 : 3.5; b.frequency.setValueAtTime(shut[i], t); b.frequency.exponentialRampToValueAtTime(f, t + length * 0.35); b.frequency.exponentialRampToValueAtTime(shut[i], t + length); g.gain.value = i ? 0.9 : 1.5; b.connect(g).connect(tear); return b; }), chest = c.createBiquadFilter(); chest.type = 'lowpass'; chest.frequency.value = 190; chest.connect(tear);
    for (const [k, type] of [[1, 'sawtooth'], [1.013, 'sawtooth'], [0.5, 'square']]) { const o = c.createOscillator(), g = c.createGain(); o.type = type; g.gain.value = k === 0.5 ? 0.22 : 0.4; o.frequency.setValueAtTime(from * k * 0.9, t); o.frequency.exponentialRampToValueAtTime(from * k, t + length * 0.2); o.frequency.exponentialRampToValueAtTime(to * k, t + length); o.connect(g); for (const m of [...mouths, chest]) g.connect(m); o.start(t); o.stop(t + length + 0.05); }
  }
  get eater() { return this.who === 'eater'; }
  ring(f, volume, length = 1.6, at = 0) { if (!this.s.ctx) return; const s = this.s, t = s.ctx.currentTime + at; for (const [k, v] of [[1, 1], [2.02, 0.5], [2.76, 0.42], [5.4, 0.14]]) s.tone(f * k, { at: t, length: length / k ** 0.4, volume: volume * v, echo: true }); } // the swallowed bell, from inside
  // Before each blow, so you can hear it coming
  growl(gold) {
    const s = this.s; if (!s.once('growl', 0.5)) return;
    if (this.eater) { this.throat({ from: 96, to: 62, length: 0.8, volume: 0.42, mouth: [330, 720], rough: 19 }); s.take('bubble', { volume: 0.3, rate: 0.5, soft: 900 }); this.ring(gold ? 131 : 98, 0.06, 1); }
    else { this.throat({ from: gold ? 88 : 66, to: gold ? 58 : 46, length: 0.85, volume: 0.5, mouth: gold ? [560, 1150] : [400, 860] }); s.take('deep', { volume: 0.2, rate: 0.5, soft: 700 }); }
  }
  // The great cry: at its entrance, when half its strength is gone, and when it gets up again
  roar(length = 1.9) {
    const s = this.s; if (!s.once('bossroar', 1)) return; const e = this.eater, k = e ? 1.12 : 1;
    this.throat({ from: 118 * k, to: 44 * k, length, volume: 0.62, mouth: e ? [520, 980] : [760, 1500], shut: [300, 700], rough: 31, attack: 0.08 }); this.throat({ at: 0.05, from: 178 * k, to: 63 * k, length: length * 0.9, volume: 0.3, mouth: [980, 2100], shut: [420, 1000], rough: 38, pan: 0.4 }); this.throat({ at: 0.09, from: 79 * k, to: 34 * k, length: length * 1.1, volume: 0.4, rough: 22, pan: -0.4 });
    if (e) this.ring(73, 0.16, 3); s.shook?.(0.4, { times: 3 });
  }
  hurt(big) { if (!big && (random() < 0.45 || !this.s.once('bosshurt', 0.9))) return; const e = this.eater ? 1.15 : 1; this.throat({ from: (big ? 190 : 140) * e, to: 72 * e, length: big ? 1.1 : 0.42, volume: big ? 0.5 : 0.3, mouth: [820, 1700], shut: [430, 950], rough: 34, attack: 0.03 }); if (this.eater) this.ring(147, big ? 0.1 : 0.04, 1); }
  // Broken: a long fall, voices, and the box stops. The blow that did it rings out in a plain chord
  perish() { const s = this.s; if (!s.ctx) return; s.music.clean = true; const e = this.eater ? 1.1 : 1; this.throat({ from: 210 * e, to: 30, length: 3.4, volume: 0.6, mouth: [860, 1750], shut: [200, 480], rough: 29, attack: 0.06, last: true }); this.throat({ at: 0.18, from: 150 * e, to: 24, length: 3.6, volume: 0.4, mouth: [600, 1200], shut: [180, 420], rough: 17, pan: 0.5, last: true }); s.choir(3.4); this.ring(this.eater ? 73 : 55, 0.14, 4, 0.3); }
  // Between blows it is never quite silent: a moan from one side, an empty stomach, old wood, a hum
  lurk(dt) {
    if (!this.on || this.left <= 0 || (this.wait -= dt) > 0) return; this.wait = (this.rage ? 3 : 4.5) + random() * 3; const s = this.s, side = random() < 0.5 ? -0.7 : 0.7, k = Math.floor(random() * 4), t = s.ctx.currentTime; if (k === this.was) return; this.was = k;
    if (k === 0) this.throat({ from: 74, to: 98, length: 2.2, volume: 0.17, mouth: [380, 760], shut: [240, 520], rough: 9, attack: 0.8, pan: side });
    else if (k === 1) for (let i = 0; i < 4; i++) s.take('bubble', { volume: 0.2 - i * 0.03, rate: 0.4 + (i % 2) * 0.09, soft: 700, at: t + i * 0.19 });
    else if (k === 2) for (const [w, r] of [[0, 0.36], [0.34, 0.42], [0.5, 0.33]]) s.take('wood', { volume: 0.2, rate: r, soft: 1300, at: t + w });
    else { const a = s.key(0, 1); [1, 1.059, 0.944, 1].forEach((q, i) => s.tone(a * q, { at: t + i * 0.42, length: 0.75, attack: 0.18, volume: 0.045, type: 'triangle', echo: true })); }
  }
}
