// Small helpers for building screens.
export const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
export function make(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export const safe = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const P = {
  printer: '<path d="M7 8V3h10v5M7 17H4.500A1.500 1.500 0 0 1 3 15.500v-5A2.500 2.500 0 0 1 5.500 8h13a2.500 2.500 0 0 1 2.500 2.500v5a1.500 1.500 0 0 1-1.500 1.500H17"/><path d="M7 14h10v7H7z"/>',
  send: '<path d="M12 15V3.500M7.500 8 12 3.500 16.500 8M5 13v6.500h14V13"/>',
  speaker: '<path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z" fill="currentColor"/><path d="M15 9q2 3 0 6M17.500 6.500q4 5.500 0 11" />', close: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.500l4.500 5L19 7"/>', back: '<path d="M11 5l-7 7 7 7M4 12h16"/>',
  camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.600"/>', swap: '<path d="M4 9V6h13M14 3l3 3-3 3M20 15v3H7M10 21l-3-3 3-3"/>', photo: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.600"/><path d="M4 17l5-4 3.500 3 3-2.500 4.500 4"/>',
  gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200"/>', book: '<path d="M12 6q-4-2.500-8-1.500v13q4-1 8 1.500q4-2.500 8-1.500v-13q-4-1-8 1.500zM12 6v13"/>',
  flip: '<path d="M12 4v16" stroke-dasharray="2 2.500"/><path d="M8.500 8L3.500 12l5 4zM15.500 8l5 4-5 4z" fill="currentColor"/>', pencil: '<path d="M5 19l1-4L16.500 4.500l3 3L9 18z"/>', again: '<path d="M19 12a7 7 0 1 1-2.200-5.100M19 4v4h-4"/>', question: '<path d="M9 9.200a3 3 0 1 1 4.200 2.700q-1.200.700-1.200 2.300M12 17.600v.1"/>', trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7"/>', people: '<circle cx="9" cy="9" r="3"/><path d="M3.500 19q0-5 5.500-5t5.500 5M16 6.500a3 3 0 0 1 0 5.500M17 14q3.500.500 3.500 5"/>',
};
export const icon = n => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
/** Draws a grey crop (or a 28x28 reader picture) onto a canvas. */
export function paintCrop(canvas, crop) {
  canvas.width = crop.w; canvas.height = crop.h; const c = canvas.getContext('2d'), d = c.createImageData(crop.w, crop.h); let lo = 255, hi = 0; for (const v of crop.g) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const k = 255 / Math.max(60, hi - lo); for (let i = 0; i < crop.g.length; i++) { const v = 255 - (hi - crop.g[i]) * k; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } c.putImageData(d, 0, 0);
}
/** Same crop as clear-backed ink, so his writing can sit on any colour. */
export function paintInk(canvas, box, color = [34, 55, 77]) {
  const { w, h } = box.crop; canvas.width = w; canvas.height = h; const c = canvas.getContext('2d'), d = c.createImageData(w, h);
  const m = box.clean, at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = (at(x, y) * 4 + (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) * 2 + at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1)) / 16, i = (y * w + x) * 4; d.data[i] = color[0]; d.data[i + 1] = color[1]; d.data[i + 2] = color[2]; d.data[i + 3] = Math.min(255, s * 300); }
  c.putImageData(d, 0, 0);
}
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
