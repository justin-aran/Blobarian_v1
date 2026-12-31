// Makes a text very short, using letters and digits only, and back again. The browser's own packer is missing on older phones and poor at
// texts this small, so this one guesses each next bit from the letters before it, having first read an example of what our saves look like.
// NEVER change anything in this file once players hold codes: the same guesses must be made on both sides. A better packer gets a new tag.
const READ = '\0Bnull\0C{"food":{"shadow":120,"ember":64,"stone":35,"tide":208},"seen":{"shadow":120,"ember":64,"stone":35,"tide":208}}\0H{"since":0,"of":{"wisp":{"n":0,"g":0,"m":0,"s":0,"f":0},"caster":{"n":0,"g":0,"m":0,"s":0,"f":0},"warden":{"n":0,"g":0,"m":0,"s":0,"f":0},"brute":{"n":0,"g":0,"m":0,"s":0,"f":0},"dancer":{"n":0,"g":0,"m":0,"s":0,"f":0},"boss":{"n":0,"g":0,"m":0,"s":0,"f":0},"stalker":{"n":0,"g":0,"m":0,"s":0,"f":0},"lily":{"n":0,"g":0,"m":0,"s":0,"f":0},"carrier":{"n":0,"g":0,"m":0,"s":0,"f":0},"eater":{"n":0,"g":0,"m":0,"s":0,"f":0}}}\0'
  + 'D{"glims":60,"owned":["body/mint","body/sky","body/rose","body/moon","sprout/daisy","sprout/clover","sprout/lamp","eyes/sleepy","eyes/star","sash/river","sash/festival","sash/gold","trail/petals","trail/drops","trail/notes"],"worn":{"body":"mint","sprout":"daisy","eyes":"sleepy","sash":"river","trail":"petals"}}\0'
  + 'E1\0FSlime\0G{"n":1}\0H{"since":14,"of":{"wisp":{"n":143,"g":2,"m":1,"s":1,"f":0},"caster":{"n":38,"g":0,"m":1,"s":1,"f":0},"warden":{"n":29,"g":1,"m":1,"s":1,"f":0},"brute":{"n":26,"g":0,"m":1,"s":1,"f":0},"dancer":{"n":17,"g":0,"m":1,"s":0,"f":0},"boss":{"n":6,"g":0,"m":1,"s":1,"f":0},"stalker":{"n":71,"g":1,"m":1,"s":1,"f":0},"lily":{"n":24,"g":0,"m":1,"s":0,"f":0},"carrier":{"n":12,"g":0,"m":1,"s":0,"f":0},"eater":{"n":3,"g":0,"m":1,"s":0,"f":0}}}\0I{"runs":[[20819,20823],[20825,20825]],"old":0}\0'
  + 'J{"best":7,"sack":null,"paid":{"id":"mjv3k0qz1x8c2p","food":{"shadow":21,"ember":14,"stone":9,"tide":17},"glims":85}}\0J{"best":12,"sack":{"id":"mk0a7r4d9e5h6n","food":{"shadow":0,"ember":0,"stone":0,"tide":0},"glims":0},"paid":null}\0'
  + 'A{"best":[0,0],"stars":[0,0],"grown":[],"last":0,"opened":false}\0B418.2500000000196\0A{"best":[612.5666666666711,745.3333333333451],"stars":[3,2],"grown":["edge","gullet","taste","gale","third","wild","river","feet","vigour","thirst","shelter","rain","shell"],"last":1,"opened":true}\0'
  + 'C{"food":{"shadow":0,"ember":0,"stone":0,"tide":0},"seen":{"shadow":0,"ember":0,"stone":0,"tide":0},"skin":0}\0D{"glims":60,"owned":[],"worn":{"body":"peach","sprout":"leaves","eyes":"round","sash":"none","trail":"none"}}\0E1\0F';

// Only + - * / from here on: every browser agrees on those to the last digit, but not on Math.exp
const chance = (x) => { x = x > 14 ? 14 : x < -14 ? -14 : x; const y = -x / 1024; let e = 1 + y + (y * y) / 2; for (let i = 0; i < 10; i++) e *= e; return 1 / (1 + e); };
let lean = null; // the other way round, looked up
const LEAN = () => { if (lean) return lean; lean = new Float64Array(4097); for (let i = 0; i <= 4096; i++) { const p = (i + 0.5) / 4097; let a = -14, b = 14; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (chance(m) < p) a = m; else b = m; } lean[i] = (a + b) / 2; } return lean; };

