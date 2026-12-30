// The wardrobe: a window beside the slime, which tries on whatever you press before you pay for it.
import { KINDS, item } from './wardrobe.js';
const INK = '#5c1a2c';
export const GLIM = `<svg class="glim" viewBox="0 0 40 46" aria-hidden="true"><path d="M20 3c3 9 15 14 15 26a15 14 0 0 1-30 0C5 20 14 16 20 3z" fill="#ffd84a" stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"/><path d="M20 21c2 5 7 6 7 12a7 7 0 0 1-14 0c0-5 5-6 7-12z" fill="#fffbe6"/></svg>`;

const svg = (inner) => `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`;
const jelly = (h, extra = '') => `<path d="M50 18c6 14 38 20 38 46 0 18-16 24-38 24S12 82 12 64c0-26 32-32 38-46z" fill="${h[1]}"/><path d="M66 42c10 6 14 14 13 24" fill="none" stroke="${h[2]}" stroke-width="9"/>${extra}`;
const NO = '<circle cx="50" cy="50" r="28" fill="none" stroke="#fffbe6"/><path d="M31 69l38-38" fill="none" stroke="#fffbe6"/>';
const eyes = (l, r) => `<circle cx="50" cy="50" r="40" fill="#ffc48a"/>${l}${r}`;
const PICTURES = {
  body: (i) => jelly(i.hue, `<g fill="${INK}" stroke="none"><ellipse cx="38" cy="65" rx="4.500" ry="6.500"/><ellipse cx="60" cy="65" rx="4.500" ry="6.500"/></g>`),
  sprout: (i) => ({
    leaves: `<path d="M50 88V48" fill="none"/><path d="M50 50C42 26 24 22 10 28c4 20 24 28 40 22zM50 50c8-24 26-28 40-22-4 20-24 28-40 22z" fill="#8fce4e"/>`,
    daisy: `<path d="M50 94V56" fill="none"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<ellipse cx="50" cy="20" rx="9.500" ry="16" fill="#fffbe6" stroke-width="4" transform="rotate(${a} 50 42)"/>`).join('')}<circle cx="50" cy="42" r="11" fill="#ffd84a"/>`,
    clover: `<path d="M50 94V50" fill="none"/>${[45, 135, 225, 315].map((a) => `<path d="M50 46C36 34 34 14 44 13c4 0 6 4 6 6 0-2 2-6 6-6 10 1 8 21-6 33z" fill="#6fd05a" transform="rotate(${a} 50 46)"/>`).join('')}`,
    lamp: `<path d="M26 92c0-40 4-70 32-70" fill="none"/><path d="M58 22v12" fill="none"/><ellipse cx="60" cy="54" rx="22" ry="21" fill="#ffd84a"/><path d="M50 34h20v5H50zM50 70h20v5H50z" fill="#d8524a"/>`,
  }[i.id]),
  eyes: (i) => ({
    round: eyes(`<ellipse cx="34" cy="50" rx="8" ry="12" fill="${INK}"/>`, `<ellipse cx="66" cy="50" rx="8" ry="12" fill="${INK}"/><g fill="#fff" stroke="none"><circle cx="37" cy="45" r="3.500"/><circle cx="69" cy="45" r="3.500"/></g>`),
    sleepy: eyes(`<path d="M24 50h20a10 11 0 0 1-20 0z" fill="${INK}"/>`, `<path d="M56 50h20a10 11 0 0 1-20 0z" fill="${INK}"/>`),
    star: eyes(...[34, 66].map((x) => `<ellipse cx="${x}" cy="50" rx="13" ry="17" fill="${INK}"/><path d="M${x} 38l3.300 8 8.500.7-6.500 5.500 2 8.300-7.300-4.500-7.300 4.500 2-8.300-6.500-5.500 8.500-.7z" fill="#ffe64d" stroke="none"/>`)),
  }[i.id]),
  sash: (i) => (i.hue ? `<path d="M46 52c-6 14-22 22-22 38l14-6 8 8c0-14 8-24 10-38zM54 52c4 14 18 20 20 34l-12-4-8 8c0-14-6-22-6-36z" fill="${i.hue[1]}"/><path d="M50 44C36 26 14 24 12 40s22 18 38 6c16 12 38 10 38-6S64 26 50 44z" fill="${i.hue[1]}"/><circle cx="50" cy="45" r="9" fill="${i.hue[0]}"/>` : NO),
  trail: (i) => ({
    none: NO,
    petals: [[30, 32, 20], [66, 42, -35], [42, 72, 60]].map(([x, y, r], n) => `<path d="M0-19C13-12 13 8 0 19-13 8-13-12 0-19z" fill="${i.hue?.[n === 1 ? 1 : 0]}" transform="translate(${x} ${y}) rotate(${r})"/>`).join(''),
    drops: [[32, 34, 1], [68, 44, 0.8], [44, 72, 0.9]].map(([x, y, s]) => `<path d="M0-22C5-8 15-2 15 8A15 14 0 0 1-15 8C-15-2-5-8 0-22z" fill="#7fe0e8" transform="translate(${x} ${y}) scale(${s})"/>`).join(''),
    notes: `<path d="M34 72V22l40-8v50" fill="none" stroke-width="8"/><ellipse cx="25" cy="74" rx="13" ry="10" fill="#ffd45a"/><ellipse cx="65" cy="66" rx="13" ry="10" fill="#ff9a5a"/>`,
  }[i.id]),
};

export class Shop {
  // on: { open(), close(), sound }
  constructor(ui, purse, outfit, on) {
    Object.assign(this, { ui, purse, outfit, on, kind: 'body', trying: null, isOpen: false });
    const e = (this.e = document.createElement('div')); e.id = 'shop'; e.className = 'sheet'; e.hidden = true; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Wardrobe');
    e.innerHTML = `<p class="hint">Poke it, pull it, shake it!</p><div class="board"><div class="back"><i></i></div><div class="ribbon"><h2>Wardrobe</h2></div><div class="purse" role="status">${GLIM}<b></b><span class="heard">Glims</span></div>
      <div class="inside"><div class="kinds" role="tablist">${KINDS.map((k) => `<button role="tab" data-kind="${k.id}">${k.name}</button>`).join('')}</div><div class="goods"></div></div>
      <div class="tray"><button class="big pay"></button><button class="leave">Close</button></div></div>`;
    ui.$('#wipe').before(e); this.goods = e.querySelector('.goods'); this.pay = e.querySelector('.pay');
    e.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.kind) this.show(b.dataset.kind); else if (b.dataset.id) this.tryOn(b.dataset.id); else if (b === this.pay) this.settle(); else this.close(); });
    addEventListener('keydown', (ev) => { if (this.isOpen && ev.code === 'Escape') this.close(); });
    this.count();
  }
  count() { for (const b of document.querySelectorAll('.purse b')) b.textContent = this.purse.glims; }
  open() { if (this.isOpen) return; this.isOpen = true; this.e.hidden = false; this.e.classList.remove('played'); this.on.open(); this.show(this.kind); }
  close() { if (!this.isOpen) return; this.isOpen = false; this.e.hidden = true; this.outfit.wear(this.purse.worn); this.on.close(); }
  show(kind) {
    this.kind = kind; this.trying = this.purse.worn[kind]; this.outfit.wear(this.purse.worn);
    for (const b of this.e.querySelectorAll('.kinds button')) b.setAttribute('aria-selected', b.dataset.kind === kind);
    this.goods.innerHTML = KINDS.find((k) => k.id === kind).items.map((i, n) => `<button class="good" data-id="${i.id}" style="--i:${n}"><span class="art">${svg(PICTURES[kind](i))}</span><strong>${i.name}</strong><em></em></button>`).join(''); this.mark();
  }
  tryOn(id) { this.trying = id; if (this.purse.owns(this.kind, id)) this.purse.wear(this.kind, id); this.outfit.wear({ ...this.purse.worn, [this.kind]: id }); this.outfit.slime.stretchV += 5; this.mark(); }
  // What the big button does with the thing being tried on
  settle() {
    const p = this.purse, { kind, trying: id } = this; if (p.owns(kind, id)) { this.close(); return; }
    if (!p.buy(kind, id)) { this.pay.classList.remove('no'); void this.pay.offsetWidth; this.pay.classList.add('no'); return; }
    this.on.bought(); const r = this.goods.querySelector(`[data-id="${id}"]`).getBoundingClientRect(); this.ui.splash(r.left + r.width / 2, r.top + r.height / 2, 24, undefined, 2, 1.1); this.count(); this.mark();
  }
  mark() {
    const p = this.purse, { kind, trying } = this, i = item(kind, trying), own = p.owns(kind, trying), short = i.cost - p.glims;
    for (const b of this.goods.children) { const id = b.dataset.id, mine = p.owns(kind, id), on = p.worn[kind] === id; b.setAttribute('aria-pressed', id === trying); b.classList.toggle('mine', mine); b.querySelector('em').innerHTML = on ? 'Wearing' : mine ? 'Yours' : `${GLIM}${item(kind, id).cost}`; }
    this.pay.classList.toggle('short', !own && short > 0); this.pay.innerHTML = own ? 'Done' : short > 0 ? `${short} more needed` : `Buy for ${i.cost} ${GLIM}`; this.e.querySelector('.leave').hidden = own;
  }
}
