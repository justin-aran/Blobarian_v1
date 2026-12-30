// The blow that ends a gate's whole fight echoes: painted copies of the falling foe swell and fade in time with
// a chime, rings of air roll out over the grass, and colour drains away and comes back in a warm wave.
// `on` is true while it plays, and other highlights should stay out of its way.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const { clamp, smoothstep } = THREE.MathUtils;
const LEN = 2, BREATH = 0.15; // two seconds, whatever is pressed; the first of it is a held breath in silence, before the drop
const BEATS = 4, FAR = new THREE.Vector3();

export class LastHit {
  constructor(game, calm) {
    Object.assign(this, { g: game, calm, on: false, t: 0, len: LEN, pre: 0, gap: 0.38, big: false, seen: null, cold: true, at: new THREE.Vector3(), foe: null, then: null });
    game.finish.echo = this;
    this.pic = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.ghost = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); // the foe alone, as it was when struck
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { tPic: { value: this.pic.texture }, tGhost: { value: this.ghost.texture }, tDepth: { value: game.finish.main.depthTexture }, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uHit: { value: new THREE.Vector3() }, uAt: { value: new THREE.Vector3() }, uFrom: { value: new THREE.Vector3() }, uAspect: { value: 1 }, uT: { value: 99 }, uGap: { value: 0.38 }, uLen: { value: 1.5 }, uReach: { value: 7 }, uRoom: { value: 0.4 }, uMove: { value: 1 }, uFoot: { value: 0 }, uLight: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', depthTest: false, depthWrite: false,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D tPic, tGhost, tDepth; uniform mat4 uInv; uniform vec3 uEye, uHit, uAt, uFrom; uniform float uAspect, uT, uGap, uLen, uReach, uRoom, uMove, uLight, uFoot;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        vec3 hue(int i) { return i == 0 ? vec3(0.97, 0.42, 0.34) : i == 1 ? vec3(1.0, 0.72, 0.28) : i == 2 ? vec3(0.32, 0.74, 0.70) : vec3(0.62, 0.50, 0.90); }
        void main() {
          float z = texture2D(tDepth, vUv).x; vec4 w = uInv * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); w.xyz /= w.w;
          bool sky = z > 0.99999; vec2 flat_ = w.xz - uHit.xz; float r = sky ? 90.0 : length(flat_), away = sky ? 90.0 : length(w.xyz - uEye);
          // Rings lie on a flat sheet at the foe's feet, so blades of grass do not break them into dots
          vec4 ray = uInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 to = normalize(ray.xyz / ray.w - uEye); float drop = uEye.y - uFoot, fall = to.y < -0.004 ? drop / -to.y : 400.0; vec2 spot = uEye.xz + to.xz * fall - uHit.xz;
          float ring = length(spot), thin = min(fwidth(ring), 0.8), open = (1.0 - smoothstep(0.4, 1.0, fall - away)) * step(fall, 90.0);
          vec2 side = (vUv - uAt.xy) * vec2(uAspect, 1.0), dir = side / max(length(side), 0.02);
          float a = atan(spot.y, spot.x), tuft = noise(vec2(cos(a), sin(a)) * 6.0) * 0.6 + noise(vec2(cos(a), sin(a)) * 21.0) * 0.4;
          // Rings of air, one to a beat, each wider and softer than the last
          vec2 push = vec2(0.0); float line = 0.0, body = 0.0; vec3 tone = vec3(0.0);
          for (int i = 0; i < ${BEATS}; i++) {
            float n = float(i), k = clamp((uT - n * uGap) / (uGap * 2.3), 0.0, 1.0); if (k <= 0.0 || k >= 1.0) continue;
            float far = uReach * (1.0 - pow(1.0 - k, 2.4)) * (1.0 + n * 0.08), fade = pow(1.0 - k, 1.15) * pow(0.84, n) * smoothstep(0.0, 0.08, k), wide = 0.25 + far * 0.10;
            float d = ring - far - (noise(vec2(cos(a), sin(a)) * 2.2 + n) - 0.5) * 0.4, swell = exp(-d * d / (wide * wide));
            push += dir * swell * fade * 0.020 * open;
            float edge = max(0.07 + far * 0.016, thin), dry = smoothstep(k * 0.8 - 0.12, k * 0.8 + 0.08, tuft), l = smoothstep(edge + thin, edge, abs(d)) * dry, trail = smoothstep(wide * 2.6, 0.0, -d) * step(d, 0.0) * dry;
            line = max(line, l * fade * open); body += trail * fade * open; tone += hue(i) * trail * fade * open;
          }
          // The picture itself breathes outward from the blow, twice as large copies fading into it
          vec2 uv = vUv - push * uMove / vec2(uAspect, 1.0); vec3 col = texture2D(tPic, uv).rgb;
          float hold = 0.0; vec3 past = vec3(0.0);
          for (int i = 0; i < 3; i++) { float n = float(i), k = clamp((uT - n * uGap) / (uGap * 1.5), 0.0, 1.0), s = sin(3.14159 * sqrt(k)) * pow(0.7, n) * 0.26 * uMove; if (s <= 0.001) continue;
            past += texture2D(tPic, uAt.xy + (uv - uAt.xy) / (1.0 + 0.16 * (1.0 - pow(1.0 - k, 2.0)))).rgb * s; hold += s; }
          col = (col + past) / (1.0 + hold);
          // Colour drains, then a warm wave brings it back from where the blow fell
          float back = clamp((uT - uLen * 0.42) / (uLen * 0.52), 0.0, 1.0), front = 70.0 * back * back * back, near = min(r, 60.0) + (noise(w.xz * 1.3) - 0.5) * min(front * 0.4, 1.5);
          float drained = smoothstep(0.0, 0.14, uT) * (1.0 - smoothstep(0.86, 1.0, back)) * smoothstep(front - 0.6 - front * 0.18, front + 0.6 + front * 0.1, near + 0.01);
          float grey = dot(col, vec3(0.3, 0.59, 0.11)); col = mix(col, mix(vec3(grey), col, 0.30) * vec3(0.88, 0.91, 1.03) * 0.93, drained * 0.72);
          float crest = back * (1.0 - back) * 4.0 * exp(-pow((near - front) / (0.6 + front * 0.22), 2.0)); col = mix(col, 1.0 - (1.0 - col) * (1.0 - vec3(1.0, 0.66, 0.30) * 0.5), crest * 0.62 * uLight);
          // Copies of the foe
          for (int i = ${BEATS} - 1; i >= 0; i--) {
            float n = float(i), k = clamp((uT - n * uGap) / (uGap * 2.2), 0.0, 1.0); if (k <= 0.0 || k >= 1.0 || uFrom.z <= 0.0) continue;
            float grow = 1.0 + (0.12 + (1.0 - pow(1.0 - k, 2.6)) * (0.45 + 0.34 * n) * (uReach > 10.0 ? 0.6 : 1.0)) * uMove, zoom = grow * uFrom.z / max(uAt.z, 0.1);
            vec2 q = uFrom.xy + (vUv - uAt.xy) / zoom; if (min(q.x, q.y) < 0.0 || max(q.x, q.y) > 1.0) continue;
            vec4 g = texture2D(tGhost, q); float m = smoothstep(-2.2, -0.8, g.a);
            float inner = smoothstep(-2.2, -0.8, min(min(texture2D(tGhost, q + vec2(0.006, 0.0) / zoom).a, texture2D(tGhost, q - vec2(0.006, 0.0) / zoom).a), min(texture2D(tGhost, q + vec2(0.0, 0.010) / zoom).a, texture2D(tGhost, q - vec2(0.0, 0.010) / zoom).a)));
            float lum = dot(max(g.rgb, 0.0), vec3(0.3, 0.59, 0.11)), dry = smoothstep(k * 1.5 - 0.7, k * 1.5 - 0.35, noise(q * vec2(uAspect, 1.0) * 26.0 + n * 7.0));
            vec3 h = hue(i), paint = mix(mix(h * 0.8, mix(h, vec3(1.0, 0.97, 0.86), 0.15), smoothstep(0.18, 0.42, lum)), mix(h, vec3(1.0, 0.97, 0.86), 0.72), smoothstep(0.52, 0.66, lum)); paint = mix(mix(h, vec3(1.0, 0.97, 0.86), 0.8), paint, inner);
            float behind = smoothstep(uAt.z + uRoom * 0.2, uAt.z + uRoom, away);
            col = mix(col, paint, m * dry * behind * (1.0 - k * k) * smoothstep(0.0, 0.1, k) * pow(0.92, n) * mix(0.82, 1.0, 1.0 - inner));
          }
          col = 1.0 - (1.0 - col) * (1.0 - tone / max(body, 0.001) * min(body, 1.0) * 0.46 * uLight); col = mix(col, vec3(1.0, 0.95, 0.80), line * 0.9 * uLight);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }));
  }

  /* ------------------------------------------------------------- when */

  // A foe has just fallen. If that ends the gate's fight, this plays, once, and says so
  last(s, then = null) {
    const g = this.g; if (g.phase !== 'ward' || g.lull > 0 || this.seen === g.tally || g.pulse < g.road.waves[g.stage].length - 1) return false;
    if (!s?.def.boss && g.spirits.some((o) => o.alive || (o.def.boss && !o.gone))) return false;
    this.start(s, then); return true;
  }
  // Asked when nobody is left. Any end the blows did not announce, such as a thrown wisp eaten in the air, is caught here
  holds() { if (!this.on) this.last(this.g.spirits.find((s) => s.state === 'pulled')); return this.on; }
  start(s, then) {
    const g = this.g, p = s?.position ?? g.hero.position, big = !!s?.def.boss, near = p.distanceTo(g.hero.position) < 8;
    this.seen = g.tally; this.on = true; this.t = 0; this.big = big; this.foe = s ?? null; this.then = then; this.size = s?.def.size ?? 1; this.n = 0;
    this.at.copy(p); this.at.y += 0.75 * this.size; this.gap = big ? 0.42 : clamp((g.sound.beatLength ?? 0.2) * 2, 0.34, 0.4); this.len = LEN; this.pre = g.sound.dropped ? 0 : BREATH; this.snap = true;
    g.freeze = 0; g.slow.t = 0; g.impact = 0; g.sinceImpact = 0; g.lines = 0;
    // The camera would sink and close in once the old spirit falls. It stays back, so the whole of it is seen
    this.shot = g.shots.on ? { sure: true, soft: true, hold: this.len - 0.2, yaw: [0, 0.07], dist: big ? 1.4 : near ? 0.72 : 0.98, lift: big ? 1 : near ? 0.12 : 0 } : null; if (this.shot) g.shots.show(this.shot), (this.shot = g.shots.shot);
    this.ring();
  }
  stop() { if (this.on) this.g.sound.deep?.stop(); this.on = false; this.foe = null; this.then = null; this.quiet?.(); }
  // How fast time runs meanwhile: a held breath, then slowly back up to speed. Also moves the echo along, in real time
  pace(raw) {
    const g = this.g; this.t += raw; g.freeze = 0; g.slow.t = 0; g.impact = 0; g.sinceImpact = 0; g.safe = Math.max(g.safe, 0.2); g.tempo = 1; g.fight?.still();
    if (this.shot && g.shots.on && g.shots.shot !== this.shot) { g.shots.shot = this.shot; g.shots.t = this.t; g.shots.side = g.shots.power = 1; }
    while (this.n < (this.big ? 4 : 3) && this.t >= this.pre + this.n * this.gap) this.beat(this.n++);
    if (this.t >= this.len) { const then = this.then; this.on = false; this.foe = this.then = null; then?.(); return 1; }
    const k = smoothstep(this.t, this.len * 0.3, this.len); return this.t < this.pre + 0.05 ? 0.03 : 0.13 + (this.calm ? 0.25 : 0) + (this.calm ? 0.62 : 0.87) * k * k;
  }
  // Petals thrown up with each ring
  beat(i) {
    this.g.sound.shook?.((this.big ? 1.1 : 0.95) * 0.7 ** i); // the picture trembles with every ring
    const g = this.g, p = this.at, n = (this.big ? 16 : 10) - i * 2, y = p.y - 0.55 * this.size, c = ['#ff8a72', '#ffc857', '#6fd0c0', '#b79cf5'][i];
    for (let j = 0; j < n; j++) { const a = (j / n) * 6.283 + i * 0.4, v = (this.big ? 6.5 : 4.4) - i * 0.5; g.flourish.put(0, p.x + Math.sin(a) * 0.5, y, p.z + Math.cos(a) * 0.5, Math.sin(a) * v, 1.5 + (j % 3) * 0.5, Math.cos(a) * v, j % 2 ? c : '#fff0cc', 0.07 + (j % 3) * 0.025, 1.1, { g: 0.9, drag: 1.9 }); }
  }

  /* ---------------------------------------------------------- picture */

  // True when the finished picture should pass through here. Once at the very start too, so nothing stutters later
  needs() { const s = this.g.sound; if (s.ctx && !this.room && this.g.phase === 'walk') this.room = hall(s.ctx); return this.on || this.cold; }
  into(r) { const s = r.getDrawingBufferSize(new THREE.Vector2()); if (this.pic.width !== s.x || this.pic.height !== s.y) { this.pic.setSize(s.x, s.y); this.ghost.setSize(Math.ceil(s.x * 0.6), Math.ceil(s.y * 0.6)); } return this.pic; }
  draw(r, scene, camera) {
    const u = this.quad.material.uniforms, g = this.g, v = FAR.copy(this.at).applyMatrix4(camera.matrixWorldInverse), ahead = v.z < -0.5; v.copy(this.at).project(camera);
    if (ahead) u.uAt.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, camera.position.distanceTo(this.at)); else u.uAt.value.set(0.5, 0.35, 1);
    if (this.snap || this.cold) { this.snap = false; this.capture(r, scene, camera); u.uFrom.value.copy(u.uAt.value); if (!ahead || !this.foe) u.uFrom.value.z = 0; }
    u.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); u.uEye.value.copy(camera.position); u.uHit.value.copy(this.at); u.uFoot.value = this.at.y - 0.5 * this.size; u.uAspect.value = camera.aspect;
    u.uT.value = this.on ? this.t - this.pre : 99; u.uGap.value = this.gap; u.uLen.value = this.len - this.pre; u.uReach.value = this.big ? 12 : 7; u.uRoom.value = 0.5 * this.size; u.uMove.value = this.calm ? 0 : 1; u.uLight.value = g.flashes ? 1 : 0.5;
    this.cold = false; r.setRenderTarget(null); this.quad.render(r);
  }
  // The struck foe by itself. Where there is nothing, alpha is far below zero, since paint uses 0 to 1 for its glow
  capture(r, scene, camera) {
    const who = (this.foe ?? this.g.hero.slime).root, seen = scene.children.map((o) => [o, o.visible]), white = (this.foe?.paints ?? []).filter((m) => m.uniforms.uFlash).map((m) => [m, m.uniforms.uFlash.value]), was = r.getClearColor(new THREE.Color()), a = r.getClearAlpha();
    seen.forEach(([o]) => { o.visible = o === who; }); white.forEach(([m]) => { m.uniforms.uFlash.value = 0; });
    r.setClearColor(0, -3); r.setRenderTarget(this.ghost); r.render(scene, camera); r.setClearColor(was, a);
    seen.forEach(([o, on]) => { o.visible = on; }); white.forEach(([m, on]) => { m.uniforms.uFlash.value = on; });
  }

  /* ------------------------------------------------------------ sound */

  ring() {
    const s = this.g.sound, c = s.ctx; if (!c || c.state !== 'running') return;
    this.quiet?.(); if (this.pre) { s.hush(this.pre); s.drop(this.big ? 1 : 0.72, this.pre, true); } s.quietTill = c.currentTime + this.len * 0.8; s.music.bars = 0; // the band leaves room, and stays on this chord
    this.quiet = tail(c, s.deep.past, { notes: [0, 1, 2].map((n) => s.key(n)), floor: s.floor, gap: this.gap, big: this.big, room: (this.room ??= hall(c)), noise: s.noise }, c.currentTime + this.pre);
  }
}

