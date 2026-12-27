// Finds a printed card in a camera picture and cuts out its boxes, all on the device.
import { CARDS, PATTERNS, MARK, markCorners, cardOfMark } from './cards.js';

export function toGray(rgba, w, h) {
  const g = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = (rgba[p] * 77 + rgba[p + 1] * 151 + rgba[p + 2] * 28) >> 8;
  return g;
}
/**
 * Pictures that show colored ink as dark. White paper is bright in red, green and blue alike, but yellow ink is dark
 * in blue, pink is dark in green and sky blue is dark in red. Returns [red, green, blue, darkest of the three], each
 * measured against the card's own paper, so a warm lamp or a tinted camera doesn't count as ink.
 */
export function toInkGrays(rgba, w, h, H, boxes) {
  const seen = [[], [], []];
  for (const b of boxes) for (let j = 1; j < 12; j++) for (let i = 1; i < 12; i++) { const [x, y] = at(H, b.x + b.w * i / 12, b.y + b.h * j / 12), X = x | 0, Y = y | 0; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const p = (Y * w + X) * 4; for (let c = 0; c < 3; c++) seen[c].push(rgba[p + c]); }
  const k = seen.map(v => { v.sort((a, b) => a - b); return 240 / Math.max(40, v[(v.length * .7) | 0] ?? 240); }), out = [0, 1, 2, 3].map(() => new Uint8ClampedArray(w * h));
  for (let i = 0, p = 0; i < w * h; i++, p += 4) { const r = rgba[p] * k[0], g = rgba[p + 1] * k[1], b = rgba[p + 2] * k[2]; out[0][i] = r; out[1][i] = g; out[2][i] = b; out[3][i] = Math.min(r, g, b); }
  return out;
}
export function shrinkGray(g, w, h, f) {               // whole-number shrink by averaging
  if (f <= 1) return { g, w, h, f: 1 };
  const W = (w / f) | 0, H = (h / f) | 0, out = new Uint8Array(W * H), a = f * f;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0; for (let j = 0; j < f; j++) { let p = (y * f + j) * w + x * f; for (let i = 0; i < f; i++) s += g[p++]; }
    out[y * W + x] = s / a;
  }
  return { g: out, w: W, h: H, f };
}

/* ---------- square markers ---------- */
const TURN = c => { let o = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (c >> (15 - (y * 4 + x)) & 1) o |= 1 << (15 - (x * 4 + 3 - y)); return o; }; // quarter turn clockwise
const BOOK = PATTERNS.map(c => { const r = [c]; for (let i = 0; i < 3; i++) r.push(TURN(r[i])); return r; });
const bits = n => { let c = 0; while (n) { n &= n - 1; c++; } return c; };

