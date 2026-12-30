// The pieces every window and notice is built from: the slime's face, stars, ribbons and the chunky panel.
const INK = '#5c1a2c', CREAM = '#fffbe6';
let n = 0;

const FACES = {
  // Laughing, eyes squeezed shut
  happy: `<path d="M52 108q11-15 22 0M126 108q11-15 22 0" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M80 113h40q-1 31-20 31t-20-31z" fill="#a62c3c" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M88 136q12-12 24 0-5 6-12 6t-12-6z" fill="#ff8a8f"/>`,
  // Pleased and paying attention
  calm: `<ellipse cx="66" cy="105" rx="8" ry="10.500" fill="${INK}"/><ellipse cx="134" cy="105" rx="8" ry="10.500" fill="${INK}"/><circle cx="69" cy="101" r="3" fill="#fff"/><circle cx="137" cy="101" r="3" fill="#fff"/><path d="M86 116q7 9 14 0 7 9 14 0" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
  // Beaten: brimming eyes and a wobbling mouth
  sad: `<circle cx="64" cy="106" r="20" fill="#fff" stroke="${INK}" stroke-width="6"/><circle cx="136" cy="106" r="16" fill="#fff" stroke="${INK}" stroke-width="6"/><path d="M52 114q12 9 24 0v6q-12 9-24 0zM126 111q10 7 20 0v5q-10 8-20 0z" fill="#9fdcf2"/><path d="M89 136q5-8 11 0t11 0" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path class="tear" d="M38 118c8 12 11 17 11 23a10 10 0 0 1-20 0c0-6 3-11 9-23z" fill="#aee6f7" stroke="${INK}" stroke-width="5"/><path class="tear b" d="M163 114c7 10 9 14 9 19a9 9 0 0 1-18 0c0-5 3-9 9-19z" fill="#aee6f7" stroke="${INK}" stroke-width="5"/>`,
};
// The traveller's straw hat, left behind
const HAT = `<g class="hat"><path d="M34 66C70 58 84 30 104 18c14 14 32 36 66 40-22 22-112 30-136 8z" fill="#f6d488" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M104 18c-4 18-14 38-30 55M104 18c4 18 12 34 28 48" fill="none" stroke="#d49a4c" stroke-width="5" stroke-linecap="round"/></g>`;
const SPROUT = `<g class="sprout"><path d="M100 34q-2-14 0-22" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><path d="M100 14C92 0 74-4 60 4c6 14 24 18 40 10zM100 14c8-14 26-18 40-10-6 14-24 18-40 10z" fill="#8fce4e" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M100 34q-2-14 0-20" fill="none" stroke="#8fce4e" stroke-width="4"/></g>`;
const BODY = 'M100 26C110 50 188 62 188 122C188 154 150 166 100 166S12 154 12 122C12 62 90 50 100 26Z';

export function slime(mood = 'happy') {
  const id = `s${++n}`;
  return `<svg class="slime ${mood}" viewBox="0 -10 200 184" aria-hidden="true"><clipPath id="${id}"><path d="${BODY}"/></clipPath>${mood === 'sad' ? '' : SPROUT}<path d="${BODY}" style="fill:var(--s1,#ffc48a)"/><g clip-path="url(#${id})"><path d="M0 128q100 40 200 0v50H0z" style="fill:var(--s2,#f79a62)"/><ellipse cx="160" cy="82" rx="46" ry="52" fill="${CREAM}"/><path d="M34 92q12-20 34-29" fill="none" stroke="#ffe6c4" stroke-width="10" stroke-linecap="round"/></g><path d="${BODY}" fill="none" stroke="${INK}" stroke-width="7"/><ellipse cx="44" cy="124" rx="10" ry="6" fill="#ff8f7a"/><ellipse cx="156" cy="124" rx="10" ry="6" fill="#ff8f7a"/>${FACES[mood]}${mood === 'sad' ? HAT : ''}</svg>`;
}
const PAWS = `<svg class="paws" viewBox="0 0 200 40" aria-hidden="true"><path d="M26 6h20q11 0 11 14T36 34 15 20 26 6zM154 6h20q11 0 11 14T164 34t-21-14 11-14z" style="fill:var(--s1,#ffc48a)" stroke="${INK}" stroke-width="6"/></svg>`;

export const star = (on = true) => `<svg class="star${on ? ' on' : ''}" viewBox="0 0 100 100" aria-hidden="true"><path class="rim" d="M50 12l11.500 24.500 26.500 3.500-19.500 18.500 5 27L50 72 26.500 85.500l5-27L12 40l26.500-3.500z"/><path class="glint" d="M33 45l9-2 5-10"/></svg>`;
const LEAF = `<svg class="sprig" viewBox="0 0 90 70" aria-hidden="true"><path d="M86 40C70 10 40 2 8 12c8 26 40 42 78 28z" fill="#8fce4e" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M84 42C62 34 42 40 24 60c22 12 48 6 60-18z" fill="#5fae48" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M26 19q28 4 50 18" fill="none" stroke="#5fae48" stroke-width="4" stroke-linecap="round"/></svg>`;

// Each letter hops in on its own; screen readers get the whole phrase
export const letters = (text) => `<span class="heard">${text}</span><span class="hop" aria-hidden="true">${[...text].map((c, i) => (c === ' ' ? ' ' : `<i style="--l:${i}">${c}</i>`)).join('')}</span>`;
// A ribbon with folded ends, for notices in the middle of play
export const streamer = `<div class="streamer"><i class="end"></i><i class="end"></i><strong></strong></div>`;
export const sprigs = LEAF + LEAF;

// Panel, ribbon across the top, whoever is peeking over it, and a tray for the button
export const board = ({ mood, head, body, tray, cls = '' }) => `<div class="board ${cls}"><div class="back"><i></i></div>${mood ? `<div class="peek">${slime(mood)}</div>` : ''}<div class="ribbon"><h2>${head}</h2></div>${mood && mood !== 'sad' ? PAWS : ''}<div class="inside">${body}</div><div class="tray">${tray}</div></div>`;
