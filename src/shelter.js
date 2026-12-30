// A dome of jelly the slime throws over the traveller. Nothing gets through while it holds.
import * as THREE from 'three';
import { glsl, shared, terrainHeight } from './paint.js';

// Stronger than the flavours' own colours, so the three shelters are told apart at a glance
const PLAIN = ['#40a89e', '#dbffe0'], FED = { shadow: ['#4a2f8c', '#b79cf5'], ember: ['#d8301a', '#ffa03c'], stone: ['#5f4a3c', '#d9c3a0'], tide: ['#1c6fb4', '#a5e8ff'] };

export class Shelter {
  constructor(scene) {
    this.x = 0; this.v = 0; this.flash = 0; this.up = false; this.open = 1; this.gone = 1; this.fly = 1; this.way = 1;
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1.55, 48, 32), new THREE.ShaderMaterial({
      uniforms: { ...shared, uFlash: { value: 0 }, uLeft: { value: 1 }, uDeep: { value: new THREE.Color('#40a89e') }, uPale: { value: new THREE.Color('#dbffe0') }, uFed: { value: 0 }, uOpen: { value: 1 }, uGone: { value: 0 } }, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vN, vW, vL; uniform float uFlash; ${glsl}
        void main() { vL = position; vec3 p = position + normal * sin(uTime * 3.0 + position.y * 4.0 + atan(position.x, position.z) * 3.0) * (0.025 + uFlash * 0.09);
          vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vN, vW, vL; uniform float uFlash, uLeft, uFed, uOpen, uGone; uniform vec3 uDeep, uPale; ${glsl}
        void main() {
          vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float edge = 1.0 - abs(dot(n, v)), a = atan(vL.x, vL.z);
          float brush = fbm(vec2(a * 5.0, vL.y * 6.0)) - 0.5;
          float rim = smoothstep(0.66, 0.70, edge + brush * 0.28);
          float band = abs(fract(vL.y * 0.9 + a / 6.2832 * 2.0 - uTime * 0.35) - 0.5);          // strokes winding up it
          float wind = step(band, 0.035 + brush * 0.07 + uFlash * 0.05 + uFed * (0.035 + 0.02 * sin(uTime * 6.0)));
          float shine = step(0.95, dot(n, normalize(uSun + v)) + brush * 0.06);
          // Gained: it wells up from the ground, with a wet bright edge. Lost: holes open in it and eat it away
          float lip = 0.0, front = uOpen * 1.2 - 0.06 + 0.035 * sin(a * 5.0 + uTime * 9.0) + 0.02 * sin(a * 11.0), h = (vL.y + 0.9) / 2.45; if (h > front) discard; if (uOpen < 1.0) lip = step(front - 0.1, h);
          if (uGone > 0.0) { float hole = fbm(vec2(a * 1.6, vL.y * 1.7) + 7.0), eat = mix(0.16, 0.86, uGone); if (hole < eat) discard; lip = max(lip, step(hole, eat + 0.05)); }
          if (max(max(max(rim, wind), shine), lip) < 0.5) discard;
          if (uLeft < 1.0 && fract(uTime * 4.0) > 0.35 + uLeft * 0.65) discard;                  // flickers before it goes
          vec3 col = mix(uDeep, uPale, clamp(0.35 + brush + n.y * 0.5 + shine, 0.0, 1.0));
          gl_FragColor = vec4(mix(col, vec3(1.0, 0.98, 0.86), max(uFlash, lip)), 0.6); }`,
    }));
    this.mesh.visible = false; scene.add(this.mesh);
    // Drops of it: they fly in and join when it is made, and fly apart when it bursts. Moved by the graphics card
    const N = 70, g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4); for (let i = 0; i < N; i++) { seed[i * 4] = i / N; seed[i * 4 + 1] = ((i * 0.618) % 1); seed[i * 4 + 2] = Math.random(); seed[i * 4 + 3] = Math.random(); }
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iS', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
    this.bits = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 }, uWay: { value: 1 }, uDeep: this.mesh.material.uniforms.uDeep, uPale: this.mesh.material.uniforms.uPale },
      vertexShader: `attribute vec4 iS; varying vec2 vP; varying float vC; uniform float uK, uWay;
        void main() { vP = position.xy; vC = iS.z; float a = iS.y * 6.2832, y = mix(-0.35, 1.0, iS.x), q = sqrt(1.0 - y * y); vec3 d = vec3(sin(a) * q, y, cos(a) * q), p; float size = 0.07 + 0.12 * iS.w;
          if (uWay > 0.0) { float k = uK; p = d * (1.55 + (1.0 + 1.9 * iS.z) * (1.0 - pow(1.0 - k, 2.2))); p.y += (0.9 + iS.w) * k - 3.4 * k * k; size *= min(1.0, k * 14.0) * (1.0 - k * k); }
          else { float k = clamp(uK * 1.5 - iS.x * 0.5, 0.0, 1.0), e = k * k * (3.0 - 2.0 * k), t = a + (1.0 - e) * 1.9; vec3 from = vec3(sin(t) * (2.9 + iS.z), -0.7, cos(t) * (2.9 + iS.z)); p = mix(from, vec3(sin(t) * q, y, cos(t) * q) * 1.55, e); p.y += sin(e * 3.1416) * 0.6; size *= min(1.0, k * 6.0) * (1.0 - smoothstep(0.85, 1.0, k)); }
          vec4 v = modelViewMatrix * vec4(p, 1.0); v.xy += position.xy * size; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 vP; varying float vC; uniform vec3 uDeep, uPale; void main() { float r = length(vP); if (r > 1.0) discard; vec3 c = r > 0.74 ? uDeep : mix(uDeep, uPale, 0.35 + 0.5 * vC); if (length(vP - vec2(-0.28, 0.32)) < 0.24) c = vec3(1.0, 0.98, 0.9); gl_FragColor = vec4(c, 0.5); }` }));
    this.bits.frustumCulled = false; this.bits.visible = false; scene.add(this.bits);
  }
  forget() { this.up = false; this.gone = this.fly = 1; this.mesh.visible = this.bits.visible = false; } // a new try: gone without a scene
  // fed: the flavour it was given, if any. burst: called when it is lost, or null if nobody should notice
  update(dt, at, left, fed = null, burst = () => {}) {
    if (left > 0 && fed !== this.fed) { this.fed = fed; const u = this.mesh.material.uniforms, c = FED[fed] ?? PLAIN; u.uDeep.value.set(c[0]); u.uPale.value.set(c[1]); u.uFed.value = fed ? 1 : 0; }
    const h = Math.min(dt, 0.033), on = left > 0;
    if (on && !this.up) { this.up = true; this.open = 0; this.gone = 0; this.x = 0.72; this.v = 3; this.fly = 0; this.way = -1; }
    if (!on && this.up) { this.up = false; this.gone = burst ? 0.01 : 1; this.fly = burst ? 0 : 1; this.way = 1; this.v = 2.4; this.flash = Math.max(this.flash, 0.5); burst?.(); }
    this.open = Math.min(1, this.open + dt / 0.5); if (!this.up) this.gone = Math.min(1, this.gone + dt / 0.36); this.fly = Math.min(1, this.fly + dt / (this.way > 0 ? 0.75 : 0.5));
    this.v += (((on ? 1 : 1.16) - this.x) * 170 - this.v * 13) * h; this.x = Math.max(0, this.x + this.v * h); this.flash *= Math.exp(-7 * dt);
    this.mesh.visible = this.up || this.gone < 1; this.bits.visible = this.fly < 1; this.mesh.scale.setScalar(Math.max(0.001, this.x)); this.mesh.position.set(at.x, terrainHeight(at.x, at.z) + 0.85, at.z);
    const u = this.mesh.material.uniforms; u.uFlash.value = this.flash; u.uLeft.value = left > 0 ? Math.min(1, left) : 1; u.uOpen.value = this.open; u.uGone.value = this.up ? 0 : this.gone;
    this.bits.position.copy(this.mesh.position); this.bits.material.uniforms.uK.value = this.fly; this.bits.material.uniforms.uWay.value = this.way;
  }
}
