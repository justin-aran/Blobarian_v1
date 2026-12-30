// What happens in each finishing scene. All of them last END seconds of real time, and the blow lands at BLOW.
// Places are in metres from where the scene stands: x to the right, y up, z towards the first view. The hero is at `place`.
// Every value is a smooth function of time, so a scene looks the same at any frame rate.
import * as THREE from 'three';

const { clamp, lerp } = THREE.MathUtils, TAU = Math.PI * 2;
export const BLOW = 2.05, END = 3, HUSH = 0.32; // HUSH: how long before the blow all sound stops
export const ease = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); }; // starts and stops without a corner
export const hill = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return 16 * k * k * (1 - k) * (1 - k); };    // up and down again, flat at both ends
export const ring = (t, rate, fade) => (t <= 0 ? 0 : Math.sin(t * rate) * Math.exp(-t * fade) * Math.min(1, t * 12));     // jelly, after it has been struck
const both = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), arc = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return 4 * k * (1 - k); };
const plain = { eyes: 0, joy: 0, cross: 0, shut: 0, open: 0, gaze: [0, 0] }, face = (o) => ({ ...plain, ...o });
const wink = (t, at) => (Math.abs(t - at) < 0.06 ? 1 : 0);

// slow: when the slow-motion beat begins and ends. arm: when the weapon grows. hone: how large it is, across and along.
// wipe: seconds the blow takes to cut the stage open. drop: how deep the bass falls. world: how the view stands afterwards.
// place: where the hero is. body: its shape. show: the slime's face. cam: p from, l at, fov. foes: where they stand on the stage.
export const SCENES = {
  // Eye to eye with it; then the view flies back and it floats across a full moon like a dancer. Lands giddy, still turning.
  l4: {
    kind: 0, slow: [1.3, 1.74], arm: 1.05, hone: [0.6, 1], drop: 0.8, wipe: 0.46, world: { yaw: [0.1, 0.02], pitch: 0.16, dist: 0.62, lift: 0.1 }, dizzy: [2.34, 2.94],
    place: (t) => [0.5 * ease(1.0, 1.95, t) - 0.25, 2.0 * ease(0.98, 1.5, t) + 0.16 * ease(1.4, 2.0, t), 0],
    body: (t, man) => {
      const low = hill(0.74, 1.14, t), up = hill(0.98, 1.7, t), a = t - BLOW, sway = ease(2.2, 2.45, t) * (1 - ease(2.8, 2.96, t));
      return { up: 1 - 0.32 * low + 0.24 * up + 0.05 * hill(0.3, 0.72, t) - 0.16 * ring(a, 17, 6), wide: 1 + 0.2 * low - 0.1 * up + 0.12 * ring(a, 17, 6), lean: -0.14 * up, roll: -0.24 * ease(1.2, 1.7, t) * (1 - ease(BLOW, 2.2, t)) + sway * 0.27 * Math.sin((t - 2.2) * 10.5), side: sway * 0.13 * Math.sin((t - 2.2) * 10.5 - 0.6), flare: -0.1 * up + 0.12 * low,
        face: a < 0 ? 0.12 * (1 - ease(0.7, 1, t)) + TAU * ease(1.02, 2.02, t) : 0.2 * ease(0, 0.4, a) - (man ? 1 : 2) * TAU * (1 - (1 - clamp(a / 0.66, 0, 1)) ** 2.6), pace: 0 };
    },
    show: (t) => (t < BLOW ? face({ cross: ease(0.36, 0.58, t), shut: wink(t, 0.3), gaze: [0, 0.01 * ease(0.4, 0.6, t)], open: 0.5 * hill(1.0, 1.7, t) }) : face({ eyes: 3, open: 0.35 + 0.15 * Math.sin(t * 9) })),
    cam: (t, man) => { const k = ease(0.7, 1.2, t), y = man ? 1.52 : 0.45; return { p: both([0.16, y + 0.05, lerp(man ? 1.9 : 2.7, man ? 1.12 : 1.95, ease(0, 0.72, t))], [lerp(-0.5, 0.1, ease(1.1, 2.0, t)), 0.5, lerp(9.4, 8.2, ease(1.0, 2.0, t))], k), l: both([0, y, 0], [0.05, 1.75, 0], k), fov: lerp(30, 36, k) }; },
    foes: [[-2.6, 0, 1.2], [2.7, 0, 0.7], [-3.6, 0, -0.6], [3.9, 0, -0.9]],
  },
  // Seen square from the side, like a scroll being pulled past: it draws itself back like a bowstring and flies through the whole line.
  // It cannot stop: long as a noodle, it skids, snaps back together, and wipes its brow while they flutter like paper.
  needle: {
    kind: 1, slow: [1.36, 1.72], arm: 0.62, hone: [0.42, 0.8], drop: 0.65, wipe: 0.42, world: { yaw: [0.95, 0.8], pitch: 0.15, dist: 0.92, lift: 0.05 }, sweat: [2.52, 2.94], paper: true,
    place: (t) => [-0.9 * ease(0.35, 1.1, t) + 4.1 * ease(1.17, 1.42, t) + 2.5 * ease(1.26, 1.86, t) + 5.6 * ease(1.66, 1.88, t), 0.05 * hill(1.1, 1.9, t), 0],
    body: (t, man) => {
      const draw = ease(0.35, 1.05, t) * (1 - ease(1.17, 1.26, t)), fly = ease(1.17, 1.3, t) * (1 - ease(1.8, 1.9, t)), a = t - BLOW, slide = ease(BLOW - 0.02, BLOW + 0.1, t) * (1 - ease(2.44, 2.54, t)), snap = ring(t - 2.49, 27, 6.5), hum = draw * Math.sin(t * 58) * 0.014;
      return { up: 1 - 0.28 * draw - 0.36 * fly - 0.44 * slide + 0.4 * snap, wide: 1 - 0.08 * draw - 0.22 * fly - 0.16 * slide - 0.24 * snap + hum, long: 1 + 0.42 * draw + 0.75 * fly + 1.5 * slide - 0.35 * snap, lean: 0.06 * draw + 0.1 * fly, tail: 0.55 * draw + 0.4 * fly, back: 0.15 * draw, roll: slide * 0.07 * Math.sin(t * 34), face: a < 0 ? Math.PI / 2 : lerp(Math.PI / 2, 0.55, ease(2.4, 2.62, t)), tip: man ? 0.5 * slide - 0.22 * draw : 0 };
    },
    show: (t) => (t < 1.1 ? face({ cross: 1 }) : t < BLOW + 0.03 ? face({ eyes: 4 }) : t < 2.5 ? face({ open: 1.1 }) : face({ eyes: t > 2.72 ? 5 : 0, open: 0.35, gaze: [0.03, 0.03] })),
    cam: (t, man, at) => { const go = ease(1.14, 1.4, t), slow = hill(1.24, 1.86, t), past = ease(1.68, 2.0, t), x = lerp(2.3, at[0] + 0.7 - 2.3 * past, go), h = man ? 1.0 : 0.72; return { p: [x, h, lerp(7.6, 6.2, go) - 1.5 * slow], l: [x, h - 0.02, 0], fov: 34 }; },
    foes: [[3.1, 0, -0.8], [4.7, 0, -1.2], [6.3, 0, -0.8], [7.9, 0, -1.2]], looks: -Math.PI / 2,
  },
  // Straight from above, on the skin of a great drum: each bounce brings it nearer, until its beaming face is right under you. Then it drops.
  // It lands flat as a pancake, blinks, and pops back up.
  drum: {
    kind: 2, slow: [1.4, 1.8], arm: 1.86, hone: [0.42, 0.5], drop: 1, wipe: 0.44, world: { yaw: [-0.12, -0.02], pitch: 0.2, dist: 0.6, lift: 0.05 }, beats: [0.24, 0.7, 1.22], above: true,
    place: (t, man) => [0, 0.95 * arc(0.24, 0.7, t) + 2.0 * arc(0.7, 1.22, t) + (man ? 4.2 : 5.2) * (1 - (1 - clamp((t - 1.22) / 0.62, 0, 1)) ** 3) * (1 - ease(1.84, BLOW, t)), man ? 1.05 * ease(1.26, 1.6, t) * (1 - ease(1.84, 2.03, t)) : 0],
    body: (t, man) => {
      const sit = hill(0.12, 0.34, t) + hill(0.6, 0.8, t) + hill(1.1, 1.34, t), air = Math.min(1, arc(0.24, 0.7, t) + arc(0.7, 1.22, t)), look = ease(1.28, 1.56, t) * (1 - ease(1.86, 2.03, t)), a = t - BLOW, flat = ease(BLOW - 0.02, BLOW + 0.05, t) * (1 - ease(2.5, 2.56, t)), pop = ring(t - 2.51, 22, 5.5);
      return { up: 1 - 0.34 * sit + 0.12 * air - (man ? 0.7 : 0.8) * flat + 0.55 * pop, wide: 1 + 0.26 * sit - 0.05 * air + (man ? 0.7 : 0.95) * flat - 0.28 * pop, lean: man ? 0 : -1.25 * look, tip: man ? -1.15 * look : 0, y: man ? 0 : 0.3 * look + 0.08 * flat + 0.34 * hill(2.52, 2.86, t), face: a < 0 ? 0.5 * Math.sin(t * 2.1) * (1 - look) : 0.12, spread: look, flare: 0.1 * flat };
    },
    show: (t) => (t < 1.9 ? face({ eyes: t > 1.3 ? 2 : 5, joy: ease(1.3, 1.5, t), open: 0.3 }) : t < BLOW + 0.06 ? face({ eyes: 4 }) : t < 2.5 ? face({ eyes: 0, shut: wink(t, 2.26) || wink(t, 2.4) }) : face({ eyes: 5, joy: 1 })),
    cam: (t) => { const a = lerp(-0.16, 0.14, ease(0, 2, t)); return { p: [0, lerp(9.4, 8.7, ease(0.2, 1.9, t)), 0.02], l: [0, 0, 0], fov: 43, up: [Math.sin(a), 0, -Math.cos(a)] }; },
    foes: [[-2.5, 0, -1.4], [2.6, 0, -0.9], [-1.9, 0, 2.0], [2.2, 0, 1.9]], hops: true,
  },
  // From the grass at the foes' feet, looking up: three deep breaths, and it stands over them as big as a temple bell. Then it tips.
  // Afterwards all that air has to go somewhere: it splutters about like a balloon, ends up tiny, and pops back to size.
  quake: {
    kind: 3, slow: [1.42, 1.8], arm: 1.5, hone: [0.1, 0.16], drop: 0.95, wipe: 0.5, world: { yaw: [0.2, 0.05], pitch: 0.2, dist: 0.8, lift: 0.3 }, puffs: [2.12, 2.6],
    place: () => [0, 0, 0],
    body: (t, man) => {
      const g = [0.24, 0.66, 1.08], sip = hill(g[0] - 0.12, g[0] + 0.24, t) + hill(g[1] - 0.12, g[1] + 0.26, t) + hill(g[2] - 0.12, g[2] + 0.28, t), swell = 0.42 * ease(g[0], g[0] + 0.3, t) + 0.56 * ease(g[1], g[1] + 0.32, t) + 0.82 * ease(g[2], g[2] + 0.4, t), on = ease(0.1, 0.6, t) * (1 - ease(BLOW, 2.3, t)), sway = Math.sin((t - 0.2) * 4.2) * ease(0.2, 0.8, t) * (1 - ease(1.5, 1.76, t)), a = t - BLOW, air = ease(BLOW - 0.02, 2.46, t), leak = hill(BLOW, 2.62, t);
      return { size: lerp(1 + swell * (man ? 0.62 : 1), 0.66, air) + 0.34 * ease(2.66, 2.74, t) + 0.2 * ring(t - 2.68, 24, 8), up: 1 + 0.12 * sip + leak * 0.16 * Math.sin(t * 47), wide: 1 - 0.07 * sip + leak * 0.15 * Math.sin(t * 47 + 2), flare: 0.36 * on, roll: 0.13 * sway + leak * 0.34 * Math.sin(t * 23), lean: (man ? 0 : 0.34) * ease(1.88, BLOW, t) * (1 - ease(BLOW, 2.2, t)), tip: man ? 0.3 * ease(1.88, BLOW, t) * (1 - ease(BLOW, 2.2, t)) : 0, side: leak * 0.5 * Math.sin(t * 15), y: leak * 0.35, face: a < 0 ? 0.1 * sway : 0.2 + leak * 0.9 * Math.sin(t * 13) };
    },
    show: (t) => { const sip = hill(0.12, 0.48, t) + hill(0.54, 0.92, t) + hill(0.96, 1.36, t); return t < BLOW ? face({ cross: ease(1.3, 1.5, t), open: 1.1 * sip, gaze: [0, -0.05] }) : t < 2.62 ? face({ eyes: 4, open: 1.2 }) : face({ open: 0.3, shut: wink(t, 2.72) }); },
    cam: (t, man) => { const k = ease(0.2, 1.55, t); return { p: [lerp(0.75, 0.35, ease(0, 2, t)), 0.24, lerp(4.4, 5.0, k)], l: [0, lerp(man ? 1.1 : 0.72, man ? 2.1 : 1.75, k), 0], fov: lerp(44, 52, k) }; },
    foes: [[-1.15, 0, 2.2], [1.85, 0, 2.0], [-2.7, 0, 0.6], [3.1, 0, 0.3]], looks: Math.PI, cower: true,
  },
  // It peeps over the edge of a cloud, gulps, and tips off. The view goes over the edge behind it and falls after it, down through the clouds.
  // It arrives head first and stays stuck like a radish, until a wriggle gets it out.
  star: {
    kind: 4, slow: [1.34, 1.74], arm: 1.86, hone: [0.55, 0.6], drop: 0.9, wipe: 0.46, world: { yaw: [-0.2, -0.05], pitch: 0.14, dist: 0.6, lift: 0.0 }, cut: 0.78, sweat: [0.4, 0.76],
    place: (t) => (t < 0.78 ? [0, 0, 0.25 * ease(0.1, 0.4, t)] : [0, 38 - 23 * ease(0.6, 1.5, t) - 4 * ease(1.2, 1.9, t) - 9.4 * ease(1.7, 2.06, t), 0]),
    body: (t, man) => {
      const peep = ease(0.1, 0.36, t) * (1 - ease(0.52, 0.64, t)), tip = ease(0.6, 0.9, t), fall = tip * (1 - ease(1.98, BLOW, t)), a = t - BLOW, stuck = ease(BLOW - 0.04, BLOW, t) * (1 - ease(2.6, 2.76, t)), wag = hill(2.24, 2.6, t);
      return { up: 1 - 0.14 * hill(0.42, 0.62, t) + 0.34 * fall - 0.12 * stuck + 0.3 * ring(t - 2.72, 22, 7), wide: 1 + 0.06 * peep - 0.14 * fall + 0.1 * stuck - 0.14 * ring(t - 2.72, 22, 7), lean: man ? 0 : 0.34 * peep + (a < 0 ? 1.32 * tip : Math.PI * stuck), tip: man ? 0.3 * peep + (a < 0 ? 1.5 * tip : Math.PI * stuck) : 0, y: (man ? 1.4 : 0.84) * stuck + 0.5 * hill(2.58, 2.84, t), roll: 0.34 * wag * Math.sin(t * 40) + (a < 0 ? 0.12 * Math.sin(t * 5) * fall : 0), flare: -0.12 * fall, face: a < 0 ? (t < 0.78 ? 0.5 : Math.PI) : 0.25, spread: fall };
    },
    show: (t) => (t < 0.62 ? face({ gaze: [0.02, -0.05 * ease(0.1, 0.3, t)], open: 0.9 * hill(0.34, 0.6, t), shut: wink(t, 0.14) }) : t < BLOW ? face({ eyes: 4, open: 0.9 }) : t < 2.7 ? face({ eyes: 3 }) : face({ eyes: 5, open: 0.3 })),
    cam: (t, man, at) => {
      if (t < 0.78) { const h = man ? 1.25 : 0.42; return { p: [lerp(1.5, 1.25, ease(0, 0.7, t)), h + 0.42, man ? 3.3 : 2.7], l: [0.1, h - 0.04, 0.1], fov: 36, kind: 4 }; }
      const z = man ? -0.72 * (1 - ease(1.85, 2.04, t)) : 0, far = (man ? 3.6 : 2.9) + 1.5 * ease(0.9, 1.35, t) - 1.1 * hill(1.2, 1.95, t) + 1.4 * ease(1.8, BLOW, t), a = lerp(0.1, 0.5, ease(0.8, 2, t)); return { p: [Math.sin(a) * 0.5, at[1] + far + 0.5, 0.75 + z], l: [0, at[1] - 0.6, 0.12 - 0.12 * ease(1.7, 2, t) + z], fov: lerp(46, 54, ease(1.0, 2.0, t)), kind: 6, up: [Math.sin(a * 0.6), 0, -Math.cos(a * 0.6)] };
    },
    foes: [[-1.9, 0, -1.6], [2.1, 0, -1.2], [-1.6, 0, 2.0], [1.9, 0, 1.9]],
  },
  // His entrance: a wide night field of silver grass with everyone in it, and lines of moonlight between them. Then he stands close to you, his back to them.
  cine: {
    kind: 5, slow: [1.45, 1.8], drop: 0.9, wipe: 0.5, world: { yaw: [0.12, 0.02], pitch: 0.13, dist: 0.8, lift: 0.15 }, cut: 1.5, sneeze: 2.62, mid: true,
    place: () => [0, 0, 0],
    body: (t) => ({ tip: -0.24 * ease(2.32, 2.6, t) * (1 - ease(2.6, 2.65, t)) + 0.42 * hill(2.58, 2.92, t), face: null }),
    show: () => null,
    cam: (t, man, at, wide) => (t < 1.5 ? { p: [lerp(-0.12, 0.12, ease(0, 1.5, t)) * wide, 1.25 + wide * 0.16 + 0.75 * Math.max(0, wide - 4.2), wide * 1.95 - 0.4 * Math.max(0, wide - 4.2)], l: [0, 1.15, 0], fov: 40 } : { p: [at[0] + lerp(0.95, 0.7, ease(1.5, 2.05, t)), at[1] + 1.15, at[2] + lerp(2.7, 2.35, ease(1.5, 2.05, t))], l: [at[0] - 0.42, at[1] + 1.28, at[2]], fov: 36 }),
  },
};