const ROOM = 19, MANY = 8;
class Guess {
  constructor() {
    this.p = new Float32Array(1 << ROOM).fill(0.5); this.n = new Uint8Array(1 << ROOM); this.w = new Float64Array(MANY * 256).fill(0.35); this.base = new Int32Array(MANY); this.at = new Int32Array(MANY); this.s = new Float64Array(MANY);
    this.h = [0, 0, 0, 0, 0, 0]; this.field = 0; this.word = 0; this.name = 0; this.since = 0; this.c = 1; this.lean = LEAN(); this.look();
    for (const b of new TextEncoder().encode(READ)) for (let i = 7; i >= 0; i--) { this.next(); this.learn((b >> i) & 1); }
  }
  look() { const [a, b, c, d, e, f] = this.h, mix = (...l) => l.reduce((x, y) => { x = Math.imul(x ^ y, 0x5bd1e995); return x ^ (x >>> 15); }, 0x9747b28c); [mix(1, this.field), mix(2, a), mix(3, a, b), mix(4, a, b, c), mix(5, a, b, c, d), mix(6, a, b, c, d, e, f), mix(7, this.name, this.since), mix(8, this.word, a)].forEach((v, i) => { this.base[i] = v; }); }
  next() {
    let dot = 0; const set = this.c * MANY;
    for (let i = 0; i < MANY; i++) { let x = Math.imul(this.base[i] ^ Math.imul(this.c, 0x9e3779b1), 0x5bd1e995); x = (x ^ (x >>> 13)) >>> (32 - ROOM); this.at[i] = x; const n = this.n[x]; dot += this.w[set + i] * (this.s[i] = n ? this.lean[Math.floor(this.p[x] * 4096)] * (n > 3 ? 1.2 : 0.6 + n * 0.15) : 0); }
    return (this.g = chance(dot));
  }
  learn(bit) {
    const off = (bit - this.g) * 0.04, set = this.c * MANY;
    for (let i = 0; i < MANY; i++) { const x = this.at[i], n = this.n[x]; this.w[set + i] += off * this.s[i]; this.p[x] += (bit - this.p[x]) / (n + 1.4); if (n < 24) this.n[x]++; }
    this.c = this.c * 2 + bit; if (this.c < 256) return;
    const b = this.c - 256; this.c = 1; if (!this.h[0]) { this.field = b; this.name = b; this.since = 0; } this.h.pop(); this.h.unshift(b); // the letter after a gap says which key this is
    if (b === 34) { if (this.word) this.name = this.word ^ this.field; this.word = 0; this.since = 0; } else { this.word = b > 96 && b < 123 ? Math.imul(this.word ^ b, 0x01000193) | 1 : 0; this.since = Math.imul(this.since ^ (b > 47 && b < 58 ? 48 : b), 0x01000193) | 0; } this.look();
  }
}
const part = (lo, hi, p) => lo + Math.floor((hi - lo) * Math.min(65535, Math.max(1, Math.floor(p * 65536))) / 65536);
export function squeeze(bytes) {
  const g = new Guess(), out = []; let lo = 0, hi = 0xffffffff;
  for (const b of bytes) for (let i = 7; i >= 0; i--) { const bit = (b >> i) & 1, m = part(lo, hi, g.next()); if (bit) hi = m; else lo = m + 1; g.learn(bit); while ((lo ^ hi) >>> 24 === 0) { out.push(hi >>> 24); lo = (lo << 8) >>> 0; hi = ((hi << 8) | 255) >>> 0; } }
  if (lo > 0) out.push((lo >>> 24) + 1); while (out.length && !out[out.length - 1]) out.pop(); return Uint8Array.from(out); // what is cut off here reads as noughts
}
// Reads until `done(byte)` says so. Gives nothing if that takes more than `most` bytes
export function unsqueeze(packed, most, done) {
  const g = new Guess(), out = []; let lo = 0, hi = 0xffffffff, at = 4, x = 0; for (let i = 0; i < 4; i++) x = ((x << 8) | (packed[i] ?? 0)) >>> 0;
  while (out.length < most) {
    if (at > packed.length + 8) return null; let b = 0; for (let i = 0; i < 8; i++) { const m = part(lo, hi, g.next()), bit = x <= m ? 1 : 0; if (bit) hi = m; else lo = m + 1; g.learn(bit); b = b * 2 + bit; while ((lo ^ hi) >>> 24 === 0) { lo = (lo << 8) >>> 0; hi = ((hi << 8) | 255) >>> 0; x = ((x << 8) | (packed[at++] ?? 0)) >>> 0; } }
    out.push(b); if (done(b)) return Uint8Array.from(out);
  }
  return null;
}

/* ------------------------------------------- bytes as letters and digits: 32 bytes are 43 of them */
const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', FULL = 32, WIDE = 43, long = (n) => Math.ceil((n * 8) / 5.954196310386875);
export function letters62(bytes) {
  let s = ''; for (let i = 0; i < bytes.length; i += FULL) {
    const d = [...bytes.subarray(i, i + FULL)]; let t = ''; for (let k = long(d.length); k--;) { let r = 0; for (let j = 0; j < d.length; j++) { r = r * 256 + d[j]; d[j] = Math.floor(r / 62); r %= 62; } t = ABC[r] + t; } s += t;
  } return s;
}
export function bytes62(s) {
  const out = []; for (let i = 0; i < s.length; i += WIDE) {
    const t = s.slice(i, i + WIDE), n = Math.floor((t.length * 5.954196310386875) / 8), d = new Array(n).fill(0); if (!n || long(n) !== t.length) return null;
    for (const c of t) { let r = ABC.indexOf(c); if (r < 0) return null; for (let j = n - 1; j >= 0; j--) { r += d[j] * 62; d[j] = r & 255; r >>= 8; } if (r) return null; } out.push(...d);
  } return Uint8Array.from(out);
}
export const crc = (bytes) => { let c = -1; for (const b of bytes) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
