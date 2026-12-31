// Golden spirits: now and then one of the ordinary ones comes up in gold. A little tougher, and worth hunting.
import * as THREE from 'three';
import { shared } from './paint.js';

export const REWARD = { glims: 20, food: 10 };
// One in sixty, and after sixty plain ones the odds climb until the hundredth is certain. All together about one in 43
const RARE = 1 / 60, PATIENCE = 60, SURE = 100, TOUGH = 1.6;
export const odds = (since) => (since < PATIENCE ? RARE : RARE + (1 - RARE) * Math.min(1, (since - PATIENCE) / (SURE - PATIENCE)) ** 2);
export const SOON = 75; // one that got away unbeaten does not stay away for long

const DUST = ['#ffd84a', '#fff2b0', '#ffb62e'], R = Math.random;
let halo = null; // the ring round it once beaten, shared by all of them

// Only the paints' own values change, so it looks the same welded into one figure (weld.js) or not. Shade, light, glow, and the two colours of its spirit
export function gild(s) {
  const dip = (m, shade, lit, glow, soul, pale) => { const u = m.uniforms; u.uShade.value.set(shade); u.uLit.value.set(lit); u.uGlow.value.set(glow); u.uSoul.value.set(soul); u.uSoulPale.value.set(pale); };
  for (const m of s.paints) if (m !== s.fire) dip(m, '#efab2c', '#fff0a4', '#ffc84a', '#ffcf4a', '#fffbe0');
  dip(s.body, '#f6bb2c', '#ffec62', '#ffd34a', '#f7b42a', '#fff3ae'); const b = s.body.uniforms; b.uEmit.value = 0.45; b.uFold.value = 0.5; b.uTexture.value = 0.35; // it gives off light, so it stays gold in the shade and at night
  if (s.paper) s.paper.uniforms.uEmit.value = 0.42; // and so does an umbrella
  dip(s.bone, '#f2cb6a', '#fffae0', '#ffb03a', '#ffe48a', '#ffffff');
  for (const m of [s.ink, s.dark]) dip(m, '#7a3208', '#7a3208', '#7a3208', '#a8620c', '#ffd45a');
  if (!halo) { halo = s.ring.material.clone(); halo.uniforms.uTime = shared.uTime; halo.uniforms.uPale.value = new THREE.Color('#fff6c0'); halo.uniforms.uSoul.value = new THREE.Color('#ffb62e'); }
  s.ring.material = halo;
}

// Turns a spirit that has just appeared to gold. gone(beaten) is told once, however it leaves: eaten, faded, or cleared away with the gate
export function turn(s, game, gone) {
  gild(s); s.golden = true; s.hp = s.max = Math.ceil(s.max * TOUGH);
  const { update, remove } = s, z = s.def.size; let wait = 0;
  s.update = (dt, world) => {
    update.call(s, dt, world); if (s.gone || s.under > 0.5 || (wait -= dt) > 0) return; wait = 0.13;
    const p = s.position, a = R() * 6.283, r = 0.5 * z; game.flourish.put(3, p.x + Math.sin(a) * r, p.y + (0.3 + R() * 1.3) * z, p.z + Math.cos(a) * r, Math.cos(a) * 0.3, 0.45 + R() * 0.4, -Math.sin(a) * 0.3, DUST[Math.floor(R() * 3)], 0.035 + R() * 0.035, 1.1, { drag: 0.4 });
  };
  s.remove = () => { if (!s.gone) gone(s.hp <= 0 || ['daze', 'pulled', 'die'].includes(s.state)); remove.call(s); };
  const p = s.position; game.bursts.spray({ x: p.x, y: p.y + 0.6, z: p.z }, DUST, 16, { speed: 2.4, up: 3.4, size: 0.08 * z, life: 1.1, gravity: 2 });
  chime(game.sound);
}
export const chime = (sound) => { if (sound.ctx) sound.steps([sound.key(0, 1), sound.key(1, 1), sound.key(2, 1), sound.key(0, 2)], 0.1, { type: 'triangle', length: 0.8, volume: 0.06, attack: 0.012, echo: true }); };
export const glitter = (game, p) => game.bursts.spray({ x: p.x, y: p.y + 1, z: p.z }, DUST, 26, { speed: 4, up: 4, size: 0.085, life: 1.1, gravity: 2.5 });
