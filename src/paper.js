// The printable cards: open the PDF to print it, or send it to a phone or computer that has a printer.
import { $, make, icon } from './ui.js';
import { CARDS } from './cards.js';
export const PDF = 'Tiny-Post-Office-cards.pdf';
let there; /** The private Claude page has no PDF, so ask once whether it is here. */
export const hasPaper = () => there ??= fetch(PDF).then(r => r.ok && /pdf/.test(r.headers.get('content-type') ?? '')).catch(() => false);
export const card = k => { const c = CARDS[k]; return `<svg viewBox="0 0 11 8.500"><rect width="11" height="8.500" rx=".2" fill="#fff"/>${[[.4, .4], [9.6, .4], [9.6, 7.1], [.4, 7.1]].map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="1" fill="#22374d"/>`).join('')}${c.boxes.map(b => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="#3d86bd" stroke-width=".07"/>`).join('')}</svg>`; };
/** The buttons, wherever they are shown. */
export function paperButtons(slot) {
  slot.innerHTML = `<a class="big" href="${PDF}" target="_blank" rel="noopener">${icon('printer')} Open to print</a>`;
  if (!navigator.canShare) return;
  fetch(PDF).then(r => r.blob()).then(b => { const file = new File([b], PDF, { type: 'application/pdf' }); if (!navigator.canShare({ files: [file] })) return;
    const go = make(`<button class="plain">${icon('send')} Send it</button>`); go.onclick = () => navigator.share({ files: [file], title: 'Tiny Post Office cards' }).catch(() => {}); slot.append(go); }).catch(() => {});
}
export function openPaper() {
  const el = make(`<div class="sheet printcards" role="dialog" aria-label="Print the cards"><div><button class="pshut" aria-label="Close">${icon('close')}</button><h2>Print the cards</h2>
    <div class="two"><figure>${card('word')}<figcaption><b>Word card</b>Page 2</figcaption></figure><figure>${card('note')}<figcaption><b>Note card</b>Page 3. Print a few.</figcaption></figure></div>
    <p>Plain letter paper, any print scale. Page 1 is for the grown-up.</p><div class="go2"></div></div></div>`);
  document.body.append(el); paperButtons($('.go2', el)); $('.pshut', el).onclick = () => el.remove(); el.onclick = e => { if (e.target === el) el.remove(); };
}
