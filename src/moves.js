// Every move the player has, as data. L is a light hit, H a heavy one.
// Swings happen in a tilted plane: `roll` tilts it (PI/2 is upright), `a` sweeps from one angle to another.
// hits: when each blow lands. cancel: when the next input may take over. step/far: least and most it travels.
const U = Math.PI / 2;

export const MOVES = {
  l1: { name: 'Reed', t: 0.36, hits: [0.09], cancel: 0.17, a: [-1.7, 1.3], roll: 0.22, reach: 2.1, arc: 1.4, dmg: 1, poise: 1, step: 0.3, far: 3.6, force: 0.22, next: { L: 'l2', H: 'needle' } },
  l2: { name: 'Willow', t: 0.36, hits: [0.09], cancel: 0.17, a: [1.7, -1.3], roll: -0.3, reach: 2.1, arc: 1.4, dmg: 1, poise: 1, step: 0.3, far: 3, force: 0.22, next: { L: 'l3', H: 'rise' } },
  l3: { name: 'Cross', t: 0.44, hits: [0.09, 0.2], cancel: 0.28, a: [1.4, -1.4], roll: 0.95, cross: true, reach: 2.2, arc: 1.3, dmg: 0.75, poise: 1, step: 0.3, far: 3, force: 0.25, next: { L: 'l4', H: 'drum' } },
  l4: { name: 'Full Moon', t: 0.66, hits: [0.14, 0.27], cancel: 0.44, a: [-3.1, 3.1], roll: 0.08, spin: 1, reach: 3.1, arc: 4, dmg: 1.4, poise: 2, step: 0.2, far: 2.5, force: 1.1, end: true, next: {} },
  needle: { name: 'Needle', t: 0.56, hits: [0.2], cancel: 0.36, shape: 'drill', a: [0, 0], roll: 0, path: 6.4, dmg: 2.4, poise: 3, thrust: 27, safe: 0.26, force: 0.5, end: true, breaks: true, next: {} },
  rise: { name: 'Heron Rise', t: 0.5, hits: [0.1], cancel: 0.2, a: [-1.7, 1.7], roll: U, reach: 2.4, arc: 1.5, dmg: 1.2, poise: 2, step: 0.2, far: 3, force: 0.05, launch: 7.6, hop: 7.4, next: { L: 'a1', H: 'star' } },
  drum: { name: 'Thunder Drum', t: 0.78, hits: [0.26], cancel: 0.52, shape: 'mallet', a: [2.6, -0.5], roll: U, ahead: 1.5, ring: 2.7, dmg: 3, poise: 5, step: 0.3, far: 2.5, force: 1, end: true, breaks: true, pound: true, next: {} },
  h1: { name: 'Mallet', t: 0.6, hits: [0.24], cancel: 0.38, shape: 'mallet', a: [2.4, -0.4], roll: U - 0.35, ahead: 1.3, ring: 1.9, dmg: 1.8, poise: 4, step: 0.3, far: 3, force: 0.6, breaks: true, pound: true, next: { L: 'l3', H: 'quake' } },
  quake: { name: 'Earth Bell', t: 0.86, hits: [0.34], cancel: 0.58, shape: 'mallet', a: [3.0, -0.6], roll: U, ahead: 0.5, ring: 4, dmg: 2, poise: 4, step: 0, far: 1, force: 0.3, launch: 5.6, end: true, breaks: true, pound: true, next: {} },
  slip: { name: 'Passing Cut', t: 0.36, hits: [0.06], cancel: 0.17, a: [-1.9, 1.5], roll: -0.12, reach: 2.6, arc: 2, dmg: 1.4, poise: 2, step: 0.8, far: 3.5, force: 0.2, next: { L: 'l2', H: 'rise' } },
  answer: { name: 'The Answer', t: 0.5, hits: [0.07, 0.17], cancel: 0.28, a: [-2.4, 2.2], roll: 0.5, cross: true, reach: 2.9, arc: 2.4, dmg: 2.4, poise: 4, step: 0.2, far: 6, force: 0.2, breaks: true, behind: true, safe: 0.3, next: { L: 'l3', H: 'rise' } },
  a1: { name: 'Swallow', air: true, t: 0.34, hits: [0.08], cancel: 0.16, a: [-1.6, 1.4], roll: 0.6, reach: 2.5, arc: 1.8, dmg: 1, poise: 1, step: 0, far: 3, force: 0.05, keep: 2.9, next: { L: 'a2', H: 'star' } },
  a2: { name: 'Swift', air: true, t: 0.34, hits: [0.08], cancel: 0.16, a: [1.6, -1.4], roll: -0.7, reach: 2.5, arc: 1.8, dmg: 1, poise: 1, step: 0, far: 3, force: 0.05, keep: 2.9, next: { L: 'a3', H: 'star' } },
  a3: { name: 'Cartwheel', air: true, t: 0.46, hits: [0.08, 0.18, 0.28], cancel: 0.32, a: [-3.1, 3.1], roll: U, spin: 1, reach: 2.6, arc: 4, dmg: 0.8, poise: 1, step: 0, far: 3, force: 0.05, keep: 3.4, next: { H: 'star' } },
  star: { name: 'Falling Star', air: true, t: 2, hits: [], cancel: 9, shape: 'mallet', a: [2.2, -1.2], roll: U, ahead: 0, ring: 3.5, dmg: 2.8, poise: 5, force: 1.1, end: true, breaks: true, pound: true, plunge: true, next: {} },
};

