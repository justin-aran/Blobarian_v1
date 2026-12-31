// The rules: walk the traveller from gate to gate, hold off the spirits while he prays,
// and fight well: varied moves build Flow, eaten blows give flavours, flavours change finishing moves.
import { Shelter } from './shelter.js';
import { Finale } from './finale.js';
import { LastHit } from './lasthit.js';
import { Intro } from './intro.js';
import { Streak } from './streak.js';
import * as THREE from 'three';
import { footing, shared, terrainHeight, pathX, toon, STANDS, MAX_MARKS } from './paint.js';
import { LEVELS } from './levels.js';
import { Tide } from './tide.js';
import { Spirit, Orb, Bursts, KINDS } from './spirits.js';
import { Shots } from './motion.js';
import { Theatre } from './burst.js';
import { Strokes } from './strokes.js';
import { Flourish } from './flourish.js';
import { LOOKS } from './icons.js';
import { SCENES, accent } from './traits.js';
import { gateGlims } from './wardrobe.js';
import { FOOD, GIFTS, ORDER, Patches, Twin } from './belly.js';
import { FLAVOURS, BLENDS, RANKS, MOVES } from './moves.js';

const { clamp, damp, lerp } = THREE.MathUtils;
const WARN = 2.2; // how long before the foes the horn is heard
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SIP = new THREE.Vector3();

// Shown the first time each spirit appears
const MEET = {
  caster: ['Ember seer', 'You can eat its fire, or strike it back'],
  warden: ['Umbrella warden', 'Light cuts bounce off. Use a heavy hit, or eat its shove'],
  brute: ['Red ogre', 'A gold flash can be eaten. A red flash cannot: dash away'],
  dancer: ['Fan dancer', 'Two gold steps, then a red spin. It dodges repeated light cuts'],
  boss: ['The Old Hunger', 'Break it open with heavy hits. Jump the red wave'],
  stalker: ['Reed stalker', 'In high water it hides. Watch for bubbles, or hit the water hard'],
  carrier: ['Bell carrier', 'Its bell calls the water. Heavy hits stop it ringing'],
  lily: ['Lily thrower', 'You can eat its pads. The ones that miss will float: stand on them'],
  eater: ['The Bell-Eater', 'It swims while the water is high. When the water goes, it is stranded'],
};

// The first fight teaches one button at a time. tap: how the same thing is said to somebody playing with fingers
export const LESSONS = [
  { on: 'move', keys: 'WASD', head: 'Walk', text: 'Walk around a little.', tap: 'Slide your left thumb to walk.' },
  { on: 'light', keys: 'L', head: 'Hit', text: 'Click to hit the spirit, 4 times.', tap: 'Tap Hit, 4 times.', times: 4 },
  { on: 'heavy', keys: 'H', head: 'Heavy hit', text: 'Right click for a big, slow hit.', tap: 'Tap Heavy for a big, slow hit.' },
  { on: 'gulp', keys: 'E', head: 'Eat an attack', text: 'Let the spirit attack you. Time will stop. Then press E to eat it.', tap: 'Let the spirit attack you. Time will stop. Then tap Eat.', attacks: true },
  { on: 'spent', keys: 'LH', head: 'Use what you ate', text: 'You kept its power! Click, then right click, to let it out.', tap: 'You kept its power! Tap Hit, then Heavy, to let it out.' },
  { on: 'swallow', keys: 'E', head: 'Swallow it', text: 'It is dizzy. Go close and press E.', tap: 'It is dizzy. Go close and tap Eat.' },
  { on: 'guard', keys: 'Q', head: 'Protect him', text: 'Press Q to put a shield on the traveller.', tap: 'Tap Shelter to put a shield on the traveller.' },
];

export const BOONS = [
  { id: 'edge', grows: 'Amber crystals grew on your back', name: 'Dense body', text: 'All your hits do 25% more damage', max: 3, take: (s) => { s.damage += 0.25; } },
  { id: 'gullet', grows: 'You grew tusks', name: 'Wide gullet', text: 'More time to eat a blow', max: 2, take: (s) => { s.gullet += 0.25; } },
  { id: 'taste', grows: 'You grew a curling tail', name: 'Aftertaste', text: 'Each flavour lasts for one more finishing move', max: 2, take: (s) => { s.uses += 1; } },
  { id: 'gale', grows: 'You grew wind fins', name: 'Gale cut', text: 'Finishing moves also send out a blade of wind', max: 1, take: (s) => { s.gale = true; } },
  { id: 'third', grows: 'A small shade now follows you', name: 'Third shade', text: 'Shadow finishing moves are repeated once more', max: 1, take: (s) => { s.shades += 1; } },
  { id: 'wild', grows: 'You grew a mane of flame', name: 'Wildfire', text: 'Ember blasts are wider and burn for longer', max: 2, take: (s) => { s.fire += 0.35; } },
  { id: 'river', grows: 'Water now circles you', name: 'Deep river', text: 'Flow fades half as fast', max: 2, take: (s) => { s.fade *= 0.5; } },
  { id: 'feet', grows: 'You grew springy ears', name: 'Springy', text: 'Move faster, and dash again sooner', max: 2, take: (s) => { s.speed *= 1.12; s.dashWait *= 0.7; } },
  { id: 'vigour', grows: 'Berries grew on your sprout', name: 'Vigour', text: '30 more health, and healed in full', max: 2, take: (s) => { s.max += 30; s.hp = s.max; } },
  { id: 'thirst', grows: 'You now carry a gourd', name: 'Deep stomach', text: 'Blows and spirits you eat heal 4 more', max: 2, take: (s) => { s.leech += 4; } },
  { id: 'shelter', grows: 'Pearls now circle your body', name: 'Thick jelly', text: 'Shelter (Q) lasts 1.5 seconds longer and is ready 2 seconds sooner', max: 2, take: (s) => { s.shelterFor += 1.5; s.shelterWait -= 2; } },
  { id: 'rain', grows: 'A small cloud now follows the traveller', name: 'Kind rain', text: 'Shelter (Q) also heals the traveller', max: 2, take: (s) => { s.shelterHeal += 4; } },
  { id: 'shell', grows: 'Paper charms now circle the traveller', name: 'Warded cloak', text: 'The traveller takes 25% less harm', max: 2, take: (s) => { s.ward *= 0.75; } },
];

const fresh = () => ({ hp: 100, max: 100, damage: 1, speed: 1, dashWait: 0.75, gale: false, leech: 0, ward: 1, gullet: 1, uses: 1, shades: 2, shelterFor: 5, shelterWait: 16, shelterHeal: 0, fire: 1, fade: 1, taken: {}, eaten: { shadow: 0, ember: 0, stone: 0, tide: 0 }, form: 0, formOpen: false, gut: {} });

// The traveller's shelter: time left, time until the next, until it can be fed again, what it was fed, and blows it can still answer
const NO_GUARD = () => ({ t: 0, wait: 0, meal: 0, f: null, left: 0 });
const GUARDS = ['shell', 'shelter', 'rain']; // one of these is always offered

export class Game {
  constructor({ scene, hero, traveller, world, finish, ui, sound }) {
    Object.assign(this, { scene, hero, traveller, world, finish, ui, sound });
    this.bursts = new Bursts(scene); this.strokes = new Strokes(scene); this.flourish = new Flourish(scene);
    this.shield = new Shelter(scene); this.patches = new Patches(scene); this.twin = new Twin(scene, hero.slime); this.fed = {}; this.guard = NO_GUARD(); this.finale = new Finale(this, calm); this.intro = new Intro(this, calm); this.leap = 0; this.fine = 0; this.streak = new Streak(this);
    this.spirits = []; this.orbs = []; this.gales = []; this.index = 0; this.road = world.level; this.tide = new Tide(this); this.stun = 0;
    this.tries = 0; this.phase = 'title'; this.stage = 0; this.stats = fresh();
    this.life = { hp: 100, max: 100 };
    this.boss = null;
    this.safe = 0; this.downFor = 0; this.freeze = 0; this.shake = 0; this.hurt = 0; this.time = 0; this.banished = 0; this.wardGlow = 0;
    this.met = {}; this.lesson = -1; this.flashes = !calm; this.view = { yaw: 0, dist: 0, punch: 0, roll: 0 };
    this.trained = localStorage.getItem('trained') === '1';
    this.shots = new Shots(); this.shots.on = !calm; this.theatre = new Theatre(this);
    this.echo = new LastHit(this, calm);
    this.reset();
    this.enter(world, 0);
    this.galeGeo = new THREE.RingGeometry(0.75, 1.25, 26, 1, -1.05 + Math.PI / 2, 2.1).rotateX(Math.PI / 2);
  }

  /* ---------------------------------------------------------- the journey */

  // The land has changed under us
  enter(world, index) {
    this.world = world; this.index = index; this.road = LEVELS[index]; const s = this.road.sky[0]; this.sky = [...s[0], ...s[1], s[2]]; shared.uRain.value = s[3]; this.tide.reset(); this.tide.k = 0;
    world.splash = (x, z) => this.splash(x, z); this.ui.level(this.road);
  }
  splash(x, z, n = 14) { const y = terrainHeight(x, z); this.bursts.spray({ x, y: y + 0.05, z }, ['#e8fbff', '#9fdcea', '#4fa8bc'], n, { speed: 2.6 + n * 0.08, up: 3 + n * 0.06, size: 0.075, life: 0.6, gravity: 10, spread: 0.4 }); if (n > 10) this.sound.splash(false); }
  padPaint() { return toon({ shade: '#2a6a56', lit: '#a8d46a', glow: '#ffb0a0', texture: 0.4, alwaysLit: 1 }); }
  // A wave took your legs away
  trip(w) {
    if (this.safe > 0 || this.downFor > 0 || this.cine) return; const p = this.hero.position, dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1;
    this.stun = 0.5; this.safe = 0.35; this.fight.cancel(); this.knock = { x: (dx / d) * 6, z: (dz / d) * 6 }; this.flow *= 0.8; this.shake = Math.max(this.shake, 0.2); this.splash(p.x, p.z, 24); this.cry('ouch', { chance: 0.7, rate: 1.25 }); this.ui.move('Swept away', 'Jump the next wave', '#c9f4ff');
  }
  // Back to the opening picture
  // A special journey (daily.js, endless.js) sits in `this.mode` and may change any of this. All of its methods are optional:
  // begin(game), end(), update(dt), spawned(spirit), glims(n) => n, bank(fed) => true if it keeps the food itself, win() / lost(gate) => true if it shows its own ending,
  // lit() => true if it asks something before the upgrade (a gate is lit), offer(cards, want) adds cards, onward() => true if it takes over after the fifth gate's upgrade, hurt(who, spirit), downed(spirit),
  // and the plain values depth (how far up the road the fights should feel) and harm (a multiplier on every blow you or he take) and free (the belly's small gifts have no cap)
  get depth() { return this.mode?.depth ?? this.stage; }
  get gate() { return this.mode?.gate ?? this.stage + 1; } // the number people see
  pay(n) { const m = this.mode?.glims ? this.mode.glims(n) : n; return m > 0 ? this.purse?.earn(m) ?? 0 : 0; }
  leave() { this.mode?.end?.(); this.mode = null; this.road = LEVELS[this.index]; this.finale.end(); this.clear(); this.boss = null; this.hero.become(false); this.reset(); this.settle(); this.stage = 0; this.stats = fresh(); this.digest(); this.dress(); this.tide.k = 0; const s = this.road.sky[0]; this.sky = [...s[0], ...s[1], s[2]]; if (this.world.bell) this.world.bell.visible = false; STANDS.forEach((_, i) => this.lamp(i, false)); this.shots.clear(); this.phase = 'title'; this.ui.hush(); }

