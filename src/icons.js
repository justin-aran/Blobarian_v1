// A symbol and a colour for each upgrade. c: the card's colour, d: a darker shade of it.
// In the drawings, "a" is pale paper, "b" is the dark shade and "o" is a pale outline.
const svg = (s) => `<svg viewBox="0 0 48 48" aria-hidden="true">${s}</svg>`;

// The buttons for fingers
export const TAPS = {
  light: svg('<path class="a" d="M6 38C10 18 24 6 44 5 34 12 24 24 21 42 17 36 12 35 6 38z"/><path class="b" d="M44 5C34 12 24 24 21 42l-3-4C20 24 30 12 44 5z" opacity=".55"/>'),
  heavy: svg('<path class="a" d="M9 5h30a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z"/><path class="b" d="M5 18h38v4a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" opacity=".55"/><path class="a" d="M20 26h8v17h-8z"/>'),
  eat: svg('<path class="a" d="M24 5c11 0 19 8 19 19s-8 19-19 19S5 35 5 24 13 5 24 5z"/><path class="b" d="M11 23h26c0 9-5 14-13 14S11 32 11 23z"/><circle class="b" cx="17" cy="15" r="2.600"/><circle class="b" cx="31" cy="15" r="2.600"/>'),
  dash: svg('<path class="a" d="M5 8l17 16L5 40l5-16zM23 8l20 16-20 16 5-16z"/>'),
  jump: svg('<path class="a" d="M24 4l16 17H30v11H18V21H8z"/><path class="a" d="M12 37h24v6H12z"/>'),
};

// The buttons in the corner: what you have eaten, his shelter, and the swordsman
export const SKILLS = {
  shadow: svg('<path class="a" d="M24 5c11 0 16 8 16 18v20l-6-5-5 5-5-5-5 5-5-5-6 5V23C8 13 13 5 24 5z"/><ellipse class="b" cx="18" cy="22" rx="3.200" ry="4.500"/><ellipse class="b" cx="30" cy="22" rx="3.200" ry="4.500"/>'),
  ember: svg('<path class="a" d="M26 3c2 9 13 14 13 27 0 9-7 15-15 15S9 39 9 30c0-7 4-10 6-16 3 2 4 5 4 8 5-5 8-11 7-19z"/><path class="b" d="M25 23c1 5 6 7 6 13a7 7 0 0 1-14 0c0-4 2-5 3-8 1 1 2 2 2 4 2-2 3-5 3-9z"/>'),
  stone: svg('<path class="a" d="M4 41l8-19 9 5 6-20 11 15 6 19z"/><path class="b" d="M27 7l11 15 6 19H31l1-16zM12 22l9 5-2 14h-6z" opacity=".55"/>'),
  tide: svg('<path class="a" d="M4 41c0-19 9-33 23-34 10-1 17 6 17 14 0 7-5 11-10 11-5 0-8-3-8-7 0-3 2-5 5-5-9-3-14 5-13 11 1 5 5 8 10 10z"/><path class="b" d="M4 41c1-9 4-16 8-21-1 9 3 16 16 21z"/>'),
  empty: svg('<path class="o" stroke-width="3.500" stroke-dasharray="5 7" d="M24 7c4 9 14 13 14 23a14 13 0 0 1-28 0C10 20 20 16 24 7z"/>'),
  guard: svg('<path class="a" d="M4 41V27a20 20 0 0 1 40 0v14h-6V27a14 14 0 0 0-28 0v14z"/><circle class="a" cx="24" cy="25" r="5"/><path class="a" d="M14 41c0-6 4-10 10-10s10 4 10 10z"/>'),
  form: svg('<path class="a" d="M42 4c1 9-3 17-23 31l-5-5C26 14 33 6 42 4z"/><path class="a" d="M8 26l14 14-3 3-5-5-6 6-4-4 6-6-5-5z"/><path class="b" d="M38 8c-2 7-8 14-20 23l-1-1C27 18 33 11 38 8z" opacity=".55"/>'),
};

