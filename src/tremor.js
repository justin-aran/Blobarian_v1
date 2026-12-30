// The whole picture trembles with every big sound that echoes: once for the blow, and again, softer, for each time it comes back.
// It moves the finished picture and not the camera, so finishing scenes shake too, and it runs on real time, so slow motion never stretches it.
export class Tremor {
  constructor(calm, parts, game) { Object.assign(this, { calm, parts, g: game, list: [], t: 0, still: true, k: 0 }); }
  // size 0 to 1. times: how often it comes back, gap seconds apart, each time fall as strong
  hit(size, { wait = 0, times = 1, gap = 0.38, fall = 0.58 } = {}) {
    if (this.calm || !this.g.shots.on) return; for (let i = 0; i < times; i++) this.list.push({ at: this.t + wait + i * gap, k: size * fall ** i }); // Camera shots off, or a wish for less motion: the picture rests
  }
  clear() { this.list = []; this.show(0, 0, 0); }
  update(raw) {
    this.t += raw; const t = this.t; let k = 0;
    this.list = this.list.filter((h) => { const a = t - h.at; if (a > 0) k += h.k * Math.min(1, a / 0.018) * Math.exp(-a * 8.5); return a < 0.7; });
    this.k = k = Math.min(k, 1.1); if (k < 0.012) { this.show(0, 0, 0); return; }
    this.show((Math.sin(t * 83) + 0.6 * Math.sin(t * 57 + 1)) * 0.62 * k, (Math.sin(t * 97 + 2) + 0.6 * Math.sin(t * 61)) * 0.62 * k, k);
  }
  show(x, y, k) {
    if (!k) { if (!this.still) for (const e of this.parts) e.style.transform = ''; this.still = true; return; } this.still = false;
    const u = innerHeight * 0.011; this.parts.forEach((e, i) => { e.style.transform = `translate3d(${(x * u).toFixed(2)}px, ${(y * u).toFixed(2)}px, 0)${i ? '' : ` scale(${(1 + 0.024 * k).toFixed(4)})`}`; }); // a hair larger while it shakes, so no edge ever shows
  }
}