/** Finds markers in a grey picture. Corners come back clockwise from each marker's own top left. */
export function findMarks(gray, w, h) {
  const best = new Map();
  for (const [reach, gap] of [[Math.round(w / 34), 7], [Math.round(w / 14), 12]]) {
    const dark = darkSpots(gray, w, h, Math.max(5, reach), gap);
    for (const q of squares(dark, w, h)) {
      const hit = decode(gray, w, h, q); if (!hit) continue;
      const old = best.get(hit.id); if (!old || hit.score > old.score) best.set(hit.id, hit);
    }
    if (best.size >= 4) break;
  }
  return [...best.values()];
}
function darkSpots(g, w, h, r, gap) {                  // darker than the neighbourhood
  const S = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; const o = (y + 1) * (w + 1), u = y * (w + 1); for (let x = 0; x < w; x++) { row += g[y * w + x]; S[o + x + 1] = S[u + x + 1] + row; } }
  const m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1), a = y0 * (w + 1), b = y1 * (w + 1);
    for (let x = 0; x < w; x++) {
      const x0 = x > r ? x - r : 0, x1 = x + r + 1 < w ? x + r + 1 : w, n = (x1 - x0) * (y1 - y0);
      const mean = (S[b + x1] - S[b + x0] - S[a + x1] + S[a + x0]) / n;
      if (g[y * w + x] < mean - gap && g[y * w + x] < mean * 0.9) m[y * w + x] = 1;
    }
  }
  return m;
}
function squares(m, w, h) {
  const seen = new Uint8Array(w * h), stack = new Int32Array(w * h), out = [], small = Math.max(10, w * 0.014), large = w * 0.3;
  for (let s = 0; s < m.length; s++) {
    if (!m[s] || seen[s]) continue;
    let t = 0, n = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; const L = new Map(), R = new Map();   // leftmost and rightmost pixel per row
    stack[t++] = s; seen[s] = 1;
    while (t) {
      const p = stack[--t], x = p % w, y = (p / w) | 0; n++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const l = L.get(y); if (l === undefined || x < l) L.set(y, x); const q = R.get(y); if (q === undefined || x > q) R.set(y, x);
      if (x && m[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack[t++] = p - 1; }
      if (x < w - 1 && m[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack[t++] = p + 1; }
      if (y && m[p - w] && !seen[p - w]) { seen[p - w] = 1; stack[t++] = p - w; }
      if (y < h - 1 && m[p + w] && !seen[p + w]) { seen[p + w] = 1; stack[t++] = p + w; }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (Math.max(bw, bh) < small || Math.max(bw, bh) > large || bw / bh > 2.6 || bh / bw > 2.6 || n < bw * bh * 0.2) continue;
    const pts = []; for (const [y, x] of L) pts.push([x, y]); for (const [y, x] of R) pts.push([x + 1, y]);
    const lo = Math.min(...L.keys()), hi = Math.max(...L.keys()); pts.push([L.get(hi), hi + 1], [R.get(hi) + 1, hi + 1], [L.get(lo), lo]);
    const hull = convex(pts), quad = fourCorners(hull); if (!quad) continue;
    const A = area(quad), H = area(hull); if (A < small * small * 0.5 || A / H < 0.86) continue;
    out.push(quad);
  }
  return out;
}
function convex(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = q => { const o = []; for (const c of q) { while (o.length > 1 && cross(o[o.length - 2], o[o.length - 1], c) <= 0) o.pop(); o.push(c); } o.pop(); return o; };
  return half(p).concat(half(p.slice().reverse()));
}
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const area = q => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - a[1] * b[0]; } return Math.abs(s) / 2; };
function fourCorners(hull) {                           // the biggest four-sided shape inside the outline
  if (hull.length < 4) return null;
  let a = 0, c = 0, far = -1; const D = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
  for (let i = 0; i < hull.length; i++) for (let j = i + 1; j < hull.length; j++) { const d = D(hull[i], hull[j]); if (d > far) { far = d; a = i; c = j; } }
  const side = s => { let k = -1, m = 0; hull.forEach((p, i) => { const v = s * cross(hull[a], hull[c], p); if (v > m) { m = v; k = i; } }); return k; };
  let q = [a, side(-1), c, side(1)]; if (q[1] < 0 || q[3] < 0) return null;
  for (let pass = 0; pass < 3; pass++) for (let k = 0; k < 4; k++) {   // nudge each corner to the best spot
    const A = hull[q[(k + 3) % 4]], B = hull[q[(k + 1) % 4]]; let bi = q[k], bv = Math.abs(cross(A, B, hull[q[k]]));
    const sg = Math.sign(cross(A, B, hull[q[k]])); hull.forEach((p, i) => { const v = sg * cross(A, B, p); if (v > bv) { bv = v; bi = i; } }); q[k] = bi;
  }
  const o = q.map(i => hull[i]); let s = 0; for (let i = 0; i < 4; i++) s += o[i][0] * o[(i + 1) % 4][1] - o[i][1] * o[(i + 1) % 4][0];
  return s > 0 ? o : o.reverse();                      // clockwise on screen
}
const peek = (g, w, h, x, y) => { x -= .5; y -= .5; const X = Math.floor(x), Y = Math.floor(y); if (X < 0 || Y < 0 || X >= w - 1 || Y >= h - 1) return g[Math.min(h - 1, Math.max(0, Math.round(y))) * w + Math.min(w - 1, Math.max(0, Math.round(x)))]; const a = x - X, b = y - Y, p = Y * w + X; return (g[p] * (1 - a) + g[p + 1] * a) * (1 - b) + (g[p + w] * (1 - a) + g[p + w + 1] * a) * b; };
function decode(g, w, h, quad) {
  const H = solve([[0, 0], [6, 0], [6, 6], [0, 6]], quad); if (!H) return null;
  const v = []; let lo = 255, hi = 0;
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { let s = 0; for (const dy of [.35, .65]) for (const dx of [.35, .65]) { const p = at(H, x + dx, y + dy); s += peek(g, w, h, p[0], p[1]); } v.push(s /= 4); if (s < lo) lo = s; if (s > hi) hi = s; }
  if (hi - lo < 22) return null;
  // the cut between black and white follows a light gradient across the marker
  let rim = 0, n = 0; const edge = []; for (let i = 0; i < 36; i++) { const x = i % 6, y = (i / 6) | 0; if (!x || !y || x > 4 || y > 4) { edge.push(v[i]); rim += v[i]; n++; } }
  rim /= n; const cut = Math.max(rim + (hi - rim) * .45, lo + (hi - lo) * .4); let bad = 0; for (const e of edge) if (e > cut) bad++; if (bad > 2) return null;
  let code = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (v[(y + 1) * 6 + x + 1] > cut) code |= 1 << (15 - (y * 4 + x));
  let id = -1, turn = 0, off = 3; BOOK.forEach((r, i) => r.forEach((c, t) => { const d = bits(c ^ code); if (d < off) { off = d; id = i; turn = t; } }));
  if (id < 0 || off + bad > 2) return null;
  const corners = [0, 1, 2, 3].map(i => quad[(i + turn) % 4]);
  return { id, corners, score: area(quad) * (1 - .2 * (off + bad)) };
}

/* ---------- geometry ---------- */
/** Best perspective map from points a to points b (least squares when there are more than four). */
export function solve(a, b) {
  const norm = p => { let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1]; } x /= p.length; y /= p.length; let d = 0; for (const q of p) d += Math.hypot(q[0] - x, q[1] - y); return [x, y, Math.SQRT2 / (d / p.length || 1)]; };
  const A = norm(a), B = norm(b), M = Array.from({ length: 8 }, () => new Float64Array(9));
  for (let i = 0; i < a.length; i++) {
    const x = (a[i][0] - A[0]) * A[2], y = (a[i][1] - A[1]) * A[2], u = (b[i][0] - B[0]) * B[2], v = (b[i][1] - B[1]) * B[2];
    for (const r of [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]) for (let j = 0; j < 8; j++) for (let k = 0; k < 9; k++) M[j][k] += r[j] * r[k];
  }
  for (let i = 0; i < 8; i++) {
    let p = i; for (let j = i + 1; j < 8; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; if (Math.abs(M[p][i]) < 1e-12) return null; [M[i], M[p]] = [M[p], M[i]];
    for (let j = 0; j < 8; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k < 9; k++) M[j][k] -= f * M[i][k]; }
  }
  const h = M.map((r, i) => r[8] / r[i]);
  // undo the scaling: B^-1 * H * A
  const s = A[2], [ax, ay] = A, H = [h[0] * s, h[1] * s, h[2] - (h[0] * ax + h[1] * ay) * s, h[3] * s, h[4] * s, h[5] - (h[3] * ax + h[4] * ay) * s, h[6] * s, h[7] * s, 1 - (h[6] * ax + h[7] * ay) * s];
  const o = []; for (let k = 0; k < 3; k++) { o[k] = H[k] / B[2] + B[0] * H[6 + k]; o[3 + k] = H[3 + k] / B[2] + B[1] * H[6 + k]; o[6 + k] = H[6 + k]; }
  return o;
}
export const at = (H, x, y) => { const d = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; };

