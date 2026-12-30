// Each road, as data: its light, its fights and what the traveller says. The land itself is in paint.js.
// `sky` lists how each stretch is lit: tint, lift, how much lamps take over, and how hard it rains. The sixth is the ending.
export const LEVELS = [
  {
    id: 'meadow', name: 'The Meadow Road', land: 0, sun: [0.95, 0.5, -0.32],
    blurb: "Guard the old traveller through five gates. Eat your enemies' blows and turn them into your own.",
    // Each gate is a list of pulses. The next pulse comes when the last is nearly gone.
    waves: [
      [{ wisp: 3 }, { wisp: 2, caster: 1 }, { wisp: 3, caster: 1 }],
      [{ wisp: 4, caster: 1 }, { warden: 1, wisp: 3 }, { warden: 2, wisp: 2, caster: 1 }],
      [{ brute: 1, wisp: 3 }, { dancer: 1, caster: 1 }, { warden: 1, wisp: 4, caster: 1 }, { brute: 1, warden: 1, wisp: 2, caster: 1 }],
      [{ wisp: 4, warden: 1, caster: 1 }, { dancer: 1, wisp: 3 }, { brute: 2, caster: 1 }, { dancer: 2 }, { brute: 1, dancer: 1, wisp: 3, caster: 1 }],
      [{ boss: 1 }],
    ],
    // Spirits lie in wait on the road too
    ambush: [null, { wisp: 3 }, { caster: 2, wisp: 2 }, { warden: 1, wisp: 3 }, { dancer: 1 }],
    extra: { wisp: 1, caster: 1 }, calls: [{ wisp: 2, caster: 1 }, { warden: 1, wisp: 2 }],
    said: [
      'Well fought, little one! Will you walk with me?',
      'I had a guardian once, a swordsman. When your Flow is full, press F.',
      'The light is going. Stay close.',
      'They fear the lanterns. I fear the dark.',
      'Something old waits at the last gate.',
    ],
    sky: [
      [[1, 1, 1], [0, 0, 0], 0, 0],
      [[1.03, 0.95, 0.82], [0.02, 0.0, 0.0], 0.1, 0],
      [[0.98, 0.71, 0.66], [0.05, 0.0, 0.07], 0.4, 0],
      [[0.48, 0.58, 0.82], [0.01, 0.03, 0.10], 0.9, 0],
      [[0.62, 0.45, 0.64], [0.05, 0.0, 0.07], 1, 0],
      [[1.04, 0.90, 0.86], [0.05, 0.03, 0.05], 0.15, 0], // dawn
    ],
    last: 'Dawn breaks!', done: 'The road is safe!',
  },
  {
    id: 'terraces', name: 'The Drowned Terraces', land: 1, sun: [0.86, 0.46, -0.52],
    blurb: 'When the bell rings, the water rises. Fire dies over it, and heavy hits send out waves.',
    waves: [
      [{ stalker: 2, wisp: 1 }, { stalker: 2, lily: 1 }, { stalker: 2, wisp: 2, lily: 1 }],
      [{ carrier: 1, wisp: 3 }, { stalker: 3, lily: 1 }, { carrier: 1, stalker: 2, lily: 1, wisp: 1 }],
      [{ brute: 1, stalker: 3 }, { dancer: 1, lily: 1 }, { carrier: 1, warden: 1, stalker: 2, lily: 1 }, { brute: 1, carrier: 1, stalker: 2, caster: 1 }],
      [{ stalker: 4, warden: 1, lily: 1 }, { dancer: 1, carrier: 1, wisp: 2 }, { brute: 2, lily: 1 }, { dancer: 2 }, { brute: 1, dancer: 1, stalker: 3, lily: 1 }],
      [{ eater: 1 }],
    ],
    ambush: [null, { stalker: 3 }, { lily: 1, wisp: 3 }, { carrier: 1, stalker: 2 }, { dancer: 1 }],
    extra: { stalker: 1, lily: 1 }, calls: [{ stalker: 2, lily: 1 }, { carrier: 1, stalker: 2 }],
    said: [
      'My village grew rice here, before the water came.',
      'Hear the bell? Keep to the high ground when it rings.',
      'They took the bell from our tower. The water has not slept since.',
      'The rain is thinning. We are close.',
      'It swallowed the bell whole. Listen, it is under us.',
    ],
    sky: [
      [[1.0, 0.94, 0.95], [0.02, 0.0, 0.02], 0.12, 0.75],
      [[0.94, 0.82, 0.88], [0.03, 0.0, 0.05], 0.3, 1],
      [[0.78, 0.72, 0.90], [0.03, 0.01, 0.07], 0.55, 1],
      [[0.56, 0.62, 0.88], [0.01, 0.03, 0.10], 0.85, 0.7],
      [[0.52, 0.64, 0.92], [0.01, 0.04, 0.10], 0.9, 0.35],
      [[0.70, 0.84, 1.06], [0.02, 0.04, 0.08], 0.7, 0], // a clear moon
    ],
    // How long the low ground stays dry and drowned, in seconds. The first gate is gentle, and the last one is fought in the water
    tide: [{ low: 15, high: 11 }, { low: 15, high: 12 }, { low: 13, high: 13 }, { low: 12, high: 14 }, { low: 10, high: 15 }],
    last: 'The water sleeps!', done: 'The bell is home!',
  },
];

// What has been finished, kept between visits
export class Progress {
  constructor(store = localStorage) {
    this.store = store; this.best = LEVELS.map(() => 0); this.stars = LEVELS.map(() => 0); this.grown = []; this.opened = false; // opened: the padlock has been seen to spring open
    const d = this.read(); this.last = Number.isInteger(d.last) && this.open(d.last) ? d.last : 0;
  }
  // Takes in what is stored, here or by another tab, and ignores anything that is not a real time or grade
  read() {
    let d; try { d = JSON.parse(this.store.getItem('levels')); } catch { /* unreadable: start over */ } d ??= {};
    const real = (t) => typeof t === 'number' && t > 0 && t < 1e7, old = +this.store.getItem('best'); // `best` is from before there were levels
    LEVELS.forEach((_, i) => { const t = d.best?.[i], n = d.stars?.[i]; if (real(t) && !(this.best[i] < t && this.best[i])) this.best[i] = t; if ([1, 2, 3].includes(n)) this.stars[i] = Math.max(this.stars[i], n); });
    if (real(old) && !this.best[0]) this.best[0] = old;
    if (Array.isArray(d.grown)) this.grown = d.grown.filter((g) => typeof g === 'string'); this.opened ||= d.opened === true; return d;
  }
  done(i) { return this.best[i] > 0; }
  open(i) { return i === 0 || (i > 0 && i < LEVELS.length && this.done(i - 1)); }
  shown(i) { return this.done(i) ? Math.max(1, this.stars[i]) : 0; } // a finish always earns a star
  get fresh() { return this.open(1) && !this.opened && !this.done(1); } // road 2 is open, but its padlock has not been seen to open
  // Returns true for a new best time
  finish(i, time, stars, grown) {
    const best = !this.best[i] || time < this.best[i]; if (best) this.best[i] = time; if (i === 0) this.store.setItem('best', this.best[0]);
    this.stars[i] = Math.max(this.stars[i], stars); this.grown = grown; this.save(); return best;
  }
  save() { this.store.setItem('levels', JSON.stringify({ best: this.best, stars: this.stars, grown: this.grown, last: this.last, opened: this.opened })); }
}
