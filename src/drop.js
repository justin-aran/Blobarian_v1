// The sound of a finishing blow: everything falls silent, a blade snaps, and a deep bass drops and rumbles away.
// hush() makes the silence, drop() the blow. All of it is made here from sines and noise; the bass comes to rest on the chord.
const { max, min } = Math;
export const ECHO = 0.3; // seconds between the blow and each time it comes back

export class Drop {
  constructor(sound, out, into) { // everything else passes through `air` on its way out, so it can be taken away for a moment
    const c = sound.ctx; Object.assign(this, { s: sound, c, at: -9, until: 0 });
    this.air = c.createGain(); out.connect(this.air).connect(into);
    this.past = c.createGain(); this.past.connect(into); // sounds that carry on through the silence
    const cap = c.createDynamicsCompressor(); cap.threshold.value = -9; cap.knee.value = 6; cap.ratio.value = 14; cap.attack.value = 0.002; cap.release.value = 0.12;
    this.loud = c.createGain(); this.loud.connect(cap).connect(c.destination); this.mute(sound.muted, true);
    this.bend = new Float32Array(1025).map((_, i) => Math.tanh((i / 512 - 1) * 2.4) / Math.tanh(2.4)); // gives the bass overtones, so small speakers carry it too
  }
  mute(off, now) { for (const [g, v] of [[this.loud, 0.73], [this.past, 0.7]]) if (now) g.gain.value = off ? 0 : v; else g.gain.setTargetAtTime(off ? 0 : v, this.c.currentTime, 0.05); }
  // Silence for this long. If no blow comes, the world's own sounds return by themselves
  hush(secs) {
    const t = this.c.currentTime, g = this.air.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.03, t, 0.022); g.setTargetAtTime(1, t + secs + 0.12, 0.25); this.until = t + secs + 0.12;
  }
  // The blow, `wait` seconds from now. Size 0 to 1: how deep and how long
  blow(size, wait = 0) {
    const { c, s } = this, t = c.currentTime + wait; if (t - this.at < 0.4) return; this.at = t; this.last?.();
    const all = this.node(1), body = this.node(1), low = this.node(0.2 + size * 0.05), shape = c.createWaveShaper(), top = this.node(1.15 + size * 0.25), hold = 0.55 + size * 0.95; shape.curve = this.bend; body.connect(shape).connect(low).connect(all); top.connect(all); all.connect(this.loud);
    let rest = s.floor; while (rest > 56) rest /= 2; while (rest < 36) rest *= 2;
    // The snap: a click, a spit of air, and thin steel ringing for an instant
    this.air_(top, t, 0.035, 0.9, 'highpass', 2600, 5200); this.air_(top, t + 0.006, 0.16, 0.42, 'bandpass', 6800, 1500); this.air_(top, t - min(wait, 0.07), min(wait, 0.07) + 0.01, 0.10, 'highpass', 3000, 8000, true);
    for (const [f, v] of [[2140, 0.10], [3370, 0.08], [4910, 0.05], [6730, 0.03]]) this.note(top, 'triangle', t, 0.2, v, (o) => o.setValueAtTime(f, t));
    // The drop: falls in a quarter of a second, then sinks slowly on the chord's own floor
    const fall = (o, k) => { o.setValueAtTime(165 * k, t); o.exponentialRampToValueAtTime(64 * k, t + 0.09); o.exponentialRampToValueAtTime(rest * k, t + 0.26); o.linearRampToValueAtTime(rest * k * 0.94, t + 0.3 + hold); };
    this.note(body, 'sine', t, 0.42 + hold, 0.62 + size * 0.2, (o) => fall(o, 1), 0.3 + hold * 0.45); this.note(body, 'sine', t, 0.3 + hold * 0.8, 0.15, (o) => fall(o, 2.004), 0.2 + hold * 0.3); this.note(all, 'triangle', t, 0.34 + hold, 0.085, (o) => fall(o, 3), 0.3 + hold * 0.4); // the part of the bass that a phone or laptop can play
    this.note(all, 'triangle', t, 0.15, 0.4, (o) => { o.setValueAtTime(260, t); o.exponentialRampToValueAtTime(70, t + 0.1); }); // the knuckle of it
    // The crash on top, splinters of it scattering, and the whole blow coming back from far away
    for (const side of [-1, 1]) { const p = c.createStereoPanner(); p.pan.value = side * 0.7; p.connect(all); this.air_(p, t + 0.004, 0.9 + size * 0.5, 0.15, 'highpass', side > 0 ? 4200 : 5200, 2600); for (let i = 0; i < 5; i++) { const w = 0.05 + i * 0.07 + Math.random() * 0.04, f = 1500 + Math.random() * 2600; this.note(p, 'triangle', t + w, 0.16, 0.045 * (1 - i * 0.13), (o) => o.setValueAtTime(f, t + w)); } }
    for (let i = 1; i < 4; i++) { const w = i * ECHO, k = 0.5 * 0.56 ** (i - 1), far = c.createBiquadFilter(), p = c.createStereoPanner(); far.type = 'lowpass'; far.frequency.value = 1500 / i; p.pan.value = i % 2 ? -0.45 : 0.45; far.connect(p).connect(all); this.note(far, 'triangle', t + w, 0.34, 0.6 * k, (o) => { o.setValueAtTime(230, t + w); o.exponentialRampToValueAtTime(62, t + w + 0.12); }); this.note(far, 'sine', t + w, 0.42, 0.6 * k, (o) => { o.setValueAtTime(120, t + w); o.exponentialRampToValueAtTime(rest, t + w + 0.16); }); this.air_(far, t + w, 0.3, 0.5 * k, 'bandpass', 1900, 400); }
    // The rumble, a little different in each ear
    for (const side of [-1, 1]) { const p = c.createStereoPanner(); p.pan.value = side * 0.6; p.connect(all); this.air_(p, t + 0.01, 0.5 + hold, 0.16 + size * 0.08, 'lowpass', 520, 110); }
    // The world fades back in underneath it
    const g = this.air.gain; g.cancelScheduledValues(t); if (t > this.until) g.setTargetAtTime(0.12, t, 0.01); g.setTargetAtTime(0.3, t + 0.1, 0.12); g.setTargetAtTime(1, t + 0.3 + hold * 0.45, 0.35);
    const end = c.createConstantSource(); end.offset.value = 0; end.connect(all); end.start(t); end.stop(t + hold + 1.4); end.onended = () => all.disconnect();
    this.last = () => { all.gain.cancelScheduledValues(c.currentTime); all.gain.setTargetAtTime(0, c.currentTime, 0.04); };
  }
  // Left in the middle of it: back to the title, or a new try
  stop() { const t = this.c.currentTime, g = this.air.gain; this.last?.(); this.last = null; g.cancelScheduledValues(t); g.setTargetAtTime(1, t, 0.1); }

  node(v) { const g = this.c.createGain(); g.gain.value = v; return g; }
  note(to, type, t, length, v, tune, keep = 0) {
    const o = this.c.createOscillator(), g = this.node(0); o.type = type; tune(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004);
    if (keep) g.gain.linearRampToValueAtTime(v * 0.62, t + keep); g.gain.exponentialRampToValueAtTime(0.0005, t + length); g.gain.linearRampToValueAtTime(0, t + length + 0.02); o.connect(g).connect(to); o.start(t); o.stop(t + length + 0.04);
  }
  air_(to, t, length, v, type, from, till, rising) {
    t = max(t, this.c.currentTime); const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), g = this.node(0); s.buffer = this.s.noise; s.loop = true; f.type = type; f.Q.value = 0.7; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(till, t + length);
    g.gain.setValueAtTime(rising ? 0.0005 : 0, t); if (rising) g.gain.exponentialRampToValueAtTime(v, t + length); else { g.gain.linearRampToValueAtTime(v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0005, t + length); }
    s.connect(f).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + length + 0.02);
  }
}
