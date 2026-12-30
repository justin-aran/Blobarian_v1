// Some browsers refuse to keep anything for a game shown inside another site's page, and only asking is an error.
// Then the game remembers for this visit only, rather than not starting. Must be the first import of main.js.
const works = () => { try { const s = window.localStorage; s.setItem('try', '1'); s.removeItem('try'); return true; } catch { return false; } };
export const keeps = works();
if (!keeps) {
  const m = new Map();
  Object.defineProperty(window, 'localStorage', { configurable: true, value: { getItem: (k) => m.get(String(k)) ?? null, setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear() } });
}