// Other ways the same step can look. They fight like the move they stand in for, so combos never change,
// but pressing anything at all comes out as a run of different cuts, carried from foe to foe.
const other = (id, as, o) => { MOVES[id] = { ...MOVES[as], ...o, as }; };
other('l1b', 'l1', { name: 'Ripple', a: [1.7, -1.4], roll: -0.55, roam: true });
other('l1c', 'l1', { name: 'Skim', a: [-2.1, 1.8], roll: 0.04, far: 5.4, arc: 1.9, roam: true, ghost: true });
other('l1d', 'l1', { name: 'Tumble', t: 0.42, hits: [0.12], cancel: 0.2, a: [2.2, -0.9], roll: U - 0.2, flip: 1, roam: true });
other('l2b', 'l2', { name: 'Eddy', t: 0.42, hits: [0.12], cancel: 0.21, a: [2.7, -2.7], roll: -0.1, spin: 1, arc: 3 });
other('l2c', 'l2', { name: 'Kingfisher', a: [-1.5, 1.6], roll: 1.2, far: 4.2, ghost: true });
other('l3b', 'l3', { name: 'Twin Reeds', a: [-1.6, 1.6], roll: -0.6 });
other('l3c', 'l3', { name: 'Waterwheel', hits: [0.1, 0.21], a: [3, -2.6], roll: U - 0.12, cross: false, flip: 1 });
other('h1b', 'h1', { name: 'Barrel', a: [-2.6, 1.5], roll: 0.22, spin: 1 });
other('a1b', 'a1', { name: 'Loop', a: [2.4, -1.2], roll: U - 0.3, flip: 1 });
other('a2b', 'a2', { name: 'Pinwheel', a: [-2.6, 2.6], roll: 0.15, spin: 1, arc: 3 });
// Only the swordsman does these. `form` names his pose
other('l1e', 'l1', { name: 'Dragonfly', shape: 'drill', form: 'poke', a: [-0.3, 0.3], roll: 0, human: true });
other('l2d', 'l2', { name: 'Low Tide', a: [2, -1.7], roll: -0.05, form: 'low', human: true });
other('l3d', 'l3', { name: 'Rain on Slate', shape: 'drill', form: 'poke', a: [-0.3, 0.3], roll: 0, human: true });
other('h1c', 'h1', { name: 'Heron Drop', form: 'leap', a: [2.5, -0.4], roll: U, human: true });
other('a1c', 'a1', { name: 'Kestrel', shape: 'drill', form: 'poke', a: [-0.3, 0.3], roll: 0, human: true });
export const LOOKS = {}; for (const k in MOVES) { const b = MOVES[k].as ?? k; (LOOKS[b] ??= []).push(k); }
for (const k in MOVES) MOVES[k].id = k;

// How the move list and training write them out
export const LIST = [
  ['LLLL', 'l4', 'Two wide spinning cuts, for when you are surrounded'],
  ['LH', 'needle', 'Drill straight through a line of spirits'],
  ['LLH', 'rise', 'Throw one into the air and follow it up'],
  ['LLLH', 'drum', 'A crushing blow that breaks any guard'],
  ['H', 'h1', 'Slow, but it breaks umbrellas'],
  ['HH', 'quake', 'Knock everything near you off the ground'],
  ['^LLL', 'a3', 'Keep a spirit up in the air'],
  ['^H', 'star', 'Drop like a stone. Everything below pays for it'],
  ['>L', 'slip', 'Cut out of a dash'],
];

export const FLAVOURS = {
  shadow: { name: 'Shadow', colour: '#8b6cc4', pale: '#d9c6ff', deep: '#2b1f52', text: 'Two shades repeat your finishing move' },
  ember: { name: 'Ember', colour: '#ff7a3a', pale: '#ffe08a', deep: '#a82a20', text: 'Your finishing move explodes and burns' },
  tide: { name: 'Tide', colour: '#2f9fd8', pale: '#c9f4ff', deep: '#0f3f6a', text: 'Your finishing move drags everyone together' },
  stone: { name: 'Stone', colour: '#c9a070', pale: '#fff0c9', deep: '#5a4034', text: 'Rock spikes throw everyone up and break guards' },
};
export const BLENDS = { 'ember+shadow': 'Ghost Fire', 'ember+stone': 'Molten', 'shadow+stone': 'Nightfall', 'ember+tide': 'Steam', 'shadow+tide': 'Undertow', 'stone+tide': 'Mudslide' };
export const RANKS = ['Drip', 'Stream', 'Rapids', 'Flood', 'Tidal'];
