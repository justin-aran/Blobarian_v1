// The light, the grass's tones, the path and the tufts, painted from above onto one sheet.
// Every blade of grass and every bit of ground looks its place up there instead of working it all out again.
// The sheet wraps round, so walking on only ever needs its far edge painted anew. It is gone over a strip at a time.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { glsl, poolAt, shared, REACH, SHEET } from './paint.js';
import { lite } from './touch.js';

const N = lite ? 1024 : 2048, STRIPS = lite ? 32 : 16;
export class GroundSheet {
  constructor() {
    this.to = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    this.mid = new THREE.Vector2(1e6, 0); this.seen = Array.from({ length: STRIPS }, () => new THREE.Vector2(1e6, 0)); this.strip = 0;
    const { uSheet, uSheetAt, ...rest } = shared;
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { ...rest, uMid: { value: this.mid } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vAt; uniform vec2 uMid; ${glsl}
        void main() { vec2 p = vAt * ${SHEET}.0; p += floor((uMid - p) / ${SHEET}.0 + 0.5) * ${SHEET}.0; gl_FragColor = vec4(sunPool(p) * castShadow(p), fbm(p * vec2(0.5, 0.7)), pathEdge(p), noise(p * 0.23 + 5.0)); }` }));
  }
  ready(r) {
    const h = shared.uHero.value, t = this.to, far = this.seen.some((s) => Math.abs(s.x - h.x) > SHEET / 2 - REACH || Math.abs(s.y - h.z) > SHEET / 2 - REACH);
    shared.uPool.value = poolAt(h.x, h.z); this.mid.set(h.x, h.z);
    const auto = r.autoClear; r.autoClear = false; r.setRenderTarget(t); t.scissorTest = !far; // all of it at once only after a jump to somewhere else
    if (far) this.seen.forEach((s) => s.copy(this.mid)); else { this.seen[this.strip].copy(this.mid); t.scissor.set((this.strip * N) / STRIPS, 0, N / STRIPS, N); r.setRenderTarget(t); this.strip = (this.strip + 1) % STRIPS; }
    this.quad.render(r); r.autoClear = auto; r.setRenderTarget(null); t.scissorTest = false;
    shared.uSheet.value = t.texture; shared.uSheetAt.value.copy(this.mid);
  }
  dispose() { this.to.dispose(); this.quad.material.dispose(); this.quad.dispose(); }
}
