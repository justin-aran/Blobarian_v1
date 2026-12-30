// Where the game remembers things. It stands in front of localStorage for two reasons, and must be the first import of main.js:
// 1. On itch.io every game shares one storage, so ours are kept under our own name and never mixed with another game's.
// 2. Some browsers refuse storage to a game shown inside another site's page, and only asking is an error. Then it remembers for this visit only.
const OURS = 'blobarian:';
const real = (() => { try { const s = window.localStorage; s.setItem(OURS + 'try', '1'); s.removeItem(OURS + 'try'); return s; } catch { return null; } })();
const visit = new Map();
const names = () => (real ? Object.keys(real).filter((k) => k.startsWith(OURS)).map((k) => k.slice(OURS.length)) : [...visit.keys()]);
const store = {
  getItem: (k) => (real ? real.getItem(OURS + k) : visit.get(String(k)) ?? null),
  setItem: (k, v) => { if (real) real.setItem(OURS + k, v); else visit.set(String(k), String(v)); },
  removeItem: (k) => { if (real) real.removeItem(OURS + k); else visit.delete(String(k)); },
  clear: () => names().forEach((k) => store.removeItem(k)),
};
// Saves made on this computer before they had our name on them come along, once
if (real && location.hostname === 'localhost' && !names().length) for (const k of Object.keys(real)) real.setItem(OURS + k, real.getItem(k));
Object.defineProperty(window, 'localStorage', { configurable: true, value: store });
