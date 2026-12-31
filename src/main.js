import './save.js';
import * as THREE from 'three';
import { shared, terrainHeight } from './paint.js';
import { LEVELS, Progress } from './levels.js';
import { makeWorld } from './world.js';
import { Person, PILGRIM } from './people.js';
import { Avatar } from './slime.js';
import { Finish } from './finish.js';
import { SunShadow } from './shadow.js';
import { Game } from './game.js';
import { Sound } from './sound.js';
import { UI } from './ui.js';
import { Touch, lite, mode } from './touch.js';
import { Fight } from './fight.js';
import { Title } from './title.js';
import { Belly } from './belly.js';
import { Jars } from './jars.js';
import { Outfit, Purse } from './wardrobe.js';
import { Shop } from './shop.js';
import { Toy } from './toy.js';
import { Tremor } from './tremor.js';
import { MODES } from './modes.js';
import { settle } from './endless.js';
import { Book } from './book.js';
import { SaveCode } from './savecode.js';
import { Creator } from './creator.js';
import { Molt } from './molt.js';

const WALK = 4.4, RUN = 6.3, JUMP = 6.2, GRAVITY = 15;
const { clamp, damp } = THREE.MathUtils;
const turnBy = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const canvas = document.getElementById('scene');
// A phone needs a while from here on. Between the big jobs the loading screen gets a moment to move on
const show = async (k) => { if (!lite || document.hidden) return; window.waking?.(k); for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(() => setTimeout(r))); };
await show(0.35);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (e) {
  document.getElementById('ui').innerHTML = '<p id="error">This game needs WebGL 2. Turn on hardware acceleration in your browser and reload.</p>';
  throw e;
}
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours are already in display space
renderer.setPixelRatio(1);

const scene = new THREE.Scene();
scene.updateMatrixWorld = (force) => { for (const o of scene.children) if (o.visible) o.updateMatrixWorld(force); }; // where hidden things are matters to nobody
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
const finish = new Finish(renderer);
const sunShadow = new SunShadow(renderer);
const progress = new Progress(); let road = progress.last, world = makeWorld(scene, LEVELS[road]);
await show(0.5);
const ui = new UI(), sound = new Sound();

const hero = new Avatar(scene), traveller = new Person(scene, PILGRIM);
const game = new Game({ scene, hero, traveller, world, finish, ui, sound });
game.progress = progress; if (road) game.enter(world, road);
const view = {}, vel = new THREE.Vector3(), body = { vy: 0, grounded: true };
const fight = (game.fight = new Fight(game, hero, body)); game.camera = camera; game.look = view; hero.grow(traveller); game.dashLeft = 0;
const tremor = new Tremor(matchMedia('(prefers-reduced-motion: reduce)').matches, [canvas, ui.$('#hud')], game); sound.shook = (size, how) => tremor.hit(size, how);
const title = new Title({ scene, camera, hero, traveller, game, view, shade: (k) => ui.$('#shade').style.setProperty('opacity', k.toFixed(2)) });
const purse = (game.purse = new Purse()), outfit = new Outfit(scene, hero); outfit.wear(purse.worn); game.theatre.extras = outfit.tails.map((r) => r.mesh ?? r);
const shop = new Shop(ui, purse, outfit, { open() { title.fit(true); focusShop(); }, close() { title.fit(false); shop.count(); }, bought() { sound.chosen(); game.cry('yay', { wait: 0.35, urgent: true }); hero.slime.stretchV += 9; } });
const belly = (game.belly = new Belly()), jars = new Jars(ui, belly); belly.changed = () => jars.count(); game.showBelly = (done) => { if (!belly.fresh) return false; jars.open(done); return true; }; const molt = (belly.molt = game.molt = new Molt(belly, { game, ui, jars, sound, scene, camera, title })); settle(game); game.digest(); game.dress();
const book = (game.book = new Book(game, ui)), code = new SaveCode(ui); ui.on('.go-book', () => { sound.start(); book.open(); }); ui.on('.go-code', () => { sound.start(); code.open(); });
const creator = new Creator(ui); ui.on('.go-creator', () => { sound.start(); creator.open(); });
ui.on('.go-belly', () => { sound.start(); jars.open(); });
outfit.changed = () => { game.ownHue = null; }; purse.changed = () => shop.count();
title.toy = new Toy(shop.e, camera, hero, { sound, cry: (name, how) => game.cry(name, how), puff(kind, n) {
  shop.e.classList.add('played'); const p = hero.slime.root.position, R = Math.random, what = { note: [1, 0.2, ['#ffd45a', '#ff9a5a', '#c99af0']], petal: [0, 0.09, ['#ff9ac0', '#ffe0ec', '#ff7a9a']], star: [0, 0.1, ['#ffe64d', '#fffbe6', '#ffd45a']], dust: [3, 0.07, ['#e6cda0', '#fff0cf', '#d9b98a']] }[kind];
  for (let i = 0; i < n; i++) { const a = R() * 6.28, h = kind === 'dust' ? 0.1 : 0.9; game.flourish.put(what[0], p.x + Math.sin(a) * 0.45, p.y + h, p.z + Math.cos(a) * 0.45, Math.sin(a) * 1.5, kind === 'dust' ? 0.6 : 1.4 + R(), Math.cos(a) * 1.5, what[2][i % 3], what[1] * (0.8 + R() * 0.5), 0.8 + R() * 0.4, { g: 1.2, drag: 1.4 }); }
} }); shop.e.addEventListener('pointerdown', (e) => { if (e.target === shop.e) { sound.start(); if (title.toy.held) shop.e.classList.add('played'); } });
const focusShop = () => ui.$('#shop .kinds [aria-selected=true]')?.focus({ preventScroll: true });
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => sound.start(), { once: true }); // browsers allow no music before the first press

