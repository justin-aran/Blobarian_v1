// The player: a small dew spirit that wears what it has swallowed, and can take a swordsman's shape.
import * as THREE from 'three';
import { glsl, shared, toon, footing } from './paint.js';
import { few, lite } from './touch.js';
import { tuft } from './head.js';
import { Person, WANDERER } from './people.js';
import { FLAVOURS } from './moves.js';
import { Blend, swingAt } from './motion.js';
import { Traits } from './traits.js';
import { SKIN } from './molt.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { clamp, damp, lerp } = THREE.MathUtils;
const R = 0.56;

const bodyVert = /* glsl */ `
  varying vec3 vN, vW, vL; uniform float uWobble, uFlare; uniform vec3 uGrab, uPull;
  ${glsl}
  void main() {
    vL = position;
    vec3 p = position;
    float k = sin(uTime * 3.1 + p.y * 7.0 + atan(p.x, p.z) * 2.0) * (0.012 + uWobble * 0.05);
    p += normal * k * smoothstep(0.0, 0.35, p.y);
    p.xz *= 1.0 + uFlare * (0.75 * smoothstep(0.42, 0.0, position.y) - 0.55 * smoothstep(0.25, 0.8, position.y)); // spread at the foot like a bell, or drawn out to a drop
    vec3 off = position - uGrab; p += uPull * exp(-dot(off, off) * 4.2) * smoothstep(-0.02, 0.22, position.y); // skin pulled out like dough
    vec4 w = modelMatrix * vec4(p, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
// Painted jelly: deep colour through the middle, light pooling opposite the sun, a drawn face on the front.
const bodyFrag = /* glsl */ `
  varying vec3 vN, vW, vL;
  uniform vec3 uDeep, uMid, uPale; uniform vec2 uGaze; uniform float uBlink, uMouth, uMood, uFlash, uFace, uJoy, uEyes, uCalm, uFull; uniform vec3 uTaste; uniform vec4 uKin[8]; ${SKIN.head}
  ${glsl}
  void main() {
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
    float brush = fbm(vL.xy * 7.0 + vL.z * 5.0) - 0.5, fres = 1.0 - max(dot(n, v), 0.0);
    float sunny = 0.35 + 0.65 * charShadow(vW + n * 0.05) * (0.4 + 0.6 * ${lite ? 'uPool' : 'sunPool(uHero.xz)'});
    float ndl = dot(n, uSun) + brush * 0.25;
    vec3 col = mix(uDeep, uMid, smoothstep(-0.15, 0.05, n.y + brush * 0.5 + 0.1));
    // Light that has passed through gathers on the far side, low down
    float through = max(dot(n, -normalize(vec3(uSun.x, 0.75, uSun.z))), 0.0);
    col = mix(col, uPale, smoothstep(0.5, 0.62, through + brush * 0.3) * 0.8 * sunny);
    col = mix(col, uPale, smoothstep(0.34, 0.40, ndl) * 0.72 * sunny);
    // Slow motes suspended inside
    for (int i = 0; i < 5; i++) {
      float f = float(i);
      vec3 m = vec3(sin(uTime * 0.6 + f * 2.1), 0.75 + 0.35 * sin(uTime * 0.45 + f * 1.3), cos(uTime * 0.5 + f * 1.7)) * vec3(0.28, 0.5, 0.28);
      vec3 q = m - vL; float d = length(q - dot(q, normalize(vL - vec3(0.0, 0.4, 0.0))) * normalize(vL - vec3(0.0, 0.4, 0.0)));
      col = mix(col, uPale, smoothstep(0.05, 0.035, d) * 0.55);
    }
    // A full belly is lit from within, and those whose power it kept sleep there, drifting round
    col = mix(col, uPale, uFull * uFace * 0.34 * smoothstep(0.34, 0.0, abs(vL.y - 0.3 + brush * 0.2)));
    if (uFace > 0.5) for (int i = 0; i < 8; i++) {
      if (uKin[i].w < 0.5) continue;
      float f = float(i), a = uTime * 0.32 + f * 2.399, th = atan(vL.x, vL.z) - a;
      th = atan(sin(th), cos(th)); float room = smoothstep(0.75, 1.15, abs(atan(sin(a), cos(a)))); if (room < 0.02) continue;
      vec2 q = vec2(th * 0.52, vL.y - 0.33 - 0.13 * sin(uTime * 0.7 + f * 1.9)) / (0.9 * room); float sway = 0.018 * sin(q.y * 40.0 + uTime * 3.0 + f);
      float head = length(q - vec2(0.0, 0.035)) - 0.075, robe = max(abs(q.x - sway * step(q.y, 0.0)) - mix(0.028, 0.075, smoothstep(-0.13, 0.03, q.y)), max(q.y - 0.035, -0.12 - 0.018 * sin(q.x * 90.0) - q.y));
      float body = min(head, robe); if (body > 0.02) continue;
      col = mix(col, uDeep * 0.8, smoothstep(0.018, 0.012, body) * 0.75); col = mix(col, uKin[i].rgb, smoothstep(0.004, -0.004, body));
      float lids = min(length((q - vec2(-0.03, 0.035)) * vec2(1.0, 2.6)), length((q - vec2(0.03, 0.035)) * vec2(1.0, 2.6))); col = mix(col, uDeep * 0.35, smoothstep(0.021, 0.015, lids));
    }
    ${SKIN.body}
    float rim = smoothstep(0.60, 0.72, fres + brush * 0.25);
    col = mix(col, mix(uPale, vec3(1.0, 0.97, 0.86), 0.6), rim * 0.85);
    vec3 h = normalize(uSun + v);
    col = mix(col, vec3(1.0, 0.99, 0.95), smoothstep(0.90, 0.92, dot(n, h) + brush * 0.05 - uCalm * 0.075));

    col = mix(col, col * 0.35 + uTaste * 0.9, step(0.01, uTaste.r + uTaste.g + uTaste.b) * smoothstep(0.62, 0.1, vL.y + brush * 0.4) * uFace * 0.75);
    if (vL.z > 0.0 && uFace > 0.5) {
      vec2 p = vL.xy - vec2(0.0, 0.42);
      vec3 ink = uDeep * vec3(0.22, 0.16, 0.24);
      for (int i = 0; i < 2; i++) {
        float s = i == 0 ? -1.0 : 1.0;
        vec2 e = p - vec2(s * 0.165, 0.055) - uGaze;
        float open = mix(1.0, 0.09, uBlink);
        float starry = step(1.5, uEyes) * step(uEyes, 2.5), drowsy = step(0.5, uEyes) * step(uEyes, 1.5), d = length(e / (vec2(0.062, 0.088 * open) * (1.0 + starry * 0.22)));
        float lid = e.y - 0.055 + s * e.x * -0.5 * uMood + (1.0 - uMood) * 0.1;       // cross when fighting
        float eye = smoothstep(1.0, 0.92, d) * (1.0 - uMood * smoothstep(0.0, 0.012, lid + 0.02)) * (1.0 - drowsy * smoothstep(-0.004, 0.006, e.y - 0.012));
        vec3 c = mix(ink, uMid * 0.75, smoothstep(0.0, -0.07, e.y) * 0.55);
        vec2 tw = e - vec2(0.0, 0.004); float pt = abs(fract(atan(tw.x, tw.y) / 1.25664 + 0.5) - 0.5) * 2.0, spark = smoothstep(0.004, -0.002, length(tw) - mix(0.056, 0.024, pt)) * (1.0 - uBlink);
        if (starry > 0.5) c = mix(c, vec3(1.0, 0.90, 0.30), spark); else c = mix(c, vec3(1.0), (1.0 - drowsy) * max(smoothstep(0.024, 0.019, length(e - vec2(0.02, 0.034))), smoothstep(0.012, 0.009, length(e + vec2(0.018, 0.03)))) * (1.0 - uBlink));
        if (uEyes > 4.5) { eye = smoothstep(0.019, 0.013, abs(e.y - 0.03 + 14.0 * e.x * e.x)) * step(abs(e.x), 0.066); c = ink; } // happily closed: two arches
        else if (uEyes > 3.5) { float q = -s * e.x; eye = smoothstep(0.017, 0.012, abs(abs(e.y) - (0.055 - q) * 0.62)) * step(-0.055, q) * step(q, 0.062); c = ink; } // squeezed shut: > <
        else if (uEyes > 2.5) { float r = length(e), turn = fract(r * 25.0 - s * atan(e.y, e.x) / 6.28318 - uTime * 1.3); eye = smoothstep(0.30, 0.22, abs(turn - 0.5)) * smoothstep(0.094, 0.088, r); c = ink; } // dizzy: spirals
        col = mix(col, c, eye);
        col = mix(col, vec3(1.0, 0.42, 0.36), smoothstep(0.062, 0.02, length((p - vec2(s * 0.255, -0.045)) * vec2(1.0, 1.5))) * 0.55);
      }
      vec2 m = p - vec2(0.0, -0.045) - uGaze * 0.6;
      float smile = smoothstep(0.012, 0.007, abs(m.y + 0.014 - 6.0 * m.x * m.x)) * step(abs(m.x), 0.052);
      float gape = smoothstep(1.0, 0.93, length(m / vec2(0.05 + 0.08 * uMouth, 0.012 + 0.125 * uMouth)));
      col = mix(col, ink, smile * step(uMouth, 0.15) * (1.0 - uJoy));
      col = mix(col, mix(ink, vec3(0.85, 0.25, 0.3), smoothstep(-0.01, -0.05, m.y)), gape * step(0.15, uMouth) * (1.0 - uJoy));
      // Beaming: a wide open grin with the tongue lolling out of it
      float grin = smoothstep(1.0, 0.94, length((m - vec2(0.0, 0.005)) / vec2(0.135, 0.165))) * smoothstep(0.006, -0.002, m.y - 0.005 - 1.6 * m.x * m.x);
      col = mix(col, ink * 0.8, grin * uJoy);
      vec2 lick = m - vec2(0.03, -0.125);
      float tongue = smoothstep(1.0, 0.93, length(lick / vec2(0.062, 0.085)));
      col = mix(col, mix(vec3(0.96, 0.44, 0.46), vec3(0.78, 0.25, 0.32), smoothstep(0.009, 0.004, abs(lick.x)) * step(-0.03, lick.y)), tongue * uJoy);
    }
    col = mix(col, vec3(1.0, 0.95, 0.85), uFlash);
    gl_FragColor = vec4(col, 0.56 - uFlash * 0.3);
  }
