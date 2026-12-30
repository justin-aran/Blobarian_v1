// The music made visible: petals in the wake of a cut, streaks and painted notes where it lands,
// and a flower of ink across the ground under a finishing move.
import * as THREE from 'three';
import { terrainHeight } from './paint.js';

const PETAL = 0, NOTE = 1, STREAK = 2, DROP = 3, N = 300;
const TUNE = ['#ffd45a', '#ff9a5a', '#ff7a8a', '#c99af0', '#7fc8f0', '#7fe0b8']; // one colour for each step of a phrase
const pick = (l) => l[Math.floor(Math.random() * l.length)], spread = (k) => (Math.random() - 0.5) * 2 * k;

export class Flourish {
  constructor(scene) {
    const g = (this.geo = new THREE.InstancedBufferGeometry()), make = () => new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = make(); this.b = make(); this.c = make(); // place and size, colour and turn, speed and shape
    g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.setAttribute('iC', this.c); g.instanceCount = N;
    const m = (this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: `attribute vec4 iA, iB, iC; varying vec2 vUv; varying vec3 vC; varying float vK, vS;
        void main() { vUv = position.xy; vC = iB.rgb; vK = iC.w; vS = iB.w;
          vec2 d = (viewMatrix * vec4(iC.xyz, 0.0)).xy; float a = iC.w > 1.5 ? atan(d.y, d.x) : iB.w;
          vec2 q = position.xy * (iC.w > 2.5 ? vec2(1.35, 0.8) : iC.w > 1.5 ? vec2(1.0, 0.09) : vec2(1.0));
          vec4 v = viewMatrix * vec4(iA.xyz, 1.0); v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * q * iA.w; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vC; varying float vK, vS;
        void main() { vec2 p = vUv; float on; vec3 c = vC;
          if (vK < 0.5) { on = step(abs(p.y + 0.18 * p.x * p.x), 0.42 * (1.0 - p.x * p.x) * (1.0 - 0.35 * p.x)); c = mix(c, vec3(1.0, 0.98, 0.9), step(abs(p.y + 0.18 * p.x * p.x), 0.05)); }
          else if (vK < 1.5) {
            vec2 h = p - vec2(-0.26, -0.6); h = mat2(0.9, -0.42, 0.42, 0.9) * h;
            on = step(length(h / vec2(0.40, 0.27)), 1.0);
            on = max(on, step(abs(p.x - 0.07), 0.055) * step(-0.6, p.y) * step(p.y, 0.85));
            float x = p.x - 0.07; on = max(on, step(0.0, x) * step(x, 0.5) * step(abs(p.y - (0.72 - 0.35 * x - 1.5 * x * x)), 0.15 * (1.0 - x * 1.6)));
          } else if (vK < 2.5) { on = step(abs(p.y), (1.0 - abs(p.x)) * 0.9); c = mix(vec3(1.0), c, smoothstep(0.0, 0.5, abs(p.y))); }
          else { on = step(abs(p.y), 0.8 * sqrt(max(0.0, 1.0 - p.x * p.x)) * smoothstep(-1.1, 0.7, p.x)); c = mix(c, vec3(1.0, 0.97, 0.9), 0.55 * step(length(p - vec2(0.42, 0.3)), 0.17)); } // a drop of ink, round in front with a tail behind
          if (on < 0.5) discard; gl_FragColor = vec4(c, 0.5); }`,
    }))); m.frustumCulled = false; scene.add(m);
    this.bits = Array.from({ length: N }, () => ({ life: 0, max: 1, size: 0, kind: 0, p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), c: new THREE.Color(), r: 0, w: 0, g: 0, drag: 0 })); this.next = 0;

    this.clock = 0; this.struck = -1; this.many = 0;
    this.flowers = [0, 0, 0, 1, 1, 1].map((ripple) => { // three flowers, and three ripples running out through the grass
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        uniforms: { uRipple: { value: ripple }, uK: { value: 0 }, uSeed: { value: 0 }, uEdge: { value: new THREE.Color() }, uCore: { value: new THREE.Color() } }, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vUv; uniform float uRipple, uK, uSeed; uniform vec3 uEdge, uCore;
          float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
          float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
          void main() {
            float r = length(vUv), a = atan(vUv.y, vUv.x) + uSeed, grow = 1.0 - pow(1.0 - min(uK * 2.6, 1.0), 3.0), n = noise(vUv * 9.0 + uSeed);
            if (uRipple > 0.5) { // two thin brushed rings that break into tufts as they spread
              float tuft = noise(vec2(cos(a), sin(a)) * 7.0 + uSeed) * 0.6 + noise(vec2(cos(a), sin(a)) * 23.0) * 0.4, wide = 0.045 * (1.0 - uK), far = grow * 0.9 + (tuft - 0.5) * 0.07;
              if (min(abs(r - far), abs(r - far * 0.72) + 0.02) > wide || tuft < uK * 0.85) discard;
              gl_FragColor = vec4(mix(uEdge, uCore, step(r, far)), 0.8); return; }
            float outer = grow * (0.50 + 0.42 * pow(abs(cos(a * 4.0)), 0.7)) + (n - 0.5) * 0.07, inner = grow * (0.26 + 0.20 * pow(abs(sin(a * 4.0)), 0.7));
            float line = step(abs(r - outer), 0.045), petal = step(r, outer) * step(outer * (0.84 + (n - 0.5) * 0.16), r), heart = step(r, inner) * step(inner * 0.76, r), vein = step(abs(sin(a * 4.0)), 0.07) * step(inner, r) * step(r, outer);
            if (max(max(line, petal), max(heart, vein)) < 0.5) discard;
            if (n < (uK - 0.35) * 1.7) discard;                                            // dries and flakes away
            gl_FragColor = vec4(mix(uEdge, uCore, max(max(line, vein), heart * 0.8)), 0.72); }`, // mostly open, so danger circles and feet show through
      })); f.visible = false; f.k = 1; scene.add(f); return f;
    }); this.turn = 0;
  }
  put(kind, x, y, z, vx, vy, vz, colour, size, life, { g = 0, drag = 1.5, spin = 3 } = {}) {
    const b = this.bits[(this.next = (this.next + 1) % N)];
    b.kind = kind; b.p.set(x, y, z); b.v.set(vx, vy, vz); b.c.set(colour); b.size = size; b.life = b.max = life; b.g = g; b.drag = drag; b.r = kind === NOTE ? spread(0.25) : Math.random() * 6.28; b.w = kind === NOTE ? spread(0.7) : spread(spin);
  }
  // Petals pulled along behind a cut
  wake(p, heading, m, colours) {
    const way = Math.sign(m.a[1] - m.a[0]) || 1, n = m.end ? 12 : 6, flat = Math.abs(m.roll) < 1;
    for (let i = 0; i < n; i++) { const a = heading + way * (i / (n - 1) - 0.5) * 2.6, r = 1.1 + Math.random() * 0.9, s = 2.2 + Math.random() * 2; this.put(PETAL, p.x + Math.sin(a) * r, p.y + 0.1 + (flat ? Math.sin((i / n) * 3.1) * 0.4 : (i / n) * 1.6), p.z + Math.cos(a) * r, Math.cos(a) * way * s, 0.8 + Math.random() * 1.2, -Math.sin(a) * way * s, pick(colours), 0.07 + Math.random() * 0.05, 0.8 + Math.random() * 0.5, { g: 0.9 }); }
  }
  // Where a blow lands: streaks along it, drops of ink, and the note it played
  hit(at, dx, dz, step, heavy) {
    this.many = this.clock === this.struck ? this.many + 1 : 0; this.struck = this.clock; const crowd = this.many > 1; // a blow through a crowd paints the first two in full and the rest lightly
    for (let i = 0; i < (crowd ? 2 : heavy ? 9 : 5); i++) { const s = 7 + Math.random() * 8, up = spread(3.5); this.put(STREAK, at.x, at.y + spread(0.2), at.z, dx * s + spread(3), up, dz * s + spread(3), pick(['#ffe9b0', '#ff9a5a', '#ffffff']), 0.34 + Math.random() * (heavy ? 0.4 : 0.2), 0.2 + Math.random() * 0.12, { drag: 5 }); }
    for (let i = 0; i < (crowd ? 1 : heavy ? 6 : 3); i++) this.put(DROP, at.x, at.y, at.z, dx * 3 + spread(2), 1.5 + Math.random() * 2, dz * 3 + spread(2), TUNE[step % 6], 0.05 + Math.random() * 0.05, 0.5, { g: 9 });
    if (heavy && !crowd) this.ripple(at, 1.7);
    if (!crowd) this.put(NOTE, at.x + dx * 0.4 + spread(0.2), at.y + 0.95, at.z + dz * 0.4 + spread(0.2), dx * 0.8 + spread(0.4), 1.9, dz * 0.8 + spread(0.4), TUNE[step % 6], heavy ? 0.3 : 0.22, 0.95, { drag: 1.2 }); // above the head, clear of a foe's warning flash
  }
  // Petals spiral in as something gathers
  gather(p, h, colour, k) { for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = 1.9 - k * 0.5; this.put(i ? PETAL : DROP, p.x + Math.sin(a) * r, p.y + h + spread(0.7), p.z + Math.cos(a) * r, -Math.sin(a) * r * 1.8 + Math.cos(a) * 2, spread(0.4), -Math.cos(a) * r * 1.8 - Math.sin(a) * 2, pick([colour, '#fff6dc', colour]), 0.05 + Math.random() * 0.06, 0.5, { drag: 0 }); } }
  // A beaten foe comes apart as the ink it was painted with: heavy drops fall, petals drift up, and one last note leaves
  fall(at, size, robe) {
    const n = size > 1.5 ? 2 : 1;
    for (let i = 0; i < 9 * n; i++) { const a = i * 2.4, s = 1.4 + Math.random() * 2.6; this.put(DROP, at.x + spread(0.25), at.y + spread(0.5) * size, at.z + spread(0.25), Math.sin(a) * s, 1.8 + Math.random() * 2.4, Math.cos(a) * s, robe[i % 2], (0.05 + Math.random() * 0.08) * size ** 0.5, 0.75, { g: 8, drag: 0.6 }); }
    for (let i = 0; i < 9 * n; i++) { const a = i * 0.7 + spread(0.2), r = 0.25 + (i / 9) * 0.35; this.put(PETAL, at.x + Math.sin(a) * r, at.y - 0.6 + (i / 9) * 0.9, at.z + Math.cos(a) * r, Math.cos(a) * 1.7, 1.3 + Math.random(), -Math.sin(a) * 1.7, pick([robe[1], '#ffd9a0', '#ff9a6a']), 0.08 + Math.random() * 0.06, 1.1 + Math.random() * 0.5, { drag: 0.8 }); }
    this.put(NOTE, at.x, at.y + 0.7, at.z, 0, 2.3, 0, '#fff0c0', 0.26 * size ** 0.5, 1.2, { drag: 1 }); this.ripple(at, 1.5 * size);
  }
  // The grass gives way in a ring around a hard blow
  ripple(at, size) { this.lay(this.flowers[3 + (this.ring = ((this.ring ?? 0) + 1) % 3)], at, size, '#bfe25a', '#eef7b4'); }
  lay(f, at, size, edge, core) {
    const u = f.material.uniforms, y = terrainHeight(at.x, at.z);
    f.position.set(at.x, y + (u.uRipple.value ? 0.3 : 0.16), at.z); f.scale.set(size, 1, size); f.k = 0; f.visible = true; u.uK.value = 0; u.uSeed.value = Math.random() * 6; u.uEdge.value.set(edge); u.uCore.value.set(core);
    return y;
  }
  bloom(at, size, edge, core) {
    const y = this.lay(this.flowers[(this.turn = (this.turn + 1) % 3)], at, size * 0.82, edge, core);
    for (let i = 0; i < 6; i++) { const a = i * 1.047; this.put(NOTE, at.x + Math.sin(a) * 0.7, y + 0.8, at.z + Math.cos(a) * 0.7, Math.sin(a) * 3.4, 2.4, Math.cos(a) * 3.4, TUNE[i], 0.27, 1.15, { drag: 2 }); }
    for (let i = 0; i < 18; i++) { const a = i * 2.4, s = 2 + Math.random() * 3; this.put(PETAL, at.x + Math.sin(a), y + 0.3, at.z + Math.cos(a), Math.sin(a + 1.2) * s, 2 + Math.random() * 2.5, Math.cos(a + 1.2) * s, pick([edge, core, '#fff6dc']), 0.09 + Math.random() * 0.06, 1.1 + Math.random() * 0.5, { g: 1.4 }); }
  }
  update(dt) {
    this.clock += dt;
    this.bits.forEach((b, i) => {
      if (b.life > 0) { b.life -= dt; b.v.multiplyScalar(Math.exp(-b.drag * dt)); b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); b.r += b.w * dt; }
      const k = Math.max(0, b.life / b.max); this.a.setXYZW(i, b.p.x, b.p.y, b.p.z, b.size * Math.min(1, k * 3) * Math.min(1, (1 - k) * 12 + 0.3) * (k > 0 ? 1 : 0)); this.b.setXYZW(i, b.c.r, b.c.g, b.c.b, b.r); this.c.setXYZW(i, b.v.x, b.v.y, b.v.z, b.kind);
    });
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
    for (const f of this.flowers) if (f.visible) { f.k += dt / (f.material.uniforms.uRipple.value ? 0.55 : 0.95); f.material.uniforms.uK.value = f.k; if (f.k >= 1) f.visible = false; }
  }
}