await show(0.65);
const focus = new THREE.Vector3();

function place() {
  hero.standOn(0.55, 0.9); hero.heading = 0.2;
  traveller.standOn(1.9, -0.7); traveller.heading = -0.35;
  Object.assign(view, { yaw: 0.12, pitch: 0.07, dist: 5.4, wantDist: 5.4 });
  focus.set(1.5, terrainHeight(0, 0) + 1.0, 0);
}

/* ---------------------------------------------------------------- input */

const held = new Set(), want = {};
let edge = 0, paused = false, pausedAt = -1e9;
const playing = () => !paused && ['train', 'walk', 'ward', 'open', 'grow'].includes(game.phase);
const locked = () => document.pointerLockElement === canvas;
// The mouse belongs to the game while you play: moving it looks around. Only Esc or Alt+Tab lets it go.
// Browsers refuse to take it back for a second after Esc, so keep asking. Until then, moving the mouse still turns the view.
let asking = 0;
function capture(tries = 8) {
  clearTimeout(asking);
  if (mode.on || !playing() || locked() || !document.hasFocus()) return;
  const again = () => { if (tries > 0) asking = setTimeout(() => capture(tries - 1), 350); };
  try { const r = canvas.requestPointerLock?.(); if (r?.catch) r.catch(again); else again(); } catch { again(); }
}

function pause(on, leaf = 'settings') {
  if (on && !playing()) return;
  paused = on; held.clear(); touch.let(); edge = 0; if (on) tremor.clear();
  if (on) pausedAt = performance.now();
  if (on) { ui.leaf(leaf); guideText(); }
  ui.show('#pause', on);
  if (on) document.exitPointerLock?.(); else capture();
}
// Fingers. The joystick is read in step(); the buttons ask for the same things the keys do
const still = () => game.theatre.locked || ((game.phase === 'grow' || game.intro.on) && game.shots.on); // the scene has its own camera
const touch = (ui.touch = new Touch(ui, canvas, {
  want, playing, pause: () => pause(true),
  skip: () => { if (game.phase !== 'grow' && !game.intro.on) return false; game.skip(); return true; },
  look: (dx, dy) => { if (!playing() || still()) return; view.yaw -= dx * 0.0072 * sense; view.tilt = clamp(view.tilt + dy * 0.0058 * sense, -0.1, 1.1); },
}));
ui.on('#untrain', () => game.endTraining());
document.addEventListener('visibilitychange', () => { if (!mode.on || !sound.ctx) return; if (document.hidden) { if (playing()) pause(true); sound.ctx.suspend(); } else sound.ctx.resume(); }); // a phone put away goes quiet
addEventListener('pointerup', () => { if (mode.on && sound.ctx && sound.ctx.state !== 'running') sound.ctx.resume(); }); // and some phones only allow sound once the finger lifts
const muteText = () => { ui.lit('#mute', !sound.muted); };
const mute = () => { sound.toggle(); muteText(); };
muteText();