`;

export class Slime {
  constructor(scene) {
    this.root = new THREE.Group();
    this.soft = new THREE.Group(); // squashes and stretches
    this.root.add(this.soft);
    const g = new THREE.SphereGeometry(1, few(64), few(48)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // a sitting drop: flat below, gently pointed above
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = Math.max(y, 0), low = Math.max(-y, 0);
      const w = R * (1 + 0.13 * low - 0.16 * up * up);
      p.setXYZ(i, x * w, 0.36 + (y < 0 ? y * 0.36 * (1 - 0.1 * low) : y * 0.46 + 0.1 * up ** 5), z * w);
    }
    g.computeVertexNormals();
    this.full = 0;
    this.paint = new THREE.ShaderMaterial({
      vertexShader: bodyVert, fragmentShader: bodyFrag,
      uniforms: { ...shared, uDeep: { value: new THREE.Color('#c9463f') }, uMid: { value: new THREE.Color('#ff8f5e') }, uPale: { value: new THREE.Color('#ffe2a0') }, uGaze: { value: new THREE.Vector2() }, uBlink: { value: 0 }, uMouth: { value: 0 }, uMood: { value: 0 }, uWobble: { value: 0 }, uFlash: { value: 0 }, uJoy: { value: 0 }, uFace: { value: 1 }, uTaste: { value: new THREE.Color(0, 0, 0) }, uEyes: { value: 0 }, uCalm: { value: 0 }, uFull: { value: 0 }, uForm: { value: 0 }, uKin: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uFlare: { value: 0 }, uGrab: { value: new THREE.Vector3() }, uPull: { value: new THREE.Vector3() } },
    });
    const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
    add(this.soft, g, this.paint);

    // Weapons, all pointing along +Z from a pivot in its middle
    const jelly = (this.jelly = this.paint.clone());
    Object.assign(jelly.uniforms, shared); jelly.uniforms.uFace.value = 0;
    this.tilt = new THREE.Group(); this.swing = new THREE.Group(); this.tilt.position.y = 0.5; this.tilt.add(this.swing); this.root.add(this.tilt);
    const blade = tuft([V(0, 0, 0.2), V(0.05, 0, 0.8), V(0.02, 0, 1.5), V(-0.16, 0, 2.15)], 0.17, 0.3, V(0, -1, 0.8));
    const stalk = tuft([V(0, 0, 0), V(0, 0, 0.6), V(0, 0, 1.2), V(0, 0, 1.6)], 0.15, 1, V(0, -1, 0.8));
    const head = new THREE.CylinderGeometry(0.52, 0.6, 0.85, 20, 4).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0, 1.75);
    const cone = new THREE.ConeGeometry(0.62, 2.3, few(30), few(40)), cp = cone.attributes.position;
    for (let i = 0; i < cp.count; i++) { const a = Math.atan2(cp.getX(i), cp.getZ(i)), f = 1 + 0.2 * Math.sin(a * 2 + cp.getY(i) * 7); cp.setX(i, cp.getX(i) * f); cp.setZ(i, cp.getZ(i) * f); }
    cone.rotateX(Math.PI / 2).translate(0, 0, 0.9); cone.computeVertexNormals();
    this.weapons = { blade: [blade], mallet: [stalk, head], drill: [cone] };
    for (const k in this.weapons) { const w = new THREE.Group(); this.weapons[k].forEach((q) => add(w, q, jelly)); w.visible = false; this.swing.add(w); this.weapons[k] = w; }

    // A sprout with two leaves
    const leaf = toon({ shade: '#2f7d47', lit: '#d4f25e', glow: '#8fd04a', texture: 0.3, side: THREE.DoubleSide, alwaysLit: 1 });
    const sprout = (this.sprout = new THREE.Group());
    sprout.position.set(0, 0.88, 0);
    this.soft.add(sprout);
    add(sprout, tuft([V(0, -0.05, 0), V(0.01, 0.08, 0), V(0.03, 0.17, 0)], 0.017, 1, V(0, 0, -1)), leaf);
    for (const s of [-1, 1]) add(sprout, tuft([V(0.02, 0.15, 0), V(s * 0.1, 0.23, 0.02), V(s * 0.21, 0.23, 0.03), V(s * 0.31, 0.15, 0.04)], 0.062, 0.22, V(0, -0.4, 0)), leaf);

    // What it grows after learning from each kind of spirit
    this.worn = {};
    const bone = toon({ shade: '#cdbfd0', lit: '#fff6e2', glow: '#ff8a5a', texture: 0.2, alwaysLit: 1, emit: 0.2 }), red = toon({ shade: '#c9402f', lit: '#c9402f', texture: 0, alwaysLit: 1 });
    const mask = (this.worn.wisp = new THREE.Group());
    mask.position.set(0.4, 0.66, 0.2); mask.rotation.set(-0.35, 1.0, -0.3);
    add(mask, new THREE.SphereGeometry(1, 24, 18).scale(0.15, 0.19, 0.06), bone);
    for (const s of [-1, 1]) add(mask, new THREE.SphereGeometry(1, 10, 8).scale(0.034, 0.013, 0.015).rotateZ(s * 0.36), red, s * 0.06, 0.02, 0.054);
    add(mask, new THREE.SphereGeometry(1, 10, 8).scale(0.012, 0.035, 0.015), red, 0, 0.12, 0.045);
    const horns = (this.worn.brute = new THREE.Group());
    for (const s of [-1, 1]) add(horns, tuft([V(s * 0.24, 0.72, 0.1), V(s * 0.38, 0.82, 0.12), V(s * 0.45, 0.95, 0.16), V(s * 0.41, 1.1, 0.22)], 0.062, 0.95, V(0, 0.5, 0)), bone);
    const fires = (this.worn.caster = new THREE.Group()), ember = toon({ shade: '#ff7a3a', lit: '#ffe08a', glow: '#fff0b0', texture: 0.4, alwaysLit: 1, emit: 1 });
    this.embers = [0, 1, 2].map(() => add(fires, new THREE.IcosahedronGeometry(0.075, 2), ember));
    for (const [k, w] of Object.entries(this.worn)) { w.visible = false; (k === 'caster' ? this.root : this.soft).add(w); }

    this.root.traverse((o) => o.layers.enable(1));
    scene.add(this.root);
    Object.assign(this, { phase: 0, stretch: 0, stretchV: 0, blinkIn: 2, dartIn: 0, dart: [0, 0], gulp: 0, feed: 0, flash: 0, attackT: -1, spin: 0, size: 1, hopY: 0, landed: false, mouth: 0, talk: 0, move: null, mt: 0, spinT: 9, thrust: 0 });
    this.blend = new Blend([this.tilt, this.swing]);
  }

  play(m) { if (m.flip) this.flipT = 0; this.move = m; this.mt = this.lead = 0; this.attackT = 0; if (m.spin) this.spinT = 0; if (Object.values(this.weapons).some((w) => w.visible)) this.blend.mark(Math.min(0.1, (m.hits[0] ?? 0.12) * 0.8)); else this.blend.mark(0.001); }
  taste(list) { const c = this.paint.uniforms.uTaste.value.set(0, 0, 0); list.forEach((f) => c.add(new THREE.Color(FLAVOURS[f].colour).multiplyScalar(1 / list.length))); }

  update(dt, t, { speed = 0, air = 0, vy = 0, happy = false, down = 0, turn = 0, fight = false, gaping = false, joy = 0, lean = 0 }) {
    const u = this.paint.uniforms, moving = clamp(speed / 2.5, 0, 1), before = this.phase;
    // It travels in little hops
    this.phase += dt * (speed > 0.2 ? 6.5 + speed * 0.75 : 0);
    if (speed <= 0.2) this.phase = Math.round(this.phase / Math.PI) * Math.PI;
    const hop = Math.abs(Math.sin(this.phase)) * moving * (air > 0.1 ? 0 : 1);
    this.landed = Math.floor(before / Math.PI) !== Math.floor(this.phase / Math.PI) && moving > 0.4 && air < 0.1;
    if (this.landed) this.stretchV -= 3.2;
    this.hopY = hop * (0.17 + 0.03 * speed);

    // One spring drives all the squash and stretch
    let rest = hop * 0.13 + clamp(Math.abs(vy) * 0.045, 0, 0.32) * (air > 0.05 ? 1 : 0) - down * 0.45 + Math.sin(t * 2.1) * 0.018;
    if (this.attackT >= 0) { this.attackT += dt; if (this.attackT > 0.34) this.attackT = -1; }
    const held = this.held ?? null; if (held !== null && !this.staged) rest += held < 0.45 ? -0.42 : 0.3; // gathers low, then rises tall
    this.stretchV += (rest - this.stretch) * 210 * dt - this.stretchV * 13 * dt;
    this.stretch = clamp(this.stretch + this.stretchV * dt, -0.5, 0.6);
    // Gathers itself, springs out along the blow, then settles
    const mv = this.move, blow = mv?.hits[0] ?? 0.12, lunge = mv ? (this.mt < blow * 0.5 ? -0.7 : this.mt < blow * 1.5 ? 1 : 0) : this.attackT >= 0 ? Math.sin(clamp(this.attackT / 0.3, 0, 1) * Math.PI) : 0;
    this.thrust = damp(this.thrust, lunge, lunge > 0 ? 34 : 18, dt);
    const a = this.thrust;
    this.gulp = Math.max(0, this.gulp - dt * 1.7); this.feed = Math.max(0, this.feed - dt); gaping ||= this.feed > 0; // feed: something is being drawn in
    const m = this.move, W = this.weapons;
    let grown = 0;
    this.blend.before();
    if (m) {
      this.mt = held === null ? this.mt + dt * (this.lead && this.mt < (m.hits[0] ?? 0.12) ? 1 - this.lead / (m.hits[0] ?? 0.12) : 1) : // a blow gathered on a stage goes on from where it was drawn back to
        (m.hits[0] ?? 0.12) * 0.5 * held;
      const h = m.hits[0] ?? 0.12, e = swingAt(this.mt, h), turn = m.cross ? (h + m.hits[1]) / 2 : 9, again = this.mt > turn;
      if (again && this.mt - dt <= turn) this.blend.mark((m.hits[1] - turn) * 0.8);
      const out = m.plunge ? 1 : 1 - THREE.MathUtils.smoothstep(this.mt, m.t * 0.6, m.t), w = W[m.shape ?? 'blade'];
      this.tilt.rotation.z = again ? -m.roll : m.roll;
      this.swing.rotation.y = again ? lerp(m.a[1], m.a[0], swingAt(this.mt - turn, m.hits[1] - turn)) : lerp(m.a[0], m.a[1], e);
      this.wielded = w; grown = out; this.long = m.end ? 1.25 : 1; w.rotation.z = m.shape === 'drill' ? this.mt * 30 : 0;
      this.tilt.position.y = 0.5 + this.hopY;
      if (this.mt > m.t || (m.plunge && air < 0.05 && this.mt > 0.3)) this.move = null;
    }
    this.blend.after(dt);
    for (const k in W) { // weapons grow out of the body and melt back into it
      const w = W[k], mine = w === this.wielded && this.move, g = (w.grown = damp(w.grown ?? 0, mine ? grown : 0, mine ? 38 : 26, dt));
      w.visible = g > 0.03; w.scale.set(g, g, g * (w === this.wielded ? this.long : 1));
    }
    const swell = 1 + 0.32 * Math.sin(this.gulp * Math.PI) ** 2 + (gaping ? 0.22 : 0), y = 1 + this.stretch, w = 1 / Math.sqrt(Math.max(0.4, y));
    this.soft.scale.set(w * swell * (1 - a * 0.16), y * swell * (1 - a * 0.22), w * swell * (1 + a * 0.55)).multiplyScalar(this.size * (held === null || this.staged ? 1 : 1 + 0.22 * held));
    this.spinT += dt; { const k = clamp(this.spinT / 0.5, 0, 1); this.spin = k < 1 ? Math.PI * 2 * k * k * (3 - 2 * k) : 0; }
    this.soft.position.y = this.hopY;
    u.uJoy.value = joy; this.lean = damp(this.lean ?? 0, lean, 16, dt);
    this.soft.rotation.set(moving * 0.12 * Math.cos(this.phase * 2) + a * 0.18 + this.lean, this.spin, clamp(-turn * 0.02, -0.15, 0.15));
    this.flipT = (this.flipT ?? 9) + dt; { const k = clamp(this.flipT / 0.36, 0, 1); if (k < 1) { const f = Math.PI * 2 * k * k * (3 - 2 * k), y0 = 0.42 * this.size; this.soft.rotation.x += f; this.soft.position.y += y0 * (1 - Math.cos(f)) + 0.35 * Math.sin(k * Math.PI); this.soft.position.z = -y0 * Math.sin(f); } else this.soft.position.z = 0; }
    this.sprout.rotation.set(-moving * 0.35 - this.stretchV * 0.09, 0, Math.sin(t * 1.8) * 0.1 + clamp(-turn * 0.05, -0.4, 0.4));
    this.pose?.(dt); // finishing moves have a dance of their own (burst.js)
    this.embers.forEach((e, i) => { const q = t * 2.2 + i * 2.094; e.position.set(Math.cos(q) * 0.78 * this.size, 0.62 * this.size + this.hopY + Math.sin(t * 3 + i) * 0.07, Math.sin(q) * 0.78 * this.size); });

    u.uFull.value = damp(u.uFull.value, this.full, 3, dt);
    this.blinkIn -= dt; if (this.blinkIn < -0.11) this.blinkIn = 1.4 + Math.random() * 3;
    if ((this.dartIn -= dt) < 0) { this.dartIn = 0.6 + Math.random() * 1.8; this.dart = [(Math.random() - 0.5) * 0.07, (Math.random() - 0.5) * 0.035]; }
    u.uGaze.value.x = damp(u.uGaze.value.x, this.dart[0] + clamp(turn * 0.008, -0.05, 0.05), 20, dt);
    u.uGaze.value.y = damp(u.uGaze.value.y, this.dart[1], 20, dt);
    u.uBlink.value = (this.blinkIn < 0 && Math.abs(a) < 0.1) || down > 0.5 ? 1 : happy ? 0.0 : 0;
    this.talk = Math.max(0, this.talk - dt);
    this.mouth = damp(this.mouth, this.gulp > 0.55 ? 1 : this.talk > 0 ? 0.75 : a > 0.2 ? 0.6 : happy ? 0.38 : 0, 18, dt);
    if (gaping) this.mouth = damp(this.mouth, 1.5, 40, dt);
    u.uMouth.value = this.mouth;
    u.uMood.value = damp(u.uMood.value, fight || a > 0.2 ? 1 : 0, 10, dt);
    u.uWobble.value = clamp(Math.abs(this.stretchV) * 0.18, 0, 1);
    this.flash = damp(this.flash, 0, 9, dt);
    u.uFlash.value = this.flash;
    this.ownEyes ??= 0; const f = this.show; u.uEyes.value = f?.eyes ?? this.ownEyes; // a face put on by whoever is playing with it
    if (f) { u.uJoy.value = f.joy ?? 0; u.uMood.value = f.cross ?? 0; u.uBlink.value = f.shut ?? 0; this.mouth = damp(this.mouth, f.open ?? 0, 22, dt); u.uMouth.value = this.mouth; u.uGaze.value.set(f.gaze[0], f.gaze[1]); }
  }
  // How full the belly is, and whose powers sleep in it
  fill(total, powers) { this.full = Math.min(1, total / 80); this.paint.uniforms.uKin.value.forEach((v, i) => { const c = powers[i] && new THREE.Color(FLAVOURS[powers[i]].pale); v.set(c?.r ?? 0, c?.g ?? 0, c?.b ?? 0, c ? 1 : 0); }); }
}

// One body for the rest of the game to talk to, whichever shape it is in.
export class Avatar {
  constructor(scene) {
    this.position = V(0, 0, 0); this.heading = 0; this.human = false;
    this.slime = new Slime(scene);
    this.person = new Person(scene, WANDERER);
    this.person.gather().forEach((m) => { m.uniforms.uEmit.value = Math.max(m.uniforms.uEmit.value, 0.14); }); // stays readable at night, and keeps his colours
    this.squash = 0; this.aura = new THREE.Group(); scene.add(this.aura);
    this.become(false);
  }
  set flash(v) { this.slime.flash = this.person.flash = v; }
  get flash() { return this.human ? this.person.flash ?? 0 : this.slime.flash; }
  become(human) {
    this.human = human;
    this.slime.root.visible = !human; this.person.root.visible = human;
    this.person.ribbons.forEach((r) => { r.mesh.visible = human; r.fresh = true; });
    this.slime.gulp = human ? 0 : 1;
  }
  wear(levels) { for (const k in this.slime.worn) this.slime.worn[k].visible = levels[k] > 0; }
  // The traveller wears one of the upgrades, so this waits until he is there
  grow(traveller) { this.traits = new Traits(this.slime.soft, this.aura, traveller.root); }
  hold(k) { this.slime.held = this.person.held = k; }
  // Where food goes in: the slime's mouth, or the swordsman's chest
  mouth(out) { return this.human ? out.set(this.position.x + Math.sin(this.heading) * 0.25, this.position.y + 1.1, this.position.z + Math.cos(this.heading) * 0.25) : this.slime.soft.localToWorld(out.set(0, 0.3, 0.36)); }
  feed() { if (!this.human) this.slime.feed = 0.12; }
  play(m) { if (this.human) this.person.cut(m); else this.slime.play(m); }
  standOn(x, z) { this.position.set(x, footing(x, z), z); return this; }
  update(dt, t, pose) {
    const s = this.human ? this.person : this.slime;
    // Turning to face a foe, or slipping past one, is quick but never instant
    this.shown ??= { heading: this.heading, at: this.position.clone(), off: V(0, 0, 0) };
    const w = this.shown, gap = Math.atan2(Math.sin(this.heading - w.heading), Math.cos(this.heading - w.heading));
    w.heading += gap * (1 - Math.exp(-24 * dt));
    w.at.sub(this.position); const far = Math.hypot(w.at.x, w.at.z);
    if (far > 9) w.off.set(0, 0, 0); else if (far > 0.9) { w.off.add(w.at); w.off.y = 0; }
    w.off.multiplyScalar(Math.exp(-26 * dt)); w.at.copy(this.position);
    s.root.position.copy(this.position).add(w.off); s.root.position.y += this.lift ?? 0; s.root.rotation.y = w.heading + (this.twist ?? 0);
    this.aura.position.copy(s.root.position); this.traits?.update(dt);
    if (this.squash) { if (this.human) s.squash = this.squash; else s.stretchV -= this.squash * 9; this.squash = 0; }
    if (this.human) s.heading = w.heading + (this.twist ?? 0);
    s.update(dt, t, pose);
  }
}
