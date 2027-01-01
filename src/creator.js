// Who made this: a small window opened from the opening screen
import { board, letters } from './stickers.js';

export class Creator {
  constructor(ui) {
    Object.assign(this, { ui, isOpen: false });
    const e = (this.e = document.createElement('div')); e.id = 'creator'; e.className = 'sheet centre'; e.hidden = true; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Credits');
    e.innerHTML = board({
      mood: 'happy',
      head: letters('Credits'),
      body: `<p class="role">Created and designed by</p>
        <p class="who">Justin Jhon</p>
        <a href="https://github.com/justin-aran" target="_blank" rel="noopener noreferrer">github.com/justin-aran</a>
        <p class="note">Thank you for playing! I hope this hungry little blob made you smile.</p>
        <a class="more" href="./credits.txt" target="_blank" rel="noopener">Sounds and fonts</a>
        <p class="legal">&copy; 2026 Justin Jhon Aran. All rights reserved.</p>`,
      tray: '<button class="big">Close</button>',
    });
    ui.$('#wipe').before(e);
    // Keys pressed here are not commands: nothing gets past this window while it is open
    for (const k of ['keydown', 'keyup', 'keypress']) addEventListener(k, (ev) => { if (!this.isOpen) return; ev.stopImmediatePropagation(); if (k === 'keydown' && ev.key === 'Escape') { ev.preventDefault(); this.close(); } }, true);
    e.addEventListener('click', (ev) => { if (ev.target === e || ev.target.closest('.big')) this.close(); });
  }
  open() { if (this.isOpen) return; this.isOpen = true; this.e.hidden = false; this.ui.$('#start').inert = true; this.e.querySelector('.big').focus({ preventScroll: true }); }
  close() { if (!this.isOpen) return; this.isOpen = false; this.e.hidden = true; this.ui.$('#start').inert = false; this.ui.$('#start .go-creator')?.focus({ preventScroll: true }); }
}