// Change the land: the old one is taken away first, so there is never memory for two
function travel(i) {
  if (i === road || !progress.open(i)) return; world.dispose(); // every way to another road comes through here, so a locked one stays shut
  road = i; if (!game.mode) { progress.last = i; progress.save(); } // a special journey is not where you left off
  world = makeWorld(scene, LEVELS[i]); game.enter(world, i); resize();
}
ui.sound = sound; let leaving = false;
const over = (fn, wait) => { if (leaving) return; leaving = true; ui.wipe(() => { leaving = false; fn(); }, wait); }; // a change of scene, hidden behind the brush
ui.on('#start .big', () => { sound.start(); ui.askName(); }); // first, whose slime is this?
ui.named = () => { touch.wide(); game.cry('yay', { wait: 0.1, urgent: true }); over(() => { title.end(); place(); ui.show('#call', false); ui.show('#start', false); ui.show('#hud', true); setOff(); }, 280); };
let chosen = null; // a special journey picked instead of a road
const special = () => { const m = MODES.find((o) => o.id === chosen); game.mode?.end?.(); game.mode = m ? m.make({ game, ui, progress, sound, home, travel, onward, again }) : null; if (m) travel(game.mode.road ?? 0); return m; };
// For journeys that go from land to land, or start over: all of it behind the brush
const onward = (i, go) => over(() => { travel(i); place(); go(); Object.assign(view, { wantDist: 7.6, tilt: 0.27 }); step(1 / 60); draw(); capture(); }), again = () => over(() => { setOff(); step(1 / 60); draw(); }, 120);
const setOff = () => { if (special()) place(); else { progress.last = road; progress.save(); } game.begin(); Object.assign(view, { wantDist: 7.6, tilt: 0.27 }); capture(); };
const roads = () => { ui.$('#start p').textContent = MODES.find((m) => m.id === chosen)?.blurb ?? LEVELS[road].blurb; ui.roads(progress, chosen ?? road, (i) => { if (typeof i === 'string') { chosen = i; roads(); return; } const was = chosen; chosen = null; if (i === road) { if (was) roads(); return; } over(() => { travel(i); title.place(); step(1 / 60); draw(); roads(); }, 160); }); };
addEventListener('storage', (e) => { if (e.key !== 'blobarian:levels' && e.key !== 'blobarian:best') return; progress.read(); if (title.on) roads(); }); // a road finished in another tab opens here too
const home = () => over(() => { paused = false; for (const id of ['#pause', '#end', '#finale']) ui.show(id, false); game.leave(); title.start(); ui.show('#hud', false); ui.show('#start', true); roads(); step(1 / 60); }, 160);
roads();
const depart = (i) => { game.mode?.end?.(); game.mode = null; chosen = null; travel(i); place(); game.begin(); Object.assign(view, { wantDist: 7.6, tilt: 0.27 }); step(1 / 60); draw(); capture(); };
ui.on('#leave', home);
for (const b of ui.root.querySelectorAll('.go-shop')) b.addEventListener('click', () => { sound.start(); over(() => shop.open(), 120); });
ui.on('#pause .big', () => pause(false));
ui.on('#mute', mute);
const flashText = () => { ui.lit('#flashes', game.flashes); };
ui.on('#flashes', () => { game.flashes = !game.flashes; flashText(); }); flashText();
// How far the view turns for the same movement of the hand. Remembered for next time.
let sense = clamp(parseFloat(localStorage.getItem('sensitivity')) || 1, 0.2, 3);
const slider = ui.$('#sense input'), senseText = () => { ui.$('#sense output').textContent = `${Math.round(sense * 100)}%`; };
slider.value = sense; senseText();
slider.addEventListener('input', () => { sense = +slider.value; senseText(); sound.notch(sense); localStorage.setItem('sensitivity', sense); });
const guideText = () => { ui.lit('#guiding', ui.guiding); };
ui.on('#guiding', () => { ui.guiding = !ui.guiding; localStorage.setItem('guide', ui.guiding ? '1' : '0'); guideText(); }); guideText();
const shotText = () => { ui.lit('#shots', game.shots.on); };
ui.on('#shots', () => { game.shots.on = !game.shots.on; game.shots.clear(); shotText(); }); shotText();
ui.on('#retrain', () => over(() => { game.trained = false; paused = false; ui.show('#pause', false); depart(0); }, 60));
ui.on('#end .big', () => over(() => { ui.show('#end', false); game.retry(); focus.copy(hero.position); capture(); }, 180));
ui.on('#finale .big', () => (game.mode ? home() : over(() => depart(road + 1 < LEVELS.length ? road + 1 : road), 180))); // a special journey offers the way home, or itself again
ui.on('#finale .alt', () => (game.mode ? over(() => { setOff(); step(1 / 60); draw(); }, 180) : road + 1 < LEVELS.length ? over(() => depart(road), 180) : home()));
ui.on('#finale .go-home', home);
ui.$('#finale').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) game.finale.skip(); });

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code) && playing()) e.preventDefault();
  if (e.code === 'Tab' && (playing() || paused)) { e.preventDefault(); if (!e.repeat) pause(!paused, 'moves'); return; }
  if (e.repeat) return;
  if (e.code === 'KeyT') game.endTraining();
  if (e.code === 'KeyM') mute();
  if ((e.code === 'KeyP' || e.code === 'Escape') && performance.now() - pausedAt > 250) pause(!paused);
  if (game.phase === 'boon' && /^(Digit|Numpad)[1-4]$/.test(e.code)) ui.choose(+e.code.at(-1) - 1);
  if (game.phase === 'won' && !shop.isOpen && (e.code === 'Space' || e.code === 'Enter')) game.finale.skip();
  if (!playing()) return;
  if (game.intro.on) { held.add(e.code); return; } // the old spirit is not to be hurried
  if (game.phase === 'grow') { held.add(e.code); if (e.code === 'Space' || e.code === 'Enter') game.skip(); return; } // walking keys must not cut the scene short
  const act = { Space: 'jump', KeyJ: 'light', KeyK: 'heavy', KeyC: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyE: 'eat', KeyQ: 'guard', KeyF: 'change' }[e.code];
  if (act) want[act] = 0.16; // remembered for a moment, so early presses still count
  held.add(e.code);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => { if (playing()) pause(true); });