export const LOOKS = {
  edge: { c: '#e87a14', d: '#843c04', icon: svg('<path class="a" d="M24 3l8 13-4 27h-8l-4-27z"/><path class="a" d="M11 17l6 9 3 17h-6l-8-15zM37 17l-6 9-3 17h6l8-15z"/><path class="b" d="M24 3l8 13-4 27-4-27zM11 17l6 9 3 17-6-14zM37 17l-6 9-3 17 6-14z" opacity=".55"/>') },
  gullet: { c: '#8e4a9a', d: '#4a1f56', icon: svg('<path class="a" d="M4 15c10-9 30-9 40 0 1 16-8 27-20 27S3 31 4 15z"/><path class="b" d="M9 18c8-6 22-6 30 0 0 12-7 19-15 19S9 30 9 18z"/><path class="a" d="M14 17l4 12 4-13zM26 16l4 13 4-12z"/><path class="a" d="M17 33q7-6 14 0-3 4-7 4t-7-4z" opacity=".6"/>') },
  taste: { c: '#e8649c', d: '#84204e', icon: svg('<path class="o" stroke-width="6" d="M6 40c15 3 31-3 33-17C41 11 30 4 22 9c-7 5-4 16 4 15 5-1 5-7 1-8"/><path class="a" d="M11 12c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>') },
  gale: { c: '#2a9a50', d: '#0c4f26', icon: svg('<path class="a" d="M4 27C8 11 24 3 44 6 33 10 29 14 28 20 21 18 12 20 4 27z"/><path class="a" d="M9 35c5-9 15-13 28-11-7 3-9 6-10 10-6-2-12-2-18 1z" opacity=".8"/><path class="a" d="M16 43c3-5 9-8 17-7-4 2-6 4-6 7-4-1-7-1-11 0z" opacity=".6"/>') },
  third: { c: '#5545b0', d: '#241a5e', icon: svg('<path class="a" d="M30 6c9 1 13 9 12 18l-1 17-5-4-5 5-4-5" opacity=".45"/><path class="a" d="M20 8c10 0 14 8 14 17v17l-5-4-5 5-5-5-5 5-5-5-4 3V25C5 16 10 8 20 8z"/><ellipse class="b" cx="15" cy="23" rx="2.800" ry="4"/><ellipse class="b" cx="25" cy="23" rx="2.800" ry="4"/>') },
  wild: { c: '#dc3218', d: '#760f04', icon: svg('<path class="a" d="M26 3c2 9 13 14 13 27 0 9-7 15-15 15S9 39 9 30c0-7 4-10 6-16 3 2 4 5 4 8 5-5 8-11 7-19z"/><path class="b" d="M25 23c1 5 6 7 6 13a7 7 0 0 1-14 0c0-4 2-5 3-8 1 1 2 2 2 4 2-2 3-5 3-9z" opacity=".75"/>') },
  river: { c: '#2272cc', d: '#0b3670', icon: svg('<path class="o" stroke-width="5" d="M4 14q7-9 13 0t13 0 14 0M4 26q7-9 13 0t13 0 14 0M4 38q7-9 13 0t13 0 14 0"/>') },
  feet: { c: '#86a81a', d: '#3f5208', icon: svg('<path class="a" d="M17 25C9 18 6 9 9 3c7 2 12 11 13 21zM31 25c8-7 11-16 8-22-7 2-12 11-13 21z"/><path class="b" d="M17 21c-4-5-6-10-6-14 4 3 7 8 8 14zM31 21c4-5 6-10 6-14-4 3-7 8-8 14z" opacity=".55"/><path class="a" d="M9 36c0-8 6-13 15-13s15 5 15 13c0 5-6 8-15 8S9 41 9 36z"/><circle class="b" cx="18" cy="34" r="2.500"/><circle class="b" cx="30" cy="34" r="2.500"/>') },
  vigour: { c: '#961440', d: '#500620', icon: svg('<path class="a" d="M24 44C10 34 4 27 4 18 4 11 9 6 15 6c4 0 7 2 9 6 2-4 5-6 9-6 6 0 11 5 11 12 0 9-6 16-20 26z"/><path class="b" d="M21 17h6v6h6v6h-6v6h-6v-6h-6v-6h6z"/>') },
  thirst: { c: '#8a5a36', d: '#472810', icon: svg('<path class="a" d="M21 3h7l-1 6c5 2 6 8 3 12 8 3 11 9 11 14 0 7-8 10-17 10S7 42 7 35c0-5 3-11 11-14-3-4-2-10 3-12z"/><path class="b" d="M17 20h14v4H17z"/><path class="b" d="M24 28c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z" opacity=".7"/>') },
  shelter: { c: '#1d8c92', d: '#08474b', icon: svg('<path class="o" stroke-width="5" d="M5 41V27a19 19 0 0 1 38 0v14z"/><circle class="a" cx="24" cy="23" r="5"/><path class="a" d="M14 39c0-7 4-11 10-11s10 4 10 11z"/>') },
  rain: { c: '#7088b0', d: '#2a3c5c', icon: svg('<path class="a" d="M12 28a8 8 0 0 1 0-16 11 11 0 0 1 21-2 9 9 0 0 1 3 18z"/><path class="a" d="M14 32c2 3 3 5 3 7a3 3 0 0 1-6 0c0-2 1-4 3-7zM25 34c2 3 3 5 3 7a3 3 0 0 1-6 0c0-2 1-4 3-7zM36 32c2 3 3 5 3 7a3 3 0 0 1-6 0c0-2 1-4 3-7z"/>') },
  shell: { c: '#c29c10', d: '#5c4604', icon: svg('<path class="a" d="M24 3l18 6v14c0 11-7 18-18 22C13 41 6 34 6 23V9z"/><path class="b" d="M19 11h10v4H19zM19 33h10v4H19zM23 6h2v6h-2z"/><path class="b" d="M18 17h12c4 4 4 10 0 14H18c-4-4-4-10 0-14z"/><path class="a" d="M24 18c3 4 4 5 4 8a4 4 0 0 1-8 0c0-3 1-4 4-8z"/>') },
};