// The air of a large hall, made from noise that dies away and darkens
function hall(c, secs = 2.2) {
  const n = Math.floor(c.sampleRate * secs), b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { const t = i / n; low += (Math.random() * 2 - 1 - low) * (0.5 - 0.42 * t); d[i] = low * Math.min(1, i / 400) * (1 - t) ** 3.2; } }
  return b;
}
// A low drum and a chime, repeated softer and darker on the beat, in that hall. Returns a way to hush it early
function tail(c, out, { notes, floor, gap, big, room, noise }, at = c.currentTime) {
  const gain = (v) => { const g = c.createGain(); g.gain.value = v; return g; }, filter = (type, f) => { const q = c.createBiquadFilter(); q.type = type; q.frequency.value = f; q.Q.value = 0.5; return q; };
  const all = gain(big ? 1.05 : 1.25), bus = gain(1), delay = c.createDelay(1), dark = filter('lowpass', 2100), thin = filter('highpass', 70), again = gain(big ? 0.6 : 0.54), hallway = c.createConvolver(), wet = gain(big ? 0.55 : 0.42), soft = gain(0.8);
  delay.delayTime.value = gap; hallway.buffer = room; bus.connect(all); bus.connect(delay); delay.connect(dark).connect(thin).connect(again); again.connect(delay); again.connect(soft).connect(all); bus.connect(hallway); again.connect(hallway); hallway.connect(wet).connect(all); all.connect(out);
  const note = (f, to, t, v, length, attack = 0.006) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, at + t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + t + length * 0.5); g.gain.setValueAtTime(0.0001, at + t); g.gain.exponentialRampToValueAtTime(v, at + t + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + t + length); o.connect(g).connect(bus); o.start(at + t); o.stop(at + t + length + 0.05); return o; };
  note(floor * 2.6, floor, 0, big ? 0.2 : 0.15, big ? 0.55 : 0.34, 0.004);
  const [a, , e] = notes, up = big ? 1 : 2; for (const [f, t, v] of [[a * up, 0.012, 0.15], [e * up, 0.03, 0.10], [a * up * 2, 0.05, 0.07]]) { note(f, f, t, v, big ? 0.7 : 0.45); note(f * 2.76, f * 2.76, t, v * 0.2, 0.16); }
  if (big) note(a / 2, a / 2, 0.02, 0.16, 1.5, 0.02);
  const s = c.createBufferSource(), sweep = filter('lowpass', 1400), puff = gain(0.0001); s.buffer = noise; sweep.frequency.exponentialRampToValueAtTime(120, at + 0.3); puff.gain.setValueAtTime(big ? 0.2 : 0.13, at); puff.gain.exponentialRampToValueAtTime(0.0001, at + 0.32); s.connect(sweep).connect(puff).connect(bus); s.start(at); s.stop(at + 0.35);
  const over = at + (big ? 5 : 3.6); all.gain.setValueAtTime(all.gain.value, over - 1.4); all.gain.linearRampToValueAtTime(0, over - 0.1);
  const end = c.createConstantSource(); end.offset.value = 0; end.connect(all); end.start(at); end.stop(over); end.onended = () => { all.disconnect(); again.disconnect(); }; // nothing is left running
  return () => { const t = c.currentTime; if (t >= over) return; all.gain.cancelScheduledValues(t); all.gain.setTargetAtTime(0, t, 0.08); };
}