/** Slides each marker side onto the true black/white edge, to a fraction of a pixel. */
function sharpen(g, w, h, c) {
  const lines = [], len = i => Math.hypot(c[(i + 1) % 4][0] - c[i][0], c[(i + 1) % 4][1] - c[i][1]);
  const reach = Math.max(2, Math.min(9, (len(0) + len(1)) / 2 * .09));
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4], L = len(i), nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L, P = []; // outward
    for (let t = .12; t <= .881; t += .04) {
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; let top = 0, sum = 0, wt = 0; const v = [], st = .5;
      for (let d = -reach - 1; d <= reach + 1; d += st) v.push(peek(g, w, h, x + nx * d, y + ny * d));
      const G = v.map((_, k) => k && k < v.length - 1 ? Math.max(0, v[k + 1] - v[k - 1]) : 0); top = Math.max(...G); if (top < 8) continue;
      G.forEach((q, k) => { if (q > top * .5) { sum += q * (-reach - 1 + k * st); wt += q; } }); const d = sum / wt; P.push([x + nx * d, y + ny * d]);
    }
    if (P.length < 6) return c; lines.push(fit(P));
  }
  const out = []; for (let i = 0; i < 4; i++) { const p = meet(lines[(i + 3) % 4], lines[i]); if (!p || Math.hypot(p[0] - c[i][0], p[1] - c[i][1]) > reach * 2.5) return c; out.push(p); }
  return out;
}
function fit(P) { for (let pass = 0; ; pass++) { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } x /= P.length; y /= P.length; let a = 0, b = 0, c = 0; for (const p of P) { const u = p[0] - x, v = p[1] - y; a += u * u; b += u * v; c += v * v; } const t = .5 * Math.atan2(2 * b, a - c), L = [x, y, Math.cos(t), Math.sin(t)]; if (pass) return L; const e = P.map(p => Math.abs((p[0] - x) * -L[3] + (p[1] - y) * L[2])), m = [...e].sort((p, q) => p - q)[e.length >> 1]; P = P.filter((_, i) => e[i] <= Math.max(.4, m * 2.5)); } }
function meet(p, q) { const d = p[2] * q[3] - p[3] * q[2]; if (Math.abs(d) < 1e-6) return null; const t = ((q[0] - p[0]) * q[3] - (q[1] - p[1]) * q[2]) / d; return [p[0] + p[2] * t, p[1] + p[3] * t]; }

