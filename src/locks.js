// The road chooser: which roads are open, which are finished, and the padlock that springs open once
import { LEVELS } from './levels.js';
import { MODES } from './modes.js';
import { star } from './stickers.js';

const INK = '#5c1a2c', PADLOCK = `<svg class="padlock" viewBox="0 0 100 112" aria-hidden="true"><g class="shackle" fill="none" stroke-linecap="round"><path d="M28 58V36a22 22 0 0 1 44 0v22" stroke="${INK}" stroke-width="24"/><path d="M28 58V36a22 22 0 0 1 44 0v22" stroke="#fffbe6" stroke-width="11"/></g><rect x="10" y="50" width="80" height="56" rx="15" style="fill:var(--lock)" stroke="${INK}" stroke-width="7"/><path d="M50 69a8 8 0 0 1 4.500 14.600V93h-9v-9.400A8 8 0 0 1 50 69z" fill="${INK}"/></svg>`;
const TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 11l4 4 8-10" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const STILL = matchMedia('(prefers-reduced-motion: reduce)');

const rattle = (s) => { if (!s?.once('locked', 0.12)) return; s.take('wood', { volume: 0.24, rate: 0.62, soft: 1500 }); s.steps([s.key(1, -1), s.key(0, -1)], 0.1, { type: 'triangle', length: 0.18, volume: 0.09, attack: 0.01 }); };
const unlatch = (s) => { if (!s?.once('unlatch', 0.5)) return; const at = s.ctx.currentTime + 0.42; s.take('wood', { volume: 0.2, rate: 0.8 }); s.take('pop', { volume: 0.34, at }); [0, 1, 2, 3].forEach((n) => s.tone(s.key(n, 1 + Math.floor(n / 3)), { at: at + n * 0.08, type: 'triangle', length: 0.8, volume: 0.08, echo: true })); };

// Rattle, spring open, burst. It counts as seen only if it really was on screen
function spring(ui, progress, host) {
  const lock = host.querySelector('.padlock'); if (!lock || document.hidden || !lock.checkVisibility({ visibilityProperty: true })) return;
  progress.opened = true; progress.save(); host.classList.add('sprung'); unlatch(ui.sound);
  if (!STILL.matches) ui.after(420, () => { const r = lock.getBoundingClientRect(); ui.splash(r.left + r.width / 2, r.top + r.height / 2, 18, ['#ffe64d', '#fffbe6', '#7fdc8a', '#ff8f57'], 1.3, 1.1); });
  setTimeout(() => { lock.remove(); host.classList.remove('fresh', 'sprung'); }, 1500);
}

export function chooser(ui, progress, now, pick) {
  ui.progress = progress; const box = ui.$('#roads'), held = [...box.children].indexOf(document.activeElement);
  box.innerHTML = LEVELS.map((l, i) => {
    const open = progress.open(i), done = progress.done(i), fresh = i === 1 && progress.fresh, n = progress.shown(i);
    return `<button class="road r${i}${open ? '' : ' shut'}${fresh ? ' fresh' : ''}" aria-pressed="${i === now}" ${open ? '' : 'aria-disabled="true"'}><b>${open ? `<i>${i + 1}</i>` : ''}${!open || fresh ? PADLOCK : ''}</b><strong>${l.name}</strong><span>${open ? [0, 1, 2].map((k) => star(k < n)).join('') : `<span class="heard">Locked.</span>Finish road ${i} first`}</span>${open && done ? `<em>${TICK}Done</em>` : ''}</button>`;
  }).join('') + MODES.map((m) => { const open = m.open(progress); return `<button class="road mode m-${m.id}${open ? '' : ' shut'}" style="--m:${m.colour}" aria-pressed="${m.id === now}" ${open ? '' : 'aria-disabled="true"'}>${open ? '' : `<b>${PADLOCK}</b>`}<strong>${m.name}</strong><span>${open ? m.line(progress) : `<span class="heard">Locked.</span>${m.need ?? 'Finish road 1 first'}`}</span></button>`; }).join('');
  [...box.children].forEach((b, i) => b.addEventListener('click', () => { const m = MODES[i - LEVELS.length]; if (m ? m.open(progress) : progress.open(i)) { pick(m ? m.id : i); return; } b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); rattle(ui.sound); }));
  if (held >= 0) box.children[held].focus({ preventScroll: true }); // drawing the tiles again must not lose the keyboard's place
  if (progress.fresh) ui.after(1100, () => { const b = box.querySelector('.fresh'); if (b) spring(ui, progress, b); });
}

// The first time road 1 is finished, a padlock springs off the "Next road" button
export function unlockNext(ui) {
  const b = ui.$('#finale .big'); b.querySelector('.padlock')?.remove(); b.classList.remove('fresh', 'sprung');
  if (ui.progress?.fresh && b.textContent === 'Next road') { b.classList.add('fresh'); b.insertAdjacentHTML('beforeend', PADLOCK); ui.after(3100, () => spring(ui, ui.progress, b)); }
}
