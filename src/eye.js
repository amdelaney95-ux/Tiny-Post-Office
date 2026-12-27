// The tablet's "eye": finds the card, cuts out the boxes, cleans the ink and reads each letter.
// Runs in a background worker so the game stays smooth; falls back to the page itself if workers are blocked.
import { toGray, toInkGrays, findCard, cutBox } from './finder.js';
import { CARDS } from './cards.js';
import { findInk, toReaderPicture, flip } from './ink.js';
import { openReader } from './reader.js';
import { learn } from './judge.js';
import { MODEL, BASE } from './model.js';
export { VERSION } from './model.js';

const bytes = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < o.length; i++) o[i] = b.charCodeAt(i); return o; };
const FLOOR = .13, FAINT = .5;                                      // ink less than this much darker than the paper gets a second look in color
let net; const reader = () => net ??= openReader(bytes(MODEL).buffer);
let base; const examples = () => base ??= (() => { const b = bytes(BASE.data), m = reader().emb, o = []; for (let i = 0; i < BASE.labels.length; i++) { const e = new Float32Array(m); for (let j = 0; j < m; j++) e[j] = b[i * m + j] * BASE.scale; o.push({ e, c: BASE.labels[i] }); } return o; })();

export function readBox(g, w, h, line = 0, color = null) {
  let ink = findInk(g, w, h, { line });
  if (color && ink.contrast < FAINT) for (const b of color()) { const more = findInk(b, w, h, { line, floor: FLOOR }); if (more.clear > ink.clear * 1.1) { ink = more; g = b; } }   // light or bright colors: look at the color itself
  const p = toReaderPicture(ink.mask, w, h, { dark: ink.dark }); if (!p) return { empty: true, crop: { g, w, h, line } };
  return { empty: false, pic: p.pic, e: reader().embed(p.pic), f: reader().embed(flip(p.pic)), crop: { g, w, h, line }, clean: p.clean };
}
export const jobs = {
  warm() { reader(); return true; },
  /** Quick look at a small live picture: where are the corner squares? */
  find({ rgba, w, h }) { const c = findCard({ g: toGray(rgba, w, h), w, h }, 960); return c && { key: c.key, ready: !!c.H && c.error < .35, marks: c.marks.map(m => ({ place: m.place, corners: m.corners })) }; },
  /** Careful look at the full picture. */
  look({ rgba, w, h }) {
    const full = { g: toGray(rgba, w, h), w, h }; let c = null; for (const s of [960, 1400, 640]) { c = findCard(full, s); if (c?.H && c.marks.length === 4) break; } if (!c?.H) return { key: c?.key ?? null, seen: c?.marks.length ?? 0, boxes: null };
    let tint; const card = CARDS[c.key]; return { key: c.key, seen: c.marks.length, ppi: c.ppi, boxes: card.boxes.map(b => { const k = cutBox(full, c.H, b, card.line); return readBox(k.g, k.w, k.h, k.line, () => (tint ??= toInkGrays(rgba, w, h, c.H, card.boxes)).map(t => cutBox(full, c.H, b, card.line, 128, t).g)); }) };
  },
  /** Shares for boxes already summarised, with or without the tuned last step. */
  shares({ items, last }) { return items.map(q => reader().combine(q.e, q.f, last)); },
  /** Reads saved boxes again, for when the game ships a better reader. */
  redo({ crops }) { return crops.map(c => { const b = readBox(c.g, c.w, c.h, c.line); return b.empty ? null : { pic: b.pic, e: b.e, f: b.f }; }); },
  embed({ pics }) { return pics.map(p => ({ e: reader().embed(p), f: reader().embed(flip(p)) })); },
  learn({ mine }) { return learn(reader(), mine, examples()); },
};

/* ---------- the page talks to a worker copy of this same file ---------- */
const inWorker = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;
if (inWorker) self.onmessage = ({ data: { id, job, arg } }) => { try { self.postMessage({ id, ok: jobs[job](arg) }); } catch (e) { self.postMessage({ id, bad: String(e?.stack ?? e) }); } };
let worker, next = 1; const open = new Map();
function start() {
  if (worker !== undefined) return; worker = null;
  try { const w = new Worker(new URL('./eye.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: d }) => { const p = open.get(d.id); open.delete(d.id); if (d.bad) p?.no(new Error(d.bad)); else p?.ok(d.ok); }; w.onerror = () => { worker = null; for (const [, p] of open) p.here(); open.clear(); }; worker = w; } catch { worker = null; }
}
export function eye(job, arg = {}, give = []) {
  start(); const here = () => new Promise(r => setTimeout(r, 0)).then(() => jobs[job](arg)); if (!worker) return here();
  return new Promise((ok, no) => { const id = next++; open.set(id, { ok, no, here: () => here().then(ok, no) }); worker.postMessage({ id, job, arg }, give); });
}