/**
 * Looks for a card. Returns null, or {key, marks, H, error} where H maps card inches to picture pixels.
 * full: {g,w,h} at full size. Searching happens on a smaller copy; corners are then sharpened at full size.
 */
export function findCard(full, searchWidth = 960) {
  const f = Math.max(1, Math.round(full.w / searchWidth)), s = shrinkGray(full.g, full.w, full.h, f), marks = findMarks(s.g, s.w, s.h), group = {};
  for (const m of marks) { const c = cardOfMark(m.id); (group[c.key] ??= []).push({ ...m, place: c.place, corners: m.corners.map(p => [p[0] * s.f, p[1] * s.f]) }); }
  const key = Object.keys(group).sort((a, b) => group[b].length - group[a].length)[0]; if (!key) return null;
  const M = group[key]; if (M.length < 3) return { key, marks: M, H: null };
  for (const m of M) m.corners = sharpen(full.g, full.w, full.h, m.corners);
  const a = [], b = []; for (const m of M) markCorners(m.place).forEach((p, i) => { a.push(p); b.push(m.corners[i]); });
  const H = solve(a, b); if (!H) return null;
  let e = 0; a.forEach((p, i) => { const q = at(H, p[0], p[1]); e = Math.max(e, Math.hypot(q[0] - b[i][0], q[1] - b[i][1])); });
  const p = at(H, 0, 4.25), q = at(H, 11, 4.25), ppi = Math.hypot(p[0] - q[0], p[1] - q[1]) / 11;
  return { key, marks: M, H, error: e / ppi, ppi };
}

/** Straightens one box to a grey picture `size` pixels tall, nudged onto its printed outline (paper bends). */
/** from: the picture to copy pixels out of, when it isn't the one used to find the printed outline. */
export function cutBox(full, H, box, line = 0, size = 128, from = full.g) {
  const { g, w, h } = full, c = snap(full, H, box), pad = 0.065, W = Math.round(size * (box.w - 2 * pad) / (box.h - 2 * pad)) || size, u = pad / box.w, v = pad / box.h, out = new Uint8Array(W * size);
  const ppi = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) / box.w, step = ppi * box.h / size, n = step > 1.6 ? 2 : 1; // average when shrinking a lot
  for (let y = 0; y < size; y++) for (let x = 0; x < W; x++) {
    let s = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = u + (1 - 2 * u) * (x + (i + .5) / n) / W, b = v + (1 - 2 * v) * (y + (j + .5) / n) / size;
      const px = (c[0][0] * (1 - a) + c[1][0] * a) * (1 - b) + (c[3][0] * (1 - a) + c[2][0] * a) * b, py = (c[0][1] * (1 - a) + c[1][1] * a) * (1 - b) + (c[3][1] * (1 - a) + c[2][1] * a) * b;
      s += peek(from, w, h, px, py);
    }
    out[y * W + x] = s / (n * n);
  }
  return { g: out, w: W, h: size, corners: c, line: line ? (line * box.h - pad) / (box.h - 2 * pad) : 0 };
}
function snap({ g, w, h }, H, b) {
  const P = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]], shift = [], R = .2, S = .0125;
  for (let i = 0; i < 4; i++) {                        // how far each printed side sits from where flat paper would put it
    const p = P[i], q = P[(i + 1) % 4], len = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / len, ny = -(q[0] - p[0]) / len, prof = [];
    for (let d = -R; d <= R + 1e-9; d += S) {
      const vals = []; for (let t = .06; t < .95; t += .035) { const z = at(H, p[0] + (q[0] - p[0]) * t + nx * d, p[1] + (q[1] - p[1]) * t + ny * d); vals.push(peek(g, w, h, z[0], z[1])); }
      vals.sort((x, y) => x - y); prof.push(vals[(vals.length * .5) | 0]);
    }
    let best = 0, bd = 0; prof.forEach((v, k) => { const L = prof[Math.max(0, k - 5)], Q = prof[Math.min(prof.length - 1, k + 5)], d = -R + k * S, s = (Math.min(L, Q) - v) - Math.abs(d) * 14; if (s > best) { best = s; bd = d; } });
    shift.push(best > 5 ? bd : 0);
  }
  const [t, r, o, l] = shift; // outward shifts of top, right, bottom, left
  return [[b.x - l, b.y - t], [b.x + b.w + r, b.y - t], [b.x + b.w + r, b.y + b.h + o], [b.x - l, b.y + b.h + o]].map(p => at(H, p[0], p[1]));
}
export { MARK, CARDS };