document.addEventListener('pointerlockchange', () => { if (!locked() && playing()) pause(true); });
addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' || !playing()) return;
  if (game.phase === 'grow' || game.intro.on) { game.skip(); if (!locked()) capture(); return; }
  if (e.button === 2) { want.heavy = 0.16; return; }
  if (e.button === 0) want.light = 0.16;
  if (!locked()) capture();
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' || !playing() || still()) return;
  const k = (locked() ? 0.0026 : 0.005) * sense, at = e.clientX / innerWidth;
  edge = locked() ? 0 : at < 0.1 ? at / 0.1 - 1 : at > 0.9 ? (at - 0.9) / 0.1 : 0; // a loose cursor resting at the side keeps turning
  view.yaw -= clamp(e.movementX, -200, 200) * k;
  view.tilt = clamp(view.tilt + clamp(e.movementY, -200, 200) * k * 0.8, -0.1, 1.1);
});
canvas.addEventListener('pointerleave', () => { edge = 0; });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (playing()) view.wantDist = clamp(view.wantDist * Math.exp(e.deltaY * 0.001), 3.5, 13); }, { passive: false });

/* ----------------------------------------------------------- simulation */

let time = 0, camTime = 0, bossLift = 0.12;

function step(dt, real = dt) {
  time += dt;
  shared.uTime.value = time;
  if (shop.isOpen || molt.live) { // trying things on: the journey waits where it is
    shared.uHero.value.copy(hero.position); title.back = ['sash'].includes(shop.kind); (molt.live ? molt : title).fitting(real, time); outfit.update(real, time, game.flourish, { show: !molt.live }); game.flourish.update(real); game.bursts.update(real); world.update(dt); sound.update(dt, 0.5); return;
  }
  if (game.phase === 'title') { shared.uHero.value.copy(hero.position); title.update(dt, time); outfit.update(dt, time, game.flourish, { quiet: true }); game.update(dt); world.update(dt); sound.update(dt, 0.5); return; }
  const st = game.stats, able = playing() && game.phase !== 'grow' && !game.intro.on && !game.echo.on && !game.theatre.locked && game.stun <= 0 && game.downFor <= 0 && !game.cine && !game.charge, p = hero.position;
  for (const k in want) want[k] = game.echo.on || game.theatre.locked ? 0 : Math.max(0, want[k] - dt); // presses made during the last blow of a gate are not saved up
  const wants = (k) => able && want[k] > 0, done = (k) => { want[k] = 0; };

  const on = (...k) => (able && k.some((c) => held.has(c)) ? 1 : 0);
  let fx = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), fz = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown');
  const thumb = able ? touch.len : 0, pushed = thumb > 0.92 ? RUN : WALK * Math.max(0.35, thumb); // a gentle push walks, a full one runs
  if (thumb) { fx = touch.x; fz = touch.y; }
  const len = Math.hypot(fx, fz), top = (thumb ? pushed : on('ShiftLeft', 'ShiftRight') ? RUN : WALK) * st.speed * molt.speed * (hero.human ? 1.1 : 1);
  const s = Math.sin(view.yaw), c = Math.cos(view.yaw); // yaw 0 looks along -Z
  const wx = len ? (fx * c - fz * s) / len : 0, wz = len ? (-fx * s - fz * c) / len : 0;

  // Fighting
  if (wants('change')) { game.change(); done('change'); }
  if (wants('eat') && game.eat()) done('eat');
  if (wants('guard') && game.shelter()) done('guard');
  if (wants('light')) { fight.press('L'); done('light'); }
  if (wants('heavy')) { fight.press('H'); done('heavy'); }
  game.dashLeft = Math.max(0, game.dashLeft - dt);
  if (wants('dash') && game.dashLeft <= 0 && !fight.cur?.plunge) {
    done('dash');
    if (len) hero.heading = Math.atan2(wx, wz);
    fight.dash(Math.sin(hero.heading), Math.cos(hero.heading)); game.dashLeft = st.dashWait; game.safe = Math.max(game.safe, 0.26);
    game.dashed(); sound.dash(); game.strokes.shade(p, hero.heading);
    game.bursts.spray({ x: p.x, y: p.y + 0.3, z: p.z }, ['#fff6dc', '#d6f556'], 9, { speed: 2.5, up: 1.5, size: 0.07, life: 0.4 });
  }
  if (wants('jump') && body.grounded && !fight.cur?.plunge) { body.vy = JUMP; body.grounded = false; fight.cur = null; done('jump'); sound.jump(); game.cry('hop', { chance: 0.75 }); }
  if (wants('jump') && !body.grounded && !fight.cur?.plunge && molt.hop(p.y - game.tide.floor(p.x, p.z), body.vy)) { body.vy = JUMP * 0.8; fight.cur = null; done('jump'); }
  if (game.leap && body.grounded) { body.vy = game.leap; body.grounded = false; game.leap = 0; }
  const forced = fight.update(dt, { x: wx, z: wz, len }, able || (game.theatre.locked && !game.charge));

  // Movement
  const slow = fight.busy ? 0.3 : 1, grip = body.grounded ? 12 : 5;
  if (forced) { vel.x = forced.x; vel.z = forced.z; }
  else {
    const over = Math.hypot(vel.x, vel.z) > top * 1.5 ? 1.7 : 1; // shed the speed of a lunge quickly
    vel.x = damp(vel.x, wx * top * slow, grip * over, dt); vel.z = damp(vel.z, wz * top * slow, grip * over, dt);
  }
  if (game.knock) { vel.x += game.knock.x; vel.z += game.knock.z; game.knock = null; }
  if (game.cine) vel.set(0, 0, 0);
  p.x += vel.x * dt; p.z += vel.z * dt;
  const bump = (x, z, r) => { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1e-4; if (d < r) { p.x = x + (dx / d) * r; p.z = z + (dz / d) * r; } };
  for (const b of world.blockers) bump(b.x, b.z, b.r + 0.32);
  bump(traveller.position.x, traveller.position.z, 0.75);
  if (!fight.dashing && !fight.cur?.thrust && !game.cine) for (const q of game.spirits) if (q.solid && Math.abs(q.position.y - p.y) < 1) bump(q.position.x, q.position.z, q.def.radius + 0.3);
  if (['ward', 'train'].includes(game.phase)) { // the fight holds you near him
    const dx = p.x - traveller.position.x, dz = p.z - traveller.position.z, d = Math.hypot(dx, dz), far = game.phase === 'ward' ? 17 : 11;
    if (d > far) { p.x -= (dx / d) * (d - far); p.z -= (dz / d) * (d - far); }
  }

  const ground = game.tide.floor(p.x, p.z);
  if (body.grounded) p.y = game.road.land && Math.abs(p.y - ground) < 1.2 ? damp(p.y, ground, 22, dt) : ground; // banks and rising water are taken smoothly
  else {
    body.vy -= GRAVITY * (fight.cur?.air && body.vy < 0 ? 0.55 : 1) * dt; p.y += body.vy * dt;
    if (p.y <= ground && body.vy < 0) { if (body.vy < -4 && !fight.cur?.plunge) game.flop(); p.y = ground; hero.squash = clamp(-body.vy / 9, 0, 1); body.vy = 0; body.grounded = true; }
  }
  let turn = 0;
  const speed = Math.hypot(vel.x, vel.z);
  if (len && !fight.busy && !fight.dashing) { const d = turnBy(hero.heading, Math.atan2(wx, wz)) * (1 - Math.exp(-12 * dt)); hero.heading += d; turn = d / dt; }
  if (fight.dashing) hero.slime.attackT = 0.12;

  shared.uHero.value.copy(p);
  const fighting = ['ward', 'walk', 'train'].includes(game.phase) && game.spirits.some((q) => q.alive);
  hero.update(game.charge ? real : dt, time, { speed, turn, air: p.y - ground, vy: body.vy, gaping: fight.gulping, down: game.downFor > 0 || game.phase === 'lost' ? 1 : 0, fight: fighting, happy: ['open', 'boon', 'won', 'grow'].includes(game.phase), joy: game.morph?.done || game.finale.on || game.streak.glad ? 1 : 0, lookAt: null });
  outfit.update(dt, time, game.flourish, { moving: speed });
  if (hero.slime.landed && !hero.human && playing()) sound.bounce();
  game.update(dt);
  world.update(dt);
  const old = ['ward', 'lost'].includes(game.phase) ? game.boss : null; sound.update(dt, fighting ? 0.55 + game.flow * 0.0045 : 0, fighting, old && { left: old.alive ? old.hp / old.max : 0, name: old.name });

  // Camera. It runs on real time, so it keeps gliding while a hit holds still.
  camTime += real; if (edge && !locked() && !game.morph) view.yaw -= edge * 2.4 * sense * real; if (mode.on && able && !still()) touch.follow(view, hero.heading, real); const shots = game.shots; const eye = game.eye, his = eye !== p; if (shots.jump) { focus.x = eye.x; focus.z = eye.z; focus.y = eye.y + (hero.human || his ? 1.15 : 0.7); } shots.update(real, view.pitch); dt = real;
  view.dist = damp(view.dist, view.wantDist + (game.boss?.alive ? 3.5 : 0) + game.view.dist, 4, dt);
  if (view.tilt !== undefined) view.pitch = damp(view.pitch, view.tilt, 14, dt);
  if (game.phase !== 'title') {
    const k = game.morph && !shots.on ? 3.5 : game.theatre.grip ?? 8;
    focus.x = damp(focus.x, eye.x, k, dt); focus.z = damp(focus.z, eye.z, k, dt);
    focus.y = damp(focus.y, (his ? eye.y : Math.max(p.y * 0.75 + ground * 0.25, ground)) + (hero.human || his ? 1.15 : 0.95), k, dt);
  }
  const pitch = view.pitch + shots.pitch.x, dist = Math.max(3.1, view.dist * shots.dist.x), cp = Math.cos(pitch);
  const yaw = view.yaw + game.view.yaw + shots.yaw.x;
  camera.position.set(focus.x + Math.sin(yaw) * cp * dist, focus.y + Math.sin(pitch) * dist, focus.z + Math.cos(yaw) * cp * dist);
  camera.position.y = Math.max(camera.position.y, terrainHeight(camera.position.x, camera.position.z) + 0.5);
  bossLift = damp(bossLift, game.boss?.alive ? 1.3 : 0.12, 2, dt);
  camera.lookAt(focus.x, focus.y + bossLift + shots.lift.x, focus.z);
  if (game.shake > 0.004) { const q = game.shake * 0.35; camera.position.x += Math.sin(camTime * 71) * q; camera.position.y += Math.sin(camTime * 93) * q; }
  camera.rotateZ(game.view.roll);
  const fov = (camera.aspect < 1 ? 55 : 40) - (game.view.zoom ?? 0) + shots.fov.x; if (Math.abs(fov - camera.fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
  game.intro.film(camera, real); game.finale.film(camera, real); camera.updateMatrixWorld();
  ui.track(camera, game);
}

/* ------------------------------------------------------- size and frames */

let unfit = false;
// How hard each gear works: how many dots to paint, how much of the grass stands, brushwork, fine extras (sun shafts, canvas weave), looks at each edge. The one that suits a machine is remembered
const GEARS = lite ? [[0.62e6, 1, 1, 1, 0], [0.48e6, 0.85, 1, 1, 0], [0.38e6, 0.65, 1, 0, 0], [0.3e6, 0.5, 0, 0, 0], [0.23e6, 0.35, 0, 0, 0]] // phones
  : [[1.5e6, 1, 1, 1, 4], [1.5e6, 1, 1, 1, 2], [1.5e6, 1, 1, 1, 0], [1.2e6, 1, 1, 1, 0], [0.95e6, 1, 1, 1, 0], [0.75e6, 0.85, 1, 1, 0], [0.55e6, 0.65, 1, 0, 0]], LAST = GEARS.length - 1; // computers
const SAVED = lite ? 'gear2' : 'gear3', chip = (() => { const x = renderer.getContext(), k = x.getExtension('WEBGL_debug_renderer_info'); return String(k ? x.getParameter(k.UNMASKED_RENDERER_WEBGL) : x.getParameter(x.RENDERER)); })();
const FIRST = lite ? 1 : /nvidia|geforce|radeon rx|radeon pro|apple m/i.test(chip) ? 0 : 3; // graphics built into the processor start lighter, so the first fight is smooth already
// beat: how often the screen itself changes. every: how many beats each picture stays up. Pictures shown for equally long look smooth; a quick one after a slow one is what is seen as a stutter
const gears = { now: clamp(Math.round(+(localStorage.getItem(SAVED) ?? FIRST)) || 0, 0, LAST), every: 0, extra: lite ? 0 : Math.round((+localStorage.getItem(SAVED) || 0) * 10) % 10 ? 1 : 0, beat: 1 / 60, beats: [], from: null, pace: 0, t: 0, n: 0, late: 0, fine: 0, rest: 0, cool: 0, tried: false, get span() { return this.beat * (this.every + this.extra); } };
function listen(d) { // finds the screen's own rhythm: a busy phone skips beats but never adds any, so the quick ones tell
  const q = gears; if (d > 0.002 && d < 0.1) q.beats.push(d); if (q.beats.length < 40) { if (!q.every) q.every = 1; return; }
  const l = q.beats.sort((a, b) => a - b), b = l[8]; q.beats = []; const nice = (lite ? [1 / 60, 1 / 90, 1 / 120, 1 / 144] : [1 / 60, 1 / 75, 1 / 90, 1 / 100, 1 / 120, 1 / 144, 1 / 165, 1 / 240]).reduce((x, y) => (Math.abs(y - b) < Math.abs(x - b) ? y : x)); if (b > 0.0195) return; // too busy to tell
  q.beat = nice; q.every = Math.max(1, Math.round(1 / 60 / nice - 0.45)); // 60 and 90 as they are, 120 and 144 every second beat
}
function shift(raw) {
  const q = gears, span = q.span; q.rest -= raw; q.cool -= raw; q.t += raw; q.n++; if (raw > span * 1.45) q.late++; if (q.t < 0.9) return;
  const mean = q.t / q.n, late = q.late / q.n, go = (to) => { q.now = clamp(to, 0, LAST); unfit = true; q.fine = 0; q.cool = 0.5; }; q.t = q.n = q.late = 0; if (q.cool > 0) return; // the first moments after a change do not count
  if (late > 0.12 || mean > span * 1.13) {
    q.fine = 0; if (q.up) { q.up = false; q.tried = true; if (q.extra !== q.up_) q.extra = q.up_; else go(q.now + 1); return; } // that was too much to ask
    if (q.rest > 0) return; if (q.from === null) { q.from = q.now; q.pace = mean; }
    if (q.now < LAST) go(q.now + (mean > span * 1.7 ? 2 : 1));
    else if (q.extra < 1 && q.beat * (q.every + 1) < 0.036) { q.extra++; q.from = null; go(q.beat * (q.every + q.extra) > 0.03 ? 2 : 3); } // it cannot keep up at any size: an even thirty is far smoother than an uneven forty-five
    else { q.from = null; q.rest = 20; }
  } else {
    q.from = null; q.fine += 0.9; if (q.fine > 6) localStorage.setItem(SAVED, q.now); if (q.fine > 18) q.up = false;
    if (q.fine > 25 && late < 0.02 && !q.tried && (q.now > 0 || q.extra)) { q.up = true; q.up_ = q.extra; if (q.extra && q.now < 2) { q.extra = 0; q.fine = 0; } else if (q.now > 0) go(q.now - 1); }
  }
}
// Computers: a sharp picture comes first. If smaller pictures do not help, the processor is the limit and not the painting, so the sharpness comes back and each picture stays up one beat longer: an even 48 looks smoother than an uneven 60
function drive(raw) {
  const q = gears, span = q.span; q.rest -= raw; q.cool -= raw; q.t += raw; q.n++; if (raw > span * 1.45) q.late++; if (q.t < 1) return;
  const mean = q.t / q.n, late = q.late / q.n, go = (to) => { q.now = clamp(to, 0, LAST); unfit = true; q.fine = 0; q.cool = 0.6; }; q.t = q.n = q.late = 0; if (q.cool > 0) return;
  const next = q.extra ? 1 : q.beat * (q.every + 1), slow = () => { q.extra++; q.was = null; q.fine = 0; q.cool = 0.6; };
  if (late > 0.15 || mean > span * 1.13) {
    q.fine = 0; if (q.up) { q.up = false; q.tried = true; if (q.extra !== q.up_) q.extra = q.up_; else go(q.now + 1); return; }
    if (q.rest > 0) return;
    if (q.was && mean > q.was.mean * 0.94) { go(q.was.now); q.was = null; if (next < 0.022) slow(); else q.rest = 30; return; }
    if (q.now >= 4 && next < 0.022) { slow(); go(3); return; }
    if (q.now < LAST) { q.was = { now: q.now, mean }; go(q.now + (mean > span * 1.7 ? 2 : 1)); } else if (next < 0.036) { slow(); go(4); } else q.rest = 20;
  } else {
    q.was = null; q.fine += 1; if (q.fine > 6) localStorage.setItem(SAVED, q.now + q.extra / 10); if (q.fine > 18) q.up = false;
    if (q.fine > 25 && late < 0.02 && !q.tried && (q.now > 0 || q.extra)) { q.up = true; q.up_ = q.extra; if (q.extra) { q.extra = 0; q.fine = 0; } else go(q.now - 1); }
  }
}
function resize() {
  const budget = Math.sqrt(GEARS[gears.now][0] / (innerWidth * innerHeight));
  const ratio = Math.min(devicePixelRatio || 1, 1.5, budget);
  const w = Math.max(1, Math.round(innerWidth * ratio)), h = Math.max(1, Math.round(innerHeight * ratio));
  renderer.setSize(w, h, false);
  { const [, grass, brush, fine, smooth] = GEARS[gears.now], u = finish.quad.material.uniforms; finish.setSize(w, h, smooth); world.mow(grass); u.uPaint.value = brush; u.uFine.value = fine; }
  camera.aspect = w / h;
  camera.fov = camera.aspect < 1 ? 55 : 40;
  camera.updateProjectionMatrix();
  ui.size(); world.pollen.material.uniforms.uScale.value = h / (2 * Math.tan((camera.fov * Math.PI) / 360)) * 1.4;
}
addEventListener('resize', resize);

const draw = () => { world.ready(renderer);
  scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; world.group.visible = false; // once is enough for both pictures, and the land casts no shadow into this one
  sunShadow.render(scene, hero.position); world.group.visible = true; if (game.theatre.on) scene.matrixWorldAutoUpdate = true; game.theatre.render(finish, scene, camera, view.dist); scene.matrixWorldAutoUpdate = true; };

// ?speed at the end of the address shows how the game is running, to send along when something is not smooth
let speedo = null; if (/[?&]speed/.test(location.search)) {
  const e = document.createElement('pre'); let l = [], worst = 0, slow = 0, all = 0; e.id = 'speedo'; e.style.cssText = 'position:fixed;left:42%;bottom:4px;transform:translateX(-50%);z-index:99;margin:0;padding:5px 10px;border-radius:9px;background:#000c;color:#fff;font:12px/1.35 monospace;pointer-events:none;text-align:center'; document.body.append(e);
  speedo = (raw) => { if (raw > 1) return; l.push(raw); all++; worst = Math.max(worst, raw); if (raw > gears.span * 1.45) slow++; if (l.length < 45) return; const mean = l.reduce((a, b) => a + b) / l.length; l = [];
    e.textContent = `${Math.round(1 / mean)} pictures a second (screen ${Math.round(1 / gears.beat)}, aim ${Math.round(1 / gears.span)})\ngear ${gears.now} of ${LAST}   ${canvas.width}x${canvas.height}   late ${(slow / all * 100).toFixed(1)}%   worst ${Math.round(worst * 1000)} ms\n${chip.slice(0, 60)}`; if (all > 900) { all = slow = worst = 0; } };
}
let last = performance.now(), pace = 1 / 60, tick = last, owed = 0;
function frame(now) {
  requestAnimationFrame(frame); listen((now - tick) / 1000); tick = now; if ((now - last) / 1000 < gears.span - gears.beat * 0.45) return; // hold this picture for its full time
  if (unfit) { unfit = false; resize(); } // changing size wipes the picture, so only ever just before a new one is drawn
  const raw = (now - last) / 1000;
  last = now;
  if (raw <= 0) return;
  const upright = touch.check(playing()); if (upright && lite) return; // nothing to see behind the sign
  let real = Math.min(raw, 0.05); { // the clock runs a hair early or late from picture to picture. Movement goes by the screen's rhythm instead, and what that owes is paid back little by little
    const n = Math.max(1, Math.round(real / gears.beat)) * gears.beat; owed = clamp(owed + real - n, -0.03, 0.03); const pay = clamp(owed, -0.0008, 0.0008); owed -= pay; real = Math.min(0.05, n + pay);
  }
  const dt = real * (paused ? 1 : game.pace(real)); // hits hold still for a beat, big moments slow down
  if (!paused && !upright) { step(dt, real); tremor.update(real); }
  draw(); speedo?.(raw);
  if (raw > 0.25) return;
  pace += (raw - pace) * 0.04;
  if (game.intro.on || game.echo.on || game.morph || game.theatre.locked) return; // never in the middle of a scene: changing size makes the picture catch
  if (!paused) (lite ? shift : drive)(raw);
}
resize();
step(1 / 60);
await show(0.75); if (lite) await game.warm(draw, async () => { const all = [renderer.compileAsync(scene, camera), ...finish.passes.map((m) => renderer.compileAsync(m, camera))]; await Promise.race([Promise.all(all).catch(() => {}), new Promise((r) => setTimeout(r, 20000))]); await show(0.95); }); else game.warm(draw);
{ const e = document.getElementById('wake'); if (lite) { window.waking?.(1); setTimeout(() => e?.classList.add('go'), Math.max(500, 1800 - performance.now())); setTimeout(() => e?.remove(), Math.max(500, 1800 - performance.now()) + 480); } else e?.remove(); }
requestAnimationFrame(frame);
// Screens that need the cursor
const freeCursor = () => { if (['boon', 'won', 'lost'].includes(game.phase) && locked()) document.exitPointerLock(); canvas.style.cursor = playing() ? 'none' : ''; requestAnimationFrame(freeCursor); };
freeCursor(); game.resumed = () => capture();

if (import.meta.env.DEV) window.lab = { touch, belly, jars, molt, book, code, MODES, choose: (id) => { chosen = id; roads(); }, setOff, tremor, travel: (i) => { if (i) progress.best[0] ||= 600; travel(i); }, home, depart, progress, title, shop, purse, outfit, finish, scene, step, draw, hero, traveller, view, held, want, fight, body, pause, renderer, camera, focus, get world() { return world; }, get road() { return road; }, game, ui, gears, shift, get pace() { return pace; } };
