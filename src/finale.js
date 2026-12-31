// The ending: the five lanterns answer one by one, paper lanterns fill the sky, and the slime cannot keep still.
import * as THREE from 'three';
import { LEVELS } from './levels.js';
import { footing, glsl, pathX, shared, terrainHeight } from './paint.js';

const FIRST = 0.9, GAP = 0.42, TITLE = 3.35, CARD = 6.4, N = 70;
const CAM = new THREE.PerspectiveCamera();
const PALE = ['#ffcf5c', '#ff9a7a', '#fff6dc', '#f7a8bd', '#8fe0c8'];

// A flock of paper lanterns drifting up, moved entirely by the graphics card
function flock(scene) {
  const shape = new THREE.LatheGeometry([[0.2, -0.42], [0.36, -0.3], [0.44, 0], [0.36, 0.32], [0.18, 0.44], [0.001, 0.44]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const g = new THREE.InstancedBufferGeometry(); g.index = shape.index; g.attributes.position = shape.attributes.position; g.instanceCount = N;
  const seed = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seed[i] = Math.random();
  g.setAttribute('iS', new THREE.InstancedBufferAttribute(seed, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared, uT: { value: 0 } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iS; varying vec3 vL; varying float vS; uniform float uT; ${glsl}
      void main() { vL = position; vS = iS.w; float a = iS.x * 6.2832, r = 3.5 + 12.0 * sqrt(iS.y), age = max(0.0, uT - iS.z * 7.0), t = uTime + iS.w * 40.0;
        vec3 at = vec3(sin(a) * r + sin(t * 0.5) * 0.7, -1.0 + age * (1.25 + iS.w * 0.9), cos(a) * r - 5.0 + cos(t * 0.4) * 0.7);
        float lean = sin(t * 1.3) * 0.14, size = (0.75 + iS.w * 0.55) * min(1.0, age * 1.5);
        vec3 p = position * size; p.xy = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * p.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p + at, 1.0); }`,
    fragmentShader: `varying vec3 vL; varying float vS; ${glsl}
      void main() { float a = atan(vL.x, vL.z), n = fbm(vec2(a * 3.0, vL.y * 7.0) + vS * 20.0) - 0.5, lit = smoothstep(0.4, -0.45, vL.y + n * 0.4);
        vec3 c = mix(vec3(0.93, 0.42, 0.24), vec3(1.0, 0.80, 0.38), step(0.35, lit)); c = mix(c, vec3(1.0, 0.96, 0.74), step(0.72, lit));
        c = mix(c, vec3(0.62, 0.24, 0.17), step(abs(fract(vL.y * 4.5) - 0.5), 0.05) * 0.55); c = mix(c, vec3(0.35, 0.15, 0.14), step(0.37, abs(vL.y + 0.02)));
        gl_FragColor = vec4(c, 0.12); }`,
  }));
  m.frustumCulled = false; m.visible = false; scene.add(m); return m;
}

export class Finale {
  constructor(game, calm) { this.g = game; this.calm = calm; this.on = false; this.eye = new THREE.Vector3(); this.sky = flock(game.scene); }
  start(sum) {
    const g = this.g, { hero, traveller: tr } = g, p = tr.position;
    Object.assign(this, { on: true, t: 0, lit: 0, titled: false, carded: false, turn: 0.3, near: 0, fed: null, leapAt: 0.5, sprayAt: TITLE + 0.5, n: 0, sum });
    hero.become(false); hero.slime.joy = 1; tr.heading = 0.2;
    p.x = pathX(p.z) + 0.65; p.y = footing(p.x, p.z); const hz = p.z + 0.9, hx = pathX(hz) - 0.85; for (const [x, z] of [[0, 0.6], [-0.4, 1.6], [0.5, 1.5], [-0.9, 0.3]]) g.world.cutGrass(hx + x, hz + z, 0, 0); // a little room in the grass
    hero.position.set(hx, footing(hx, hz), hz); hero.heading = 0.25; // side by side, with the last gate behind them
    this.eye.set(p.x - 0.6, terrainHeight(p.x - 0.6, p.z + 0.3), p.z + 0.3); Object.assign(g.look, { yaw: 0, tilt: 0.12, wantDist: 7.6 });
    this.sky.position.set(p.x, p.y, p.z); this.sky.visible = true;
    if (g.shots.on) g.shots.cut({ hold: 600, yaw: [0.42, 0.42], pitch: 0.03, dist: 1.0, lift: 0.75 });
    const last = !g.mode && g.index === LEVELS.length - 1; // the last road's own way home is the Home button
    g.ui.$('#finale .alt:not(.go-home)').hidden = last; g.ui.$('#finale .go-home').hidden = !!g.mode; // a special journey's big button is already Home
    g.ui.finale(g.road.done);
  }
  // Someone in a hurry goes straight to the end card
  skip() { if (this.on && this.t > 0.8 && !this.carded) this.t = Math.max(this.t, CARD); }
  end() { if (!this.on) return; this.on = false; this.sky.visible = false; this.g.hero.slime.joy = 0; this.g.shots.clear(); this.g.ui.finaleOver(); }
  leap(big) { const g = this.g, s = g.hero.slime; g.leap = this.calm ? 3 : big ? 8.6 : 6.4; if (big && !this.calm) s.flipT = 0; s.stretchV += 6; g.cry('yay', { volume: 0.8, urgent: big }); }
  spray(x, y, z, n) { for (let i = 0; i < n; i++) { const a = i * 2.4, s = 1.5 + Math.random() * 4.5; this.g.flourish.put(i % 7 ? 0 : 1, x, y, z, Math.sin(a) * s, (Math.random() - 0.3) * 4, Math.cos(a) * s, PALE[i % 5], i % 7 ? 0.1 + Math.random() * 0.08 : 0.28, 2.2 + Math.random(), { g: 0.9, drag: 1.3 }); } }
  // Beside the end card stands your own slime, close enough to see all it became. On a narrow screen the card needs the room
  film(camera, dt) {
    if (!this.on || !this.carded) return; const wide = innerWidth >= 960 && innerWidth > innerHeight * 1.2; this.near = wide ? Math.min(1, this.near + dt / (this.calm ? 0.4 : 1.5)) : 0; if (!this.near) return;
    const k = THREE.MathUtils.smootherstep(this.near, 0, 1), h = this.g.hero.position, y = footing(h.x, h.z), fov = 34, dist = 5 * this.g.hero.slime.size, side = dist * Math.tan(fov * Math.PI / 360) * camera.aspect * 0.5;
    let up = y + 1.15; for (let i = 3; i <= 10; i++) for (const w of [0, 0.5, 1]) { const q = i / 10; up = Math.max(up, y + (terrainHeight(h.x + side * w * q, h.z + dist * q) + 0.12 - y) / q); } up = Math.min(up, y + 2.8); // over any bump in the road between them
    CAM.position.set(h.x + side, up, h.z + dist); CAM.lookAt(h.x + side, y + 0.62, h.z);
    camera.position.lerp(CAM.position, k); camera.quaternion.slerp(CAM.quaternion, k); camera.fov += (fov - camera.fov) * k; camera.updateProjectionMatrix();
  }
  update(dt) {
    if (!this.on) return;
    const g = this.g, p = this.eye; this.t += dt; const t = this.t;
    if (g.shots.shot) { const { smoothstep: s } = THREE.MathUtils, y = 0.42 - 0.34 * s(t, 0, 10), card = this.carded ? s(t, CARD, CARD + 1.6) : 0; g.shots.shot.yaw = [y, y]; g.shots.shot.lift = 0.75 + 0.45 * s(t, 2.2, 5) - 1.35 * card; g.shots.shot.dist = 1 + 0.3 * card; } // drifts round them and looks up, then makes room for the card
    this.sky.material.uniforms.uT.value = Math.max(0, t - FIRST) * (t > TITLE ? 1 : 0.7) + (t > TITLE ? (TITLE - FIRST) * -0.3 : 0);
    while (this.lit < 5 && t > FIRST + this.lit * GAP) {
      const i = this.lit++; g.ui.finaleLamp(i); g.sound.lantern(i);
      const q = g.traveller.position, a = -1.4 + i * 0.7; this.spray(q.x + Math.sin(a) * 2.2 - 0.6, p.y + 2.1, q.z - 0.8, 7);
      if (i % 2 === 0) this.leap(false);
    }
    if (!this.titled && t > TITLE) {
      this.titled = true; g.ui.finaleTitle(); g.sound.triumph(); this.leap(true); if (!this.calm) g.view.punch = 4;
      g.flourish.bloom(p, 4.6, '#ffb45a', '#fff6dc'); g.strokes.ring(p, 6, { edge: '#ffcf5c', core: '#ffffff' }); this.spray(p.x, p.y + 2.6, p.z - 0.5, 60); this.leapAt = t + 1.1;
    }
    if (this.carded) { const h = g.hero; h.heading += Math.atan2(Math.sin(this.turn - h.heading), Math.cos(this.turn - h.heading)) * (1 - Math.exp(-4 * dt)); this.turn = 0.3 + Math.sin((t - CARD) * 0.55) * 0.95; if (t > this.leapAt) { this.leapAt = t + 4.5; g.leap = 3.2; h.slime.stretchV += 4; g.cry('hop', { volume: 0.5 }); } } // it turns this way and that, so everything it grew can be seen
    if (!this.carded && t > TITLE && t > this.leapAt) { this.leapAt = t + 0.95 + Math.random() * 0.7; this.leap(++this.n % 3 === 0); }
    if (t > this.sprayAt) { const a = Math.random() * 6.28; this.sprayAt = t + 0.75 + Math.random() * 0.6; this.spray(p.x + Math.sin(a) * 4, p.y + 3.6 + Math.random() * 1.6, p.z - 3 + Math.cos(a) * 2, 24); g.sound.puff(); }
    // First the belly: what was eaten pours in. The end card waits until that has been seen
    if (!this.carded && t > CARD && !this.fed) { this.fed = 'pouring'; if (!g.showBelly?.(() => { this.fed = 'done'; })) this.fed = 'done'; }
    if (!this.carded && t > CARD && this.fed !== 'done') this.t = CARD + 0.01;
    else if (!this.carded && t > CARD) { this.carded = true; this.leapAt = t + 2; g.ui.finaleCard(this.sum); }
  }
}