  reset() {
    this.echo.stop(); this.intro.end(); this.news = null; this.sound.calmDown(); this.warned = false; this.shield.forget(); this.patches.clear(); this.twin.end(); this.fed = {}; this.skin = false;
    this.flow = 0; this.flowHold = 0; this.rank = -1; this.recent = []; this.finishes = []; this.slots = []; this.counter = 0; this.slow = { t: 0, k: 1 }; this.cine = null; this.charge = null; this.hero.hold(null); this.guard = NO_GUARD(); this.team = 4; this.later = []; this.rings = []; this.lastAsk = 0; this.impact = 0; this.sinceImpact = 9; this.lines = 0; this.ink = 0; this.stun = 0; this.tide.reset(); this.streak.reset();
    this.theatre.stop(); this.hero.slime.taste([]); if (this.fight) { this.fight.cancel(); this.fight.last = null; this.fight.chain = []; }
  }
  begin() {
    this.finale.end(); this.fine = 0; this.clear(); this.boss = null; this.hero.become(false); this.reset();
    this.stage = 0; this.stats = fresh(); this.life = { hp: 100, max: 100 }; this.time = 0; this.banished = 0; this.tries = 0; this.earned = 0; this.grade = null; this.settle();
    STANDS.forEach((_, i) => this.lamp(i, false));
    if (this.world.bell) this.world.bell.visible = false;
    this.stats.gut = {}; this.digest(); this.dress(); this.road = LEVELS[this.index]; this.mode?.begin?.(this);
    if (this.index > 0) this.gift(); else if (this.trained) this.walk(); else this.train();
  }
  // A later road starts with one thing you had grown on the last. Without a record of that, any three will do
  gift() {
    let pick = BOONS.filter((b) => this.progress?.grown.includes(b.id)).slice(0, 4); if (!pick.length) { const pool = [...BOONS]; while (pick.length < 3) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); }
    this.gifted = true; this.phase = 'boon'; this.choices = pick; this.ui.boons(pick, (i) => { this.choose(i); this.resumed?.(); }, null, {}, 'Keep one'); this.sound.deal(pick.length);
  }
  train() { this.phase = 'train'; this.lesson = -1; this.lessonWait = 0.5; this.ui.goal(''); }
  endTraining() {
    if (this.phase !== 'train') return;
    this.trained = true; localStorage.setItem('trained', '1'); this.lesson = -1; this.ui.lesson(null);
    this.spirits.forEach((s) => { s.keepAlive = false; if (!s.gone && s.state !== 'die' && s.state !== 'pulled') s.go('die'); });
    this.walk();
  }
  // Something worth teaching has just happened
  note(event) {
    const l = LESSONS[this.lesson]; if (this.phase !== 'train' || this.lessonWait > 0 || l?.on !== event) return;
    if (l.times && ++this.tries_ < l.times) { this.ui.lessonCount(this.tries_, l.times); return; }
    this.lessonWait = event === 'gulp' || event === 'guard' ? 1.7 : 1.2; this.ui.lessonDone(); this.sound.rank(Math.min(5, this.lesson));
  }
  teach(dt) {
    const l = LESSONS[this.lesson], p = this.hero.position;
    if (this.lessonWait > 0 && (this.lessonWait -= dt) <= 0) {
      if (++this.lesson >= LESSONS.length) { this.endTraining(); return; }
      this.tries_ = 0; this.walked = 0; this.wasAt = null; this.ui.lesson(LESSONS[this.lesson], this.lesson, LESSONS.length); return;
    }
    if (this.lesson < 0) return;
    let s = this.spirits.find((q) => !q.gone && q.state !== 'die' && q.state !== 'pulled');
    if (!s && l.on !== 'guard' && this.lessonWait <= 0) { s = this.spawn('wisp', p, 3.5, 4.5); s.keepAlive = true; }
    const waiting = this.lessonWait <= 0;
    if (l.on === 'move') { if (this.wasAt) this.walked += Math.hypot(p.x - this.wasAt.x, p.z - this.wasAt.z); this.wasAt = { x: p.x, z: p.z }; if (this.walked > 3) this.note('move'); }
    if (l.on === 'spent' && !this.slots.length && waiting) this.taste('shadow');
    if (!s) return;
    s.idle = !(l.attacks && waiting); if (!s.idle) s.wait = Math.min(s.wait, 0.7);
    if (l.on === 'swallow' && s.alive && s.air <= 0 && s.state !== 'rise') s.fall();
    // The blow hangs in the air until you eat it, so there is no timing to miss
    this.held = l.attacks && waiting && s.state === 'windup' && s.atk.tell - s.t < 0.2 && s.position.distanceTo(p) < 5 && !this.fight.gulping;
    if (this.held) { this.fight.cancel(); this.fight.gulpWait = 0; this.slow = { t: 0.5, k: 0.003 }; } else if (this.slow.k === 0.003) this.slow = { t: 0, k: 1 };
  }
  // The one button to press now, or nothing while there is only something to watch
  get asked() {
    const l = LESSONS[this.lesson]; if (this.phase !== 'train' || !l || this.lessonWait > 0) return '';
    if (l.on === 'move') return 'move'; if (l.on === 'light') return 'L'; if (l.on === 'heavy') return 'H'; if (l.on === 'guard') return 'Q';
    if (l.on === 'gulp') return this.held ? 'E' : ''; if (l.on === 'swallow') return this.morsel() ? 'E' : '';
    return this.fight.chain.at(-1) === 'L' && this.fight.open ? 'H' : 'L';
  }
  walk() {
    this.phase = 'walk';
    if (this.stage === 1 && !this.stats.formOpen) { this.stats.formOpen = true; this.stats.form = 100; }
    this.ambush = this.road.ambush[this.stage]; this.midway = this.traveller.position.z - 9; this.warned = false;
    this.saved = { stats: structuredClone(this.stats), banished: this.banished };
    this.dress();
    this.ui.say(this.road.said[this.stage], 'Traveller');
    this.ui.goal(`Walk with the traveller to gate ${this.gate}`);
  }
  retry() { // back to the start of this gate's stand
    this.tries++;
    this.clear();
    this.stats = structuredClone(this.saved.stats);
    this.stats.hp = this.stats.max; this.life.hp = this.life.max; this.banished = this.saved.banished;
    const z = STANDS[this.stage] + 7;
    this.traveller.standOn(pathX(z), z); this.hero.standOn(pathX(z + 1.6) + 0.9, z + 1.6);
    this.downFor = 0; this.hero.become(false); this.reset(); this.boss = null;
    this.digest(); this.walk(); this.ambush = null;
    this.ui.title(`Gate ${this.gate} again`, this.tries < 5 ? 'The spirits hit a little softer this time' : '');
  }
  clear() {
    this.spirits.forEach((s) => s.remove()); this.orbs.forEach((o) => o.remove()); this.gales.forEach((g) => this.scene.remove(g.mesh));
    this.spirits = []; this.orbs = []; this.gales = []; this.rings = []; this.later = [];
    shared.uMarks.value.forEach((m) => m.set(0, 0, 0, 0));
    this.ui.boss(null);
  }
  stand() {
    this.tally = { hits: 0, harm: 0, best: 0, t: this.time, eaten: this.banished }; this.phase = 'ward'; this.pulse = -1; this.pulseFor = 0; this.lull = 2.8; this.warned = false; this.skin = !!this.stats.gut.skin; this.tide.start(); this.intro.ready(this.road.waves[this.stage]);
    this.sound.bell(this.stage === 4 ? 110 : 147);
    this.ui.title(this.stage === 4 ? this.road.final ?? 'The last gate' : `Gate ${this.gate}`, this.heat ? 'They have heard of you. More are coming' : 'Hold them off while he prays');
    this.ui.goal('Protect the traveller');
    if (!this.toldShelter) { this.toldShelter = true; this.ui.meet('Shelter', 'Press Q to protect the traveller. Eat something first, and his shelter strikes back'); }
  }
  opened() {
    // How well was it held? Two marks each for you, for him, and for style
    const y = this.tally, marks = (y.hits <= 1 ? 2 : y.hits <= 3 + this.depth ? 1 : 0) + (y.harm < 10 ? 2 : y.harm < 35 + 15 * this.depth ? 1 : 0) + (y.best >= 4 ? 2 : y.best >= 2 ? 1 : 0);
    this.grade = { marks, name: ['Held', 'Held', 'Well held', 'Well held', 'Splendid', 'Splendid', 'Flawless'][marks], more: marks >= 4, text: `${y.hits ? `Hit ${y.hits === 1 ? 'once' : `${y.hits} times`}` : 'Never hit'}, the traveller lost ${Math.round(y.harm)} health, best Flow: ${y.best < 0 ? 'none' : RANKS[y.best]}` };
    this.tries = 0; if (marks >= 4) this.fine++; const glims = this.pay(gateGlims(this.stage, marks, this.banished + this.spirits.filter((q) => q.state === 'daze' && !q.def.boss).length - y.eaten)); for (const q of this.spirits) if (q.state === 'daze') q.keepAlive = true; // the fallen wait for you, and count as eaten already
    this.earned += glims;
    this.phase = 'open'; this.wait = 4.2; this.tide.stop(); this.bank(); this.patches.clear();
    this.lamp(this.stage, true);
    this.sound.bell(294);
    this.orbs.forEach((o) => o.remove()); this.guard.t = 0; // the shelter opens before the lantern heals him, so it does not look like its doing
    this.life.hp = Math.min(this.life.max, this.life.hp + 50);
    this.stats.hp = Math.min(this.stats.max, this.stats.hp + 30);
    const p = this.traveller.position;
    this.bursts.spray({ x: p.x, y: p.y + 1, z: p.z }, ['#ffe08a', '#fff6d0', '#ffb45a'], 70, { speed: 7, up: 4, size: 0.1, life: 1.5, gravity: 1.5 });
    // The fight is won: said plainly, once the last blow has had its moment
    this.ui.won(this.stage === 4 ? this.road.last : `Gate ${this.gate} safe!`, { stars: marks >= 4 ? 3 : marks >= 2 ? 2 : 1, note: this.grade.more && this.stage < 4 ? `${this.grade.name}! +1 choice` : `${this.grade.name}!`, glims, wait: 0.6 });
    this.later.push({ t: 0.6, fn: () => this.cheer() });
    this.ui.goal('');
  }
  // Everyone is glad: the slime leaps, flowers open under it, and the camera comes round to see
  cheer() {
    if (this.phase !== 'open') return;
    const h = this.hero, q = h.position; this.sound.won(false); this.cry('yay', { wait: 0.3, urgent: true });
    h.heading = this.look.yaw - 0.45; if (!h.human) h.slime.stretchV += calm ? 3 : 7; // it turns to you, so the view need not go round to it
    this.flourish.bloom(q, 3, '#ffcf5c', '#fff6dc'); this.strokes.ring(this.traveller.position, 5, { edge: '#ffb45a', core: '#fff6dc' });
    this.shots.show({ hold: 2.6, yaw: [0, 0.14], pitch: 0.14, dist: 0.74, lift: -0.1, soft: true });
  }
  // The slime makes a sound, and its mouth moves with it. The swordsman keeps quiet
  cry(name, { chance = 1, ...how } = {}) { if (this.hero.human || Math.random() > chance || !this.sound.voice(name, how)) return; const s = this.hero.slime; s.talk = 0.3 + (how.wait ?? 0); if (this.phase !== 'title') s.stretchV += 1.5; }
  offer() {
    const pool = BOONS.filter((b) => (this.stats.taken[b.id] || 0) < b.max), pick = [];
    const safe = pool.filter((b) => GUARDS.includes(b.id)); if (safe.length) pick.push(...pool.splice(pool.indexOf(safe[Math.floor(Math.random() * safe.length)]), 1));
    while (pick.length < (this.grade?.more ? 4 : 3) && pool.length) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    this.mode?.offer?.(pick, this.grade?.more ? 4 : 3); this.nextBite = 0.45; // whoever still lies there is swallowed while you choose
    this.phase = 'boon'; this.choices = pick;
    this.ui.boons(pick, (i) => { this.choose(i); this.resumed?.(); }, this.grade, this.stats.taken); this.sound.deal(pick.length);
  }
  // Spirits you had no time to swallow fly to you by themselves, one after another
  feast(dt) {
    if ((this.nextBite -= dt) > 0) return; const s = this.morsel(1e9); if (!s) { this.nextBite = 9; return; }
    this.nextBite = 0.28; s.keepAlive = false; this.suck(s);
  }
  // Chosen quickly, or at the last gate: the rest go down at once, so none is ever lost
  finishFeast() { for (const s of [...this.spirits]) if ((s.state === 'daze' || s.state === 'pulled') && !s.gone) { this.swallowed(s); s.remove(); } }
  choose(i) {
    const b = this.phase === 'boon' && this.choices[i];
    if (!b) return;
    this.finishFeast(); b.take(this.stats); this.stats.taken[b.id] = (this.stats.taken[b.id] || 0) + 1;
    this.sound.pick(); this.ui.boons(null);
    if (this.gifted) this.gifted = false; else this.stage++;
    this.transform(b);
  }
  // A short scene: whoever is changing gathers in, fills with the upgrade's colour, and the new feature bursts out
  transform(b) {
    const his = b.id === 'shell' || b.id === 'rain', who = his ? this.traveller : this.hero, look = LOOKS[b.id], film = SCENES[b.id], dist = film.dist ?? (his ? 0.85 : 0.52);
    if (this.hero.human) this.hero.become(false);
    const show = film.yaw[this.stats.taken[b.id] - 1] ?? film.yaw[0], at = this.sight(who, dist * 7.6), drift = clamp((show[0] - show[1]) * 0.3, -0.18, 0.18), yaw = [at + drift, at]; // whoever changes turns to the view; the view itself barely moves
    for (const q of this.spirits) q.remove();
    this.phase = 'grow'; this.morph = { t: 0, b, his, who, look, film, yaw, dist, beat: 0, done: false }; this.ui.goal(''); this.ui.hush();
    who.heading = this.look.yaw + (this.shots.on ? at : 0) - show[1];
    this.shots.cut({ hold: 1.2, yaw: [yaw[0], yaw[0]], pitch: film.pitch ?? 0.08, dist: his ? dist : 0.42, lift: film.lift ?? (his ? 0 : -0.28), fov: -3 }); this.sound.music.gather(0.95);
    this.strokes.ring(who.position, 2.6, { edge: look.d, core: look.c, life: 0.9 });
  }
  // How far to swing the view from where you are looking, so nobody and nothing stands in the way. As little as will do
  sight(who, far) {
    const p = who.position, other = who === this.hero ? this.traveller : this.hero, walls = [{ x: other.position.x, z: other.position.z, r: 0.5 }, ...this.world.blockers].filter((w) => Math.hypot(w.x - p.x, w.z - p.z) < far + 1);
    let best = 0, low = 1e9;
    for (const turn of [0, 0.3, -0.3, 0.6, -0.6]) {
      const q = this.look.yaw + turn, s = Math.sin(q), z = Math.cos(q); let c = Math.abs(turn) * 5;
      for (const w of walls) { const dx = w.x - p.x, dz = w.z - p.z, along = dx * s + dz * z; if (along > 0.3 && along < far + w.r + 0.3 && Math.abs(dx * z - dz * s) < w.r + 0.55) c += 10; }
      if (c < low) { low = c; best = turn; }
    }
    return best;
  }
  // The whole body takes on a colour. k: how much
  tint(look, k) {
    const u = this.hero.slime.paint.uniforms, own = (this.ownHue ??= ['uDeep', 'uMid', 'uPale'].map((n) => u[n].value.clone())), dye = (this.dye ??= new THREE.Color()), to = (n, i, c) => u[n].value.copy(own[i]).lerp(dye.set(c), k);
    to('uDeep', 0, look?.d ?? '#fff'); to('uMid', 1, look?.c ?? '#fff'); to('uPale', 2, look?.c ?? '#fff'); if (k) u.uPale.value.lerp(dye.set('#fff6dc'), k * 0.28);
  }
  morphing(dt) {
    const m = this.morph, { who, look, b, his, film } = m, p = who.position, slime = this.hero.slime, G = 0.95, wild = calm ? 0.3 : 1; m.t += dt;
    if (!m.done) {
      const k = Math.min(1, m.t / G); this.flourish.gather(p, his ? 1.1 : 0.55, look.c, k); accent(this.flourish, b.id, p, his ? 1.9 : 1);
      if (!his) { this.hero.hold(k); this.tint(look, clamp(k * 1.5, 0, 1)); this.quake(0.1 * k * wild, m.t); } who.flash = k > 0.93 && this.flashes ? (k - 0.93) * 9 : 0;
      if (m.beat < 2 && k > [0.42, 0.7][m.beat]) { // two quick pulses, the second stronger
        m.beat++; if (!his) slime.stretchV += (5 + m.beat * 2) * wild; this.sound.bounce();
        this.strokes.ring(p, 1 + m.beat * 0.4, { edge: look.c, core: '#fff6dc', life: 0.3 }); this.bursts.spray({ x: p.x, y: p.y + 0.4, z: p.z }, [look.c, '#fff6dc'], 9, { speed: 2.6, up: 2.5, size: 0.06, life: 0.5 });
      }
      if (k < 1) return;
      m.done = true; this.hero.hold(null); who.flash = this.flashes ? 1 : 0.25; if (!his) slime.stretchV += 8 * wild;
      if (b.id === 'third') this.hero.traits.call(this.look.yaw + (this.shots.on ? m.yaw[0] : 0) - 1.2);
      this.dress(); this.sound.pick(); this.sound.bloom(); this.sound.bite(); this.cry('yay', { wait: 0.15, urgent: true }); this.lines = this.flashes ? 0.8 : 0; this.view.punch = 5;
      this.flourish.bloom(p, his ? 2.6 : 2.2, look.c, '#fff6dc'); this.strokes.spark(p.clone().setY(p.y + (his ? 1.1 : 0.6)), 1.6, look.c, '#fff6dc'); this.strokes.ring(p, 2.4, { edge: look.c, core: '#ffffff' });
      accent(this.flourish, b.id, p, his ? 1.9 : 1, true); this.bursts.spray({ x: p.x, y: p.y + 0.7, z: p.z }, [look.c, '#fff6d0', '#ffffff'], 30, { speed: 4, up: 4.5, size: 0.08, life: 1.1 });
      this.shots.show({ hold: 1.9, soft: true, yaw: m.yaw, pitch: film.pitch ?? 0.12, dist: m.dist, lift: film.lift ?? (his ? -0.1 : -0.4) }); this.ui.grew(b.name, b.grows, look);
    } else {
      const k = m.t - G; if (!his) { this.tint(look, clamp(1 - k / 0.8, 0, 1)); this.quake(0.12 * Math.exp(-k * 4) * wild, m.t); }
      if (k > 1.75) this.grown();
    }
  }
  // Its outline ripples from side to side
  quake(k, t) { const s = this.hero.slime, w = Math.sin(t * 27) * k; s.soft.scale.x *= 1 + w; s.soft.scale.z *= 1 - w; s.paint.uniforms.uWobble.value = Math.max(s.paint.uniforms.uWobble.value, k * 7); }
  grown() { this.settle(); this.shots.shot = null; if (!this.mode?.onward?.()) this.walk(); }
  // Any press after the burst moves on
  skip() { if (this.phase === 'grow' && this.morph?.done && this.morph.t > 1.3) this.grown(); }
  settle() { if (!this.morph) return; this.morph = null; this.hero.hold(null); this.tint(null, 0); this.hero.slime.taste(this.slots.map((s) => s.f)); this.ui.hush(); }
  // What the camera watches
  get eye() { return this.finale.on ? this.finale.eye : this.phase === 'grow' && this.morph?.his ? this.traveller.position : this.theatre.eye ?? this.hero.position; }
  lose() { this.sound.calmDown();
    if (this.phase === 'lost') return;
    this.phase = 'lost';
    this.sound.bell(82);
    this.ui.hush(); const { gate } = this; if (this.mode?.lost?.(gate)) return; // a moment to see him go down before the window covers it
    this.ui.after(1100, () => { if (this.phase === 'lost') this.ui.end('Oh no!', `The traveller fell at gate ${gate}`, 'Watch his bar at the top. Press Q to shelter him.', 'Try again'); });
  }
  win() {
    this.finishFeast(); this.phase = 'won'; for (const q of this.spirits) q.remove(); if (this.mode?.win?.()) return; // nobody left over may stand in the ending
    const stars = this.fine >= 4 ? 3 : this.fine >= 2 ? 2 : 1, best = this.progress?.finish(this.index, this.time, stars, Object.keys(this.stats.taken)) ?? false; this.tide.stop(); if (this.world.bell) this.world.bell.visible = true; this.earned += this.purse?.earn(stars * 10) ?? 0;
    this.finale.start({ time: this.time, stars, glims: this.earned, spirits: this.banished, held: this.fine, best, taken: this.stats.taken });
  }
  lamp(i, on) {
    const u = this.world.lamps[i].uniforms;
    u.uShade.value.set(on ? '#ffc65a' : '#5d6272'); u.uLit.value.set(on ? '#fff3b0' : '#c9c3b4'); u.uEmit.value = on ? 1 : 0;
  }

  /* ------------------------------------------------------ flow and flavour */

  level(f) { const n = this.stats.eaten[f]; return n < 1 ? 0 : n < 6 ? 1 : n < 16 ? 2 : 3; }
  dress() { this.hero.wear({ wisp: this.level('shadow'), caster: this.level('ember'), brute: this.level('stone') }); this.hero.slime.size = (1 + 0.06 * this.depth) * (1 + 0.25 * this.hero.slime.full); this.hero.traits.set(this.stats.taken); }
  // Flow rises with variety: the same move again and again earns next to nothing
  gain(amount, what) {
    const times = this.recent.filter((r) => r === what).length;
    this.recent.push(what); if (this.recent.length > 7) this.recent.shift();
    const got = 0.62 * (1 + (this.stats.gut.flow ?? 0)) * amount * [1, 0.6, 0.3, 0.12][Math.min(3, times)];
    this.flow = Math.min(100, this.flow + got); this.flowHold = 2;
    if (this.stats.formOpen && !this.hero.human) this.stats.form = Math.min(100, this.stats.form + got * 0.36);
  }
  flowing(dt) {
    if (this.cine) return;
    if ((this.flowHold -= dt) < 0) this.flow = Math.max(0, this.flow - (7 + this.flow * 0.12) * this.stats.fade * dt);
    const r = this.flow < 8 ? -1 : Math.min(4, Math.floor(this.flow / 20.5));
    if (r > this.rank) { if (r > 0) this.sound.rank(r); if (r === 3) this.ui.say(['Magnificent!', 'Like water!', 'I have never seen such a thing!'][Math.floor(Math.random() * 3)], 'Traveller'); }
    if (this.tally) this.tally.best = Math.max(this.tally.best, r);
    if (r !== this.rank) { this.rank = r; this.ui.rank(r < 0 ? '' : RANKS[r], r); }
  }
  taste(f) {
    this.slots = [...this.slots.filter((s) => s.f !== f), { f, n: this.stats.uses }].slice(-2);
    this.hero.slime.taste(this.slots.map((s) => s.f));
  }
  afterimage() { this.strokes.shade(this.hero.position, this.hero.heading); }
  slowly(t, k) { this.slow = { t, k }; }
  // How fast time runs, given the real time that passed
  // A finishing move that carries a flavour, or that ends a gate's fight, earns a burst: time stops,
  // the view cuts to you gathering the blow, then it falls. The rest land without stopping.
  burst(m, presses, go) {
    const gap = this.clock - (this.burstAt ?? -99);
    const last = this.lastBlow(m); if (this.theatre.on || this.cine || presses < 2 || !this.comboHits || gap < 13 || !(last || this.slots.length)) return false; // at most one every 13 seconds
    const f = this.slots.at(-1)?.f, pale = f ? FLAVOURS[f].pale : this.hero.human ? '#bfe8ff' : '#ffe0a0', colour = f ? FLAVOURS[f].colour : this.hero.human ? '#3f6fc4' : '#e8643a', foe = this.target, p = this.hero.position;
    if (foe) this.hero.heading = Math.atan2(foe.position.x - p.x, foe.position.z - p.z);
    const all = this.theatre.start(m, this.slots.map((s) => s.f), go), T = this.theatre.gather; this.burstAt = this.clock;
    this.charge = { t: 0, T, m, go, colour, pale, n: 0 }; this.sound.music.finishing(T + 1.2); this.sound.score.play(m.as ?? m.id); this.finish.quad.material.uniforms.uBurstCol.value.set(colour);
    this.ui.burst(m.name, this.fight.chain.join('') + (m.breaks && m.id !== 'l4' ? 'H' : 'L'), pale, all);
    return true;
  }
  // Would this blow end the gate's fight?
  lastBlow(m) {
    if (this.phase !== 'ward' || this.pulse < this.road.waves[this.stage].length - 1) return false;
    const left = this.spirits.filter((s) => s.alive); return left.length === 1 && left[0].hp <= m.dmg * Math.max(1, m.hits.length) * this.stats.damage * (this.hero.human ? 1.6 : 1);
  }
  charging(raw) {
    const c = this.charge, slime = this.hero.slime; c.t += raw; const k = Math.min(1, c.t / c.T), from = this.theatre.on.S.arm / c.T;
    if (c.n === 0 && k > from) { c.n = 1; this.hero.play(c.m); slime.spinT = 9; } // the weapon grows as the body draws back
    slime.staged = true; if (c.n) this.hero.hold(clamp((k - from) / (1 - from), 0, 1));
    if (k >= 1) { this.charge = null; this.hero.hold(null); slime.staged = false; this.theatre.release(); this.safe = Math.max(this.safe, 0.3); c.go(); slime.lead = slime.mt = (c.m.hits[0] ?? 0.1) * 0.5; }
  }
  pace(raw) {
    this.clock = (this.clock ?? 0) + raw; this.raw = raw; this.impact = Math.max(0, this.impact - raw); this.sinceImpact += raw; this.theatre.tick(raw);
    if (this.charge) { this.charging(raw); return 0.015; }
    if (this.theatre.locked) { this.tempo = 1; return this.theatre.pace(); }
    // Big moves draw back slowly, then snap. After a hit has held still, time runs up to speed again.
    const f = this.fight, m = f?.cur; let k = 1;
    if (m && (m.end || m.breaks) && !m.plunge) { const h = m.hits[0]; k = f.t < h * 0.55 ? 0.72 : f.t < h ? 1.45 : 1; }
    this.tempo = this.tempo === undefined ? 1 : damp(this.tempo, k, 30, raw);
    if (this.echo.on) return this.echo.pace(raw); // the last blow of a gate
    if (this.freeze > 0) { this.freeze -= raw; this.tempo = 0.25; return 0.04; }
    if (this.slow.t > 0) { this.slow.t -= raw; return lerp(1, this.slow.k, clamp(this.slow.t / 0.16, 0, 1)); }
    return this.phase === 'lost' ? 0.4 : this.tempo;
  }
  // Someone other than your target is about to strike you, or anyone is about to strike him
  get danger() { return this.spirits.some((s) => s.state === 'windup' && ((s.prey === this.traveller && this.guard.t <= 0) || (s !== this.target && s.prey === this.hero && s.position.distanceTo(this.hero.position) < 8))); }
  shot(id) { this.shots.play(id, this.danger); }
  // A breath of two-tone colour. Never more than about one a second, and never on top of a finishing scene
  impactFrame() { if (this.flashes && !this.theatre.on && this.sinceImpact > 0.9) { this.impact = 0.075; this.sinceImpact = 0; } }

  /* ---------------------------------------------------------- your attacks */

  aim(want, range, air, roam) {
    const p = this.hero.position; let best = null, score = 9;
    for (const s of this.spirits) {
      if (!s.solid) continue;
      const dx = s.position.x - p.x, dz = s.position.z - p.z, d = Math.hypot(dx, dz) - s.def.radius, off = Math.abs(wrap(Math.atan2(dx, dz) - want));
      if (d > range || (d > 2.2 && off > 1.5)) continue;
      const v = d * 0.7 + off * 1.3 - (s.air > 0 ? (air ? 4 : 1) : 0) + (s === this.target ? (roam ? 1.6 : -0.6) : 0);
      if (v < score) { score = v; best = s; }
    }
    if (best) this.target = best;
    return best;
  }
  // Finishing the same way three times running gives the game away
  get readMove() { const f = this.finishes; return f.length > 1 && f.at(-1) === f.at(-2) ? f.at(-1) : null; }
  // A move begins
  swing(m) {
    const base = m.as ?? m.id, shot = { l3: 'cross', l4: 'moon', needle: 'needle', rise: 'rise', a1: 'air', a3: 'air', star: 'dive', h1: 'heave', drum: 'drum', quake: 'bell', answer: 'answer' }[base];
    if (shot && !this.theatre.on && (this.phase === 'ward' || this.phase === 'walk' || this.phase === 'train') && this.spirits.some((s) => s.solid && s.position.distanceTo(this.hero.position) < 6)) this.shot(shot);
    if (m.end) { this.theatre.plain(m); this.sound.music.finishing(); this.cry(Math.random() < 0.5 ? 'call' : 'hop', { chance: 0.8, rate: 1.3 }); }
    this.sound.slash(m.end ? 2 : m.air ? 1 : 0);
    if (m.id === 'needle') { this.lines = this.flashes ? 0.9 : 0; this.sound.dash(); }
    if (m.id === 'answer') { this.counter = 0; this.gain(8, 'answer'); }
    this.view.roll = clamp(-Math.sign(m.a[1] - m.a[0]) * 0.012 * (m.end ? 2.5 : 1), -0.05, 0.05);
  }
  // One blow of a move lands
  strike(m, i) {
    if (m.end && i === 0) this.theatre.struck(m);
    const { hero, stats: st } = this, p = hero.position.clone(), h = hero.heading, human = hero.human, fx = Math.sin(h), fz = Math.cos(h);
    const slots = m.end && i === 0 ? this.slots : [], power = st.damage * (1 + this.flow * 0.004) * (human ? 1.6 : 1), reach = (m.reach ?? 2) + (human ? 0.7 : 0);
    let colours = slots.length ? { edge: FLAVOURS[slots.at(-1).f].colour, core: FLAVOURS[slots[0].f].pale } : human ? { edge: '#5fa8ea', core: '#f6fdff' } : { edge: '#ff8f5e', core: '#fff6d8' };
    const chest = p.clone().setY(p.y + 0.75), centre = m.ahead === undefined ? p : new THREE.Vector3(p.x + fx * m.ahead, p.y, p.z + fz * m.ahead);

    // Paint it
    if (m.end && this.theatre.on) colours = this.theatre.soft(colours);
    if (human) this.moonlight(m, i, chest.clone().setY(p.y + 1.15), centre, h, reach, colours, slots.length > 0);
    else if (m.path) { const mid = chest.clone().addScaledVector(new THREE.Vector3(fx, 0, fz), -m.path / 2); for (const [w, pitch] of [[1.5, 0.3], [1.1, 1.4], [0.7, -0.6]]) this.strokes.put({ at: mid, straight: true, heading: h - Math.PI / 2, pitch, r0: m.path + 1.5, r1: w, life: 0.36, draw: 0.2, ...colours }); }
    else if (m.ring) { this.strokes.ring(centre, m.ring, colours); this.strokes.put({ at: chest, heading: h, roll: m.roll, flip: -1, arc: 3.6, r0: 1.3, r1: 2.5, life: 0.3, draw: 0.2, ...colours }); }
    else this.strokes.sweep(chest, h, m, reach, i, colours);
    if (!m.path) this.flourish.wake(chest, h, m, [colours.edge, colours.core, human ? '#c9c4ff' : '#ffd9a0']);
    if (m.pound && i === 0) this.tide.wave(centre.x, centre.z, this.hero, m.ring);
    if (m.pound) { if (!this.theatre.on) this.sound.thump(m.end); this.shake = Math.max(this.shake, m.end ? 0.32 : 0.16); this.bursts.spray({ x: centre.x, y: centre.y + 0.15, z: centre.z }, ['#c9a070', '#ffe2a0', '#a4d040'], m.end ? 34 : 14, { speed: m.end ? 8 : 5, up: 4, size: 0.1, spread: 0.6 }); }
    if (p.y - terrainHeight(p.x, p.z) < 0.8) { this.world.cutGrass(centre.x + fx * 0.8, centre.z + fz * 0.8, fx, fz); if (m.end) for (const a of [1.6, 3.1, 4.7]) this.world.cutGrass(p.x + Math.sin(h + a) * 1.2, p.z + Math.cos(h + a) * 1.2, fx, fz); }

    // Find who it reaches
    const hits = [];
    for (const s of this.spirits) {
      if (!s.solid || Math.abs(s.position.y - p.y) > 1.8 + (s.def.size - 1) * 1.3) continue;
      let dx = s.position.x - centre.x, dz = s.position.z - centre.z; const d = Math.hypot(dx, dz) || 1e-3, r = s.def.radius;
      if (m.path) { const along = -(dx * fx + dz * fz), side = Math.abs(dx * fz - dz * fx); if (along < -1.2 || along > m.path || side > r + 0.85) continue; dx = fx; dz = fz; }
      else { if (d - r > (m.ring ?? reach) || (!m.ring && d > r + 0.5 && Math.abs(wrap(Math.atan2(dx, dz) - h)) > m.arc)) continue; dx /= d; dz /= d; }
      hits.push([s, dx, dz]);
    }
    let landed = 0, readBy = 0; this.crowd = hits.length > 2; // smaller marks on each, so a crowd stays readable
    const read = this.readMove && this.phase !== 'train' && (m.id === this.readMove || ((m.as ?? m.id) === 'l3' && this.readMove === 'l4'));
    for (const [s, dx, dz] of hits) {
      const r = this.land(s, { dmg: m.dmg * power, poise: m.poise * (human ? 1.5 : 1), dx, dz, force: m.force, launch: m.launch, keep: m.keep, slam: m.plunge || (m.pound && s.air > 0), breaks: m.breaks, light: !m.end && !m.breaks && !m.air, read }, m);
      if (r === 'read') { readBy++; continue; }
      if (r === 'block') { this.knock = { x: -dx * 2.5, z: -dz * 2.5 }; this.strokes.spark(chest.clone().addScaledVector(new THREE.Vector3(dx, 0, dz), 0.9), 0.7, '#ffd879'); this.sound.clang(); this.freeze = 0.06; if (!this.told) { this.told = true; this.ui.say('It blocks light cuts. Right click breaks the umbrella.', ''); } continue; }
      if (r) landed++;
    }
    // Fire in flight can be struck back
    for (const o of this.orbs) if (!o.friendly && !o.gone && Math.hypot(o.position.x - p.x, o.position.z - p.z) < reach + 0.6) {
      let t = null, near = 22;
      for (const s of this.spirits) if (s.solid) { const d = s.position.distanceTo(o.position) - (s.name === 'caster' ? 8 : 0); if (d < near) { near = d; t = s; } }
      const dx = t ? t.position.x - o.position.x : fx, dz = t ? t.position.z - o.position.z : fz, l = Math.hypot(dx, dz) || 1;
      o.turn(dx / l, dz / l); this.sound.parry(); this.freeze = 0.06; this.gain(9, 'return');
    }
    if (readBy) { this.ui.move('They read that move', 'Finish another way', '#ff9a7a'); this.flow = Math.max(0, this.flow - 12); }
    if (m.end && i === 0) { this.finishes.push(m.id); if (this.finishes.length > 3) this.finishes.shift(); }
    if (this.phase === 'train' && i === 0 && (landed || this.spirits.some((s) => s.position.distanceTo(p) < 6))) this.note(this.fight.chain.at(-1) === 'H' ? 'heavy' : 'light'); // a near miss counts while learning
    if (landed) {
      this.comboHits = (this.comboHits ?? 0) + landed;
      this.gain((m.end ? 11 : 4.5) + landed * 1.5, m.as ?? m.id);
      this.freeze = Math.max(this.freeze, m.end ? 0.1 : m.breaks ? 0.08 : 0.036); this.shake = Math.max(this.shake, m.end ? 0.26 : 0.07);
      this.view.punch = Math.max(this.view.punch, m.end ? 4 : 0.8);
      if (m.pound && m.end && m.id !== 'quake') this.shot('crater');
      if (m.end && (landed > 1 || slots.length)) this.impactFrame();
    }
    this.sound.music.strike(m, i, landed, human);
    if (i === 0) this.note(m.as ?? m.id);
    if (m.end && landed) { const c = slots.length ? FLAVOURS[slots.at(-1).f] : null; if (i === 0) { this.flourish.bloom(centre, (m.ring ?? 2.4) + 0.8, c?.colour ?? (human ? '#3f8fc4' : '#e8643a'), c?.pale ?? '#ffe9b0'); this.sound.bloom(); } }
    if (m.end && i === 0) { this.finisher(m, centre, h, slots, power); this.gutFinish(centre, landed); }
    if (landed && i === 0 && st.gut.echo && (m.as ?? m.id) === 'slip') { const s = this.target, q = s ? s.position.clone() : p.clone(), a = h + 2.3; this.later.push({ t: 0.16, fn: () => { // the shade comes in from the other side
      const from = new THREE.Vector3(q.x - Math.sin(a) * 1.3, 0, q.z - Math.cos(a) * 1.3); from.y = terrainHeight(from.x, from.z); this.strokes.shade(from, a); this.sound.slash(1);
      this.strokes.put({ at: q.clone().setY(q.y + 0.8), heading: a, roll: 0.5, arc: 3.4, r0: 0.9, r1: 2.5, life: 0.3, edge: '#5a3fa8', core: '#e6d8ff' }); this.area([q], 1.6, { dmg: m.dmg * power * 0.8, poise: 1.5, force: 0.15, breaks: false }); } }); }
  }

  // What the swordsman's blows look like: moonlight and ink, a different mark for each kind of cut
  moonlight(m, i, at, centre, h, reach, c, spiced) {
    const s = this.strokes, fx = Math.sin(h), fz = Math.cos(h), base = m.as ?? m.id, out = (d, y = 0) => new THREE.Vector3(at.x + fx * d, at.y + y, at.z + fz * d), dark = spiced ? c.edge : '#1d2c66', tone = { edge: dark, core: c.edge };
    if (m.path || m.shape === 'drill') { // one line drawn through the world
      const L = m.path ? m.path + 2.6 : 3.4, mid = out(m.path ? -m.path / 2 + 0.6 : 1.5); for (const [w, pitch, l] of m.path ? [[0.9, 0.2, 1], [0.5, 1.5, 1.1], [0.16, 0.9, 1.25], [0.12, -0.5, 1.2]] : [[0.4, 0.2, 1], [0.12, 1.2, 1.15]]) s.put({ at: mid, straight: true, heading: h - Math.PI / 2, pitch, r0: L * l, r1: w, life: 0.36, draw: 0.16, matt: 0.7, ...c });
      if (m.path) for (const [d, z] of [[1.2, 1.5], [-0.6, 2.1], [-2.6, 2.6]]) s.put({ at: out(d), heading: h, pitch: Math.PI / 2, r0: z * 0.42, r1: z * 0.5, arc: 6.283, grow: 0.5, life: 0.34, draw: 0.1, wait: (1.2 - d) * 0.02, matt: 0.7, ...c }); // air opening round the point
    } else if (base === 'quake') { s.ring(centre, m.ring, { edge: dark, core: c.core, matt: 0.7 }); s.ring(centre, m.ring * 0.6, { ...c, wait: 0.06, matt: 0.7 }); s.splash(centre, m.ring * 2.1, { ...tone, flat: true, life: 0.7 }); for (let n = 0; n < 6; n++) { const a = h + n * 1.047; s.put({ at: new THREE.Vector3(centre.x + Math.sin(a) * 1.9, centre.y + 0.9, centre.z + Math.cos(a) * 1.9), heading: a, roll: Math.PI / 2, flip: 1, arc: 1.7, r0: 0.75, r1: 1.05, life: 0.4, draw: 0.3, wait: 0.03, matt: 0.7, ...c }); } }
    else if (m.plunge) { s.ring(centre, m.ring, { edge: dark, core: c.core, matt: 0.7 }); s.splash(centre, m.ring * 2, { ...tone, flat: true, life: 0.7 }); s.put({ at: out(0.3, 1.6), bill: true, r0: 6, r1: 0.7, roll: Math.PI / 2, life: 0.34, draw: 0.08, matt: 0.7, ...c }); s.moon(out(0, 0.4), 3.6, -1.57, c); }
    else {
      s.crescent(at, h, m, reach, i, { ...c, deep: dark });
      if (m.ring) { s.ring(centre, m.ring, { edge: dark, core: c.core, matt: 0.7 }); s.splash(centre, m.ring * (m.end ? 1.9 : 1.4), { ...tone, flat: true, life: m.end ? 0.65 : 0.45 }); }
    }
    if (base === 'l4' && i === 1) s.moon(out(-0.3, 0.3), 4.6, h, { ...c, life: 0.5 });
    if (base === 'answer' && i === 1) s.moon(out(0.4, 0.2), 4.2, 2.4, c);
    if (base === 'rise') s.moon(out(0.5, 0.9), 3.2, -1.4, c);
  }

  // Flavours come out in finishing moves. Two at once make a blend, and do both.
  finisher(m, at, h, slots, power) {
    const st = this.stats, names = slots.map((s) => s.f).sort();
    this.ui.move(m.name, names.length > 1 ? BLENDS[names.join('+')] : names[0] && FLAVOURS[names[0]].name, names[0] && FLAVOURS[slots.at(-1).f].pale);
    if (st.gale || this.hero.human) this.gale(h);
    if (!slots.length) return; power *= 1 + (st.gut.spice ?? 0);
    for (const s of this.spirits) if (s.state === 'move' && !s.def.boss && !s.keepAlive) { const dx = s.position.x - at.x, dz = s.position.z - at.z, d = Math.hypot(dx, dz) || 1; if (d < 8) s.scare(dx / d, dz / d); }
    const spots = m.path ? [0, 0.5, 1].map((k) => new THREE.Vector3(at.x - Math.sin(h) * m.path * k, at.y, at.z - Math.cos(h) * m.path * k)) : [at.clone()];
    for (const { f } of slots) {
      const lv = Math.max(1, this.level(f));
      if (f === 'shadow') for (let n = 1; n <= st.shades; n++) this.later.push({ t: 0.17 * n, fn: () => {
        const a = h + (n % 2 ? 2.2 : -2.2) * (m.path ? 0 : 1), from = spots[0].clone(); from.x -= Math.sin(a) * 1.2; from.z -= Math.cos(a) * 1.2; from.y = terrainHeight(from.x, from.z) + Math.max(0, at.y - terrainHeight(at.x, at.z));
        this.strokes.shade(from, a); this.sound.slash(1);
        this.strokes.put({ at: from.clone().setY(from.y + 0.7), heading: a, roll: n % 2 ? 0.7 : -0.6, flip: n % 2 ? 1 : -1, arc: 4, r0: 1, r1: 3, life: 0.3, edge: '#5a3fa8', core: '#e6d8ff' });
        this.area(spots, 3, { dmg: (1 + 0.35 * lv) * power, poise: 2, force: 0.15, keep: 3 });
      } });
      if (f === 'ember') this.later.push({ t: 0.09, fn: () => {
        const wet = this.tide.deep(at.x, at.z), r = (2.5 + 0.35 * lv) * st.fire * (wet ? 0.6 : 1); if (wet) this.tide.steam(at.clone().setY(at.y + 0.5));
        for (const s of spots) { this.strokes.blast(s.clone().setY(s.y + 0.6), r * 0.62); this.strokes.ring(s, r, { edge: '#ff6a2a', core: '#fff0a8' }); this.bursts.spray({ x: s.x, y: s.y + 0.7, z: s.z }, ['#ff6a2a', '#ffd060', '#a82a20'], 22, { speed: 8, up: 6, size: 0.12, life: 1, gravity: 4 }); }
        this.sound.blast(); this.shake = 0.35; this.area(spots, r, { dmg: (1.2 + 0.5 * lv) * power, poise: 2, force: 0.7, burn: wet ? 0 : 2.5 * st.fire });
      } });
      if (f === 'tide') this.later.push({ t: 0.06, fn: () => { // everyone is dragged into the middle
        const spot = spots[Math.floor(spots.length / 2)], r = 6 + lv; this.sound.splash(true); this.shake = 0.3;
        for (let n = 0; n < 3; n++) this.strokes.ring(spot, r * (1 - n * 0.27), { edge: '#2f8fc4', core: '#e8fbff', wait: n * 0.05 }); this.splash(spot.x, spot.z, 40);
        for (const s of this.spirits) { if (!s.solid || s.def.boss || s.keepAlive) continue; const dx = spot.x - s.position.x, dz = spot.z - s.position.z, d = Math.hypot(dx, dz) || 1; if (d > r) continue; s.push.set(dx / d, 0, dz / d).multiplyScalar(Math.max(0, d - 1.1) * 6.2); s.wait += 0.4; }
        this.later.push({ t: 0.3, fn: () => this.area([spot], 2.6, { dmg: (1 + 0.4 * lv) * power, poise: 3, force: 0.05, launch: 3.6 }) });
      } });
      if (f === 'stone') this.later.push({ t: 0.05, fn: () => {
        for (const s of spots) for (let n = 0; n < (m.path ? 5 : 11); n++) { const a = n * 2.4, r = 0.6 + n * (m.path ? 0.3 : 0.24); this.strokes.spike(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, n * 0.012, 0.8 + Math.random() * 0.6); }
        this.sound.thump(true); this.shake = 0.38; this.area(spots, 3.1, { dmg: (0.8 + 0.4 * lv) * power, poise: 5 + lv, force: 0.1, launch: 6.4, breaks: true });
      } });
    }
    this.slots = this.slots.map((s) => ({ ...s, n: s.n - 1 })).filter((s) => s.n > 0);
    this.hero.slime.taste(this.slots.map((s) => s.f)); this.gain(8 * slots.length, names.join('+')); this.note('spent');
  }
  area(spots, r, hit) {
    for (const s of this.spirits) {
      if (!s.solid) continue;
      const at = spots.find((q) => Math.hypot(s.position.x - q.x, s.position.z - q.z) < r + s.def.radius); if (!at) continue;
      const dx = s.position.x - at.x, dz = s.position.z - at.z, d = Math.hypot(dx, dz) || 1;
      if (this.land(s, { ...hit, dx: dx / d, dz: dz / d, breaks: hit.breaks ?? true }) && hit.burn) s.burn = hit.burn;
    }
  }
  gale(h) {
    const p = this.hero.position, m = new THREE.Mesh(this.galeGeo, new THREE.MeshBasicMaterial({ color: this.hero.human ? '#dcefff' : '#f4ffe0', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set(p.x, p.y + 0.9, p.z); m.rotation.y = h; this.scene.add(m); this.gales.push({ mesh: m, x: Math.sin(h), z: Math.cos(h), t: 0, hit: new Set() });
  }

  land(s, hit, m) {
    const r = s.hurt(hit);
    if (!r) return null;
    const at = new THREE.Vector3(s.position.x, s.position.y + 1.0 * s.def.size, s.position.z);
    this.target = s;
    if (r === 'block') return r;
    if (r === 'dodge') { this.strokes.shade(s.position, s.heading); this.sound.dash(); return hit.read ? 'read' : null; }
    const heavy = m?.end || m?.breaks;
    this.strokes.slash(at, (heavy ? (this.crowd ? 1.9 : 3.6) : 2.3) * s.def.size ** 0.4, heavy ? (this.crowd ? 0.2 : 0.34) : 0.2, m ? Math.sign(m.a[1] - m.a[0] || 1) * (0.5 + m.roll * 0.6) + (Math.random() - 0.5) * 0.7 : Math.random() * 3, { edge: m && this.hero.human ? '#2c4aa8' : '#ff5a45', core: '#ffffff' });
    if (m && this.hero.human) this.strokes.splash(at, (heavy ? 1.7 : 1.05) * s.def.size ** 0.4, { edge: '#27408f', core: '#a9dcff', life: 0.28 });
    this.bursts.spray(at, m && this.hero.human ? ['#f6fdff', '#7fbcf5', '#27357a'] : ['#fff3d0', '#ff9a5a', s.def.robe[1]], heavy ? 14 : 7, { speed: 4, dx: hit.dx * 5, dz: hit.dz * 5, size: 0.07 });
    this.flourish.hit(at, hit.dx, hit.dz, this.sound.music.step, heavy); this.sound.hit(heavy, !!m?.end); if (s.def.boss && r !== 'down') this.sound.haunt.hurt(r === 'break');
    if (r === 'break') { this.strokes.spark(at, 1.5 * s.def.size ** 0.5, '#ffd879'); this.sound.crack(); this.gain(10, 'break'); this.slowly(0.3, 0.25); this.shot('broken'); this.ui.say(s.def.boss ? 'It is open. Now!' : 'Guard broken', ''); }
    if (r === 'down') this.downed(s);
    return r;
  }
  downed(s) {
    this.mode?.downed?.(s);
    if (s.burn > 0 && this.stats.gut.popcorn && !s.def.boss && this.phase !== 'train') { const q = s.position.clone(); s.burn = 0; this.later.push({ t: 0.14, fn: () => { this.strokes.blast(q.clone().setY(q.y + 0.6), 1.5); this.strokes.ring(q, 2.3, { edge: '#ff6a2a', core: '#fff0a8' }); this.bursts.spray({ x: q.x, y: q.y + 0.7, z: q.z }, ['#ff6a2a', '#ffd060', '#fff6e2'], 16, { speed: 7, up: 6, size: 0.12, life: 0.9, gravity: 5 }); this.sound.blast(); this.shake = Math.max(this.shake, 0.18); this.area([q], 2.3, { dmg: 2.4 * this.stats.damage, poise: 2, force: 0.5, burn: 1.2 }); } }); }
    this.streak.kill(s); s.mark = null; this.sound.fell(); this.flourish.fall({ x: s.position.x, y: s.position.y + s.def.size, z: s.position.z }, s.def.size, s.def.robe);
    const at = { x: s.position.x, y: s.position.y + s.def.size, z: s.position.z };
    this.bursts.spray(at, [s.def.robe[0], s.def.robe[1], '#ff8a4a', '#ffd9a0'], s.def.boss ? 90 : 9, { speed: 4 * s.def.size ** 0.5, up: 3.4, size: 0.085 * s.def.size ** 0.5, life: 1.1, gravity: 2 });
    const last = this.echo.last(s, s.def.boss ? () => { if (s.state === 'daze') this.ui.title('Swallow it', 'Get close and press E'); } : null);
    if (s.def.boss) {
      this.shake = 0.7; this.slowly(1.6, 0.18); this.impactFrame(); this.shot('last'); this.sound.blast(); this.sound.haunt.perish(); this.rings = [];
      this.spirits.forEach((o) => { if (o !== s && o.alive) o.go('die'); }); this.orbs.forEach((o) => o.remove());
      this.ui.boss(null); if (!last) this.ui.title('Swallow it', 'Get close and press E');
    } else if (!last && !this.spirits.some((o) => o.alive) && this.phase !== 'train') { this.slowly(0.3, 0.45); this.sound.thump(false); } // the end of a wave is a small thing, so the end of the gate stands out
  }
  landed(s, hard) {
    this.bursts.spray({ x: s.position.x, y: s.position.y + 0.1, z: s.position.z }, ['#c9a070', '#a4d040'], hard ? 20 : 6, { speed: hard ? 6 : 3, up: 2, size: 0.08 });
    if (!hard) return;
    this.sound.thump(true); this.shake = Math.max(this.shake, 0.25); this.strokes.ring(s.position, 2.2);
    for (const o of this.spirits) if (o !== s && o.solid && o.air <= 0) { const dx = o.position.x - s.position.x, dz = o.position.z - s.position.z, d = Math.hypot(dx, dz) || 1; if (d < 2.4) this.land(o, { dmg: 1.5, poise: 2, dx: dx / d, dz: dz / d, force: 0.6, breaks: true }); }
  }

  /* ---------------------------------------------------------------- eating */

  morsel(range = 4.2) {
    let best = null, near = range;
    for (const s of this.spirits) if (s.state === 'daze') { const d = s.position.distanceTo(this.hero.position) - s.def.radius; if (d < near) { near = d; best = s; } }
    return best;
  }
  // Is a blow that can be eaten about to land here?
  incoming() {
    const p = this.hero.position;
    return this.spirits.some((s) => s.state === 'windup' && s.atk.gold && !s.atk.orbs && !s.atk.toss && s.atk.tell - s.t < 0.5 && s.position.distanceTo(p) < s.def.radius + 4.5)
      || this.spirits.some((s) => s.state === 'thrown' && s.to.distanceTo(p) < 3)
      || this.orbs.some((o) => !o.friendly && !o.gone && o.position.distanceTo(p) < 4);
  }
  eat() { // the E button
    if (this.downFor > 0 || this.cine) return true;
    const s = !this.incoming() && this.morsel();
    if (s) { s.keepAlive = false; s.byHand = true; this.fight.cancel(); this.suck(s); return true; }
    if (this.fight.gulp()) { this.sound.jump(); return true; }
    return false;
  }
  // The slime turns so that you can see its mouth, however it lies to what it eats. The swordsman just faces it
  mouthful(s) {
    const h = this.hero, p = h.position, q = s.position, c = this.camera.position; if (this.phase === 'boon') return; if (h.human) { h.heading = Math.atan2(q.x - p.x, q.z - p.z); return; }
    const you = Math.atan2(c.x - p.x, c.z - p.z), off = wrap(Math.atan2(q.x - p.x, q.z - p.z) - you); h.heading = you + clamp(off, -0.35, 0.35);
  }
  // Mouth open wide, and in it goes
  suck(s) {
    const h = this.hero, p = h.position; this.mouthful(s); s.pull(h); this.sound.slurp(s.takes); if (!h.human) h.slime.stretchV += 4;
  }
  // The beaten wait: light rises from them, and the one in reach stirs. One being swallowed gives off drops that race it to the mouth
  souls(dt) {
    const near = this.phase === 'boon' || this.cine ? null : this.morsel(), h = this.hero;
    for (const s of this.spirits) {
      if (s.state !== 'daze' && s.state !== 'pulled') continue; s.called = s === near; const f = FLAVOURS[s.def.flavour], p = s.position, z = s.def.size, going = s.state === 'pulled';
      if (going && !this.fight.move) this.mouthful(s);
      if (s.ghost < 0.5 || (s.mote = (s.mote ?? 0) - dt) > 0) continue; s.mote = going ? 0.03 : s.called ? 0.13 : 0.3; const a = Math.random() * 6.283, r = 0.55 * z;
      if (going) { const m = h.mouth(SIP), x = p.x + Math.sin(a) * r, y = p.y + (0.3 + Math.random() * 1.3) * z, w = p.z + Math.cos(a) * r, k = 4.2; this.flourish.put(3, x, y, w, (m.x - x) * k, (m.y - y) * k, (m.z - w) * k, Math.random() < 0.5 ? f.pale : f.colour, 0.05 + Math.random() * 0.05, 0.24, { drag: 0 }); }
      else this.flourish.put(3, p.x + Math.sin(a) * r, p.y + (0.3 + Math.random() * 0.7) * z, p.z + Math.cos(a) * r, Math.cos(a) * 0.35, 0.8 + Math.random() * 0.5, -Math.sin(a) * 0.35, Math.random() < 0.6 ? f.pale : f.colour, 0.035 + Math.random() * 0.03, 1.2, { drag: 0.3 });
    }
  }
  // What goes down stays in the belly. It is kept for good once the gate is lit, so a lost gate feeds you nothing
  feed(f, n, shown) {
    if (this.phase === 'train' || !this.belly) return; n = this.belly.worth(f, n); this.fed[f] = (this.fed[f] ?? 0) + n;
    if (shown && !this.finale.on) { const p = this.hero.position; this.ui.fed(new THREE.Vector3(p.x, p.y + 1.5 * this.hero.slime.size, p.z), n, FLAVOURS[f], this.camera); }
    if (['open', 'boon', 'grow', 'won'].includes(this.phase)) this.bank();
  }
  bank() { if (!this.belly) return; if (this.mode?.bank?.(this.fed)) { this.fed = {}; return; } this.belly.add(this.fed); this.fed = {}; this.digest(); this.dress(); }
  // Turns what is in the belly into strength, on top of whatever this journey has given
  digest() {
    if (!this.belly) return; const st = this.stats, was = st.gut, now = this.belly.gut(this.mode?.free), hp = now.hp - (was.hp ?? 0); st.damage += now.damage - (was.damage ?? 0); st.max += hp; st.hp = Math.min(st.max, st.hp + hp); st.gut = now;
    if (was.damage !== undefined) for (const f of ORDER) for (const p of GIFTS[f].powers) if (now[p.id] && !was[p.id]) this.grewPower = p;
    this.hero.slime.fill(this.belly.total, this.belly.powers);
  }
  // Stone belly: coming down from a jump is a blow in itself
  flop() {
    if (!this.stats.gut.flop || !['ward', 'walk'].includes(this.phase) || this.cine || this.theatre.on || this.time - (this.flopAt ?? -9) < 0.8 || !this.spirits.some((s) => s.solid && s.position.distanceTo(this.hero.position) < 3.2)) return; this.flopAt = this.time;
    const p = this.hero.position, st = this.stats; this.sound.thump(false); this.sound.wobble(); this.shake = Math.max(this.shake, 0.14); this.strokes.ring(p, 2.6, { edge: '#c9a070', core: '#fff0c9' });
    this.bursts.spray({ x: p.x, y: p.y + 0.1, z: p.z }, ['#c9a070', '#fff0c9', '#a4d040'], 14, { speed: 5, up: 2.4, size: 0.09, spread: 0.6 }); this.area([p.clone()], 2.4, { dmg: 0.8 * st.damage, poise: 2, force: 0.5, breaks: false });
  }
  // Tide belly: a dash leaves a wet patch behind
  dashed() { if (!this.stats.gut.puddle || !['ward', 'walk'].includes(this.phase) || this.hero.human) return; const p = this.hero.position; this.world.cutGrass(p.x, p.z, 0, 0); this.patches.put('water', p.x, p.z, 1.7, 3.5); this.sound.splash(false); }
  // Ember and tide bellies change how a finishing move ends
  gutFinish(at, landed) {
    const g = this.stats.gut, st = this.stats, spot = at.clone(); if (this.phase === 'train') return;
    if (g.floor && landed && !this.tide.deep(spot.x, spot.z)) this.later.push({ t: 0.16, fn: () => { this.world.cutGrass(spot.x, spot.z, 0, 0); this.patches.put('fire', spot.x, spot.z, 2.1, 3); } });
    if (g.drain && landed) this.later.push({ t: 0.2, fn: () => {
      for (const s of this.spirits) { if (!s.solid || s.def.boss || s.keepAlive) continue; const dx = spot.x - s.position.x, dz = spot.z - s.position.z, d = Math.hypot(dx, dz) || 1; if (d < 5.5 && d > 1.4) s.push.set(dx / d, 0, dz / d).multiplyScalar((d - 1.3) * 5); }
      st.hp = Math.min(st.max, st.hp + 3); this.strokes.ring(spot, 5, { edge: '#2f9fd8', core: '#e8fbff' }); this.sound.splash(false);
    } });
  }
  learn(f) {
    const was = this.level(f); this.stats.eaten[f]++; const now = this.level(f);
    this.taste(f);
    if (now > was) { this.dress(); this.sound.pick(); const news = [FLAVOURS[f].name + (now > 1 ? ' ' + 'I'.repeat(now) : ''), now > 1 ? 'This flavour has grown stronger' : FLAVOURS[f].text]; if (this.phase === 'boon') this.news = news; else if (this.phase !== 'open' || this.stage < 4) this.ui.title(...news); }
  }
  swallowed(s) {
    const st = this.stats, p = this.hero.position;
    this.book?.ate?.(s); this.molt?.ate(s); this.mend(2); this.banished++; st.hp = Math.min(st.max, st.hp + 3 + st.leech);
    this.hero.slime.gulp = 0.85; this.hero.slime.feed = 0; if (!this.hero.human) this.hero.slime.stretchV -= 7; this.sound.gulp(); this.sound.banish(); this.cry('yum', { wait: 0.1, urgent: true }); this.gain(7, 'swallow');
    this.bursts.spray({ x: p.x, y: p.y + 0.8, z: p.z }, [FLAVOURS[s.def.flavour].pale, FLAVOURS[s.def.flavour].colour, '#fff6e2'], 14, { speed: 3.5, up: 3, size: 0.08, life: 0.9, gravity: 2 });
    if (s.def.boss) { this.boss = null; this.shake = 0.6; this.bursts.spray({ x: p.x, y: p.y + 1, z: p.z }, ['#5d4a96', '#ffe08a', '#ff8a4a'], 110, { speed: 9, up: 6, size: 0.17, life: 1.6, gravity: 2 }); }
    else this.learn(s.def.flavour);
    this.feed(s.def.flavour, (FOOD[s.name] ?? 1) * (s.byHand ? 2 : 1), s.byHand); this.note('swallow');
  }
  mend(n) { if (this.guard.t > 0 && !this.stats.shelterHeal) return; this.life.hp = Math.min(this.life.max, this.life.hp + n); } // fighting well heals the traveller a little, but under a shelter only Kind rain does
  // The Q button: a dome of jelly over the traveller, from any distance. Holding a flavour, you share it:
  // the dome takes it on and strikes back. A meal also raises a short dome while the full one is not ready.
  get meal() { return this.slots.at(-1)?.f ?? null; }
  get canShelter() { const g = this.guard; return g.wait <= 0 || (!!this.meal && g.meal <= 0); }
  shelter() {
    if (!['ward', 'walk', 'train'].includes(this.phase) || !this.canShelter || this.cine) return false;
    const st = this.stats, p = this.traveller.position, g = this.guard, f = this.meal, full = g.wait <= 0, c = f ? FLAVOURS[f] : { colour: '#3fa89e', pale: '#dcffe2' };
    g.t = Math.max(g.t, full || this.phase === 'train' ? st.shelterFor : 2.5); if (full) g.wait = st.shelterWait;
    if (f) { g.f = f; g.left = 4; g.meal = 6; this.slots = this.slots.map((s) => (s.f === f ? { ...s, n: s.n - 1 } : s)).filter((s) => s.n > 0); this.hero.slime.taste(this.slots.map((s) => s.f)); this.toss(this.hero.position, p, c); }
    for (const s of this.spirits) if (s.alive && full) { const dx = s.position.x - p.x, dz = s.position.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 3.4) s.push.set(dx / d, 0, dz / d).multiplyScalar(s.def.boss ? 3 : 11); }
    this.shield.flash = 1; this.hero.slime.gulp = 0.7; this.sound.shelter(); if (f) this.sound.bite(); this.cry('call', { urgent: true }); this.gain(f ? 10 : 6, 'guard'); this.note('guard'); if (f) this.note('share');
    this.strokes.ring(p, 3, { edge: c.colour, core: c.pale }); this.bursts.spray({ x: p.x, y: p.y + 0.8, z: p.z }, [c.colour, c.pale, '#fff6d0'], 26, { speed: 4, up: 3, size: 0.08, life: 0.8 });
    this.ui.move(f ? `${c.name} shelter` : 'Shelter', f ? { shadow: 'A shade strikes back', ember: 'It burns whoever hits it', stone: 'It throws them into the air', tide: 'It washes them away' }[f] : 'He is safe for now', f ? c.pale : '#a5f0dc');
    return true;
  }
  // A mouthful flies across to him in an arc
  toss(from, to, c) { for (let i = 0; i < 9; i++) { const k = i / 8; this.later.push({ t: i * 0.018, fn: () => this.bursts.spray({ x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) + 0.8 + Math.sin(k * 3.14) * 1.3, z: lerp(from.z, to.z, k) }, [c.colour, c.pale], 3, { speed: 0.6, up: 0.6, size: 0.13, life: 0.45, gravity: 1, spread: 0.08 }) }); } }
  // A fed shelter answers whoever struck it, near or far
  answer(s) {
    const g = this.guard; if (!g.f || g.left <= 0 || !s?.solid || (s.answered ?? -9) > this.time - 0.5) return false;
    g.left--; s.answered = this.time;
    const p = this.traveller.position, q = s.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1, hit = { dx: dx / d, dz: dz / d, breaks: true }, power = 1 + 0.15 * this.level(g.f), f = g.f;
    this.later.push({ t: 0.12, fn: () => {
      if (!s.solid) return; const c = FLAVOURS[f];
      if (f === 'shadow') { const from = q.clone(); from.x += hit.dx * 1.3; from.z += hit.dz * 1.3; from.y = terrainHeight(from.x, from.z); this.strokes.shade(from, Math.atan2(-hit.dx, -hit.dz)); this.strokes.put({ at: q.clone().setY(q.y + 0.8), heading: Math.atan2(-hit.dx, -hit.dz), roll: 0.6, arc: 4, r0: 1, r1: 2.8, life: 0.32, edge: c.deep, core: c.pale }); this.sound.slash(2); this.land(s, { ...hit, dmg: 4 * power, poise: 3, force: 0.3 }); }
      if (f === 'ember') { this.strokes.blast(q.clone().setY(q.y + 0.6), 1.3); this.sound.blast(); if (this.land(s, { ...hit, dmg: 1.5 * power, poise: 2, force: 0.9 })) s.burn = 2.5; }
      if (f === 'stone') { for (let n = 0; n < 5; n++) this.strokes.spike(q.x + Math.cos(n * 2.4) * 0.6, q.z + Math.sin(n * 2.4) * 0.6, n * 0.015, 0.9); this.sound.thump(true); this.land(s, { ...hit, dmg: 2 * power, poise: 6, force: 0.1, launch: 6.2 }); }
      if (f === 'tide') { this.splash(q.x, q.z, 30); this.strokes.ring(q, 2.2, { edge: c.colour, core: c.pale }); if (this.land(s, { ...hit, dmg: 1.5 * power, poise: 4, force: 1 })) s.push.multiplyScalar(1.6); }
      this.shake = Math.max(this.shake, 0.16); this.gain(5, 'share');
    } });
    return true;
  }
  // A blow meets the player or the traveller. Says what came of it.
  blow(who, atk, s, x, z, from = s) { // from: who sent it, if it came from afar
    const { hero } = this, p = hero.position;
    const shields = who === hero || p.distanceTo(who.position) < 2.6; // you may eat a blow meant for him
    if (atk.gold && shields && this.fight.gulping) {
      const f = atk.flavour ?? s?.def.flavour ?? 'shadow', at = p.clone().setY(p.y + 0.9);
      this.fight.ate(); hero.slime.gulp = 0.9; this.safe = Math.max(this.safe, 0.6); this.counter = 1.5;
      this.stats.hp = Math.min(this.stats.max, this.stats.hp + 3 + this.stats.leech); this.mend(3);
      this.learn(f); this.feed(f, 1, true); this.gain(16, 'gulp'); this.sound.bite(); this.cry('yum', { wait: 0.12, urgent: true }); this.slowly(0.42, 0.16); this.shot('gulp'); this.view.punch = 3; this.lines = this.flashes ? 0.7 : 0;
      this.strokes.ring(p, 2.6, { edge: FLAVOURS[f].colour, core: FLAVOURS[f].pale }); this.strokes.spark(at, 1.3, FLAVOURS[f].colour, FLAVOURS[f].pale);
      if (s) { s.expose(s.def.boss ? 1.6 : 2); s.push.set(s.position.x - p.x, 0, s.position.z - p.z).normalize().multiplyScalar(3); this.target = s; }
      this.ui.move('Eaten', 'Click to answer', FLAVOURS[f].pale); this.note('gulp');
      return 'eaten';
    }
    if (who === this.twin) { this.twin.struck(); this.sound.wobble(); this.strokes.ring(who.position, 1.4, { edge: '#8b6cc4', core: '#e6d8ff' }); if (s) s.push.set(s.position.x - who.position.x, 0, s.position.z - who.position.z).normalize().multiplyScalar(3); return 'blocked'; }
    if (who === hero && this.fight.sinceDash < 0.3) { // slipped by at the last moment
      if (!this.slipped || this.time - this.slipped > 0.5) { this.slipped = this.time; this.counter = 1.2; if (this.stats.gut.twin && !this.twin.on && this.phase === 'ward') this.twin.show(p, hero.heading); this.afterimage(); this.gain(12, 'slip'); this.slowly(0.34, 0.22); this.shot('slip'); this.sound.parry(); this.ui.move('Slipped', 'Click to answer', '#d9c6ff'); }
      return 'missed';
    }
    if (who === hero && (this.safe > 0 || this.downFor > 0)) return 'missed';
    if (who === this.traveller && this.guard.t > 0) {
      this.shield.flash = 1; this.sound.wobble(); this.answer(from); this.strokes.ring(who.position, 2.2, { edge: this.guard.f ? FLAVOURS[this.guard.f].colour : '#3fa89e', core: '#ffffff' });
      if (s) s.push.set(s.position.x - who.position.x, 0, s.position.z - who.position.z).normalize().multiplyScalar(s.def.boss ? 2 : 9);
      return 'blocked';
    }
    if (who === hero && this.skin && this.phase === 'ward' && !this.cine && !this.echo.on && !this.theatre.locked) { // stone belly: the first one bounces off
      this.skin = false; this.safe = 0.8; this.sound.clang(); this.sound.thump(false); hero.squash = 0.5; this.strokes.ring(p, 2, { edge: '#c9a070', core: '#fff0c9' }); this.bursts.spray({ x: p.x, y: p.y + 0.7, z: p.z }, ['#c9a070', '#fff0c9', '#8a6a50'], 20, { speed: 5, up: 3, size: 0.1 }); this.ui.move('Thick skin', 'That one did nothing', '#fff0c9'); return 'blocked';
    }
    this.wound(who, atk.dmg, x, z); this.mode?.hurt?.(who, s ?? from);
    return 'hurt';
  }
  wound(who, amount, x, z) {
    if (!['ward', 'walk', 'train'].includes(this.phase) || this.cine || this.echo.on || this.theatre.locked) return;
    amount *= (this.mode?.harm ?? 1) * (1 + 0.12 * this.depth) * Math.max(0.4, 0.82 ** this.tries); // each retry of a gate is a little kinder
    const p = who.position;
    if (who === this.hero) {
      this.stats.hp -= amount * 1.2 * (this.phase === 'train' ? 0 : 1); this.safe = 0.75; this.hurt = 1; this.freeze = 0.07; this.shake = Math.max(this.shake, 0.24);
      if (this.tally) this.tally.hits++; this.flow *= 0.55; this.fight.cancel();
      const d = Math.hypot(p.x - x, p.z - z) || 1; this.knock = { x: ((p.x - x) / d) * 7, z: ((p.z - z) / d) * 7 };
      if (this.stats.hp <= 0) { this.stats.hp = 0; this.downFor = 3; this.ui.say('You are down. Get up soon.', ''); }
    } else {
      if (this.tally) this.tally.harm += amount * this.stats.ward; this.life.hp = Math.max(0, this.life.hp - amount * this.stats.ward); this.ui.struck();
      if (this.life.hp <= 0) this.lose();
    }
    who.flash = 0.85; this.sound.hurt(); if (who === this.hero) this.cry('ouch', { urgent: true, rate: this.stats.hp <= 0 ? 0.9 : 1.18 });
    this.bursts.spray({ x: p.x, y: p.y + 1.1, z: p.z }, ['#ff5a45', '#ffb08a'], 12, { speed: 3.5, size: 0.06 });
  }

  /* --------------------------------------------- the swordsman's entrance */

  change() {
    const st = this.stats;
    if (!st.formOpen || st.form < 100 || this.hero.human || this.downFor > 0 || this.cine) return false;
    const p = this.hero.position, foes = this.spirits.filter((s) => s.solid && s.position.distanceTo(p) < 14).sort((a, b) => a.position.distanceTo(p) - b.position.distanceTo(p)).slice(0, 7);
    this.fight.cancel(); this.hero.become(true); this.hero.person.enter(); this.safe = 3; this.sound.draw(); this.freeze = 0; this.slow.t = 0;
    this.bursts.spray({ x: p.x, y: p.y + 1, z: p.z }, ['#ff8f5e', '#ffe2a0', '#b9a2d6'], 44, { speed: 6, up: 4, size: 0.1 }); this.strokes.moon(p.clone().setY(p.y + 1.3), 4.4, 0.4, { life: 0.9 }); this.strokes.splash(p, 4, { flat: true, life: 0.8 });
    if (foes.length) { const all = foes.length; for (let i = 0; foes.length < 5; i++) foes.push(foes[i % all]); this.cine = { t: 0, n: 0, foes, done: false }; this.sound.music.homeward(2.1); this.theatre.cross([...new Set(foes)]); this.sound.score.play('cine'); this.finish.quad.material.uniforms.uBurstCol.value.set('#5a8fd8'); }
    return true;
  }
  // Night falls on a field of silver grass. He crosses it, one cut each. Then every cut opens at once.
  playCine(dt) {
    const c = this.cine, p = this.hero.position, START = 0.6, EACH = 0.8 / c.foes.length; c.t += this.raw ?? dt;
    const n = Math.floor((c.t - START) / EACH);
    if (n >= c.n && c.n < c.foes.length && c.t > START && c.t < 1.5) {
      const s = c.foes[c.n], r = s.def.radius + 1.6, a = this.theatre.stand(s, c.n, r), from = p.clone(); c.n++;
      p.set(s.position.x + Math.sin(a) * r, 0, s.position.z + Math.cos(a) * r); p.y = footing(p.x, p.z);
      this.hero.heading = Math.atan2(p.x - from.x, p.z - from.z);
      const run = from.distanceTo(p); this.strokes.put({ at: from.clone().lerp(p, 0.5).setY(p.y + 0.7), straight: true, heading: this.hero.heading - Math.PI / 2, pitch: 0.35, r0: run, r1: 0.5, life: 0.5, draw: 0.2, matt: 0.7, edge: '#3f6fc4', core: '#bfe0ff' }); // the line he ran
      this.hero.play([MOVES.l1, MOVES.l2, MOVES.rise][c.n % 3]); this.sound.slash(2); this.sound.music.cut(c.n);
      this.strokes.slash(new THREE.Vector3(s.position.x, s.position.y + s.def.size, s.position.z), 5, 0.3, a * 1.7, { life: 2.15 - c.t, draw: 0.05, matt: 0.6, edge: '#5fa8ea', core: '#fff0c4' });
    }
    if (c.n === c.foes.length && !c.still && c.t > START + EACH * c.n) { c.still = true; this.hero.person.still(); } // and then he does not move at all
    const end = 2.05;
    if (c.t > end) {
      this.cine = null; this.sound.drop?.(0.9); this.theatre.open(); this.theatre.eye = null; this.shake = 0.3; this.sound.music.burst();
      for (const s of new Set(c.foes)) if (s.solid) { const a = Math.random() * 6.28; this.land(s, { dmg: 9 * this.stats.damage, poise: 8, dx: Math.sin(a), dz: Math.cos(a), force: 0.3, launch: 6.5, breaks: true }); }
      this.ui.move('Moonlit Crossing', '', '#ffffff');
    }
  }

  // Draw one of everything before play starts, so nothing stutters the first time it appears
  async warm(draw, prepare) {
    const p = this.hero.position, at = p.clone().setY(p.y + 1), all = Object.keys(KINDS).map((k, i) => { const s = new Spirit(this.scene, k, p.x - 2 + i * 0.8, p.z - 3); s.setDissolve(0.5); s.ring.visible = true; return s; });
    this.theatre.back.visible = true; this.theatre.back.layers.enable(0); const places = this.theatre.places.slice(1).map((m) => { const o = new THREE.Mesh(this.theatre.back.geometry, m); o.renderOrder = -1000; this.scene.add(o); return o; });
    const props = this.theatre.props; props.forEach((o) => { o.visible = true; o.position.copy(at); }); const pad = new THREE.Mesh(new THREE.CircleGeometry(0.1, 3), this.padPaint()); pad.position.copy(at); this.scene.add(pad); this.gale(0); const orb = new Orb(this.scene, at, at.clone().setX(at.x + 1), 0), { slime, person } = this.hero, seen = [...this.patches.meshes, this.twin.mesh, this.shield.mesh, this.shield.bits, ...this.intro.parts, ...this.flourish.flowers, slime.root, person.root, ...Object.values(slime.weapons), ...Object.values(slime.worn), person.drawn, ...person.ribbons.map((r) => r.mesh)].map((o) => [o, o.visible]);
    seen.forEach(([o]) => { o.visible = true; });
    this.strokes.ring(at, 2); this.strokes.spark(at, 1, '#ffffff'); this.strokes.slash(at, 2, 0.3, 0); this.strokes.glint(at, true); this.strokes.shade(p, 0); this.strokes.moon(at, 2, 0); this.strokes.splash(at, 2); this.strokes.blast(at, 0.5); this.strokes.spike(at.x, at.z, 0, 0.1); this.strokes.update(0.05, this.camera);
    this.bursts.spray(at, ['#ffffff'], 4, { speed: 1, size: 0.05 });
    const hid = []; this.scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; hid.push(o); } });
    if (prepare) await prepare(); // on a phone the paints are mixed in the background, so the loading screen keeps moving
    draw(); for (const s of all) for (const m of s.paints) { m.uniforms.uGhost.value = 0.7; m.uniforms.uAt.value.set(s.position.x, s.position.y, s.position.z, 1.9); } draw(); /* and again as beaten spirits: graphics drivers rebuild a paint the first time it glows, which was felt as a catch at the first kill */ for (const p of this.finish.renderer.info.programs) p.usedTimes++; /* kept for good: else each is thrown away with the last thing that used it, and made again, with a catch in the picture, for the next */ this.theatre.back.visible = false; this.theatre.back.layers.set(3); props.forEach((o) => { o.visible = false; });
    hid.forEach((o) => { o.frustumCulled = true; }); seen.forEach(([o, v]) => { o.visible = v; });
    all.forEach((s) => s.remove()); this.scene.remove(pad, ...places); for (const q of this.gales) this.scene.remove(q.mesh); this.gales = []; orb.remove(); this.strokes.update(9, this.camera);
  }

  /* -------------------------------------------------------------- spirits */

  spawn(kind, around = this.traveller.position, near = 6.5, far = 9.5) {
    const a = Math.random() * 6.28, r = lerp(near, far, Math.random()), x = around.x + Math.cos(a) * r, z = around.z + Math.sin(a) * r;
    const s = new Spirit(this.scene, kind, x, z);
    this.spirits.push(s);
    this.bursts.spray({ x, y: s.position.y + 0.3, z }, ['#33265a', '#8b6cc4', '#ff8a4a'], 12, { speed: 2.5, up: 3, size: 0.1 * s.def.size, life: 0.9 });
    this.mode?.spawned?.(s); this.book?.spawned?.(s);
    if (MEET[kind] && !this.met[kind]) { this.met[kind] = true; this.ui.meet(...MEET[kind]); }
    return s;
  }
  summon(list, around, near, far) {
    for (const [kind, n] of Object.entries(list)) for (let i = 0; i < n; i++) { const s = this.spawn(kind, around, near, far); if (s.def.boss) { this.boss = s; s.calls = 0; } }
  }
  // Held the last gate splendidly? Then this one sends more, and they press harder. Never on a retry.
  get heat() { return this.depth > 0 && this.tries === 0 && !!this.grade?.more; }
  nextPulse() { this.pulse++; this.pulseFor = 0; this.summon(this.road.waves[this.stage][this.pulse]); if (this.heat) { const [a, b] = Object.keys(this.road.extra); this.summon({ [a]: this.stage === 4 ? 3 : 1, ...(this.pulse === 1 && this.stage < 4 ? { [b]: 1 } : {}) }); } this.sound.rise(); if (this.boss) (this.theatre.leave(), this.intro.start(this.boss)); }

  // They take turns. Two at once at most (three if you are doing very well), and only one may go for the traveller (two then, from gate 4). None while you are down.
  ask(s) {
    if (s.cue) { s.prey = s.cue; s.cue = null; this.guard.left = Math.min(this.guard.left, 3); return true; }
    if (s.riposte && this.phase !== 'train') { s.riposte = false; s.prey = this.hero; return true; }
    if (this.lastAsk < 0.35 || this.downFor > 0) return false;
    if (s.name === 'dancer' && this.spirits.some((o) => o !== s && o.name === 'dancer' && o.busy)) return false; // they dance in turn
    const busy = this.spirits.filter((o) => o.busy && o.alive), far = !!s.def.far;
    if (busy.filter((o) => !!o.def.far === far).length >= (far ? 1 : this.depth > 1 && this.heat ? 3 : this.depth > 0 ? 2 : 1) || busy.length >= 2 + Math.min(2, this.depth)) return false;
    this.lastAsk = 0; const bait = this.guard.f && this.guard.t > 1.6 && this.guard.left > 0; // a fed shelter smells good to them
    const old = this.phase !== 'train' && busy.filter((o) => o.prey === this.traveller).length < (this.heat && this.depth > 2 ? 2 : 1) && Math.random() < (s.name === 'dancer' || s.def.boss ? 0.15 : 0.34) * (this.heat ? 1.7 : 1) * (bait ? 2 : 1) * lerp(0.35, 1, clamp(this.life.hp / this.life.max / 0.6, 0, 1)); // they press him less when he is nearly gone
    s.prey = old ? this.traveller : this.twin.on ? this.twin : this.hero;
    return true;
  }
  // Now and then they work together. One such trick at a time.
  // An ogre picks up a wisp to throw. Returns the attack to use instead, if any
  trick(s) {
    if (s.name === 'carrier' && this.tide.state !== 'low') return 'shove'; // the water is already on its way
    if (s.name === 'eater' && s.atkWas !== 'surge' && !this.tide.high) { s.atkWas = 'surge'; return 'snap1'; }
    s.atkWas = null;
    if (this.team > 0 || this.phase === 'train') return null;
    if (s.name === 'brute') {
      const w = this.spirits.filter((o) => o.name === 'wisp' && ['move', 'rest', 'stagger'].includes(o.state) && o.air <= 0 && o.position.distanceTo(s.position) < 9).sort((a, b) => a.position.distanceTo(s.position) - b.position.distanceTo(s.position))[0];
      if (w) { this.team = 7; s.load = w; w.carry(s); if (!this.toldToss) { this.toldToss = true; this.ui.say('It is throwing a wisp. Eat it as it lands!', ''); } return 'toss'; }
    }
    return null;
  }
  // Two dancers share a dance: the second carries on where the first leaves off. Returns true if one took over
  handOver(s) {
    if (this.team > 0 || this.phase === 'train') return false;
    const o = this.spirits.find((q) => q !== s && q.name === s.name && ['move', 'rest', 'stagger'].includes(q.state) && q.air <= 0 && q.position.distanceTo(s.prey.position) < 12); if (!o) return false;
    this.team = 7; o.prey = s.prey; o.lead('step1'); this.strokes.slash(o.position.clone().setY(o.position.y + 1.2), 2.4, 0.16, 0.6, { edge: '#ff5a72', core: '#fff3c4' }); return true;
  }
  tell(s, a) {
    if (a.toll) { this.sound.toll(true); this.strokes.ring(s.position, 2.4, { edge: '#ffb45a', core: '#fff6dc' }); if (!this.toldToll) { this.toldToll = true; this.ui.say('It is ringing the bell. Break it with heavy hits!', ''); } return; }
    const size = s.def.size; if (s.def.boss) this.sound.haunt.growl(a.gold); this.sound.glint(a.gold);
    this.strokes.glint(new THREE.Vector3(s.position.x + Math.sin(s.heading) * 0.4 * size, s.position.y + 1.5 * size, s.position.z + Math.cos(s.heading) * 0.4 * size), a.gold);
  }
  roar(s) { // throws you clear
    const p = this.hero.position, dx = p.x - s.position.x, dz = p.z - s.position.z, d = Math.hypot(dx, dz) || 1;
    if (d < 6 && !this.cine && !this.theatre.locked) { this.fight.cancel(); this.knock = { x: (dx / d) * 15, z: (dz / d) * 15 }; }
    this.strokes.ring(s.position, 6, { edge: '#5d4a96', core: '#e6d8ff' }); this.sound.blast(); this.sound.haunt.roar(); this.shake = 0.4; this.lines = this.flashes ? 0.6 : 0;
  }
  // The thrown wisp comes down
  splat(w, who, a) {
    const p = w.position; this.sound.thump(false); this.strokes.ring(p, 1.8, { edge: '#5a3fa8', core: '#e6d8ff' });
    if (who.position.distanceTo(p) < 1.7 && this.blow(who, a, null, w.from.x, w.from.z, w.by) === 'eaten') { w.pull(this.hero); return; }
    if (w.state === 'thrown') w.go('stagger');
  }
  // Half beaten, the Old Hunger tries to swallow the traveller, shelter and all. A fed shelter chokes it
  gobbled(s, a) {
    const p = this.traveller.position, g = this.guard; if (s.position.distanceTo(p) > a.reach + s.def.radius + 1) return;
    this.strokes.ring(p, 3.2, { edge: '#5d4a96', core: '#e6d8ff' }); this.shake = 0.45;
    if (g.t > 0 && g.f) {
      const c = FLAVOURS[g.f]; g.t = 0; this.shield.flash = 1; this.strokes.spark(s.position.clone().setY(s.position.y + 3), 3, c.colour, c.pale); this.strokes.blast(s.position.clone().setY(s.position.y + 2.6), 1.6); this.bursts.spray({ x: s.position.x, y: s.position.y + 3, z: s.position.z }, [c.colour, c.pale, '#ffffff'], 60, { speed: 8, up: 5, size: 0.14, life: 1.2 });
      this.sound.blast(); this.sound.crack(); this.land(s, { dmg: 16, poise: 0, dx: 0, dz: 0, force: 0, breaks: true }); if (s.alive) s.expose(4); this.target = s; this.gain(24, 'choke'); this.slowly(0.6, 0.2); this.impactFrame(); this.shot('broken');
      this.ui.move('It chokes!', 'Now, hit it!', c.pale); this.ui.say('It could not stomach that. Now!', '');
    } else if (g.t > 0) { g.t = 0; this.sound.gulp(); this.ui.say('It swallowed the shelter! Feed it something next time.', ''); }
    else this.blow(this.traveller, a, s, s.position.x, s.position.z);
  }
  // The Bell-Eater going past at full speed
  rushing(s, a) {
    if (Math.random() < 0.5) this.splash(s.position.x, s.position.z, 9);
    for (const who of [this.hero, this.traveller]) if (!s.ran.has(who) && Math.hypot(who.position.x - s.position.x, who.position.z - s.position.z) < s.def.radius + 0.7 && who.position.y - terrainHeight(who.position.x, who.position.z) < 1.3) { s.ran.add(who); this.blow(who, a, s, s.position.x, s.position.z); }
  }
  enemyStrike(s, a) {
    const p = s.position, d = s.def;
    if (a.toss) { const w = s.load; s.load = null; if (w?.state === 'carried') { w.hurl(s.prey, a); this.sound.dash(); } return; }
    if (a.gobble) { this.gobbled(s, a); return; }
    if (a.lob) { this.tide.lob(s, a); return; }
    if (a.toll) { this.tide.call(); this.strokes.ring(s.position, 5, { edge: '#5fc4d8', core: '#e8fbff' }); return; }
    if (a.rush) { s.ran = new Set(); this.tide.wave(p.x, p.z, s); this.sound.slam(); this.shake = 0.3; return; }
    if (a.orbs) {
      const from = new THREE.Vector3(p.x + Math.sin(s.heading) * 0.6 * d.size, p.y + 1.2, p.z + Math.cos(s.heading) * 0.6 * d.size), to = s.prey.position, base = Math.atan2(to.x - from.x, to.z - from.z);
      for (const o of a.orbs) { const ball = new Orb(this.scene, from, { x: from.x + Math.sin(base + o), z: from.z + Math.cos(base + o) }, a.dmg, a.water); ball.owner = s; this.orbs.push(ball); }
      this.sound.cast(); return;
    }
    if (a.ringwave) { this.rings.push({ x: p.x, z: p.z, r: 1.5, dmg: a.dmg, hit: new Set() }); this.sound.slam(); this.shake = 0.35; return; }
    if (a.area) {
      const m = s.mark; if (!m) return;
      const at = new THREE.Vector3(m.x, terrainHeight(m.x, m.z), m.z);
      for (const who of [this.hero, this.traveller]) if (Math.hypot(who.position.x - m.x, who.position.z - m.z) < m.r + 0.1 && who.position.y - terrainHeight(who.position.x, who.position.z) < 1) this.blow(who, a, s, m.x, m.z);
      this.strokes.ring(at, m.r, { edge: '#c9203f', core: '#ffb08a' });
      this.bursts.spray({ x: at.x, y: at.y + 0.2, z: at.z }, ['#6a5a50', '#c9a070', '#ff8a5a', '#a4d040'], a.spin ? 14 : 36, { speed: 8, up: 4, size: 0.11, spread: 0.8 });
      this.world.cutGrass(m.x, m.z, 0, 0); this.tide.wave(m.x, m.z, s, m.r); this.shake = Math.max(this.shake, s.def.boss ? 0.5 : 0.25); if (a.spin) this.sound.slash(2); else this.sound.slam();
      return;
    }
    // Close blow: judged a moment later, once the lunge has carried it in
    this.strokes.put({ at: new THREE.Vector3(p.x, p.y + 0.9 * d.size, p.z), heading: s.heading, roll: (s.count % 2 ? 0.5 : -0.5), flip: s.count % 2 ? 1 : -1, arc: 2.6, r0: 0.6 * d.size, r1: a.reach + 0.3, life: 0.26, draw: 0.3, edge: d.robe[0], core: d.mask[1] });
    this.later.push({ t: 0.07, fn: () => {
      if (!s.alive || s.state === 'stagger' || s.state === 'open') return;
      const to = s.prey.position, dx = to.x - p.x, dz = to.z - p.z;
      if (Math.hypot(dx, dz) < a.reach + d.radius + 0.35 && Math.abs(to.y - p.y) < 1.5 * d.size && Math.abs(wrap(Math.atan2(dx, dz) - s.heading)) < 1.1) this.blow(s.prey, a, s, p.x, p.z);
      else if (s.prey !== this.hero && this.hero.position.distanceTo(p) < a.reach + d.radius) this.blow(this.hero, a, s, p.x, p.z);
    } });
  }

  /* ------------------------------------------------------------ each step */

  update(dt) {
    if (this.intro.update(dt)) return; // the last spirit is making its entrance
    const { hero, traveller: tr, stats: st, ui } = this, hp = hero.position, tp = tr.position;
    if (!['title', 'won', 'lost', 'boon'].includes(this.phase)) this.time += dt; this.mode?.update?.(dt);
    this.safe = Math.max(0, this.safe - dt);
    this.hurt = damp(this.hurt, 0, 4, dt);
    this.shake = damp(this.shake, 0, 7, dt);
    this.counter = Math.max(0, this.counter - dt); this.lastAsk += dt;
    if (!this.cine) { const g = this.guard; g.meal = Math.max(0, g.meal - dt); this.team = Math.max(0, this.team - dt); if (g.t > 0) this.life.hp = Math.min(this.life.max, this.life.hp + st.shelterHeal * dt); g.t = Math.max(0, g.t - dt); if (!g.t) g.f = null; g.wait = Math.max(0, g.wait - dt); }
    this.shield.update(dt, tp, this.phase === 'title' ? 0 : this.guard.t, this.guard.f, this.phase === 'title' || this.phase === 'lost' ? null : () => this.sound.unshelter());
    if (this.cine) this.playCine(dt);
    const real = dt; if (this.cine) dt *= 0.015; // everyone else holds still
    this.later = this.later.filter((l) => { if ((l.t -= dt) > 0) return true; l.fn(); return false; });
    if (hero.human && !this.cine && (st.form -= dt * 8) <= 0) { st.form = 0; hero.become(false); this.sound.gulp(); }
    this.patches.update(dt, this); this.twin.update(dt, () => this.bursts.spray({ x: this.twin.position.x, y: this.twin.position.y + 0.5, z: this.twin.position.z }, ['#8b6cc4', '#d9c6ff', '#2b1f52'], 18, { speed: 3, up: 3, size: 0.1, life: 0.7 })); this.flowing(dt); this.stun = Math.max(0, this.stun - dt); this.tide.update(dt);
    if (this.phase === 'train') this.teach(dt); else if (this.phase === 'grow') this.morphing(dt); else if (this.phase === 'boon') this.feast(dt); else if (this.news && this.phase === 'walk') { const n = this.news; this.news = null; this.later.push({ t: 1.4, fn: () => this.phase === 'walk' && this.ui.title(...n) }); } // what a flavour learned behind the cards is told once they are gone
    if (this.grewPower && this.phase === 'walk' && !this.news) { const p = this.grewPower; this.grewPower = null; this.later.push({ t: 3.6, fn: () => { if (this.phase === 'walk') { this.ui.meet(`New power: ${p.name}`, p.text); this.sound.chosen(); } } }); }
    this.molt?.update(dt); if (this.downFor > 0 && (this.downFor -= dt) <= 0) { st.hp = Math.round(st.max * 0.5); this.safe = 1.5; }

    const pose = { lookAt: hp.clone().setY(hp.y + 1.6) }, gap = tp.distanceTo(hp);
    if (this.phase === 'walk') {
      const goal = STANDS[this.stage] + 2.8, left = tp.z - goal;
      const foes = this.spirits.some((s) => s.alive);
      if (this.ambush && !this.warned && tp.z < this.midway + 2.15 * WARN) { this.warned = true; this.sound.approach(); }
      if (this.ambush && tp.z < this.midway) { this.warned = false; this.summon(this.ambush); this.ambush = null; ui.ambush(); this.sound.rise(); }
      if (foes) { pose.pray = 1; ui.goal('Protect the traveller'); this.fought = true; }
      else if (this.fought) { this.fought = false; ui.won('Road clear!', { wait: 0.5 }); this.sound.won(true); this.cry('yay', { wait: 0.4 }); ui.goal(`Walk with the traveller to gate ${this.gate}`); }
      if (!foes && (this.hum = (this.hum ?? 5) - dt) < 0) { this.hum = 8 + Math.random() * 8; this.cry(Math.random() < 0.6 ? 'hop' : 'yum', { volume: 0.55 }); } // it chatters to itself on the way
      if (!foes) this.mend(2.5 * dt); // he gets his breath back on a quiet road
      if (foes) { /* he waits */ } else if (left <= 0.05) this.stand();
      else if (gap < 9) {
        // He aims for a spot a little ahead on the path, faces the way he goes, and turns on the spot before setting off
        const AHEAD = 1.6, slope = clamp((pathX(tp.z - AHEAD) - tp.x) / AHEAD, -0.9, 0.9), want = Math.atan2(slope, -1);
        const off = Math.atan2(Math.sin(want - tr.heading), Math.cos(want - tr.heading)), v = 2.15 * clamp((Math.cos(off) - 0.75) / 0.2, 0, 1), go = Math.min(v * dt, left);
        tr.heading += off * (1 - Math.exp(-7 * dt)); tp.x += slope * go; tp.z -= go;
        pose.speed = v; pose.happy = gap < 4;
        this.waiting = false;
      } else { pose.wave = 1; if (!this.waiting) { this.waiting = true; ui.say('Wait for me!', 'Traveller'); } }
      tp.y = footing(tp.x, tp.z);
    } else if (this.phase === 'ward') {
      pose.pray = 1; pose.lookAt = null;
      this.pulseFor += dt;
      const left = this.spirits.filter((s) => s.alive || (s.def.boss && !s.gone)).length, waves = this.road.waves[this.stage], more = this.pulse < waves.length - 1;
      if (this.lull > 0) { this.lull -= dt; if (!this.warned && this.lull < WARN) { this.warned = true; this.sound.approach(); } if (this.lull <= 0) { this.warned = false; this.nextPulse(); } }
      else if (more && (left === 0 || (left <= 1 && this.pulseFor > 8) || this.pulseFor > 40)) { this.warned = false; this.lull = left ? WARN : WARN + 0.5; if (!left && this.pulse >= 0) { ui.won(`Wave ${this.pulse + 1} clear!`, { waves: [this.pulse + 1, waves.length], wait: 0.2 }); this.sound.won(true); } }
      else if (!more && left === 0 && !this.echo.holds()) this.opened();
      if (this.phase === 'ward') ui.goal(left ? `Protect the traveller. ${left} ${left === 1 ? 'spirit' : 'spirits'} left` : 'Protect the traveller');
      if (this.phase === 'ward' && this.boss?.state === 'daze') ui.goal('Swallow the old spirit');
    } else if (this.phase === 'open') {
      pose.happy = true; pose.wave = 1;
      if ((this.wait -= dt) <= 0) { if (this.mode?.lit?.()) { /* it asks first */ } else if (this.stage === 4) this.win(); else this.offer(); }
    } else if (this.phase === 'lost') pose.down = 1;
    else if (this.phase !== 'title') pose.happy = true;
    if (this.finale.on) { pose.wave = 1; pose.lookAt = null; this.finale.update(real); }
    if (this.phase !== 'title') tr.update(dt, shared.uTime.value, pose);

    // Spirits
    const world = this.world_ ??= { hero, traveller: tr, others: null, ask: (s) => this.ask(s), tell: (s, a) => this.tell(s, a), strike: (s, a) => this.enemyStrike(s, a), swallowed: (s) => this.swallowed(s), trick: (s) => this.trick(s), handOver: (s) => this.handOver(s), splat: (w, who, a) => this.splat(w, who, a), landed: (s, hard) => this.landed(s, hard), downed: (s) => this.downed(s), roar: (s) => this.roar(s), deep: (x, z) => this.tide.on && this.tide.deep(x, z), rushing: (s, a) => this.rushing(s, a), sank: (s) => this.splash(s.position.x, s.position.z, 9), bubble: (s) => { const q = s.position, y = terrainHeight(q.x, q.z); this.bursts.spray({ x: q.x, y: y + 0.06, z: q.z }, ['#ffffff', '#d6f4fa', '#8fd0dc'], 3, { speed: 0.5, up: 1.3, size: 0.1, life: 0.55, gravity: 2.5, spread: 0.3 }); } };
    world.others = this.spirits;
    if (this.phase !== 'lost') for (const s of [...this.spirits]) s.update(this.theatre.locked && s.busy ? 0 : dt, world); if (this.phase !== 'lost') this.souls(dt); // no blow is struck while a scene has the floor
    this.spirits = this.spirits.filter((s) => !s.gone);
    const b = this.boss;
    if (b?.alive && this.phase === 'ward') {
      const k = b.hp / b.max;
      ui.boss(k);
      if (k < [0.7, 0.35][b.calls]) { b.calls++; this.summon(this.road.calls[b.calls - 1], b.position, 4, 6); this.sound.haunt.roar(); this.sound.approach(); ui.say('It calls others to its side.', ''); }
      if (k < [0.5, 0.2][b.gulps ??= 0] && ['move', 'rest'].includes(b.state) && !this.spirits.some((s) => s !== b && s.busy && s.prey === tr)) { b.gulps++; this.guard.meal = 0; b.prey = tr; b.lead('gobble'); this.sound.rise(); ui.say(this.meal ? 'It means to swallow him! Press Q to share your meal' : 'It means to swallow him! Eat a blow, then press Q', ''); }
    }

    // Orbs
    for (const o of this.orbs) {
      o.update(dt);
      if (o.gone) continue;
      if (!o.water && this.tide.on && this.tide.deep(o.position.x, o.position.z) && (o.wet += dt) > 0.28) { this.tide.steam(o.position); o.remove(); continue; }
      const near = (q, r) => Math.hypot(q.x - o.position.x, q.z - o.position.z) < r;
      if (o.friendly) {
        for (const s of this.spirits) if (s.solid && near(s.position, s.def.radius + 0.4)) { const l = o.vel.length(); this.land(s, { dmg: 4, poise: 3, dx: o.vel.x / l, dz: o.vel.z / l, force: 0.8, breaks: true }); s.burn = 2; this.strokes.blast(o.position, 1.1); o.remove(); break; }
      } else for (const who of [hero, tr]) if (near(who.position, who === hero && this.fight.gulping ? 1.1 : 0.5) && Math.abs(who.position.y - o.position.y) < 1.6) { const r = this.blow(who, { gold: true, dmg: o.damage, flavour: o.water ? 'tide' : 'ember' }, null, o.position.x - o.vel.x, o.position.z - o.vel.z, o.owner); if (r !== 'missed') { o.remove(); break; } }
      if (o.gone) this.bursts.spray(o.position, ['#ffb45a', '#fff0b0'], 14, { speed: 4, size: 0.07 });
      else if (Math.random() < dt * 30) this.bursts.spray(o.position, [o.friendly ? '#8ff0dc' : o.water ? '#bfeeff' : '#ff9a4a'], 1, { speed: 0.4, up: 0.4, size: 0.07, life: 0.5, gravity: 0 });
    }
    this.orbs = this.orbs.filter((o) => !o.gone);

    // Blades of wind
    for (const g of this.gales) {
      g.t += dt; const m = g.mesh;
      m.position.x += g.x * 13 * dt; m.position.z += g.z * 13 * dt; m.position.y = terrainHeight(m.position.x, m.position.z) + 0.9;
      m.material.opacity = 0.85 * (1 - g.t / 0.7);
      for (const s of this.spirits) if (!g.hit.has(s) && s.solid && Math.hypot(s.position.x - m.position.x, s.position.z - m.position.z) < 1.25 + s.def.radius) { g.hit.add(s); this.land(s, { dmg: st.damage * 1.5, poise: 2, dx: g.x, dz: g.z, force: 0.6 }); }
      if (g.t > 0.7) { this.scene.remove(m); m.material.dispose(); }
    }
    this.gales = this.gales.filter((g) => g.t <= 0.7);

    // Red waves along the ground: jump them
    for (const w of this.rings) {
      w.r += 8.5 * dt;
      for (const who of [hero, tr]) { const d = Math.hypot(who.position.x - w.x, who.position.z - w.z), low = who.position.y - terrainHeight(who.position.x, who.position.z) < 0.35; if (!w.hit.has(who) && Math.abs(d - w.r) < 0.45) { w.hit.add(who); if (low) this.blow(who, { gold: false, dmg: who === tr ? 8 : w.dmg }, null, w.x, w.z); else if (who === hero) this.gain(10, 'jump'); } }
    }
    this.rings = this.rings.filter((w) => w.r < 15);

    // Danger circles and the traveller's own circle, painted into the grass
    let i = 0;
    for (const s of this.spirits) if (s.mark && s.state === 'windup' && i < MAX_MARKS) shared.uMarks.value[i++].set(s.mark.x, s.mark.z, s.mark.r, s.t / s.atk.tell);
    for (const w of this.rings) if (i < MAX_MARKS) shared.uMarks.value[i++].set(w.x, w.z, w.r, 0);
    while (i < MAX_MARKS) shared.uMarks.value[i++].set(0, 0, 0, 0);
    this.wardGlow = damp(this.wardGlow, this.phase === 'ward' ? 0.75 + 0.2 * Math.sin(this.time * 3) : 0, 3, dt);
    shared.uWard.value.set(tp.x, tp.z, 2.1, this.wardGlow);

    // The day passes as he walks
    const dawn = this.stage === 4 && (this.phase === 'open' || this.phase === 'won');
    const sky = this.road.sky[dawn ? 5 : this.stage], goal = [...sky[0], ...sky[1], sky[2]];
    this.sky = this.sky.map((v, k) => damp(v, goal[k], 0.7, dt));
    shared.uRain.value = damp(shared.uRain.value, sky[3], 0.5, dt); this.sound.rain(shared.uRain.value);
    const u = this.finish.quad.material.uniforms;
    u.uTint.value.fromArray(this.sky, 0); u.uLift.value.fromArray(this.sky, 3); u.uDark.value = this.sky[6];
    u.uHurt.value = Math.max(this.hurt * 0.8, st.hp / st.max < 0.3 && this.phase === 'ward' ? 0.35 + 0.15 * Math.sin(this.time * 5) : 0);

    this.lines = damp(this.lines, 0, 7, real);
    this.ink = damp(this.ink, 0, 5, real);
    u.uInk.value = this.ink < 0.02 ? 0 : this.ink; u.uImpact.value = Math.min(1, this.impact / 0.05); u.uLines.value = this.lines; u.uSeed.value = Math.floor(this.time * 18);
    const v = this.view; v.punch = damp(v.punch, 0, 8, real); v.zoom = damp(v.zoom ?? 0, v.punch, 24, real); v.roll = damp(v.roll, 0, 7, real); v.yaw = damp(v.yaw, 0, 2.5, real); v.dist = damp(v.dist, this.cine ? -1.5 : this.slow.t > 0 ? -1.6 : Math.min(2.2, this.spirits.length * 0.3), 4, real);

    const back = this.morph && !this.morph.done && this.shots.on ? this.morph : null, ch = this.charge ?? back; u.uBurst.value = back ? clamp(back.t / 0.1, 0, 1) : damp(u.uBurst.value, 0, 22, this.raw ?? real); if (u.uBurst.value < 0.01 && !back) u.uBurst.value = 0; if (back) u.uBurstCol.value.set(back.look.c);
    if (this.hero.human && this.hero.person.sword.glide) this.bursts.spray({ x: hp.x, y: hp.y + 0.08, z: hp.z }, ['#e9d3a4', '#a9dcff', '#c9a070'], 4, { speed: 1.6, up: 1.3, size: 0.07, life: 0.45 });
    this.bursts.update(ch ? this.raw : this.cine ? real : dt); this.flourish.update(ch ? this.raw : real); this.strokes.update((ch ? this.raw : real) * (this.theatre.locked && this.theatre.on.cut < 0 ? this.theatre.slow(this.theatre.on.t) : 1), this.theatre.view);
    ui.tide(this.tide); ui.bars(st.hp / st.max, this.life.hp / this.life.max, this.stage, this.phase, this);
    ui.prompt(this.phase !== 'title' && !this.cine ? this.morsel() : null);
  }
}
